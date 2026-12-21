import { G_KPC_KMS2_MSUN, NOMINAL_UPSILON_BULGE, NOMINAL_UPSILON_DISK } from '../physics/constants';
import type { SparcDataPoint, SparcGalaxy } from '../types/sparc';

export interface ParsedSparcPreview {
  suggestedName: string;
  detectedDistanceMpc: number | null;
  estimatedScaleLengthKpc: number;
  hasBulge: boolean;
  pointCount: number;
  maxRadiusKpc: number;
  maxVelocityKms: number;
  points: SparcDataPoint[];
}

export interface ParseResult {
  ok: true;
  preview: ParsedSparcPreview;
}

export interface ParseError {
  ok: false;
  error: string;
}

/**
 * Estimates the exponential disk scale length R_d (kpc) via log-linear fit on SBdisk(R):
 * ln(SBdisk) = a - R / R_d. Falls back to 2.5 kpc if insufficient positive SBdisk data.
 */
export function estimateScaleLengthFromSB(points: SparcDataPoint[]): number {
  const valid = points.filter(
    (p) => typeof p.sbDisk === 'number' && Number.isFinite(p.sbDisk) && p.sbDisk > 0.5 && p.rad > 0
  );
  if (valid.length < 3) return 2.5;

  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  const n = valid.length;

  for (const pt of valid) {
    const x = pt.rad;
    const y = Math.log(pt.sbDisk!);
    sumX += x;
    sumY += y;
    sumXX += x * x;
    sumXY += x * y;
  }

  const denom = n * sumXX - sumX * sumX;
  if (Math.abs(denom) < 1e-10) return 2.5;

  const slope = (n * sumXY - sumX * sumY) / denom;
  if (!Number.isFinite(slope) || slope >= -0.02) {
    return 2.5;
  }

  const rd = -1 / slope;
  if (!Number.isFinite(rd) || rd < 0.2 || rd > 30) {
    return 2.5;
  }
  return Number(rd.toFixed(2));
}

/**
 * Estimates nominal stellar mass M_star0 (in M_sun at Upsilon_d = 0.5, Upsilon_b = 0.7)
 * from the integrated surface brightness or peak baryonic disk/bulge velocity.
 */
function estimateStellarMass(points: SparcDataPoint[], hasBulge: boolean): {
  mStar0: number;
  bulgeFraction: number;
} {
  // Method 1: Integrate 2*pi*R*SB(R) dR if SBdisk is available (L_sun / pc^2 -> 1e6 L_sun / kpc^2)
  const sbPts = points.filter((p) => typeof p.sbDisk === 'number' && p.sbDisk >= 0);
  if (sbPts.length >= 3) {
    let lDisk = 0;
    let lBul = 0;
    for (let i = 0; i < sbPts.length; i++) {
      const rPrev = i === 0 ? 0 : sbPts[i - 1].rad;
      const rCurr = sbPts[i].rad;
      const dr = Math.max(0, rCurr - rPrev);
      const rMid = 0.5 * (rPrev + rCurr);
      const sbD = sbPts[i].sbDisk ?? 0;
      const sbB = sbPts[i].sbBul ?? 0;
      lDisk += 2 * Math.PI * rMid * dr * sbD * 1e6;
      lBul += 2 * Math.PI * rMid * dr * sbB * 1e6;
    }
    const mDisk = lDisk * NOMINAL_UPSILON_DISK;
    const mBul = hasBulge ? lBul * NOMINAL_UPSILON_BULGE : 0;
    const total = mDisk + mBul;
    if (total > 1e6) {
      return {
        mStar0: total,
        bulgeFraction: hasBulge ? Math.min(0.8, mBul / total) : 0,
      };
    }
  }

  // Method 2: Virial estimate from peak V_disk and V_bul
  let maxDiskTerm = 0;
  let maxBulTerm = 0;
  for (const pt of points) {
    const dTerm = (NOMINAL_UPSILON_DISK * pt.vDisk * pt.vDisk * pt.rad) / G_KPC_KMS2_MSUN;
    const bTerm = (NOMINAL_UPSILON_BULGE * pt.vBul * pt.vBul * pt.rad) / G_KPC_KMS2_MSUN;
    if (dTerm > maxDiskTerm) maxDiskTerm = dTerm;
    if (bTerm > maxBulTerm) maxBulTerm = bTerm;
  }
  const total = Math.max(5e7, maxDiskTerm + (hasBulge ? maxBulTerm : 0));
  return {
    mStar0: total,
    bulgeFraction: hasBulge ? Math.min(0.8, maxBulTerm / total) : 0,
  };
}

/**
 * Parses an official SPARC *_rotmod.dat text file.
 * Format:
 * # Distance = 13.8 Mpc
 * # Rad  Vobs  errV  Vgas  Vdisk  Vbul  SBdisk  SBbul
 */
export function parseSparcRotmodText(
  rawText: string,
  filename = 'SPARC_Import_rotmod.dat'
): ParseResult | ParseError {
  if (!rawText || !rawText.trim()) {
    return { ok: false, error: 'Le fichier est vide.' };
  }

  const lines = rawText.split(/\r?\n/);
  let detectedDistanceMpc: number | null = null;
  const points: SparcDataPoint[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#')) {
      const distMatch = line.match(/Distance\s*=\s*([0-9]+(?:[.,][0-9]+)?)\s*Mpc/i);
      if (distMatch) {
        const parsedDist = Number(distMatch[1].replace(',', '.'));
        if (Number.isFinite(parsedDist) && parsedDist > 0) {
          detectedDistanceMpc = parsedDist;
        }
      }
      continue;
    }

    const cols = line.split(/\s+/).map((token) => Number(token.replace(',', '.')));
    if (cols.length < 6 || cols.slice(0, 6).some((v) => !Number.isFinite(v))) {
      continue;
    }

    const [rad, vObs, errV, vGas, vDisk, vBul] = cols;
    if (rad <= 0 || vObs < 0) continue;

    const sbDisk = cols.length >= 7 && Number.isFinite(cols[6]) ? cols[6] : undefined;
    const sbBul = cols.length >= 8 && Number.isFinite(cols[7]) ? cols[7] : undefined;

    points.push({
      rad,
      vObs,
      errV: Math.max(0.5, Math.abs(errV)),
      vGas,
      vDisk,
      vBul,
      sbDisk,
      sbBul,
    });
  }

  if (points.length < 3) {
    return {
      ok: false,
      error:
        'Impossible de lire au moins 3 points valides. Format attendu : 8 colonnes SPARC (Rad Vobs errV Vgas Vdisk Vbul SBdisk SBbul).',
    };
  }

  points.sort((a, b) => a.rad - b.rad);

  const hasBulge = points.some((p) => Math.abs(p.vBul) > 1e-3);
  const estimatedScaleLengthKpc = estimateScaleLengthFromSB(points);
  const cleanName = filename
    .replace(/_rotmod\.dat$/i, '')
    .replace(/\.dat$/i, '')
    .replace(/\.txt$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  return {
    ok: true,
    preview: {
      suggestedName: cleanName || 'Galaxie SPARC importée',
      detectedDistanceMpc,
      estimatedScaleLengthKpc,
      hasBulge,
      pointCount: points.length,
      maxRadiusKpc: points[points.length - 1].rad,
      maxVelocityKms: Math.max(...points.map((p) => p.vObs)),
      points,
    },
  };
}

/**
 * Finalizes an imported SPARC preview into a full SparcGalaxy entry with isOfficialSparcData: true.
 */
export function buildOfficialSparcGalaxy(
  preview: ParsedSparcPreview,
  options: {
    name: string;
    distanceMpc: number;
    inclinationDeg: number;
    scaleLengthKpc: number;
  }
): SparcGalaxy {
  const { mStar0, bulgeFraction } = estimateStellarMass(preview.points, preview.hasBulge);
  const vMax = Math.max(30, preview.maxVelocityKms);
  // Rough initial halo mass guess from vMax^3 scaling
  const approxLogM200 = Math.min(13.2, Math.max(9.8, 11.5 + 3 * Math.log10(vMax / 150)));
  const id = `sparc-import-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    id,
    name: options.name.trim() || preview.suggestedName,
    subtitle: `Import officiel *_rotmod.dat (${preview.pointCount} points radiaux)`,
    isOfficialSparcData: true,
    distanceMpc: Math.max(0.1, options.distanceMpc),
    inclinationDeg: Math.min(89, Math.max(15, options.inclinationDeg)),
    scaleLengthKpc: Math.max(0.2, options.scaleLengthKpc),
    hasBulge: preview.hasBulge,
    nominalStellarMassMsun: mStar0,
    nominalBulgeMassFraction: bulgeFraction,
    defaultHalo: {
      log10M200: Number(approxLogM200.toFixed(2)),
      c200: 8.5,
      sidmCoreRatio: 0.35,
    },
    contextPublic: `Fichier SPARC importé localement (${preview.pointCount} mesures jusqu'à ${preview.maxRadiusKpc.toFixed(1)} kpc). Vous pouvez ajuster la distance, l'inclinaison et comparer directement les modèles MOND et Matière Noire.`,
    contextResearcher: `Profil officiel SPARC (*_rotmod.dat) importé côté client : N = ${preview.pointCount}, R_max = ${preview.maxRadiusKpc.toFixed(2)} kpc, D_0 = ${options.distanceMpc.toFixed(2)} Mpc, i_0 = ${options.inclinationDeg.toFixed(1)}°, R_d = ${options.scaleLengthKpc.toFixed(2)} kpc, bulbe = ${preview.hasBulge ? 'oui' : 'non'}.`,
    points: preview.points,
  };
}
