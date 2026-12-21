import type { ModelEvaluation, ModelId, ModelScore, NoiseParams, ScaledObservations } from '../types/sparc';

export interface CholeskyFactor {
  n: number;
  L: Float64Array;
  logDetC: number;
}

/**
 * Computes exact lower-triangular Cholesky decomposition C = L L^T
 * for an N x N symmetric positive-definite matrix (stored row-major).
 * Applies tiny diagonal jitter only if needed for numerical stability.
 */
export function choleskyDecompose(matrix: Float64Array, n: number): CholeskyFactor {
  const L = new Float64Array(n * n);
  let jitter = 0;

  for (let attempt = 0; attempt < 6; attempt++) {
    L.fill(0);
    let success = true;
    let logDet = 0;

    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        let sum = matrix[i * n + j];
        if (i === j && jitter > 0) {
          sum += jitter;
        }
        for (let k = 0; k < j; k++) {
          sum -= L[i * n + k] * L[j * n + k];
        }
        if (i === j) {
          if (sum <= 1e-18 || !Number.isFinite(sum)) {
            success = false;
            break;
          }
          const diag = Math.sqrt(sum);
          L[i * n + j] = diag;
          logDet += 2 * Math.log(diag);
        } else {
          L[i * n + j] = sum / L[j * n + j];
        }
      }
      if (!success) break;
    }

    if (success) {
      return { n, L, logDetC: logDet };
    }
    jitter = jitter === 0 ? 1e-9 : jitter * 10;
  }

  // Fallback diagonal (unreachable for valid covariance matrices)
  let logDet = 0;
  L.fill(0);
  for (let i = 0; i < n; i++) {
    const diag = Math.sqrt(Math.max(1e-6, matrix[i * n + i]));
    L[i * n + i] = diag;
    logDet += 2 * Math.log(diag);
  }
  return { n, L, logDetC: logDet };
}

/**
 * Builds the N x N radial correlated covariance matrix:
 * C_ij = errV_i^2 * delta_ij + (tau * V_obs_i) * (tau * V_obs_j) * exp(-|R_i - R_j| / (k * R_d))
 * When k <= 0 or tau <= 0, reduces strictly to diagonal white noise C_ij = errV_i^2 * delta_ij.
 */
export function buildCovarianceFactor(
  observations: ScaledObservations,
  noise: NoiseParams
): CholeskyFactor {
  const pts = observations.points;
  const n = pts.length;
  const C = new Float64Array(n * n);
  const useCorrelated = noise.correlationK > 1e-6 && noise.tau > 1e-9;
  const corrLength = Math.max(1e-4, noise.correlationK * observations.rDiskScaled);

  for (let i = 0; i < n; i++) {
    const errI = Math.max(0.5, pts[i].errV);
    const sigSysI = useCorrelated ? noise.tau * pts[i].vObs : 0;

    for (let j = 0; j <= i; j++) {
      let val = 0;
      if (i === j) {
        val += errI * errI;
      }
      if (useCorrelated) {
        const sigSysJ = noise.tau * pts[j].vObs;
        const dist = Math.abs(pts[i].r - pts[j].r);
        val += sigSysI * sigSysJ * Math.exp(-dist / corrLength);
      }
      C[i * n + j] = val;
      C[j * n + i] = val;
    }
  }

  return choleskyDecompose(C, n);
}

/**
 * Evaluates quadratic form r^T C^{-1} r using precomputed Cholesky factor L (C = L L^T).
 */
export function choleskyQuadraticForm(factor: CholeskyFactor, residuals: number[]): number {
  const { n, L } = factor;
  const y = new Float64Array(n);
  let quad = 0;

  for (let i = 0; i < n; i++) {
    let sum = residuals[i];
    for (let k = 0; k < i; k++) {
      sum -= L[i * n + k] * y[k];
    }
    const yi = sum / L[i * n + i];
    y[i] = yi;
    quad += yi * yi;
  }

  return Number.isFinite(quad) ? quad : 0;
}

/**
 * Computes white-noise and radial-correlated likelihood scores for all evaluated models,
 * plus exact Delta(-2 ln L) relative to mu2D (VCG).
 */
export function computeAllModelScores(
  observations: ScaledObservations,
  evaluations: Record<ModelId, ModelEvaluation>,
  noise: NoiseParams
): Record<ModelId, ModelScore> {
  const pts = observations.points;
  const n = Math.max(1, pts.length);

  let whiteLogDet = 0;
  for (let i = 0; i < pts.length; i++) {
    const err = Math.max(0.5, pts[i].errV);
    whiteLogDet += 2 * Math.log(err);
  }

  const corrFactor = buildCovarianceFactor(observations, noise);
  const modelIds: ModelId[] = ['mu2d', 'mls', 'nfw', 'dc14', 'sidm'];

  const rawScores = {} as Record<
    ModelId,
    {
      freeParams: number;
      chi2White: number;
      chi2RedWhite: number;
      neg2LnLWhite: number;
      chi2Corr: number;
      neg2LnLCorr: number;
    }
  >;

  for (const id of modelIds) {
    const ev = evaluations[id];
    const residuals = pts.map((pt, idx) => pt.vObs - (ev.vModel[idx] ?? 0));

    let chi2White = 0;
    for (let i = 0; i < pts.length; i++) {
      const err = Math.max(0.5, pts[i].errV);
      const z = residuals[i] / err;
      chi2White += z * z;
    }

    const chi2Corr = choleskyQuadraticForm(corrFactor, residuals);

    rawScores[id] = {
      freeParams: ev.freeParams,
      chi2White,
      chi2RedWhite: chi2White / n,
      neg2LnLWhite: chi2White + whiteLogDet,
      chi2Corr,
      neg2LnLCorr: chi2Corr + corrFactor.logDetC,
    };
  }

  const refWhite = rawScores.mu2d.neg2LnLWhite;
  const refCorr = rawScores.mu2d.neg2LnLCorr;

  const scores = {} as Record<ModelId, ModelScore>;
  for (const id of modelIds) {
    const r = rawScores[id];
    scores[id] = {
      id,
      freeParams: r.freeParams,
      chi2White: r.chi2White,
      chi2RedWhite: r.chi2RedWhite,
      neg2LnLWhite: r.neg2LnLWhite,
      chi2Corr: r.chi2Corr,
      neg2LnLCorr: r.neg2LnLCorr,
      deltaNeg2LnLWhiteVsMu2d: r.neg2LnLWhite - refWhite,
      deltaNeg2LnLCorrVsMu2d: r.neg2LnLCorr - refCorr,
    };
  }

  return scores;
}
