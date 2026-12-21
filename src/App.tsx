import { useEffect, useMemo, useState } from 'react';
import { Activity, ScatterChart } from 'lucide-react';
import { DEMO_SPARC_GALAXIES } from './data/sparcGalaxies';
import {
  A0_MLS_DEFAULT,
  A0_MU2D_V41,
  NOMINAL_UPSILON_BULGE,
  NOMINAL_UPSILON_DISK,
} from './physics/constants';
import { computeScaledObservations } from './physics/observations';
import { evaluateAllModels } from './physics/evaluateModels';
import { computeAllModelScores } from './stats/likelihood';
import { fitHaloParameters } from './stats/optimizer';
import { HeaderBar } from './components/HeaderBar';
import { ProvenanceBanner } from './components/ProvenanceBanner';
import { RotationCurveChart } from './components/RotationCurveChart';
import { RarChart } from './components/RarChart';
import { ControlPanel } from './components/ControlPanel';
import { GuidedExperimentsBar } from './components/GuidedExperimentsBar';
import { SparcImportModal } from './components/SparcImportModal';
import { Footer } from './components/Footer';
import type {
  AppMode,
  ChartViewMode,
  ControlTab,
  GuidedExperiment,
  HaloModelId,
  ModelId,
  ModelParams,
  NoiseParams,
  ObservationParams,
  SparcGalaxy,
  ThemeMode,
} from './types/sparc';

const THEME_STORAGE_KEY = 'sparc-lab-theme';

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'jour' || saved === 'nuit') return saved;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'nuit';
    }
  } catch {
    // ignore storage restriction
  }
  return 'jour';
}

function buildNominalObs(galaxy: SparcGalaxy): ObservationParams {
  return {
    distanceMpc: galaxy.distanceMpc,
    inclinationDeg: galaxy.inclinationDeg,
    upsilonDisk: NOMINAL_UPSILON_DISK,
    upsilonBulge: NOMINAL_UPSILON_BULGE,
  };
}

function buildNominalModels(galaxy: SparcGalaxy): ModelParams {
  return {
    log10Efe: -4.0,
    a0Mu2d: A0_MU2D_V41,
    a0Mls: A0_MLS_DEFAULT,
    lockV41: true,
    log10M200: galaxy.defaultHalo.log10M200,
    c200: galaxy.defaultHalo.c200,
    sidmCoreRatio: galaxy.defaultHalo.sidmCoreRatio,
  };
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [appMode, setAppMode] = useState<AppMode>('public');
  const [galaxies, setGalaxies] = useState<SparcGalaxy[]>(DEMO_SPARC_GALAXIES);
  const [selectedGalaxyId, setSelectedGalaxyId] = useState<string>('ngc-3198');

  const selectedGalaxy = useMemo(
    () => galaxies.find((g) => g.id === selectedGalaxyId) ?? galaxies[0],
    [galaxies, selectedGalaxyId]
  );

  const [obsParams, setObsParams] = useState<ObservationParams>(() =>
    buildNominalObs(selectedGalaxy)
  );
  const [modelParams, setModelParams] = useState<ModelParams>(() =>
    buildNominalModels(selectedGalaxy)
  );
  const [noiseParams, setNoiseParams] = useState<NoiseParams>({
    correlationK: 2.0,
    tau: 0.03,
  });

  const [chartView, setChartView] = useState<ChartViewMode>('rotation');
  const [controlTab, setControlTab] = useState<ControlTab>('observations');
  const [activeModels, setActiveModels] = useState<Record<ModelId, boolean>>({
    mu2d: true,
    mls: true,
    nfw: true,
    dc14: true,
    sidm: false,
  });
  const [activeExperimentId, setActiveExperimentId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  // Sync theme class on <html> and persist in localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'nuit') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage restriction
    }
  }, [theme]);

  const handleSelectGalaxy = (id: string) => {
    const target = galaxies.find((g) => g.id === id);
    if (!target) return;
    setSelectedGalaxyId(id);
    setObsParams(buildNominalObs(target));
    setModelParams(buildNominalModels(target));
    setActiveExperimentId(null);
  };

  const handleImportGalaxy = (newGalaxy: SparcGalaxy) => {
    setGalaxies((prev) => [newGalaxy, ...prev]);
    setSelectedGalaxyId(newGalaxy.id);
    setObsParams(buildNominalObs(newGalaxy));
    setModelParams(buildNominalModels(newGalaxy));
    setActiveExperimentId(null);
  };

  const handleResetNominal = () => {
    setObsParams(buildNominalObs(selectedGalaxy));
    setModelParams(buildNominalModels(selectedGalaxy));
    setNoiseParams({ correlationK: 2.0, tau: 0.03 });
    setActiveExperimentId(null);
  };

  const handleRunExperiment = (exp: GuidedExperiment) => {
    const target = galaxies.find((g) => g.id === exp.galaxyId);
    if (!target) return;
    setSelectedGalaxyId(target.id);
    setObsParams({
      ...buildNominalObs(target),
      ...(exp.observationOverrides ?? {}),
    });
    setModelParams({
      ...buildNominalModels(target),
      ...(exp.modelOverrides ?? {}),
    });
    if (exp.noiseOverrides) {
      setNoiseParams((prev) => ({ ...prev, ...exp.noiseOverrides }));
    }
    setActiveModels(exp.activeModels);
    setControlTab(exp.targetTab);
    setChartView(exp.targetView);
    setActiveExperimentId(exp.id);
  };

  const observations = useMemo(
    () => computeScaledObservations(selectedGalaxy, obsParams),
    [selectedGalaxy, obsParams]
  );

  const { evaluations, dc14Diagnostics } = useMemo(
    () => evaluateAllModels(observations, modelParams),
    [observations, modelParams]
  );

  const scores = useMemo(
    () => computeAllModelScores(observations, evaluations, noiseParams),
    [observations, evaluations, noiseParams]
  );

  const handleFitHalo = (target: HaloModelId, useDm14Prior: boolean) => {
    const result = fitHaloParameters({
      haloModel: target,
      observations,
      noise: noiseParams,
      sidmCoreRatio: modelParams.sidmCoreRatio,
      useDm14Prior,
      useCorrelatedLikelihood: noiseParams.correlationK > 0.01,
    });
    setModelParams((prev) => ({
      ...prev,
      log10M200: result.log10M200,
      c200: result.c200,
    }));
    setActiveModels((prev) => ({ ...prev, [target]: true }));
    return result;
  };

  const handleToggleModel = (id: ModelId) => {
    setActiveModels((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#080C14] text-slate-900 dark:text-slate-100">
      <HeaderBar
        galaxies={galaxies}
        selectedGalaxyId={selectedGalaxy.id}
        onSelectGalaxy={handleSelectGalaxy}
        onOpenImport={() => setImportOpen(true)}
        appMode={appMode}
        onChangeAppMode={setAppMode}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'nuit' ? 'jour' : 'nuit'))}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-3 space-y-3">
        <ProvenanceBanner
          galaxy={selectedGalaxy}
          observations={observations}
          dc14Diagnostics={dc14Diagnostics}
          dc14Active={activeModels.dc14}
          appMode={appMode}
          onOpenImport={() => setImportOpen(true)}
        />

        {/* Primary Workspace: Chart Left + 3-Tab Controls Right */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_415px] gap-3.5 items-start">
          {/* Visualization Stage */}
          <section
            aria-label="Graphiques interactifs de la galaxie"
            className="min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] p-3 sm:p-3.5 space-y-2.5"
          >
            {/* Chart View Switcher (Rotation Curve vs RAR Plane) */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div
                role="tablist"
                aria-label="Vue graphique"
                className="grid grid-cols-2 sm:inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full sm:w-auto gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartView === 'rotation'}
                  onClick={() => setChartView('rotation')}
                  className={`min-w-0 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    chartView === 'rotation'
                      ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-cyan-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Activity className="w-4 h-4 shrink-0" />
                  <span className="sm:hidden">Courbe V(r)</span>
                  <span className="hidden sm:inline">Courbe V(r) & Résidus</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartView === 'rar'}
                  onClick={() => setChartView('rar')}
                  className={`min-w-0 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    chartView === 'rar'
                      ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-cyan-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <ScatterChart className="w-4 h-4 shrink-0" />
                  <span className="sm:hidden">Plan RAR</span>
                  <span className="hidden sm:inline">Plan RAR (g_obs / g_bar)</span>
                </button>
              </div>

              <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 hidden sm:inline">
                {chartView === 'rotation'
                  ? 'Échelle linéaire R [kpc] · V [km/s]'
                  : 'Échelle logarithmique [m/s²]'}
              </span>
            </div>

            {chartView === 'rotation' ? (
              <RotationCurveChart
                galaxy={selectedGalaxy}
                observations={observations}
                evaluations={evaluations}
                activeModels={activeModels}
                onToggleModel={handleToggleModel}
                upsilonDisk={obsParams.upsilonDisk}
                upsilonBulge={obsParams.upsilonBulge}
                theme={theme}
                appMode={appMode}
              />
            ) : (
              <RarChart
                galaxy={selectedGalaxy}
                observations={observations}
                modelParams={modelParams}
                theme={theme}
                appMode={appMode}
              />
            )}
          </section>

          {/* Right Control & Statistics Panel */}
          <ControlPanel
            galaxy={selectedGalaxy}
            activeTab={controlTab}
            onChangeTab={setControlTab}
            obsParams={obsParams}
            onChangeObs={(next) => setObsParams((prev) => ({ ...prev, ...next }))}
            modelParams={modelParams}
            onChangeModel={(next) => setModelParams((prev) => ({ ...prev, ...next }))}
            noiseParams={noiseParams}
            onChangeNoise={(next) => setNoiseParams((prev) => ({ ...prev, ...next }))}
            observations={observations}
            dc14Diagnostics={dc14Diagnostics}
            scores={scores}
            activeModels={activeModels}
            onFitHalo={handleFitHalo}
            onResetNominal={handleResetNominal}
            appMode={appMode}
            theme={theme}
          />
        </div>

        {/* 4 Guided Experiments Bar */}
        <GuidedExperimentsBar
          activeExperimentId={activeExperimentId}
          appMode={appMode}
          onRunExperiment={handleRunExperiment}
          onClearExperiment={() => setActiveExperimentId(null)}
        />
      </main>

      <Footer />

      <SparcImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImportGalaxy={handleImportGalaxy}
      />
    </div>
  );
}
