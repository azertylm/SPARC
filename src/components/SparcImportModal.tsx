import { useRef, useState } from 'react';
import { CheckCircle2, FileText, Upload, X } from 'lucide-react';
import {
  buildOfficialSparcGalaxy,
  parseSparcRotmodText,
  type ParsedSparcPreview,
} from '../data/sparcParser';
import type { SparcGalaxy } from '../types/sparc';
import { formatFr } from '../utils/modelMeta';

interface SparcImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportGalaxy: (galaxy: SparcGalaxy) => void;
}

export function SparcImportModal({ open, onClose, onImportGalaxy }: SparcImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState('');
  const [filename, setFilename] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedSparcPreview | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Editable metadata after parse
  const [galaxyName, setGalaxyName] = useState('');
  const [distanceMpc, setDistanceMpc] = useState('15.0');
  const [inclinationDeg, setInclinationDeg] = useState('60');
  const [scaleLengthKpc, setScaleLengthKpc] = useState('2.5');

  if (!open) return null;

  const runParse = (text: string, nameHint: string) => {
    setRawText(text);
    setFilename(nameHint);
    const res = parseSparcRotmodText(text, nameHint || 'SPARC_rotmod.dat');
    if (res.ok) {
      setError(null);
      setPreview(res.preview);
      setGalaxyName(res.preview.suggestedName);
      setDistanceMpc(
        res.preview.detectedDistanceMpc ? String(res.preview.detectedDistanceMpc) : '15.0'
      );
      setInclinationDeg('60');
      setScaleLengthKpc(String(res.preview.estimatedScaleLengthKpc));
    } else {
      setPreview(null);
      setError(res.error);
    }
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      runParse(content, file.name);
    };
    reader.onerror = () => {
      setError('Erreur de lecture du fichier local.');
    };
    reader.readAsText(file);
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) {
      setError('Importez ou collez d’abord un fichier SPARC *_rotmod.dat valide.');
      return;
    }
    const dVal = Number(distanceMpc.replace(',', '.'));
    const iVal = Number(inclinationDeg.replace(',', '.'));
    const rdVal = Number(scaleLengthKpc.replace(',', '.'));

    if (!Number.isFinite(dVal) || dVal <= 0) {
      setError('Veuillez saisir une distance strictement positive (en Mpc).');
      return;
    }
    if (!Number.isFinite(iVal) || iVal < 15 || iVal > 89) {
      setError('Veuillez saisir une inclinaison comprise entre 15° et 89°.');
      return;
    }
    if (!Number.isFinite(rdVal) || rdVal <= 0) {
      setError('Veuillez saisir une longueur d’échelle R_d positive (en kpc).');
      return;
    }

    const galaxy = buildOfficialSparcGalaxy(preview, {
      name: galaxyName,
      distanceMpc: dVal,
      inclinationDeg: iVal,
      scaleLengthKpc: rdVal,
    });
    onImportGalaxy(galaxy);
    // Reset local state before closing
    setRawText('');
    setFilename('');
    setPreview(null);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1623] shadow-xl">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 id="import-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Importer un fichier officiel SPARC (*_rotmod.dat)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Traitement 100 % local dans votre navigateur — aucun envoi réseau.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d’import SPARC"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-4 sm:p-5 space-y-4">
          {/* Drag & Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFile(file);
            }}
            className={`rounded-lg border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-blue-600 dark:border-cyan-400 bg-blue-50/70 dark:bg-cyan-950/30'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50'
            }`}
          >
            <Upload className="w-6 h-6 mx-auto text-blue-700 dark:text-cyan-400 mb-2" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Glissez-déposez un fichier <code className="font-mono-tabular">*_rotmod.dat</code> ici
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              8 colonnes SPARC : Rad · Vobs · errV · Vgas · Vdisk · Vbul · SBdisk · SBbul
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".dat,.txt"
              aria-hidden="true"
              tabIndex={-1}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
              className="sr-only"
              id="sparc-file-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <FileText className="w-4 h-4" />
              <span>Choisir un fichier .dat</span>
            </button>
            {filename && (
              <p className="mt-2 text-xs font-mono-tabular text-slate-600 dark:text-slate-400">
                Fichier sélectionné : {filename}
              </p>
            )}
          </div>

          {/* Paste fallback */}
          <div className="space-y-1.5">
            <label htmlFor="sparc-paste-area" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Ou coller directement le contenu texte d’un fichier SPARC :
            </label>
            <textarea
              id="sparc-paste-area"
              rows={4}
              value={rawText}
              onChange={(e) => runParse(e.target.value, filename || 'SPARC_Colle_rotmod.dat')}
              placeholder={'# Distance = 13.8 Mpc\n# Rad  Vobs  errV  Vgas  Vdisk  Vbul  SBdisk  SBbul\n  1.0  72.0  4.5   8.0   88.0   0.0   390.0   0.0'}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-cyan-400"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-md px-3 py-2"
            >
              {error}
            </p>
          )}

          {preview && (
            <div className="space-y-3 rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {preview.pointCount} points radiaux détectés (R_max = {formatFr(preview.maxRadiusKpc, 1)} kpc,
                  V_max = {formatFr(preview.maxVelocityKms, 0)} km/s,{' '}
                  {preview.hasBulge ? 'bulbe détecté' : 'sans bulbe'})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="import-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nom de la galaxie
                  </label>
                  <input
                    id="import-name"
                    type="text"
                    value={galaxyName}
                    onChange={(e) => setGalaxyName(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="import-dist" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Distance D₀ [Mpc] {preview.detectedDistanceMpc ? '(détectée)' : '(à vérifier)'}
                  </label>
                  <input
                    id="import-dist"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={distanceMpc}
                    onChange={(e) => setDistanceMpc(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-tabular text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="import-inc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Inclinaison nominale i₀ [°]
                  </label>
                  <input
                    id="import-inc"
                    type="number"
                    step="1"
                    min="15"
                    max="89"
                    value={inclinationDeg}
                    onChange={(e) => setInclinationDeg(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-tabular text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="import-rd" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Longueur d’échelle R_d [kpc] (auto)
                  </label>
                  <input
                    id="import-rd"
                    type="number"
                    step="0.05"
                    min="0.2"
                    value={scaleLengthKpc}
                    onChange={(e) => setScaleLengthKpc(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-tabular text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!preview}
              className="min-h-[48px] px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-cyan-400 dark:hover:bg-cyan-300 disabled:opacity-45 disabled:cursor-not-allowed text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            >
              Charger cette galaxie SPARC
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
