import {
  DC14_X_MAX,
  DC14_X_MIN,
  DM14_SCATTER_DEX,
  G_KPC_KMS2_MSUN,
  HUBBLE_H,
  RHO_CRIT,
} from './constants';
import type { Dc14Diagnostics } from '../types/sparc';

/**
 * Dutton & Macciò (2014) Lambda-CDM concentration-mass relation at z = 0:
 * log10(c_200) = 0.905 - 0.101 * log10(M_200 / (1e12 / h))
 */
export function duttonMaccioC200(log10M200: number): {
  log10C: number;
  c200: number;
} {
  const pivotLog10 = Math.log10(1e12 / HUBBLE_H);
  const log10C = 0.905 - 0.101 * (log10M200 - pivotLog10);
  return {
    log10C,
    c200: Math.pow(10, log10C),
  };
}

/**
 * Signed deviation of a halo concentration from Dutton & Macciò (2014) in units of sigma (0.11 dex).
 */
export function duttonMaccioSigmaOffset(log10M200: number, c200: number): number {
  const safeC = Math.max(0.5, c200);
  const { log10C } = duttonMaccioC200(log10M200);
  return (Math.log10(safeC) - log10C) / DM14_SCATTER_DEX;
}

/**
 * Virial radius R_200 in kpc from M_200 in M_sun.
 */
export function computeR200(m200: number): number {
  const safeM = Math.max(1e6, m200);
  return Math.cbrt((3 * safeM) / (4 * Math.PI * 200 * RHO_CRIT));
}

function nfwF(t: number): number {
  if (t <= 0) return 0;
  return Math.log1p(t) - t / (1 + t);
}

/**
 * Computes NFW halo circular velocity squared V_NFW^2 (km/s)^2 at radii rList (kpc).
 */
export function evalNfwVelocitySq(
  rList: number[],
  log10M200: number,
  c200: number
): number[] {
  const m200 = Math.pow(10, log10M200);
  const safeC = Math.max(0.5, c200);
  const r200 = computeR200(m200);
  const v200Sq = (G_KPC_KMS2_MSUN * m200) / r200;
  const fC = Math.max(1e-12, nfwF(safeC));

  return rList.map((r) => {
    const u = Math.max(1e-7, r / r200);
    const val = v200Sq * (1 / u) * (nfwF(safeC * u) / fC);
    return Number.isFinite(val) && val > 0 ? val : 0;
  });
}

/**
 * Computes exact Di Cintio et al. (2014, MNRAS 441, 2986) profile shape parameters
 * and checks whether X = log10(M_star / M_200) lies within the calibrated MaGICC domain.
 */
export function computeDc14Diagnostics(
  mStarMsun: number,
  log10M200: number,
  c200: number
): Dc14Diagnostics {
  const safeMStar = Math.max(1e4, mStarMsun);
  const xValue = Math.log10(safeMStar) - log10M200;
  const outOfDomain = xValue < DC14_X_MIN || xValue > DC14_X_MAX;
  const xEff = Math.min(DC14_X_MAX, Math.max(DC14_X_MIN, xValue));

  const tAlpha = Math.pow(10, xEff + 2.33);
  const alpha = 2.94 - Math.log10(Math.pow(tAlpha, -1.08) + Math.pow(tAlpha, 2.29));
  const beta = 4.23 + 1.34 * xEff + 0.26 * xEff * xEff;
  const tGamma = Math.pow(10, xEff + 2.56);
  const gamma = -0.06 + Math.log10(Math.pow(tGamma, -0.68) + tGamma);
  const cDc14 = Math.max(0.5, c200) * (1 + 0.00003 * Math.exp(3.4 * (xEff + 4.5)));

  return {
    xValue,
    xEff,
    outOfDomain,
    alpha,
    beta,
    gamma,
    cDc14,
  };
}

/**
 * Integrates cumulative enclosed mass M(r) for any unnormalized spherical density rho(r)
 * on a 120-point logarithmic grid between 1e-4 * R_200 and max(R_200, maxR),
 * normalized strictly so M(R_200) = M_200.
 */
function integrateNormalizedSphericalMass(
  rList: number[],
  m200: number,
  r200: number,
  rhoUnnorm: (r: number) => number,
  innerSlopeGamma: number
): number[] {
  const nGrid = 120;
  const rMin = 1e-4 * r200;
  const maxObsR = rList.reduce((acc, r) => (r > acc ? r : acc), 0);
  const rMax = Math.max(r200, maxObsR * 1.02);

  // Build log-grid guaranteeing an exact node at R_200 for exact normalization
  const lnMin = Math.log(rMin);
  const lnR200 = Math.log(r200);
  const lnMax = Math.log(rMax);

  const nInner = rMax > r200 * 1.001 ? 105 : nGrid;
  const nOuter = rMax > r200 * 1.001 ? nGrid - nInner : 0;

  const lnR = new Float64Array(nGrid + 1);
  const cumMass = new Float64Array(nGrid + 1);

  for (let i = 0; i <= nInner; i++) {
    lnR[i] = lnMin + ((lnR200 - lnMin) * i) / nInner;
  }
  for (let j = 1; j <= nOuter; j++) {
    lnR[nInner + j] = lnR200 + ((lnMax - lnR200) * j) / nOuter;
  }

  // Analytical inner core integral: int_0^{r_min} r^2 rho(r) dr = r_min^3 rho(r_min) / (3 - gamma)
  const effectiveGamma = Math.min(2.5, Math.max(0, innerSlopeGamma));
  const f0 = Math.exp(3 * lnR[0]) * rhoUnnorm(Math.exp(lnR[0]));
  cumMass[0] = f0 / (3 - effectiveGamma);

  // Trapezoidal integration in ln(r): int r^2 rho(r) dr = int r^3 rho(r) d(ln r)
  let prevF = f0;
  for (let i = 1; i <= nGrid; i++) {
    const r = Math.exp(lnR[i]);
    const currF = r * r * r * rhoUnnorm(r);
    const dLnR = lnR[i] - lnR[i - 1];
    cumMass[i] = cumMass[i - 1] + 0.5 * (prevF + currF) * dLnR;
    prevF = currF;
  }

  const unnormM200 = Math.max(1e-30, cumMass[nInner]);
  const normFactor = m200 / unnormM200;

  // Interpolate in (ln r, cumMass) at each requested radius
  return rList.map((r) => {
    if (r <= 0) return 0;
    if (r <= rMin) {
      const m = (cumMass[0] * normFactor) * Math.pow(r / rMin, 3 - effectiveGamma);
      return (G_KPC_KMS2_MSUN * m) / r;
    }
    const targetLn = Math.log(r);
    // Binary search in lnR
    let lo = 0;
    let hi = nGrid;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lnR[mid] <= targetLn) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const t = Math.min(1, Math.max(0, (targetLn - lnR[lo]) / Math.max(1e-12, lnR[hi] - lnR[lo])));
    const mEnclosed = (cumMass[lo] + t * (cumMass[hi] - cumMass[lo])) * normFactor;
    const vSq = (G_KPC_KMS2_MSUN * mEnclosed) / r;
    return Number.isFinite(vSq) && vSq > 0 ? vSq : 0;
  });
}

/**
 * Computes DC14 (Di Cintio et al. 2014) halo circular velocity squared V_DC14^2 (km/s)^2.
 */
export function evalDc14VelocitySq(
  rList: number[],
  mStarMsun: number,
  log10M200: number,
  c200: number
): { vSq: number[]; diagnostics: Dc14Diagnostics } {
  const m200 = Math.pow(10, log10M200);
  const r200 = computeR200(m200);
  const diagnostics = computeDc14Diagnostics(mStarMsun, log10M200, c200);
  const { alpha, beta, gamma, cDc14 } = diagnostics;

  const rM2 = r200 / Math.max(0.5, cDc14);
  const ratio = Math.max(1e-4, (2 - gamma) / Math.max(0.05, beta - 2));
  const rS = rM2 * Math.pow(ratio, -1 / Math.max(0.1, alpha));
  const exponent = (beta - gamma) / Math.max(0.1, alpha);

  const rhoUnnorm = (r: number): number => {
    const x = Math.max(1e-9, r / rS);
    return 1 / (Math.pow(x, gamma) * Math.pow(1 + Math.pow(x, alpha), exponent));
  };

  const vSq = integrateNormalizedSphericalMass(rList, m200, r200, rhoUnnorm, gamma);
  return { vSq, diagnostics };
}

/**
 * Computes continuous parametric SIDM beta4 (Yang 2024) halo velocity squared (km/s)^2:
 * rho(r) proportional to 1 / ((((r^4 + r_c^4)^0.25) / r_s) * (1 + r / r_s)^2).
 */
export function evalSidmBeta4VelocitySq(
  rList: number[],
  log10M200: number,
  c200: number,
  coreRatio: number
): number[] {
  const safeRatio = Math.max(0, coreRatio);
  if (safeRatio < 1e-4) {
    return evalNfwVelocitySq(rList, log10M200, c200);
  }
  const m200 = Math.pow(10, log10M200);
  const r200 = computeR200(m200);
  const rS = r200 / Math.max(0.5, c200);
  const rC = safeRatio * rS;
  const rC4 = Math.pow(rC, 4);

  const rhoUnnorm = (r: number): number => {
    const rEff = Math.pow(Math.pow(r, 4) + rC4, 0.25);
    const xEff = Math.max(1e-9, rEff / rS);
    const onePlusX = 1 + r / rS;
    return 1 / (xEff * onePlusX * onePlusX);
  };

  return integrateNormalizedSphericalMass(rList, m200, r200, rhoUnnorm, 0);
}

/**
 * Pedagogical indicative mapping from core ratio r_c / r_s to effective SIDM cross-section sigma/m (cm^2/g).
 */
export function indicativeSidmCrossSection(coreRatio: number): string {
  if (coreRatio <= 0.02) return '≈ 0 cm²/g (CDM / NFW)';
  if (coreRatio < 0.25) return '≈ 0,3 – 1 cm²/g';
  if (coreRatio < 0.6) return '≈ 1 – 3 cm²/g';
  if (coreRatio < 1.0) return '≈ 3 – 10 cm²/g';
  return '≈ 10 – 30 cm²/g (cœur thermique large)';
}
