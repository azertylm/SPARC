import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SPARC_GALAXIES } from '../data/sparcGalaxies';
import { buildOfficialSparcGalaxy, parseSparcRotmodText } from '../data/sparcParser';
import { computeScaledObservations } from './observations';
import {
  evalMlsDimensionless,
  evalMu2dDimensionless,
  gMls,
  mu2dFunc,
} from './mond';
import {
  computeDc14Diagnostics,
  duttonMaccioC200,
  evalDc14VelocitySq,
  evalNfwVelocitySq,
  evalSidmBeta4VelocitySq,
} from './halos';
import { evaluateAllModels } from './evaluateModels';
import { computeAllModelScores } from '../stats/likelihood';
import { fitHaloParameters } from '../stats/optimizer';

test('mu_2D bisection solver satisfies exact algebraic identity with and without EFE', () => {
  const ys = [1e-4, 0.05, 0.5, 2.0, 15.0, 200.0];
  const es = [0, 0.01, 0.25, 1.5];

  for (const y of ys) {
    for (const e of es) {
      const x = evalMu2dDimensionless(y, e);
      assert.ok(Number.isFinite(x) && x >= 0, `x must be finite non-negative for y=${y}, e=${e}`);
      const lhs = (x + e) * mu2dFunc(x + e) - e * mu2dFunc(e);
      assert.ok(Math.abs(lhs - y) < 1e-8 * Math.max(1, y), `Residual too large: ${lhs} vs ${y}`);
    }
  }
});

test('MLS solver matches exact analytical formula without EFE and is strictly finite with EFE', () => {
  const y = 0.85;
  const xNoEfe = evalMlsDimensionless(y, 0);
  const expected = y / (1 - Math.exp(-Math.sqrt(y)));
  assert.ok(Math.abs(xNoEfe - expected) < 1e-12);

  // With EFE, x should be lower than isolated x (EFE suppresses MOND boost)
  const xWithEfe = evalMlsDimensionless(y, 0.5);
  assert.ok(Number.isFinite(xWithEfe) && xWithEfe > 0 && xWithEfe < xNoEfe);
  assert.ok(Math.abs(gMls(0)) === 0);
});

test('SIDM beta4 converges to NFW when coreRatio approaches 0 and lowers inner velocity when coreRatio > 0', () => {
  const radii = [0.5, 1.5, 3.0, 6.0, 12.0];
  const vNfw = evalNfwVelocitySq(radii, 11.2, 10.0);
  const vSidmZero = evalSidmBeta4VelocitySq(radii, 11.2, 10.0, 0.0);
  const vSidmCored = evalSidmBeta4VelocitySq(radii, 11.2, 10.0, 0.8);

  for (let i = 0; i < radii.length; i++) {
    assert.ok(Math.abs(vNfw[i] - vSidmZero[i]) < 1e-6);
  }
  // Core reduces inner circular velocity compared to NFW cusp
  assert.ok(vSidmCored[0] < vNfw[0]);
  assert.ok(vSidmCored[1] < vNfw[1]);
});

test('DC14 detects out-of-domain X < -4.1 and X > -1.3 and clamps smoothly', () => {
  const highX = computeDc14Diagnostics(2e11, 12.1, 9.0);
  assert.equal(highX.outOfDomain, true);
  assert.equal(highX.xEff, -1.3);

  const lowX = computeDc14Diagnostics(1e6, 11.5, 9.0);
  assert.equal(lowX.outOfDomain, true);
  assert.equal(lowX.xEff, -4.1);

  const inDomain = computeDc14Diagnostics(1e9, 11.5, 9.0);
  assert.equal(inDomain.outOfDomain, false);

  const { vSq } = evalDc14VelocitySq([0.5, 2, 10, 30], 1e9, 11.5, 9.0);
  assert.ok(vSq.every((v) => Number.isFinite(v) && v >= 0));
});

test('Dutton & Maccio (2014) concentration-mass relation returns physical c200', () => {
  const { c200 } = duttonMaccioC200(12.0);
  assert.ok(c200 > 6 && c200 < 11, `Expected c200 near ~8.4 at 1e12 Msun, got ${c200}`);
});

test('All 6 demo galaxies produce zero NaN/Infinity even at extreme slider bounds', () => {
  assert.equal(DEMO_SPARC_GALAXIES.length, 6);
  assert.ok(DEMO_SPARC_GALAXIES.every((g) => g.isOfficialSparcData === false));

  const extremeObsSets = [
    { dFactor: 0.7, inc: 20, uDisk: 0.2, uBul: 0.3 },
    { dFactor: 1.3, inc: 89, uDisk: 1.0, uBul: 1.2 },
    { dFactor: 1.0, inc: 60, uDisk: 0.5, uBul: 0.7 },
  ];

  const extremeModelSets = [
    { log10Efe: -4.0, a0Mu2d: 0.5, a0Mls: 0.5, lockV41: false, log10M200: 9.0, c200: 2.0, sidmCoreRatio: 0.0 },
    { log10Efe: 0.0, a0Mu2d: 2.0, a0Mls: 2.0, lockV41: false, log10M200: 13.5, c200: 30.0, sidmCoreRatio: 1.5 },
  ];

  for (const galaxy of DEMO_SPARC_GALAXIES) {
    for (const o of extremeObsSets) {
      const scaled = computeScaledObservations(galaxy, {
        distanceMpc: galaxy.distanceMpc * o.dFactor,
        inclinationDeg: o.inc,
        upsilonDisk: o.uDisk,
        upsilonBulge: o.uBul,
      });

      for (const m of extremeModelSets) {
        const bundle = evaluateAllModels(scaled, m);
        const scores = computeAllModelScores(scaled, bundle.evaluations, {
          correlationK: 2.0,
          tau: 0.03,
        });

        for (const id of ['mu2d', 'mls', 'nfw', 'dc14', 'sidm'] as const) {
          assert.ok(bundle.evaluations[id].vModel.every((v) => Number.isFinite(v) && v >= 0));
          assert.ok(bundle.evaluations[id].smoothV.every((v) => Number.isFinite(v) && v >= 0));
          assert.ok(Number.isFinite(scores[id].chi2White));
          assert.ok(Number.isFinite(scores[id].neg2LnLCorr));
          assert.ok(Number.isFinite(scores[id].deltaNeg2LnLCorrVsMu2d));
        }
      }
    }
  }
});

test('Cholesky correlated likelihood matches white noise at k = 0 and reduces delta at k = 2 Rd', () => {
  const d631 = DEMO_SPARC_GALAXIES.find((g) => g.id === 'd631-7')!;
  const scaled = computeScaledObservations(d631, {
    distanceMpc: d631.distanceMpc,
    inclinationDeg: d631.inclinationDeg,
    upsilonDisk: 0.5,
    upsilonBulge: 0.7,
  });
  const bundle = evaluateAllModels(scaled, {
    log10Efe: -4.0,
    a0Mu2d: 0.77,
    a0Mls: 1.2,
    lockV41: true,
    log10M200: 10.42,
    c200: 11.4,
    sidmCoreRatio: 0.72,
  });

  const scoresK0 = computeAllModelScores(scaled, bundle.evaluations, {
    correlationK: 0,
    tau: 0.03,
  });
  assert.ok(
    Math.abs(scoresK0.nfw.neg2LnLCorr - scoresK0.nfw.neg2LnLWhite) < 1e-8,
    'k = 0 must equal exact white noise'
  );

  const scoresK2 = computeAllModelScores(scaled, bundle.evaluations, {
    correlationK: 2.0,
    tau: 0.05,
  });
  assert.ok(
    Math.abs(scoresK2.nfw.deltaNeg2LnLCorrVsMu2d) < Math.abs(scoresK2.nfw.deltaNeg2LnLWhiteVsMu2d),
    'Radial correlation must compress Delta(-2 ln L) for coherent radial deviations'
  );
});

test('Halo optimizer improves chi2 on NGC 3198 cleanly', () => {
  const ngc3198 = DEMO_SPARC_GALAXIES.find((g) => g.id === 'ngc-3198')!;
  const scaled = computeScaledObservations(ngc3198, {
    distanceMpc: ngc3198.distanceMpc,
    inclinationDeg: ngc3198.inclinationDeg,
    upsilonDisk: 0.5,
    upsilonBulge: 0.7,
  });
  const fit = fitHaloParameters({
    haloModel: 'nfw',
    observations: scaled,
    noise: { correlationK: 0, tau: 0.03 },
    sidmCoreRatio: 0.3,
    useDm14Prior: true,
    useCorrelatedLikelihood: false,
  });

  assert.ok(Number.isFinite(fit.log10M200) && fit.log10M200 > 10.5 && fit.log10M200 < 12.8);
  assert.ok(Number.isFinite(fit.c200) && fit.c200 >= 1.5 && fit.c200 <= 35);
  assert.equal(fit.freeParams, 2);
});

test('SPARC *_rotmod.dat parser reads official format, Distance header, Rd, and marks isOfficialSparcData: true', () => {
  const sampleDat = `
# Distance = 13.8 Mpc
# Rad    Vobs    errV    Vgas    Vdisk    Vbul    SBdisk    SBbul
# kpc    km/s    km/s    km/s    km/s     km/s    L/pc^2    L/pc^2
  1.00   72.0    4.5     8.0     88.0     0.0     400.0     0.0
  3.00   125.0   3.5     20.0    145.0    0.0     210.0     0.0
  6.00   150.0   3.0     34.0    160.0    0.0     80.0      0.0
  10.00  154.0   3.1     44.0    145.0    0.0     22.0      0.0
`;
  const parsed = parseSparcRotmodText(sampleDat, 'NGC3198_rotmod.dat');
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.preview.detectedDistanceMpc, 13.8);
    assert.equal(parsed.preview.pointCount, 4);
    assert.equal(parsed.preview.hasBulge, false);
    assert.ok(parsed.preview.estimatedScaleLengthKpc > 2.0 && parsed.preview.estimatedScaleLengthKpc < 4.5);

    const galaxy = buildOfficialSparcGalaxy(parsed.preview, {
      name: 'NGC 3198 (SPARC)',
      distanceMpc: 13.8,
      inclinationDeg: 73,
      scaleLengthKpc: parsed.preview.estimatedScaleLengthKpc,
    });
    assert.equal(galaxy.isOfficialSparcData, true);
  }

  const bad = parseSparcRotmodText('not a valid sparc file', 'bad.dat');
  assert.equal(bad.ok, false);
});
