import type { GuidedExperiment } from '../types/sparc';

export const GUIDED_EXPERIMENTS: GuidedExperiment[] = [
  {
    id: 'edge-on-f571-8',
    shortTitle: 'L’effet tranche sur F571-8',
    galaxyId: 'f571-8',
    targetTab: 'observations',
    targetView: 'rotation',
    activeModels: { mu2d: true, mls: true, nfw: false, dc14: true, sidm: true },
    observationOverrides: {
      inclinationDeg: 85,
      upsilonDisk: 0.5,
      upsilonBulge: 0.7,
    },
    modelOverrides: {
      log10Efe: -4.0,
      log10M200: 11.45,
      c200: 11.2,
      sidmCoreRatio: 0.45,
    },
    noiseOverrides: {
      correlationK: 2.0,
      tau: 0.03,
    },
    explanationPublic:
      'F571-8 est observée presque exactement par la tranche (85°), ce qui rend la mesure de vitesse sensible aux effets d’épaisseur du disque. Déplacez le curseur d’inclinaison ou de distance pour observer l’impact immédiat sur l’accord entre MOND et les halos à cœur (DC14, SIDM). Dans l’audit V44, cette seule galaxie concentrait un quart de l’écart total en faveur de DC14.',
    explanationResearcher:
      'F571-8 (i₀ = 85°, alerte vue par la tranche active) présente un fort biais potentiel d’épaisseur optique/projection le long de la ligne de visée. Dans la Note V44, elle portait à elle seule Δ(-2 ln Z) = -81,0 sur l’écart global de DC14. Comparez la sensibilité aux paramètres baryoniques (D, i, Υ_d) face aux 2 paramètres libres du halo.',
  },
  {
    id: 'efe-ngc-5371',
    shortTitle: 'Le champ externe sauve-t-il NGC 5371 ?',
    galaxyId: 'ngc-5371',
    targetTab: 'models',
    targetView: 'rotation',
    activeModels: { mu2d: true, mls: true, nfw: false, dc14: true, sidm: false },
    observationOverrides: {
      inclinationDeg: 53,
      upsilonDisk: 0.5,
      upsilonBulge: 0.7,
    },
    modelOverrides: {
      log10Efe: -1.0,
      log10M200: 12.1,
      c200: 9.2,
      sidmCoreRatio: 0.2,
    },
    noiseOverrides: {
      correlationK: 2.0,
      tau: 0.03,
    },
    explanationPublic:
      'La vitesse de NGC 5371 culmine à ~242 km/s puis redescend vers ~213 km/s à grand rayon. En activant un champ gravitationnel externe fort (EFE), les courbes MOND (McGaugh et μ2D) s’infléchissent vers le bas en périphérie pour suivre cette baisse. Notez simultanément que le halo DC14 sort de son domaine de calibration (voyant orange X > -1,3).',
    explanationResearcher:
      'Un EFE fort (log₁₀(g_ext/1,2×10⁻¹⁰) = -1,00) abaisse l’asymptote externe de MLS et μ2D (+3,2 en Note V44 sur NGC 5371), reproduisant la décroissance de ~242 vers ~213 km/s. Simultanément, la forte masse stellaire pousse X = log₁₀(M★/M₂₀₀) > -1,3, déclenchant le garde-fou hors domaine MaGICC de DC14.',
  },
  {
    id: 'cusp-core-d631-7',
    shortTitle: 'Le mur Cusp-Core sur D631-7',
    galaxyId: 'd631-7',
    targetTab: 'models',
    targetView: 'rotation',
    activeModels: { mu2d: true, mls: true, nfw: true, dc14: true, sidm: true },
    observationOverrides: {
      inclinationDeg: 50,
      upsilonDisk: 0.5,
      upsilonBulge: 0.7,
    },
    modelOverrides: {
      log10Efe: -4.0,
      log10M200: 10.42,
      c200: 11.4,
      sidmCoreRatio: 0.72,
    },
    noiseOverrides: {
      correlationK: 2.0,
      tau: 0.03,
    },
    explanationPublic:
      'Sur la galaxie naine D631-7, le halo standard NFW (courbe ambre) monte beaucoup trop vite près du centre : c’est le célèbre problème « cusp-core ». Pour suivre les points observés, la matière noire doit creuser un cœur central (DC14 par rétroaction stellaire, ou SIDM par auto-interaction), tandis que MOND prédit naturellement cette pente douce.',
    explanationResearcher:
      'Diagnostic cusp-core sur D631-7 (dominée par le gaz HI) : à concentration ΛCDM nominale (Dutton & Macciò 2014), NFW surestime nettement V(r) pour r < 3 kpc. DC14 (γ abaissé par rétroaction, -55,4 en Note V44) et SIDM beta4 (r_c/r_s = 0,72) résorbent l’excès central en ajoutant des degrés de liberté de cœur.',
  },
  {
    id: 'correlated-noise-factor',
    shortTitle: 'Pourquoi le bruit corrélé divise l’écart par 3',
    galaxyId: 'd631-7',
    targetTab: 'scores',
    targetView: 'rotation',
    activeModels: { mu2d: true, mls: true, nfw: true, dc14: true, sidm: false },
    observationOverrides: {
      inclinationDeg: 50,
      upsilonDisk: 0.5,
      upsilonBulge: 0.7,
    },
    modelOverrides: {
      log10Efe: -4.0,
      log10M200: 10.42,
      c200: 11.4,
      sidmCoreRatio: 0.72,
    },
    noiseOverrides: {
      correlationK: 2.0,
      tau: 0.03,
    },
    explanationPublic:
      'Les points voisins d’une même courbe de rotation ne sont pas indépendants : une erreur d’inclinaison ou de résolution décale toute une zone ensemble. En passant la longueur de corrélation de 0 (bruit blanc) à 2 R_d (bruit corrélé), regardez dans le tableau comment l’écart Δ(-2 ln L) chute fortement parce que les points redondants ne sont plus sur-comptés.',
    explanationResearcher:
      'En bruit blanc (k = 0), les N points radiaux sont traités comme indépendants, gonflant artificiellement Δ(-2 ln L) sur les résidus cohérents. Avec la matrice de covariance exacte C_ij = errV_i² δ_ij + τ² V_i V_j exp(-|R_i - R_j| / (k R_d)) à k = 2 R_d et τ = 0,03 (résolue par Cholesky), l’écart effectif est fortement compressé.',
  },
];
