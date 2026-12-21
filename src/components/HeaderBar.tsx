import { Moon, Sun, Upload } from 'lucide-react';
import type { AppMode, SparcGalaxy, ThemeMode } from '../types/sparc';

interface HeaderBarProps {
  galaxies: SparcGalaxy[];
  selectedGalaxyId: string;
  onSelectGalaxy: (id: string) => void;
  onOpenImport: () => void;
  appMode: AppMode;
  onChangeAppMode: (mode: AppMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function HeaderBar({
  galaxies,
  selectedGalaxyId,
  onSelectGalaxy,
  onOpenImport,
  appMode,
  onChangeAppMode,
  theme,
  onToggleTheme,
}: HeaderBarProps) {
  return (
    <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D131F]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Zone 1: Brand + Theme button on mobile */}
        <div className="flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
              SPARC Lab
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Simulateur de courbes de rotation · Matière Noire vs MOND
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'nuit' ? 'Passer au thème Jour' : 'Passer au thème Nuit'}
            className="lg:hidden inline-flex items-center justify-center gap-1.5 min-h-[48px] min-w-[48px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            {theme === 'nuit' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'nuit' ? 'Jour' : 'Nuit'}</span>
          </button>
        </div>

        {/* Zone 2: Galaxy Selector + Import button */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0 lg:flex-1 lg:max-w-xl">
          <div className="flex-1 min-w-0">
            <label htmlFor="sparc-galaxy-select" className="sr-only">
              Sélectionner une galaxie
            </label>
            <select
              id="sparc-galaxy-select"
              value={selectedGalaxyId}
              onChange={(e) => onSelectGalaxy(e.target.value)}
              className="w-full min-h-[48px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-cyan-400"
            >
              {galaxies.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} — {g.isOfficialSparcData ? 'SPARC officiel' : 'Démo calibrée'} ({g.points.length} pts)
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-cyan-400 dark:hover:bg-cyan-300 text-white dark:text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-700 dark:focus-visible:ring-cyan-400"
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>+ Importer *.dat SPARC</span>
          </button>
        </div>

        {/* Zone 3: Public / Researcher Mode Switch + Desktop Theme Switch */}
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <div
            role="group"
            aria-label="Niveau d’affichage pédagogique"
            className="inline-flex flex-1 sm:flex-initial p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <button
              type="button"
              onClick={() => onChangeAppMode('public')}
              aria-pressed={appMode === 'public'}
              className={`flex-1 sm:flex-initial min-h-[40px] px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                appMode === 'public'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Grand Public
            </button>
            <button
              type="button"
              onClick={() => onChangeAppMode('researcher')}
              aria-pressed={appMode === 'researcher'}
              className={`flex-1 sm:flex-initial min-h-[40px] px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                appMode === 'researcher'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Chercheur
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'nuit' ? 'Passer au thème Jour' : 'Passer au thème Nuit'}
            className="hidden lg:inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {theme === 'nuit' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'nuit' ? 'Jour' : 'Nuit'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
