import { A0_REF_SI, ACCEL_CONV } from './constants';

/**
 * Converts user slider log10(g_ext / 1.2e-10) into g_ext in m/s^2.
 * At the left bound (-4.0), treats the galaxy as strictly isolated (g_ext = 0).
 */
export function efeSliderToGExt(log10Efe: number): number {
  if (!Number.isFinite(log10Efe) || log10Efe <= -3.99) {
    return 0;
  }
  return A0_REF_SI * Math.pow(10, Math.min(0.5, log10Efe));
}

/**
 * McGaugh / RAR algebraic mapping G_MLS(z) = z / (1 - exp(-sqrt(z))).
 * Smooth and exact at z -> 0 where G_MLS(z) ~ sqrt(z).
 */
export function gMls(z: number): number {
  if (!Number.isFinite(z) || z <= 0) return 0;
  const s = Math.sqrt(z);
  if (s < 1e-6) {
    // 1 - exp(-s) = s * (1 - s/2 + s^2/6)
    return s / (1 - 0.5 * s + (s * s) / 6);
  }
  return z / -Math.expm1(-s);
}

/**
 * Solves G_MLS(e_N) = e for e_N >= 0 via 50-iteration bisection.
 */
export function solveMlsExternalNewtonian(e: number): number {
  if (!Number.isFinite(e) || e <= 0) return 0;
  let lo = 0;
  let hi = Math.max(e, e * e) + 1;
  while (gMls(hi) < e && hi < 1e12) {
    hi *= 2;
  }
  for (let i = 0; i < 50; i++) {
    const mid = 0.5 * (lo + hi);
    if (gMls(mid) < e) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Evaluates dimensionless total acceleration x = g_tot / a_0 for McGaugh / RAR (MLS),
 * with optional 1D External Field Effect e = g_ext / a_0.
 */
export function evalMlsDimensionless(y: number, e: number): number {
  if (!Number.isFinite(y) || y <= 0) return 0;
  const safeE = Number.isFinite(e) && e > 0 ? e : 0;
  if (safeE < 1e-5) {
    return gMls(y);
  }
  const eN = solveMlsExternalNewtonian(safeE);
  return Math.max(0, gMls(y + eN) - safeE);
}

/**
 * Exact VCG mu_2D interpolating function:
 * mu_2D(z) = 1 - (1 + sqrt(2z)) * exp(-sqrt(2z)).
 */
export function mu2dFunc(z: number): number {
  if (!Number.isFinite(z) || z <= 0) return 0;
  const s = Math.sqrt(2 * z);
  if (s < 1e-5) {
    // Series expansion: 1 - (1+s)e^-s = s^2/2 - s^3/3 + s^4/8
    return 0.5 * s * s - (s * s * s) / 3 + (s * s * s * s) / 8;
  }
  return 1 - (1 + s) * Math.exp(-s);
}

/**
 * Evaluates dimensionless total acceleration x = g_tot / a_0 for mu_2D (VCG)
 * by solving (x + e) * mu_2D(x + e) - e * mu_2D(e) = y via 60-iteration bisection.
 */
export function evalMu2dDimensionless(y: number, e: number): number {
  if (!Number.isFinite(y) || y <= 0) return 0;
  const safeE = Number.isFinite(e) && e > 0 ? e : 0;
  const eTerm = safeE > 0 ? safeE * mu2dFunc(safeE) : 0;

  let lo = 0;
  // Since mu_2D(z) <= 1, x >= y always; upper bound grows dynamically
  let hi = Math.max(1, y + Math.sqrt(y) + 1);
  let guard = 0;
  while ((hi + safeE) * mu2dFunc(hi + safeE) - eTerm < y && guard < 80) {
    hi *= 2;
    guard++;
  }

  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    const val = (mid + safeE) * mu2dFunc(mid + safeE) - eTerm;
    if (val < y) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Computes predicted rotation velocity (km/s) for McGaugh / RAR (MLS) at radius r (kpc).
 */
export function evalMlsVelocity(
  rKpc: number,
  gBarSi: number,
  a0Units1e10: number,
  log10Efe: number
): number {
  if (rKpc <= 0 || gBarSi <= 0) return 0;
  const a0Si = Math.max(0.1, a0Units1e10) * 1e-10;
  const gExtSi = efeSliderToGExt(log10Efe);
  const y = gBarSi / a0Si;
  const e = gExtSi / a0Si;
  const x = evalMlsDimensionless(y, e);
  const vSq = Math.max(0, (x * a0Si * rKpc) / ACCEL_CONV);
  return Math.sqrt(vSq);
}

/**
 * Computes predicted rotation velocity (km/s) for mu_2D (VCG) at radius r (kpc).
 */
export function evalMu2dVelocity(
  rKpc: number,
  gBarSi: number,
  a0Units1e10: number,
  log10Efe: number
): number {
  if (rKpc <= 0 || gBarSi <= 0) return 0;
  const a0Si = Math.max(0.1, a0Units1e10) * 1e-10;
  const gExtSi = efeSliderToGExt(log10Efe);
  const y = gBarSi / a0Si;
  const e = gExtSi / a0Si;
  const x = evalMu2dDimensionless(y, e);
  const vSq = Math.max(0, (x * a0Si * rKpc) / ACCEL_CONV);
  return Math.sqrt(vSq);
}

/**
 * Evaluates total acceleration g_tot (m/s^2) on the RAR plane for theoretical curves.
 */
export function evalTheoreticalRar(
  gBarSi: number,
  model: 'mls' | 'mu2d',
  a0Units1e10: number,
  log10Efe: number
): number {
  if (gBarSi <= 0) return 0;
  const a0Si = Math.max(0.1, a0Units1e10) * 1e-10;
  const gExtSi = efeSliderToGExt(log10Efe);
  const y = gBarSi / a0Si;
  const e = gExtSi / a0Si;
  const x = model === 'mls' ? evalMlsDimensionless(y, e) : evalMu2dDimensionless(y, e);
  return x * a0Si;
}
