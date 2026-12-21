import { ACCEL_CONV, NOMINAL_UPSILON_BULGE, NOMINAL_UPSILON_DISK } from './constants';
import type { ObservationParams, ScaledObservations, ScaledPoint, SparcGalaxy } from '../types/sparc';

/**
 * Applies real-time distance, inclination, and stellar M/L transformations
 * to a galaxy's nominal SPARC radial profile.
 */
export function computeScaledObservations(
  galaxy: SparcGalaxy,
  obs: ObservationParams
): ScaledObservations {
  const safeD0 = Math.max(0.01, galaxy.distanceMpc);
  const safeD = Math.max(0.01, obs.distanceMpc);
  const sD = safeD / safeD0;
  const sqrtSD = Math.sqrt(sD);

  const clampedI0 = Math.min(89.5, Math.max(5, galaxy.inclinationDeg));
  const clampedI = Math.min(89.5, Math.max(5, obs.inclinationDeg));
  const sinI0 = Math.sin((clampedI0 * Math.PI) / 180);
  const sinI = Math.sin((clampedI * Math.PI) / 180);
  const sI = sinI0 / Math.max(1e-4, sinI);

  const upsD = Math.max(0, obs.upsilonDisk);
  const upsB = galaxy.hasBulge ? Math.max(0, obs.upsilonBulge) : 0;

  const points: ScaledPoint[] = galaxy.points.map((pt) => {
    const r = Math.max(1e-4, pt.rad * sD);
    const vObs = Math.max(0, pt.vObs * sI);
    const errV = Math.max(0.5, pt.errV * sI);
    const vGas = pt.vGas * sqrtSD;
    const vDisk = pt.vDisk * sqrtSD;
    const vBul = galaxy.hasBulge ? pt.vBul * sqrtSD : 0;

    const vBarSq =
      vGas * Math.abs(vGas) +
      upsD * vDisk * Math.abs(vDisk) +
      upsB * vBul * Math.abs(vBul);
    const vBarSqPos = Math.max(0, vBarSq);
    const vBar = Math.sqrt(vBarSqPos);

    const gBar = (vBarSqPos / r) * ACCEL_CONV;
    const gObs = ((vObs * vObs) / r) * ACCEL_CONV;

    return {
      r,
      vObs,
      errV,
      vGas,
      vDisk,
      vBul,
      vBarSq,
      vBar,
      gBar,
      gObs,
      log10GBar: gBar > 0 ? Math.log10(gBar) : null,
      log10GObs: gObs > 0 ? Math.log10(gObs) : null,
    };
  });

  const fBul = galaxy.hasBulge ? Math.min(0.95, Math.max(0, galaxy.nominalBulgeMassFraction)) : 0;
  const fDisk = 1 - fBul;
  const stellarScale =
    fDisk * (upsD / NOMINAL_UPSILON_DISK) +
    (galaxy.hasBulge ? fBul * (upsB / NOMINAL_UPSILON_BULGE) : 0);
  const mStar = Math.max(1e5, galaxy.nominalStellarMassMsun * Math.max(0.05, stellarScale) * sD * sD);

  let inclinationWarning: 'face-on' | 'edge-on' | null = null;
  if (obs.inclinationDeg < 30) {
    inclinationWarning = 'face-on';
  } else if (obs.inclinationDeg >= 80) {
    inclinationWarning = 'edge-on';
  }

  return {
    points,
    sD,
    sI,
    mStar,
    rDiskScaled: Math.max(0.1, galaxy.scaleLengthKpc * sD),
    inclinationWarning,
  };
}
