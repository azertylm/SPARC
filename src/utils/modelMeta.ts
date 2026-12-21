import type { ModelId, ThemeMode } from '../types/sparc';

export interface ModelVisualMeta {
  id: ModelId;
  label: string;
  shortLabel: string;
  category: 'MOND' | 'Matière Noire';
  strokeLight: string;
  strokeDark: string;
  dashArray?: string;
  formulaResearcher: string;
}

export const MODEL_ORDER: ModelId[] = ['mu2d', 'mls', 'nfw', 'dc14', 'sidm'];

export const MODEL_META: Record<ModelId, ModelVisualMeta> = {
  mu2d: {
    id: 'mu2d',
    label: 'μ2D (VCG)',
    shortLabel: 'μ2D',
    category: 'MOND',
    strokeLight: '#1D4ED8',
    strokeDark: '#22D3EE',
    formulaResearcher: 'μ₂D(z) = 1 − (1 + √(2z)) exp(−√(2z))',
  },
  mls: {
    id: 'mls',
    label: 'McGaugh (RAR)',
    shortLabel: 'MLS / RAR',
    category: 'MOND',
    strokeLight: '#047857',
    strokeDark: '#34D399',
    formulaResearcher: 'g_obs = g_bar / (1 − exp(−√(g_bar / a₀)))',
  },
  nfw: {
    id: 'nfw',
    label: 'NFW',
    shortLabel: 'NFW',
    category: 'Matière Noire',
    strokeLight: '#B45309',
    strokeDark: '#FBBF24',
    dashArray: '7 4',
    formulaResearcher: 'ρ(r) ∝ (r/r_s)⁻¹ (1 + r/r_s)⁻²',
  },
  dc14: {
    id: 'dc14',
    label: 'DC14',
    shortLabel: 'DC14',
    category: 'Matière Noire',
    strokeLight: '#BE123C',
    strokeDark: '#FB7185',
    formulaResearcher: 'Di Cintio et al. (2014), X = log₁₀(M★ / M₂₀₀)',
  },
  sidm: {
    id: 'sidm',
    label: 'SIDM',
    shortLabel: 'SIDM (β4)',
    category: 'Matière Noire',
    strokeLight: '#6D28D9',
    strokeDark: '#A78BFA',
    dashArray: '3 3',
    formulaResearcher: 'Yang (2024) β4 continu : r_eff = (r⁴ + r_c⁴)¹/⁴',
  },
};

export function getModelStroke(id: ModelId, theme: ThemeMode): string {
  const m = MODEL_META[id];
  return theme === 'nuit' ? m.strokeDark : m.strokeLight;
}

export function formatFr(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '—';
  return val.toFixed(decimals).replace('.', ',');
}

export function formatSignedFr(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals).replace('.', ',')}`;
}
