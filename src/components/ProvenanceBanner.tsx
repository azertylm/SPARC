import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { AppMode, Dc14Diagnostics, ScaledObservations, SparcGalaxy } from '../types/sparc';
import { formatFr } from '../utils/modelMeta';

interface ProvenanceBannerProps {
  galaxy: SparcGalaxy;
  observations: ScaledObservations;
  dc14Diagnostics: Dc14Diagnostics;
  dc14Active: boolean;
  appMode: AppMode;
  onOpenImport: () => void;
}

export function ProvenanceBanner({
  galaxy,
  observations,
  dc14Diagnostics,
  dc14Active,
  appMode,
  onOpenImport,
}: ProvenanceBannerProps) {
  return (
    <section aria-label="Provenance des données et contexte galactique" className="space-y-2.5">
      {/* Data provenance bar */}
      <div
        data-testid="data-provenance-banner"
        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm ${
          galaxy.isOfficialSparcData
            ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
            : 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300/90 dark:border-amber-800/70 text-amber-950 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          {galaxy.isOfficialSparcData ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 sm:mt-0 shrink-0 text-emerald-700 dark:text-emerald-400" />
          ) : (
            <Info className="w-4 h-4 mt-0.5 sm:mt-0 shrink-0 text-amber-700 dark:text-amber-400" />
          )}
          <span className="font-medium leading-snug">
            {galaxy.isOfficialSparcData
              ? 'Données SPARC officielles (Lelli, McGaugh & Schombert 2016)'
              : 'Profil de démonstration calibré — Importez un vrai fichier SPARC *_rotmod.dat ou injectez les tables officielles'}
          </span>
        </div>

        {!galaxy.isOfficialSparcData && (
          <button
            type="button"
            onClick={onOpenImport}
            className="self-start sm:self-center text-xs font-semibold underline underline-offset-2 text-amber-900 dark:text-amber-300 hover:text-amber-700 dark:hover:text-amber-100 whitespace-nowrap shrink-0 py-1"
          >
            Importer un fichier *_rotmod.dat
          </button>
        )}
      </div>

      {/* Galaxy Context + Live Physical Alerts */}
      <div className="px-3.5 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 inline">
              {galaxy.name}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
              {galaxy.subtitle}
            </span>
          </div>
          <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span>D₀ = {formatFr(galaxy.distanceMpc, 1)} Mpc</span>
            <span aria-hidden="true">·</span>
            <span>i₀ = {formatFr(galaxy.inclinationDeg, 0)}°</span>
            <span aria-hidden="true">·</span>
            <span>R_d = {formatFr(observations.rDiskScaled, 2)} kpc</span>
            <span aria-hidden="true">·</span>
            <span>N = {observations.points.length} pts</span>
          </div>
        </div>

        <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {appMode === 'public' ? galaxy.contextPublic : galaxy.contextResearcher}
        </p>

        {/* Automatic Physics Warnings */}
        {(observations.inclinationWarning || (dc14Active && dc14Diagnostics.outOfDomain)) && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row flex-wrap gap-2">
            {observations.inclinationWarning === 'face-on' && (
              <div
                role="status"
                className="flex items-start gap-2 text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 rounded-md px-2.5 py-1.5"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  <strong>Zone de face (i &lt; 30°) :</strong> 1/sin(i) explose les incertitudes sur V_obs.
                </span>
              </div>
            )}

            {observations.inclinationWarning === 'edge-on' && (
              <div
                role="status"
                className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 rounded-md px-2.5 py-1.5"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  <strong>Vue par la tranche (i ≥ 80°) :</strong> biais d’épaisseur optique et de projection le long de la ligne de visée.
                </span>
              </div>
            )}

            {dc14Active && dc14Diagnostics.outOfDomain && (
              <div
                role="status"
                data-testid="dc14-domain-warning"
                className="flex items-start gap-2 text-xs text-orange-900 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/35 border border-orange-200 dark:border-orange-800/70 rounded-md px-2.5 py-1.5"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  <strong>DC14 — X = {formatFr(dc14Diagnostics.xValue, 2)} :</strong> Hors domaine calibré MaGICC [-4,1 ; -1,3] — rabattu aux bornes / NFW.
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
