import { ACCEL_CONV } from './constants';
import {
  evalDc14VelocitySq,
  evalNfwVelocitySq,
  evalSidmBeta4VelocitySq,
} from './halos';
import { evalMlsVelocity, evalMu2dVelocity } from './mond';
import type {
  Dc14Diagnostics,
  ModelEvaluation,
  ModelId,
  ModelParams,
  ScaledObservations,
} from '../types/sparc';

function interpolateArray(xs: number[], ys: number[], targetX: number): number {
  const n = xs.length;
  if (n === 0) return 0;
  if (targetX <= xs[0]) return ys[0];
  if (targetX >= xs[n - 1]) return ys[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= targetX) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const t = (targetX - xs[lo]) / Math.max(1e-12, xs[hi] - xs[lo]);
  return ys[lo] + t * (ys[hi] - ys[lo]);
}

export interface FullModelBundle {
  evaluations: Record<ModelId, ModelEvaluation>;
  dc14Diagnostics: Dc14Diagnostics;
}

/**
 * Evaluates all 5 models (mu2D, MLS, NFW, DC14, SIDM beta4) at both the observed
 * radii (for exact statistics and residuals) and on a dense smooth radial grid (for SVG curves).
 */
export function evaluateAllModels(
  observations: ScaledObservations,
  params: ModelParams
): FullModelBundle {
  const pts = observations.points;
  const obsR = pts.map((p) => p.r);
  const obsVBarSq = pts.map((p) => p.vBarSq);

  const minR = obsR.length > 0 ? Math.max(0.05, obsR[0]) : 0.1;
  const maxR = obsR.length > 0 ? obsR[obsR.length - 1] : 10;
  const nSmooth = 72;
  const smoothR: number[] = [];
  for (let i = 0; i < nSmooth; i++) {
    smoothR.push(minR + ((maxR - minR) * i) / (nSmooth - 1));
  }

  const smoothVBarSq = smoothR.map((r) => interpolateArray(obsR, obsVBarSq, r));
  const smoothGBar = smoothR.map((r, i) => (Math.max(0, smoothVBarSq[i]) / Math.max(1e-4, r)) * ACCEL_CONV);

  // 1. mu2D (VCG)
  const vMu2dObs = pts.map((pt) =>
    evalMu2dVelocity(pt.r, pt.gBar, params.a0Mu2d, params.log10Efe)
  );
  const vMu2dSmooth = smoothR.map((r, i) =>
    evalMu2dVelocity(r, smoothGBar[i], params.a0Mu2d, params.log10Efe)
  );

  // 2. McGaugh / RAR (MLS)
  const vMlsObs = pts.map((pt) =>
    evalMlsVelocity(pt.r, pt.gBar, params.a0Mls, params.log10Efe)
  );
  const vMlsSmooth = smoothR.map((r, i) =>
    evalMlsVelocity(r, smoothGBar[i], params.a0Mls, params.log10Efe)
  );

  // 3. NFW Halo
  const vNfwSqObs = evalNfwVelocitySq(obsR, params.log10M200, params.c200);
  const vNfwSqSmooth = evalNfwVelocitySq(smoothR, params.log10M200, params.c200);
  const vNfwObs = pts.map((pt, i) => Math.sqrt(Math.max(0, pt.vBarSq + vNfwSqObs[i])));
  const vNfwSmooth = smoothR.map((_, i) => Math.sqrt(Math.max(0, smoothVBarSq[i] + vNfwSqSmooth[i])));

  // 4. DC14 Halo
  const dc14Obs = evalDc14VelocitySq(obsR, observations.mStar, params.log10M200, params.c200);
  const dc14Smooth = evalDc14VelocitySq(smoothR, observations.mStar, params.log10M200, params.c200);
  const vDc14Obs = pts.map((pt, i) => Math.sqrt(Math.max(0, pt.vBarSq + dc14Obs.vSq[i])));
  const vDc14Smooth = smoothR.map((_, i) => Math.sqrt(Math.max(0, smoothVBarSq[i] + dc14Smooth.vSq[i])));

  // 5. SIDM beta4 Halo
  const vSidmSqObs = evalSidmBeta4VelocitySq(
    obsR,
    params.log10M200,
    params.c200,
    params.sidmCoreRatio
  );
  const vSidmSqSmooth = evalSidmBeta4VelocitySq(
    smoothR,
    params.log10M200,
    params.c200,
    params.sidmCoreRatio
  );
  const vSidmObs = pts.map((pt, i) => Math.sqrt(Math.max(0, pt.vBarSq + vSidmSqObs[i])));
  const vSidmSmooth = smoothR.map((_, i) => Math.sqrt(Math.max(0, smoothVBarSq[i] + vSidmSqSmooth[i])));

  const mondFreeParams = params.lockV41 ? 0 : 1;

  return {
    evaluations: {
      mu2d: {
        id: 'mu2d',
        vModel: vMu2dObs,
        smoothR,
        smoothV: vMu2dSmooth,
        freeParams: mondFreeParams,
      },
      mls: {
        id: 'mls',
        vModel: vMlsObs,
        smoothR,
        smoothV: vMlsSmooth,
        freeParams: mondFreeParams,
      },
      nfw: {
        id: 'nfw',
        vModel: vNfwObs,
        smoothR,
        smoothV: vNfwSmooth,
        freeParams: 2,
      },
      dc14: {
        id: 'dc14',
        vModel: vDc14Obs,
        smoothR,
        smoothV: vDc14Smooth,
        freeParams: 2,
      },
      sidm: {
        id: 'sidm',
        vModel: vSidmObs,
        smoothR,
        smoothV: vSidmSmooth,
        freeParams: 3,
      },
    },
    dc14Diagnostics: dc14Obs.diagnostics,
  };
}
