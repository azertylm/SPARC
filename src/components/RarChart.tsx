import { useMemo, useState } from 'react';
import { evalTheoreticalRar } from '../physics/mond';
import type { AppMode, ModelParams, ScaledObservations, SparcGalaxy, ThemeMode } from '../types/sparc';
import { formatFr, getModelStroke } from '../utils/modelMeta';

interface RarChartProps {
  galaxy: SparcGalaxy;
  observations: ScaledObservations;
  modelParams: ModelParams;
  theme: ThemeMode;
  appMode: AppMode;
}

export function RarChart({
  galaxy,
  observations,
  modelParams,
  theme,
  appMode,
}: RarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 760;
  const height = 395;
  const padL = 64;
  const padR = 20;
  const padT = 18;
  const padB = 46;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const validPts = useMemo(
    () =>
      observations.points.filter(
        (p): p is typeof p & { log10GBar: number; log10GObs: number } =>
          p.log10GBar !== null && p.log10GObs !== null
      ),
    [observations.points]
  );

  // Fixed physical window [-12.5, -8.5] expanded slightly if user pushes sliders to extremes
  const { minLog, maxLog } = useMemo(() => {
    let lo = -12.4;
    let hi = -8.6;
    for (const p of validPts) {
      if (p.log10GBar < lo + 0.2) lo = Math.floor((p.log10GBar - 0.3) * 2) / 2;
      if (p.log10GObs < lo + 0.2) lo = Math.floor((p.log10GObs - 0.3) * 2) / 2;
      if (p.log10GBar > hi - 0.2) hi = Math.ceil((p.log10GBar + 0.3) * 2) / 2;
      if (p.log10GObs > hi - 0.2) hi = Math.ceil((p.log10GObs + 0.3) * 2) / 2;
    }
    return { minLog: Math.max(-14, lo), maxLog: Math.min(-7, hi) };
  }, [validPts]);

  const xScale = (lx: number) => padL + ((lx - minLog) / (maxLog - minLog)) * plotW;
  const yScale = (ly: number) => padT + plotH - ((ly - minLog) / (maxLog - minLog)) * plotH;

  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let t = Math.ceil(minLog); t <= Math.floor(maxLog); t += 1) {
      arr.push(t);
    }
    return arr;
  }, [minLog, maxLog]);

  const { mlsPath, mu2dPath } = useMemo(() => {
    const n = 90;
    const mlsCmds: string[] = [];
    const mu2dCmds: string[] = [];

    for (let i = 0; i < n; i++) {
      const logGBar = minLog + ((maxLog - minLog) * i) / (n - 1);
      const gBar = Math.pow(10, logGBar);
      const gMls = evalTheoreticalRar(gBar, 'mls', modelParams.a0Mls, modelParams.log10Efe);
      const gMu2d = evalTheoreticalRar(gBar, 'mu2d', modelParams.a0Mu2d, modelParams.log10Efe);

      const logMls = Math.log10(Math.max(1e-16, gMls));
      const logMu2d = Math.log10(Math.max(1e-16, gMu2d));

      mlsCmds.push(`${i === 0 ? 'M' : 'L'} ${xScale(logGBar).toFixed(1)} ${yScale(logMls).toFixed(1)}`);
      mu2dCmds.push(`${i === 0 ? 'M' : 'L'} ${xScale(logGBar).toFixed(1)} ${yScale(logMu2d).toFixed(1)}`);
    }

    return {
      mlsPath: mlsCmds.join(' '),
      mu2dPath: mu2dCmds.join(' '),
    };
  }, [minLog, maxLog, modelParams.a0Mls, modelParams.a0Mu2d, modelParams.log10Efe]);

  const gridStroke = theme === 'nuit' ? '#1E293B' : '#E2E8F0';
  const axisStroke = theme === 'nuit' ? '#475569' : '#94A3B8';
  const textFill = theme === 'nuit' ? '#94A3B8' : '#475569';
  const obsColor = theme === 'nuit' ? '#F8FAFC' : '#0F172A';
  const mlsStroke = getModelStroke('mls', theme);
  const mu2dStroke = getModelStroke('mu2d', theme);

  const hovered = hoveredIdx !== null ? validPts[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              R = {formatFr(hovered.r, 2)} kpc
            </span>
            <span className="text-slate-700 dark:text-slate-300">
              log₁₀(g_bar) = {formatFr(hovered.log10GBar, 2)}
            </span>
            <span className="text-slate-700 dark:text-slate-300">
              log₁₀(g_obs) = {formatFr(hovered.log10GObs, 2)}
            </span>
            <span className="text-blue-700 dark:text-cyan-400">
              g_obs / g_bar = {formatFr(hovered.gObs / Math.max(1e-18, hovered.gBar), 2)}×
            </span>
          </div>
        ) : (
          <span className="text-slate-600 dark:text-slate-400">
            {appMode === 'public'
              ? 'Relation d’accélération radiale (RAR) : déplacez D, i ou M/L dans l’onglet Observations pour voir les points glisser en direct par rapport à la ligne newtonienne 1:1.'
              : 'Plan RAR log₁₀(g_obs) vs log₁₀(g_bar) [m/s²] : les courbes théoriques MLS et μ₂D s’actualisent en direct avec a₀ et l’EFE.'}
          </span>
        )}
      </div>

      <div className="w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B101B]">
        <svg
          data-testid="rar-chart-svg"
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={`Plan RAR log10 g_obs en fonction de log10 g_bar pour ${galaxy.name}`}
        >
          {/* Gridlines */}
          {ticks.map((t) => {
            const x = xScale(t);
            const y = yScale(t);
            return (
              <g key={`rar-grid-${t}`}>
                <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke={gridStroke} strokeWidth={1} />
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke={gridStroke} strokeWidth={1} />
                <text
                  x={x}
                  y={padT + plotH + 18}
                  textAnchor="middle"
                  fill={textFill}
                  fontSize={11}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {t}
                </text>
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill={textFill}
                  fontSize={11}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {t}
                </text>
              </g>
            );
          })}

          {/* Clip region for curves */}
          <defs>
            <clipPath id="rar-plot-clip">
              <rect x={padL} y={padT} width={plotW} height={plotH} />
            </clipPath>
          </defs>

          <g clipPath="url(#rar-plot-clip)">
            {/* Newtonian 1:1 line ("Zéro matière noire") */}
            <line
              x1={xScale(minLog)}
              y1={yScale(minLog)}
              x2={xScale(maxLog)}
              y2={yScale(maxLog)}
              stroke={axisStroke}
              strokeWidth={1.6}
              strokeDasharray="6 4"
            />
            <text
              x={xScale(minLog + 0.35)}
              y={yScale(minLog + 0.35) + 18}
              fill={textFill}
              fontSize={11}
              fontWeight={500}
            >
              Ligne 1:1 (Newton — zéro matière noire)
            </text>

            {/* McGaugh RAR theoretical curve */}
            <path
              d={mlsPath}
              fill="none"
              stroke={mlsStroke}
              strokeWidth={2.3}
              strokeLinejoin="round"
            />

            {/* mu2D theoretical curve */}
            <path
              d={mu2dPath}
              fill="none"
              stroke={mu2dStroke}
              strokeWidth={2.4}
              strokeDasharray="6 3"
              strokeLinejoin="round"
            />

            {/* Observed Galaxy Points */}
            {validPts.map((pt, idx) => {
              const cx = xScale(pt.log10GBar);
              const cy = yScale(pt.log10GObs);
              const errLogG = (2 * pt.errV) / Math.max(1, pt.vObs) / Math.LN10;
              const yTop = yScale(pt.log10GObs + errLogG);
              const yBot = yScale(pt.log10GObs - errLogG);
              const isHov = idx === hoveredIdx;
              return (
                <g
                  key={`rar-pt-${idx}`}
                  onPointerEnter={() => setHoveredIdx(idx)}
                  onPointerLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <line x1={cx} y1={yTop} x2={cx} y2={yBot} stroke={obsColor} strokeWidth={1.2} opacity={0.65} />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHov ? 6 : 4.2}
                    fill={obsColor}
                    stroke={theme === 'nuit' ? '#0B101B' : '#FFFFFF'}
                    strokeWidth={1.3}
                  />
                </g>
              );
            })}
          </g>

          {/* Plot frame */}
          <rect
            x={padL}
            y={padT}
            width={plotW}
            height={plotH}
            fill="none"
            stroke={axisStroke}
            strokeWidth={1}
          />

          {/* Axis Labels */}
          <text
            x={padL + plotW / 2}
            y={height - 10}
            textAnchor="middle"
            fill={textFill}
            fontSize={11.5}
            fontWeight={600}
          >
            log₁₀(g_bar) [m/s²] — accélération due à la matière visible
          </text>
          <text
            x={18}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill={textFill}
            fontSize={11.5}
            fontWeight={600}
            transform={`rotate(-90 18 ${padT + plotH / 2})`}
          >
            log₁₀(g_obs) [m/s²] — accélération observée
          </text>
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: mlsStroke }} />
          McGaugh / RAR (a₀ = {formatFr(modelParams.a0Mls, 2)}×10⁻¹⁰)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-4 border-t-2 border-dashed inline-block"
            style={{ borderColor: mu2dStroke }}
          />
          μ₂D VCG (a₀ = {formatFr(modelParams.a0Mu2d, 2)}×10⁻¹⁰)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t border-dashed border-slate-500 inline-block" />
          Diagonale 1:1 (Newton)
        </span>
      </div>
    </div>
  );
}
