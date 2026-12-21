import { useState } from 'react';
import { Lock, RotateCcw, Sparkles, Unlock } from 'lucide-react';
import {
  duttonMaccioC200,
  duttonMaccioSigmaOffset,
  indicativeSidmCrossSection,
} from '../physics/halos';
import type {
  AppMode,
  ControlTab,
  Dc14Diagnostics,
  HaloModelId,
  ModelId,
  ModelParams,
  ModelScore,
  NoiseParams,
  ObservationParams,
  ScaledObservations,
  SparcGalaxy,
  ThemeMode,
} from '../types/sparc';
import {
  formatFr,
  formatSignedFr,
  getModelStroke,
  MODEL_META,
  MODEL_ORDER,
} from '../utils/modelMeta';

interface ControlPanelProps {
  galaxy: SparcGalaxy;
  activeTab: ControlTab;
  onChangeTab: (tab: ControlTab) => void;
  obsParams: ObservationParams;
  onChangeObs: (next: Partial<ObservationParams>) => void;
  modelParams: ModelParams;
  onChangeModel: (next: Partial<ModelParams>) => void;
  noiseParams: NoiseParams;
  onChangeNoise: (next: Partial<NoiseParams>) => void;
  observations: ScaledObservations;
  dc14Diagnostics: Dc14Diagnostics;
  scores: Record<ModelId, ModelScore>;
  activeModels: Record<ModelId, boolean>;
  onFitHalo: (target: HaloModelId, useDm14Prior: boolean) => { log10M200: number; c200: number; freeParams: number };
  onResetNominal: () => void;
  appMode: AppMode;
  theme: ThemeMode;
}

export function ControlPanel({
  galaxy,
  activeTab,
  onChangeTab,
  obsParams,
  onChangeObs,
  modelParams,
  onChangeModel,
  noiseParams,
  onChangeNoise,
  observations,
  dc14Diagnostics,
  scores,
  activeModels,
  onFitHalo,
  onResetNominal,
  appMode,
  theme,
}: ControlPanelProps) {
  const [fitTarget, setFitTarget] = useState<HaloModelId>('dc14');
  const [useDm14Prior, setUseDm14Prior] = useState(true);
  const [lastFitNote, setLastFitNote] = useState<string | null>(null);

  const minDist = Number((galaxy.distanceMpc * 0.7).toFixed(2));
  const maxDist = Number((galaxy.distanceMpc * 1.3).toFixed(2));
  const distPct = ((obsParams.distanceMpc / Math.max(0.01, galaxy.distanceMpc) - 1) * 100);

  const dm14 = duttonMaccioC200(modelParams.log10M200);
  const sigmaOffset = duttonMaccioSigmaOffset(modelParams.log10M200, modelParams.c200);

  const handleRunFit = () => {
    const res = onFitHalo(fitTarget, useDm14Prior);
    const label = MODEL_META[fitTarget].shortLabel;
    setLastFitNote(
      `${label} ajusté : log₁₀(M₂₀₀) = ${formatFr(res.log10M200, 2)}, c₂₀₀ = ${formatFr(res.c200, 2)} (${res.freeParams} param. libres vs 0 pour MOND gelé).`
    );
  };

  return (
    <aside
      aria-label="Panneau de contrôle et scores statistiques"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] flex flex-col overflow-hidden"
    >
      {/* 3 Sub-tabs */}
      <div
        role="tablist"
        aria-label="Catégories de paramètres"
        className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60"
      >
        {(
          [
            { id: 'observations', label: 'Observations' },
            { id: 'models', label: 'Modèles & Halos' },
            { id: 'scores', label: 'Bruit & Scores' },
          ] as const
        ).map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChangeTab(tab.id)}
              className={`min-h-[48px] px-2 py-2.5 text-xs sm:text-[13px] font-semibold border-b-2 transition-colors text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-700 dark:focus-visible:ring-cyan-400 ${
                selected
                  ? 'border-blue-700 dark:border-cyan-400 text-blue-700 dark:text-cyan-300 bg-white dark:bg-[#0F1623]'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-4 space-y-5 flex-1">
        {/* TAB 1: OBSERVATIONS */}
        {activeTab === 'observations' && (
          <div className="space-y-4">
            {/* Distance D */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="slider-distance"
                  className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Distance D (±30 %)
                </label>
                <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-blue-700 dark:text-cyan-400">
                  {formatFr(obsParams.distanceMpc, 2)} Mpc ({formatSignedFr(distPct, 0)} %)
                </span>
              </div>
              <input
                id="slider-distance"
                type="range"
                min={minDist}
                max={maxDist}
                step={Math.max(0.05, Number(((maxDist - minDist) / 120).toFixed(3)))}
                value={obsParams.distanceMpc}
                onChange={(e) => onChangeObs({ distanceMpc: Number(e.target.value) })}
                className="sparc-slider"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {appMode === 'public'
                  ? 'Changer la distance agrandit la galaxie et ajuste la vitesse attendue des étoiles et du gaz.'
                  : `Facteur s_D = ${formatFr(observations.sD, 3)} → R ∝ s_D, V_bar ∝ √s_D, M★ ∝ s_D².`}
              </p>
            </div>

            {/* Inclination i */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="slider-inclination"
                  className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Inclinaison i (20° – 89°)
                </label>
                <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-blue-700 dark:text-cyan-400">
                  {formatFr(obsParams.inclinationDeg, 1)}°
                </span>
              </div>
              <input
                id="slider-inclination"
                type="range"
                min={20}
                max={89}
                step={0.5}
                value={obsParams.inclinationDeg}
                onChange={(e) => onChangeObs({ inclinationDeg: Number(e.target.value) })}
                className="sparc-slider"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {appMode === 'public'
                  ? 'Angle de vue du disque : proche de 20° (de face), la moindre erreur amplifie fortement V_obs.'
                  : `s_i = sin(i₀)/sin(i) = ${formatFr(observations.sI, 3)} (nominale i₀ = ${formatFr(galaxy.inclinationDeg, 0)}°).`}
              </p>
            </div>

            {/* M/L Disk */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="slider-upsilon-disk"
                  className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  M/L Disque Υ_d (3,6 μm)
                </label>
                <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-blue-700 dark:text-cyan-400">
                  {formatFr(obsParams.upsilonDisk, 2)} M☉/L☉
                </span>
              </div>
              <input
                id="slider-upsilon-disk"
                type="range"
                min={0.2}
                max={1.0}
                step={0.01}
                value={obsParams.upsilonDisk}
                onChange={(e) => onChangeObs({ upsilonDisk: Number(e.target.value) })}
                className="sparc-slider"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {appMode === 'public'
                  ? 'Poids moyen des étoiles du disque (valeur de référence SPARC : 0,50).'
                  : 'Rapport masse/luminosité du disque (référence Lelli et al. 2016 : Υ_d = 0,50 ± 0,12).'}
              </p>
            </div>

            {/* M/L Bulge */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="slider-upsilon-bulge"
                  className={`text-xs sm:text-sm font-medium ${
                    galaxy.hasBulge
                      ? 'text-slate-800 dark:text-slate-200'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  M/L Bulbe Υ_b (3,6 μm)
                </label>
                <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400">
                  {galaxy.hasBulge ? `${formatFr(obsParams.upsilonBulge, 2)} M☉/L☉` : 'Sans bulbe'}
                </span>
              </div>
              <input
                id="slider-upsilon-bulge"
                type="range"
                min={0.3}
                max={1.2}
                step={0.01}
                disabled={!galaxy.hasBulge}
                value={obsParams.upsilonBulge}
                onChange={(e) => onChangeObs({ upsilonBulge: Number(e.target.value) })}
                className="sparc-slider"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {galaxy.hasBulge
                  ? 'Contrôle le poids du bulbe stellaire central (valeur nominale SPARC : 0,70).'
                  : `${galaxy.name} ne possède pas de composante bulbe séparée dans ce profil.`}
              </p>
            </div>

            {appMode === 'researcher' && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-mono-tabular text-slate-600 dark:text-slate-400 space-y-1">
                <div>M★ estimée = {observations.mStar.toExponential(2).replace('.', ',')} M☉</div>
                <div>V_bar² = V_gas|V_gas| + Υ_d V_disk|V_disk| + Υ_b V_bul|V_bul|</div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MODELS & HALOS */}
        {activeTab === 'models' && (
          <div className="space-y-4">
            {/* MOND Section */}
            <div className="space-y-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Paramètres MOND (0 paramètre de halo)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onChangeModel({
                      lockV41: !modelParams.lockV41,
                      ...(!modelParams.lockV41 ? { a0Mu2d: 0.77, a0Mls: 1.2 } : {}),
                    })
                  }
                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {modelParams.lockV41 ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{modelParams.lockV41 ? 'Gel V41 actif' : 'a₀ libre'}</span>
                </button>
              </div>

              {/* EFE */}
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="slider-efe"
                    className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Champ externe EFE log₁₀(g_ext / 1,2×10⁻¹⁰)
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-blue-700 dark:text-cyan-400">
                    {modelParams.log10Efe <= -3.99 ? 'Isolée' : formatFr(modelParams.log10Efe, 2)}
                  </span>
                </div>
                <input
                  id="slider-efe"
                  type="range"
                  min={-4.0}
                  max={0.0}
                  step={0.05}
                  value={modelParams.log10Efe}
                  onChange={(e) => onChangeModel({ log10Efe: Number(e.target.value) })}
                  className="sparc-slider"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Isolée (-4,0)', value: -4.0 },
                    { label: 'Médiane SPARC (-1,5)', value: -1.5 },
                    { label: 'Fort (-0,65)', value: -0.65 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => onChangeModel({ log10Efe: p.value })}
                      className="min-h-[32px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:border-blue-600 dark:hover:border-cyan-400"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* a0 for mu2D */}
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="slider-a0-mu2d"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    a₀ (μ₂D VCG) [×10⁻¹⁰ m/s²]
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-blue-700 dark:text-cyan-400">
                    {formatFr(modelParams.a0Mu2d, 2)}
                  </span>
                </div>
                <input
                  id="slider-a0-mu2d"
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.01}
                  disabled={modelParams.lockV41}
                  value={modelParams.a0Mu2d}
                  onChange={(e) => onChangeModel({ a0Mu2d: Number(e.target.value) })}
                  className="sparc-slider"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '0,77 (gel V41)', val: 0.77 },
                    { label: '0,89', val: 0.89 },
                    { label: '1,20', val: 1.2 },
                  ].map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() =>
                        onChangeModel({
                          a0Mu2d: s.val,
                          lockV41: s.val === 0.77 && modelParams.a0Mls === 1.2,
                        })
                      }
                      className="min-h-[32px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:border-blue-600 dark:hover:border-cyan-400"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* a0 for MLS */}
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="slider-a0-mls"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    a₀ (McGaugh / RAR) [×10⁻¹⁰ m/s²]
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatFr(modelParams.a0Mls, 2)}
                  </span>
                </div>
                <input
                  id="slider-a0-mls"
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.01}
                  disabled={modelParams.lockV41}
                  value={modelParams.a0Mls}
                  onChange={(e) => onChangeModel({ a0Mls: Number(e.target.value) })}
                  className="sparc-slider"
                />
              </div>
            </div>

            {/* Dark Matter Halo Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Halos de Matière Noire (NFW, DC14, SIDM)
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeModel({ c200: Number(dm14.c200.toFixed(2)) })}
                  className="min-h-[34px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  c₂₀₀ = ΛCDM ({formatFr(dm14.c200, 1)})
                </button>
              </div>

              {/* log10(M200) */}
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="slider-logm200"
                    className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Masse du halo log₁₀(M₂₀₀ / M☉)
                  </label>
                  <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-blue-700 dark:text-cyan-400">
                    {formatFr(modelParams.log10M200, 2)}
                  </span>
                </div>
                <input
                  id="slider-logm200"
                  type="range"
                  min={9.0}
                  max={13.5}
                  step={0.02}
                  value={modelParams.log10M200}
                  onChange={(e) => onChangeModel({ log10M200: Number(e.target.value) })}
                  className="sparc-slider"
                />
              </div>

              {/* c200 + Dutton & Maccio 2014 meter */}
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="slider-c200"
                    className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Concentration c₂₀₀
                  </label>
                  <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-blue-700 dark:text-cyan-400">
                    {formatFr(modelParams.c200, 2)}
                  </span>
                </div>
                <input
                  id="slider-c200"
                  type="range"
                  min={2.0}
                  max={30.0}
                  step={0.1}
                  value={modelParams.c200}
                  onChange={(e) => onChangeModel({ c200: Number(e.target.value) })}
                  className="sparc-slider"
                />
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono-tabular">
                  <span className="text-slate-500 dark:text-slate-400">
                    ΛCDM (Dutton & Macciò 2014) : c = {formatFr(dm14.c200, 2)}
                  </span>
                  <span
                    className={`font-semibold ${
                      Math.abs(sigmaOffset) > 2
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    Écart : {formatSignedFr(sigmaOffset, 2)} σ
                  </span>
                </div>
              </div>

              {/* SIDM core ratio */}
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="slider-sidm-core"
                    className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Cœur SIDM r_c / r_s
                  </label>
                  <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-violet-700 dark:text-violet-400">
                    {formatFr(modelParams.sidmCoreRatio, 2)}
                  </span>
                </div>
                <input
                  id="slider-sidm-core"
                  type="range"
                  min={0.0}
                  max={1.5}
                  step={0.02}
                  value={modelParams.sidmCoreRatio}
                  onChange={(e) => onChangeModel({ sidmCoreRatio: Number(e.target.value) })}
                  className="sparc-slider"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Section efficace indicative σ/m :{' '}
                  <span className="font-mono-tabular text-slate-700 dark:text-slate-300">
                    {indicativeSidmCrossSection(modelParams.sidmCoreRatio)}
                  </span>
                </p>
                {appMode === 'researcher' && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Profil paramétrique continu beta4 (Yang 2024) pour fluidité 60 fps ; le solveur isotherme complet avec contraction baryonique (Ren et al. 2019) est dans le dépôt vcg-theory.
                  </p>
                )}
              </div>

              {/* DC14 live diagnostics in Researcher mode */}
              {appMode === 'researcher' && (
                <div className="p-2.5 rounded-md bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px] font-mono-tabular text-slate-600 dark:text-slate-400 space-y-0.5">
                  <div>
                    DC14 : X = log₁₀(M★/M₂₀₀) ={' '}
                    <strong
                      className={
                        dc14Diagnostics.outOfDomain
                          ? 'text-orange-700 dark:text-orange-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }
                    >
                      {formatFr(dc14Diagnostics.xValue, 2)}
                    </strong>{' '}
                    {dc14Diagnostics.outOfDomain ? '(hors [-4,1 ; -1,3])' : '(calibré)'}
                  </div>
                  <div>
                    α = {formatFr(dc14Diagnostics.alpha, 2)} · β = {formatFr(dc14Diagnostics.beta, 2)} · γ ={' '}
                    {formatFr(dc14Diagnostics.gamma, 2)} · c_DC14 = {formatFr(dc14Diagnostics.cDc14, 2)}
                  </div>
                </div>
              )}

              {/* Auto-fit Halo Optimizer */}
              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="select-fit-halo" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Cible d’ajustement :
                  </label>
                  <select
                    id="select-fit-halo"
                    value={fitTarget}
                    onChange={(e) => setFitTarget(e.target.value as HaloModelId)}
                    className="min-h-[38px] px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100"
                  >
                    <option value="nfw">Halo NFW (2 param.)</option>
                    <option value="dc14">Halo DC14 (2 param.)</option>
                    <option value="sidm">Halo SIDM β4 (2+1 param.)</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer min-h-[32px]">
                  <input
                    type="checkbox"
                    checked={useDm14Prior}
                    onChange={(e) => setUseDm14Prior(e.target.checked)}
                    className="w-4 h-4 accent-blue-700 dark:accent-cyan-400 rounded"
                  />
                  <span>Inclure le prior ΛCDM Dutton & Macciò (0,11 dex)</span>
                </label>

                <button
                  type="button"
                  onClick={handleRunFit}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-cyan-400 dark:hover:bg-cyan-300 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold transition-colors"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Ajuster automatiquement le halo (M₂₀₀, c₂₀₀)</span>
                </button>

                {lastFitNote && (
                  <p
                    data-testid="autofit-status"
                    className="text-[11px] font-mono-tabular text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 rounded-md px-2.5 py-1.5"
                  >
                    {lastFitNote}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: NOISE & SCORES */}
        {activeTab === 'scores' && (
          <div className="space-y-4">
            {/* Correlation Length k */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="slider-corr-k"
                  className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Corrélation radiale k (en R_d)
                </label>
                <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-blue-700 dark:text-cyan-400">
                  {noiseParams.correlationK <= 0.01
                    ? '0 (bruit blanc)'
                    : `${formatFr(noiseParams.correlationK, 2)} R_d (${formatFr(
                        noiseParams.correlationK * observations.rDiskScaled,
                        2
                      )} kpc)`}
                </span>
              </div>
              <input
                id="slider-corr-k"
                type="range"
                min={0}
                max={2.0}
                step={0.1}
                value={noiseParams.correlationK}
                onChange={(e) => onChangeNoise({ correlationK: Number(e.target.value) })}
                className="sparc-slider"
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '0 (bruit blanc)', k: 0 },
                  { label: '1 R_d', k: 1.0 },
                  { label: '2 R_d (défaut)', k: 2.0 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onChangeNoise({ correlationK: opt.k })}
                    className={`min-h-[34px] px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
                      Math.abs(noiseParams.correlationK - opt.k) < 0.05
                        ? 'border-blue-700 dark:border-cyan-400 text-blue-700 dark:text-cyan-300 bg-blue-50 dark:bg-cyan-950/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Systematic amplitude tau */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="slider-tau"
                  className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Amplitude corrélée τ
                </label>
                <span className="font-mono-tabular text-xs font-semibold text-blue-700 dark:text-cyan-400">
                  {formatFr(noiseParams.tau, 3)} ({formatFr(noiseParams.tau * 100, 1)} % de V_obs)
                </span>
              </div>
              <input
                id="slider-tau"
                type="range"
                min={0.0}
                max={0.08}
                step={0.005}
                value={noiseParams.tau}
                onChange={(e) => onChangeNoise({ tau: Number(e.target.value) })}
                className="sparc-slider"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {appMode === 'public'
                  ? 'Le bruit corrélé tient compte du fait que deux points proches sur une même galaxie partagent les mêmes biais instrumentaux.'
                  : 'C_ij = errV_i² δ_ij + (τ V_i)(τ V_j) exp(−|R_i − R_j| / (k R_d)), résolu exactement par Cholesky.'}
              </p>
            </div>

            {/* Live Comparison Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
                    <th className="py-2 px-2 font-semibold">Modèle</th>
                    <th className="py-2 px-1.5 font-semibold text-right">k_p</th>
                    <th className="py-2 px-1.5 font-semibold text-right">χ²/N</th>
                    <th className="py-2 px-1.5 font-semibold text-right">Δ blanc</th>
                    <th className="py-2 px-2 font-semibold text-right">Δ corrélé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono-tabular">
                  {MODEL_ORDER.map((id) => {
                    const sc = scores[id];
                    const isVisible = activeModels[id];
                    const stroke = getModelStroke(id, theme);
                    return (
                      <tr
                        key={id}
                        className={`${
                          isVisible
                            ? 'bg-white dark:bg-[#0F1623]'
                            : 'bg-slate-50/50 dark:bg-slate-900/30 opacity-60'
                        }`}
                      >
                        <td className="py-2 px-2 font-sans font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                            style={{ backgroundColor: stroke }}
                          />
                          {MODEL_META[id].shortLabel}
                        </td>
                        <td className="py-2 px-1.5 text-right text-slate-500 dark:text-slate-400">
                          {sc.freeParams}
                        </td>
                        <td className="py-2 px-1.5 text-right text-slate-800 dark:text-slate-200">
                          {formatFr(sc.chi2RedWhite, 2)}
                        </td>
                        <td className="py-2 px-1.5 text-right text-slate-700 dark:text-slate-300">
                          {id === 'mu2d' ? '0,0' : formatSignedFr(sc.deltaNeg2LnLWhiteVsMu2d, 1)}
                        </td>
                        <td className="py-2 px-2 text-right font-semibold text-blue-700 dark:text-cyan-400">
                          {id === 'mu2d' ? '0,0' : formatSignedFr(sc.deltaNeg2LnLCorrVsMu2d, 1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 leading-snug">
              <p>
                <strong>Lecture :</strong> Δ = (−2 ln L_modèle) − (−2 ln L_μ₂D). Une valeur négative indique un meilleur ajustement brut que μ₂D (sans pénalité de complexité k_p).
              </p>
              <p className="font-mono-tabular">
                DC14 X = {formatFr(dc14Diagnostics.xValue, 2)}{' '}
                {dc14Diagnostics.outOfDomain
                  ? '— Hors domaine MaGICC [-4,1 ; -1,3]'
                  : '— Dans le domaine calibré [-4,1 ; -1,3]'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Reset Button */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
        <button
          type="button"
          onClick={() => {
            setLastFitNote(null);
            onResetNominal();
          }}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-medium transition-colors"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>Réinitialiser aux valeurs nominales / Gel V41</span>
        </button>
      </div>
    </aside>
  );
}
