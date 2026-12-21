import {
  duttonMaccioSigmaOffset,
  evalDc14VelocitySq,
  evalNfwVelocitySq,
  evalSidmBeta4VelocitySq,
} from '../physics/halos';
import { buildCovarianceFactor, choleskyQuadraticForm } from './likelihood';
import type { HaloModelId, NoiseParams, ScaledObservations } from '../types/sparc';

export interface HaloFitOptions {
  haloModel: HaloModelId;
  observations: ScaledObservations;
  noise: NoiseParams;
  sidmCoreRatio: number;
  useDm14Prior: boolean;
  useCorrelatedLikelihood: boolean;
}

export interface HaloFitResult {
  log10M200: number;
  c200: number;
  objective: number;
  freeParams: number;
}

const LOG_M_MIN = 9.0;
const LOG_M_MAX = 13.6;
const LOG_C_MIN = Math.log10(1.5);
const LOG_C_MAX = Math.log10(35);

/**
 * Fast client-side halo optimizer (coarse 2D grid + 60-iteration Nelder-Mead simplex)
 * fitting (log10 M_200, c_200) to the currently scaled galaxy data.
 */
export function fitHaloParameters(options: HaloFitOptions): HaloFitResult {
  const {
    haloModel,
    observations,
    noise,
    sidmCoreRatio,
    useDm14Prior,
    useCorrelatedLikelihood,
  } = options;

  const pts = observations.points;
  const radii = pts.map((p) => p.r);
  const corrFactor = useCorrelatedLikelihood ? buildCovarianceFactor(observations, noise) : null;

  const evaluateObjective = (log10M: number, log10C: number): number => {
    const clampedM = Math.min(LOG_M_MAX, Math.max(LOG_M_MIN, log10M));
    const clampedLogC = Math.min(LOG_C_MAX, Math.max(LOG_C_MIN, log10C));
    const c200 = Math.pow(10, clampedLogC);

    let vHaloSq: number[];
    if (haloModel === 'nfw') {
      vHaloSq = evalNfwVelocitySq(radii, clampedM, c200);
    } else if (haloModel === 'dc14') {
      vHaloSq = evalDc14VelocitySq(radii, observations.mStar, clampedM, c200).vSq;
    } else {
      vHaloSq = evalSidmBeta4VelocitySq(radii, clampedM, c200, sidmCoreRatio);
    }

    const residuals = pts.map((pt, i) => {
      const vTot = Math.sqrt(Math.max(0, pt.vBarSq + vHaloSq[i]));
      return pt.vObs - vTot;
    });

    let loss = 0;
    if (corrFactor) {
      loss = choleskyQuadraticForm(corrFactor, residuals);
    } else {
      for (let i = 0; i < pts.length; i++) {
        const z = residuals[i] / Math.max(0.5, pts[i].errV);
        loss += z * z;
      }
    }

    if (useDm14Prior) {
      const sigmaOff = duttonMaccioSigmaOffset(clampedM, c200);
      loss += sigmaOff * sigmaOff;
    }

    // Soft barrier outside bounds to keep Nelder-Mead inside physical range
    const penM =
      log10M < LOG_M_MIN
        ? 500 * (LOG_M_MIN - log10M) ** 2
        : log10M > LOG_M_MAX
          ? 500 * (log10M - LOG_M_MAX) ** 2
          : 0;
    const penC =
      log10C < LOG_C_MIN
        ? 500 * (LOG_C_MIN - log10C) ** 2
        : log10C > LOG_C_MAX
          ? 500 * (log10C - LOG_C_MAX) ** 2
          : 0;

    return loss + penM + penC;
  };

  // Phase 1: Coarse 2D grid scan (11 x 9 = 99 evaluations)
  let bestM = 11.2;
  let bestLogC = Math.log10(8.0);
  let bestVal = Infinity;

  for (let im = 0; im <= 10; im++) {
    const m = 9.5 + (im * (13.1 - 9.5)) / 10;
    for (let ic = 0; ic <= 8; ic++) {
      const lc = Math.log10(2.5) + (ic * (Math.log10(24) - Math.log10(2.5))) / 8;
      const val = evaluateObjective(m, lc);
      if (val < bestVal) {
        bestVal = val;
        bestM = m;
        bestLogC = lc;
      }
    }
  }

  // Phase 2: 60-iteration Nelder-Mead simplex refinement
  type Vertex = { x: [number, number]; f: number };
  const makeVertex = (m: number, lc: number): Vertex => ({
    x: [m, lc],
    f: evaluateObjective(m, lc),
  });

  const simplex: Vertex[] = [
    makeVertex(bestM, bestLogC),
    makeVertex(Math.min(LOG_M_MAX, bestM + 0.22), bestLogC),
    makeVertex(bestM, Math.min(LOG_C_MAX, bestLogC + 0.12)),
  ];

  for (let iter = 0; iter < 60; iter++) {
    simplex.sort((a, b) => a.f - b.f);
    const best = simplex[0];
    const second = simplex[1];
    const worst = simplex[2];

    const cx = 0.5 * (best.x[0] + second.x[0]);
    const cy = 0.5 * (best.x[1] + second.x[1]);

    // Reflection
    const rx = cx + (cx - worst.x[0]);
    const ry = cy + (cy - worst.x[1]);
    const refl = makeVertex(rx, ry);

    if (refl.f < best.f) {
      // Expansion
      const ex = cx + 2 * (rx - cx);
      const ey = cy + 2 * (ry - cy);
      const exp = makeVertex(ex, ey);
      simplex[2] = exp.f < refl.f ? exp : refl;
    } else if (refl.f < second.f) {
      simplex[2] = refl;
    } else {
      // Contraction
      const kx = cx + 0.5 * (worst.x[0] - cx);
      const ky = cy + 0.5 * (worst.x[1] - cy);
      const cont = makeVertex(kx, ky);
      if (cont.f < worst.f) {
        simplex[2] = cont;
      } else {
        // Shrink
        simplex[1] = makeVertex(
          best.x[0] + 0.5 * (second.x[0] - best.x[0]),
          best.x[1] + 0.5 * (second.x[1] - best.x[1])
        );
        simplex[2] = makeVertex(
          best.x[0] + 0.5 * (worst.x[0] - best.x[0]),
          best.x[1] + 0.5 * (worst.x[1] - best.x[1])
        );
      }
    }
  }

  simplex.sort((a, b) => a.f - b.f);
  const optM = Math.min(LOG_M_MAX, Math.max(LOG_M_MIN, simplex[0].x[0]));
  const optC = Math.pow(10, Math.min(LOG_C_MAX, Math.max(LOG_C_MIN, simplex[0].x[1])));

  return {
    log10M200: Number(optM.toFixed(2)),
    c200: Number(optC.toFixed(2)),
    objective: simplex[0].f,
    freeParams: haloModel === 'sidm' ? 3 : 2,
  };
}
