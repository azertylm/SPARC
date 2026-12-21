/** Exact gravitational constant in kpc * (km/s)^2 / M_sun */
export const G_KPC_KMS2_MSUN = 4.30091e-6;

/** Exact conversion factor: 1 (km/s)^2 / kpc = 3.240779e-14 m/s^2 */
export const ACCEL_CONV = 3.240779e-14;

/** Hubble constant H_0 in km/s/Mpc (Planck 2018) */
export const H0 = 67.4;

/** Dimensionless Hubble parameter h = H_0 / 100 */
export const HUBBLE_H = 0.674;

/** Critical density of the Universe rho_crit = 277.5366 * h^2 M_sun / kpc^3 */
export const RHO_CRIT = 277.5366 * HUBBLE_H * HUBBLE_H;

/** Reference MOND acceleration scale (1.20e-10 m/s^2) used for EFE scaling */
export const A0_REF_SI = 1.2e-10;

/** Frozen V41 acceleration scales in units of 1e-10 m/s^2 */
export const A0_MU2D_V41 = 0.77;
export const A0_MLS_DEFAULT = 1.2;

/** Nominal 3.6 um mass-to-light ratios (Lelli et al. 2016 / SPARC standard) */
export const NOMINAL_UPSILON_DISK = 0.5;
export const NOMINAL_UPSILON_BULGE = 0.7;

/** DC14 MaGICC calibrated domain in X = log10(M_star / M_200) */
export const DC14_X_MIN = -4.1;
export const DC14_X_MAX = -1.3;

/** Dutton & Macciò (2014) log10(c_200) intrinsic scatter in dex */
export const DM14_SCATTER_DEX = 0.11;
