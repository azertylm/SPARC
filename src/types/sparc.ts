export type ThemeMode = 'jour' | 'nuit';
export type AppMode = 'public' | 'researcher';
export type ChartViewMode = 'rotation' | 'rar';
export type ControlTab = 'observations' | 'models' | 'scores';
export type ModelId = 'mu2d' | 'mls' | 'nfw' | 'dc14' | 'sidm';
export type HaloModelId = 'nfw' | 'dc14' | 'sidm';

export interface SparcDataPoint {
  /** Radius in kpc at nominal distance D0 */
  rad: number;
  /** Observed rotation velocity in km/s at nominal inclination i0 */
  vObs: number;
  /** Velocity uncertainty in km/s at nominal inclination i0 */
  errV: number;
  /** Gas velocity contribution in km/s at D0 (can be negative in inner cavity) */
  vGas: number;
  /** Disk velocity contribution in km/s at D0 (for Upsilon_d = 1.0 in SPARC convention) */
  vDisk: number;
  /** Bulge velocity contribution in km/s at D0 (for Upsilon_b = 1.0 in SPARC convention) */
  vBul: number;
  /** Disk surface brightness in L_sun / pc^2 */
  sbDisk?: number;
  /** Bulge surface brightness in L_sun / pc^2 */
  sbBul?: number;
}

export interface SparcGalaxy {
  id: string;
  name: string;
  subtitle: string;
  /** True ONLY for real imported official SPARC *_rotmod.dat files */
  isOfficialSparcData: boolean;
  /** Nominal distance D0 in Mpc */
  distanceMpc: number;
  /** Nominal inclination i0 in degrees */
  inclinationDeg: number;
  /** Exponential disk scale length Rd in kpc */
  scaleLengthKpc: number;
  /** Whether the galaxy has a non-zero bulge component */
  hasBulge: boolean;
  /** Nominal stellar mass in M_sun at D0, Upsilon_d = 0.5, Upsilon_b = 0.7 */
  nominalStellarMassMsun: number;
  /** Nominal bulge fraction of stellar mass at Upsilon_d = 0.5, Upsilon_b = 0.7 */
  nominalBulgeMassFraction: number;
  /** Default halo parameters (starting values for smooth initial display) */
  defaultHalo: {
    log10M200: number;
    c200: number;
    sidmCoreRatio: number;
  };
  /** Public-friendly contextual summary */
  contextPublic: string;
  /** Researcher-level contextual note (SPARC / Note V44 audit context) */
  contextResearcher: string;
  /** Radial profile data points */
  points: SparcDataPoint[];
}

export interface ObservationParams {
  /** Distance D in Mpc */
  distanceMpc: number;
  /** Inclination i in degrees */
  inclinationDeg: number;
  /** Disk mass-to-light ratio at 3.6 um */
  upsilonDisk: number;
  /** Bulge mass-to-light ratio at 3.6 um */
  upsilonBulge: number;
}

export interface ModelParams {
  /** log10(g_ext / 1.2e-10 m/s^2), from -4.0 (isolated) to 0.0 (strong EFE) */
  log10Efe: number;
  /** Acceleration scale a0 for mu2D in units of 1e-10 m/s^2 (default 0.77 frozen V41) */
  a0Mu2d: number;
  /** Acceleration scale a0 for McGaugh/RAR (MLS) in units of 1e-10 m/s^2 (default 1.20) */
  a0Mls: number;
  /** Lock a0 values to V41 frozen reference */
  lockV41: boolean;
  /** Halo virial mass log10(M200 / M_sun) */
  log10M200: number;
  /** Halo concentration c200 */
  c200: number;
  /** SIDM beta4 core ratio r_c / r_s (0.0 = pure NFW to 1.5 = large thermal core) */
  sidmCoreRatio: number;
}

export interface NoiseParams {
  /** Radial correlation length k in units of R_d (0 = white noise to 2.0) */
  correlationK: number;
  /** Fractional correlated systematic amplitude tau (default 0.03) */
  tau: number;
}

export interface ScaledPoint {
  r: number;
  vObs: number;
  errV: number;
  vGas: number;
  vDisk: number;
  vBul: number;
  vBarSq: number;
  vBar: number;
  gBar: number;
  gObs: number;
  log10GBar: number | null;
  log10GObs: number | null;
}

export interface ScaledObservations {
  points: ScaledPoint[];
  sD: number;
  sI: number;
  mStar: number;
  rDiskScaled: number;
  inclinationWarning: 'face-on' | 'edge-on' | null;
}

export interface Dc14Diagnostics {
  xValue: number;
  xEff: number;
  outOfDomain: boolean;
  alpha: number;
  beta: number;
  gamma: number;
  cDc14: number;
}

export interface ModelEvaluation {
  id: ModelId;
  /** Velocities aligned with observed radii (km/s) */
  vModel: number[];
  /** Smooth curve sampled on a fine radial grid for crisp plotting */
  smoothR: number[];
  smoothV: number[];
  /** Number of free halo parameters (0 for frozen MOND, 2 for NFW/DC14, 3 for SIDM) */
  freeParams: number;
}

export interface ModelScore {
  id: ModelId;
  freeParams: number;
  chi2White: number;
  chi2RedWhite: number;
  neg2LnLWhite: number;
  chi2Corr: number;
  neg2LnLCorr: number;
  deltaNeg2LnLWhiteVsMu2d: number;
  deltaNeg2LnLCorrVsMu2d: number;
}

export interface GuidedExperiment {
  id: string;
  shortTitle: string;
  galaxyId: string;
  targetTab: ControlTab;
  targetView: ChartViewMode;
  activeModels: Record<ModelId, boolean>;
  observationOverrides?: Partial<ObservationParams>;
  modelOverrides?: Partial<ModelParams>;
  noiseOverrides?: Partial<NoiseParams>;
  explanationPublic: string;
  explanationResearcher: string;
}
