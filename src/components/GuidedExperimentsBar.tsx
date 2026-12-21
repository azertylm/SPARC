import { FlaskConical, X } from 'lucide-react';
import { GUIDED_EXPERIMENTS } from '../data/guidedExperiments';
import type { AppMode, GuidedExperiment } from '../types/sparc';

interface GuidedExperimentsBarProps {
  activeExperimentId: string | null;
  appMode: AppMode;
  onRunExperiment: (exp: GuidedExperiment) => void;
  onClearExperiment: () => void;
}

export function GuidedExperimentsBar({
  activeExperimentId,
  appMode,
  onRunExperiment,
  onClearExperiment,
}: GuidedExperimentsBarProps) {
  const activeExp = GUIDED_EXPERIMENTS.find((e) => e.id === activeExperimentId) ?? null;

  return (
    <section
      aria-label="4 expériences guidées en un clic"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] p-3.5 sm:p-4"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <FlaskConical className="w-4 h-4 text-blue-700 dark:text-cyan-400 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            4 Expériences Guidées (1 clic)
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
          Applique un scénario physique et ouvre l’onglet correspondant
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {GUIDED_EXPERIMENTS.map((exp, index) => {
          const isActive = exp.id === activeExperimentId;
          return (
            <button
              key={exp.id}
              type="button"
              onClick={() => onRunExperiment(exp)}
              aria-pressed={isActive}
              className={`min-h-[48px] text-left px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-cyan-400 ${
                isActive
                  ? 'bg-blue-700 dark:bg-cyan-400 text-white dark:text-slate-950 border-blue-700 dark:border-cyan-400'
                  : 'bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-cyan-500/60 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              <span
                className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                  isActive ? 'text-blue-100 dark:text-slate-900' : 'text-blue-700 dark:text-cyan-400'
                }`}
              >
                0{index + 1}.
              </span>
              <span className="leading-snug">{exp.shortTitle}</span>
            </button>
          );
        })}
      </div>

      {activeExp && (
        <div
          data-testid="guided-experiment-explanation"
          className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
        >
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold text-blue-700 dark:text-cyan-400">
              Scénario actif : {activeExp.shortTitle}
            </p>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {appMode === 'public' ? activeExp.explanationPublic : activeExp.explanationResearcher}
            </p>
          </div>
          <button
            type="button"
            onClick={onClearExperiment}
            aria-label="Fermer l’explication du scénario"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
}
