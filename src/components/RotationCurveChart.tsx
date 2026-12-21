import { useState, useMemo } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import type {
  AppMode,
  ModelEvaluation,
  ModelId,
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

interface RotationCurveChartProps {
  galaxy: SparcGalaxy;
  observations: ScaledObservations;
  evaluations: Record<ModelId, ModelEvaluation>;
  activeModels: Record<ModelId, boolean>;
  onToggleModel: (id: ModelId) => void;
  upsilonDisk: number;
  upsilonBulge: number;
  theme: ThemeMode;
  appMode: AppMode;
}

function niceTicks(min: number, max: number, count: number): number[] {
  const span = Math.max(1e-6, max - min);
  const rawStep = span / Math.max(1, count);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 0.001; v += step) {
    ticks.push(Number(v.toFixed(6)));
  }
  return ticks;
}

export function RotationCurveChart({
  galaxy,
  observations,
  evaluations,
  activeModels,
  onToggleModel,
  upsilonDisk,
  upsilonBulge,
  theme,
  appMode,
}: RotationCurveChartProps) {
  const [showBaryons, setShowBaryons] = useState(true);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const pts = observations.points;
  const activeIds = MODEL_ORDER.filter((id) => activeModels[id]);

  // SVG logical coordinate system (scales responsively via viewBox)
  const width = 760;
  const mainHeight = 296;
  const resHeight = 128;
  const padL = 56;
  const padR = 18;
  const padT = 14;
  const padBMain = 18;
  const padTRes = 12;
  const padBRes = 34;

  const plotW = width - padL - padR;
  const mainPlotH = mainHeight - padT - padBMain;
  const resPlotH = resHeight - padTRes - padBRes;

  const { maxR, maxV, xTicks, yTicks, resBound } = useMemo(() => {
    const rMaxData = pts.reduce((acc, p) => Math.max(acc, p.r), 1);
    const maxRVal = rMaxData * 1.07;

    let vMaxData = 40;
    for (const p of pts) {
      vMaxData = Math.max(vMaxData, p.vObs + p.errV, p.vBar);
    }
    for (const id of activeIds) {
      for (const v of evaluations[id].smoothV) {
        if (Number.isFinite(v)) vMaxData = Math.max(vMaxData, v);
      }
    }
    // Clamp absurd extremes so the observed data remain legible
    const obsPeak = pts.reduce((acc, p) => Math.max(acc, p.vObs + p.errV), 50);
    const cappedV = Math.min(vMaxData * 1.08, Math.max(obsPeak * 1.6, 80));

    // Residual bound (min +/- 4 sigma, max +/- 10 sigma for readability)
    let maxAbsRes = 3.5;
    for (const id of activeIds) {
      const ev = evaluations[id];
      for (let i = 0; i < pts.length; i++) {
        const res = (pts[i].vObs - (ev.vModel[i] ?? 0)) / Math.max(0.5, pts[i].errV);
        if (Number.isFinite(res)) {
          maxAbsRes = Math.max(maxAbsRes, Math.abs(res));
        }
      }
    }
    const rBound = Math.min(10, Math.max(4, Math.ceil(maxAbsRes * 1.1)));

    return {
      maxR: maxRVal,
      maxV: cappedV,
      xTicks: niceTicks(0, maxRVal, 6),
      yTicks: niceTicks(0, cappedV, 5),
      resBound: rBound,
    };
  }, [pts, evaluations, activeIds]);

  const xScale = (r: number) => padL + (Math.max(0, r) / Math.max(1e-6, maxR)) * plotW;
  const yScaleMain = (v: number) =>
    padT + mainPlotH - (Math.min(maxV * 1.05, Math.max(0, v)) / Math.max(1e-6, maxV)) * mainPlotH;
  const yScaleRes = (z: number) => {
    const clamped = Math.max(-resBound, Math.min(resBound, z));
    return padTRes + resPlotH * 0.5 - (clamped / resBound) * (resPlotH * 0.5);
  };

  const buildPath = (rs: number[], vs: number[]) => {
    if (rs.length === 0) return '';
    return rs
      .map((r, i) => `${i === 0 ? 'M' : 'L'} ${xScale(r).toFixed(1)} ${yScaleMain(vs[i]).toFixed(1)}`)
      .join(' ');
  };

  const gridStroke = theme === 'nuit' ? '#1E293B' : '#E2E8F0';
  const axisStroke = theme === 'nuit' ? '#475569' : '#94A3B8';
  const textFill = theme === 'nuit' ? '#94A3B8' : '#475569';
  const obsColor = theme === 'nuit' ? '#F8FAFC' : '#0F172A';

  const hoveredPoint = hoveredIndex !== null ? pts[hoveredIndex] : null;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || pts.length === 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    if (svgX < padL - 10 || svgX > width - padR + 10) {
      setHoveredIndex(null);
      return;
    }
    const targetR = ((svgX - padL) / plotW) * maxR;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const d = Math.abs(pts[i].r - targetR);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    setHoveredIndex(bestIdx);
  };

  return (
    <div className="space-y-3">
      {/* Interactive Model Toggle Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Modèles affichés sur la courbe">
          {MODEL_ORDER.map((id) => {
            const meta = MODEL_META[id];
            const active = activeModels[id];
            const color = getModelStroke(id, theme);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onToggleModel(id)}
                aria-pressed={active}
                style={active ? { borderColor: color } : undefined}
                className={`min-h-[40px] inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-cyan-400 ${
                  active
                    ? 'border-2 bg-white dark:bg-[#131C2E] text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'border bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block w-4 h-[3px] rounded-full shrink-0"
                  style={{
                    backgroundColor: active ? color : 'currentColor',
                    opacity: active ? 1 : 0.4,
                  }}
                />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowBaryons((prev) => !prev)}
          aria-pressed={showBaryons}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          {showBaryons ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>Baryons ({showBaryons ? 'visibles' : 'masqués'})</span>
        </button>
      </div>

      {/* Mandatory Scientific Honesty Notice on mu2D */}
      {activeModels.mu2d && (
        <div
          data-testid="mu2d-honesty-badge"
          className="flex items-start gap-2 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-700 dark:text-slate-300"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-blue-700 dark:text-cyan-400" />
          <p className="leading-snug">
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Honnêteté sur μ₂D (VCG) :
            </strong>{' '}
            prise comme loi QUMOND universelle non filtrée, μ₂D a été{' '}
            <strong className="font-semibold">exclue à 19,3 σ par Cassini (Note V45)</strong>, et son
            ancien mécanisme φ = 1 a été réfuté (0/145 galaxies SPARC, Note V38.4).
          </p>
        </div>
      )}

      {/* Live Crosshair Telemetry Readout Strip */}
      <div className="min-h-[34px] px-3 py-1.5 rounded-md bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-tabular">
        {hoveredPoint && hoveredIndex !== null ? (
          <>
            <span className="text-slate-900 dark:text-slate-100 font-semibold">
              R = {formatFr(hoveredPoint.r, 2)} kpc
            </span>
            <span className="text-slate-700 dark:text-slate-300">
              V_obs = {formatFr(hoveredPoint.vObs, 1)} ± {formatFr(hoveredPoint.errV, 1)} km/s
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              V_bar = {formatFr(hoveredPoint.vBar, 1)} km/s
            </span>
            {activeIds.map((id) => {
              const vMod = evaluations[id].vModel[hoveredIndex] ?? 0;
              const resid = (hoveredPoint.vObs - vMod) / Math.max(0.5, hoveredPoint.errV);
              return (
                <span key={id} style={{ color: getModelStroke(id, theme) }} className="font-medium">
                  {MODEL_META[id].shortLabel}: {formatFr(vMod, 1)} ({formatSignedFr(resid, 1)}σ)
                </span>
              );
            })}
          </>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 font-sans">
            Survolez ou touchez la courbe pour inspecter V_obs, V_bar et les résidus exacts à chaque rayon.
          </span>
        )}
      </div>

      {/* Main SVG: Rotation Curve + Synchronized Residuals */}
      <div className="w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B101B]">
        <svg
          data-testid="rotation-curve-svg"
          viewBox={`0 0 ${width} ${mainHeight + resHeight}`}
          className="w-full h-auto block select-none cursor-crosshair"
          role="img"
          aria-label={`Courbe de rotation V(r) et résidus normalisés pour ${galaxy.name}`}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoveredIndex(null)}
        >
          {/* MAIN PANEL: V(r) */}
          <g>
            {/* Horizontal gridlines & Y ticks */}
            {yTicks.map((v) => {
              const y = yScaleMain(v);
              return (
                <g key={`ym-${v}`}>
                  <line x1={padL} y1={y} x2={width - padR} y2={y} stroke={gridStroke} strokeWidth={1} />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill={textFill}
                    fontSize={11}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {v}
                  </text>
                </g>
              );
            })}

            {/* Vertical gridlines */}
            {xTicks.map((r) => {
              const x = xScale(r);
              return (
                <line
                  key={`xm-${r}`}
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + mainPlotH}
                  stroke={gridStroke}
                  strokeWidth={1}
                />
              );
            })}

            {/* Plot frame */}
            <rect
              x={padL}
              y={padT}
              width={plotW}
              height={mainPlotH}
              fill="none"
              stroke={axisStroke}
              strokeWidth={1}
            />

            {/* Y Axis label */}
            <text
              x={16}
              y={padT + mainPlotH / 2}
              textAnchor="middle"
              fill={textFill}
              fontSize={11}
              fontWeight={600}
              transform={`rotate(-90 16 ${padT + mainPlotH / 2})`}
            >
              Vitesse V(r) [km/s]
            </text>

            {/* Baryonic components (dashed thin lines) */}
            {showBaryons && pts.length > 1 && (
              <g opacity={0.85}>
                {/* Gas */}
                <path
                  d={buildPath(
                    pts.map((p) => p.r),
                    pts.map((p) => Math.abs(p.vGas))
                  )}
                  fill="none"
                  stroke={theme === 'nuit' ? '#38BDF8' : '#0284C7'}
                  strokeWidth={1.3}
                  strokeDasharray="3 4"
                  opacity={0.75}
                />
                {/* Disk scaled by sqrt(upsilonDisk) */}
                <path
                  d={buildPath(
                    pts.map((p) => p.r),
                    pts.map((p) => Math.abs(p.vDisk) * Math.sqrt(Math.max(0, upsilonDisk)))
                  )}
                  fill="none"
                  stroke={theme === 'nuit' ? '#94A3B8' : '#64748B'}
                  strokeWidth={1.3}
                  strokeDasharray="5 3"
                  opacity={0.8}
                />
                {/* Bulge scaled by sqrt(upsilonBulge) */}
                {galaxy.hasBulge && (
                  <path
                    d={buildPath(
                      pts.map((p) => p.r),
                      pts.map((p) => Math.abs(p.vBul) * Math.sqrt(Math.max(0, upsilonBulge)))
                    )}
                    fill="none"
                    stroke={theme === 'nuit' ? '#F472B6' : '#DB2777'}
                    strokeWidth={1.3}
                    strokeDasharray="2 3"
                    opacity={0.75}
                  />
                )}
                {/* Total Baryons */}
                <path
                  d={buildPath(
                    pts.map((p) => p.r),
                    pts.map((p) => p.vBar)
                  )}
                  fill="none"
                  stroke={theme === 'nuit' ? '#CBD5E1' : '#334155'}
                  strokeWidth={1.6}
                  strokeDasharray="6 4"
                />
              </g>
            )}

            {/* Active Model Curves */}
            {activeIds.map((id) => {
              const ev = evaluations[id];
              const meta = MODEL_META[id];
              return (
                <path
                  key={`curve-${id}`}
                  d={buildPath(ev.smoothR, ev.smoothV)}
                  fill="none"
                  stroke={getModelStroke(id, theme)}
                  strokeWidth={id === 'mu2d' ? 2.5 : 2.2}
                  strokeDasharray={meta.dashArray}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Hover vertical guide line */}
            {hoveredPoint && (
              <line
                x1={xScale(hoveredPoint.r)}
                y1={padT}
                x2={xScale(hoveredPoint.r)}
                y2={padT + mainPlotH}
                stroke={theme === 'nuit' ? '#38BDF8' : '#1D4ED8'}
                strokeWidth={1}
                strokeDasharray="3 3"
                opacity={0.75}
              />
            )}

            {/* Observed Data Points + Error Bars */}
            {pts.map((pt, idx) => {
              const cx = xScale(pt.r);
              const cy = yScaleMain(pt.vObs);
              const yTop = yScaleMain(pt.vObs + pt.errV);
              const yBot = yScaleMain(Math.max(0, pt.vObs - pt.errV));
              const isHov = idx === hoveredIndex;
              return (
                <g key={`pt-${idx}`}>
                  <line x1={cx} y1={yTop} x2={cx} y2={yBot} stroke={obsColor} strokeWidth={1.3} opacity={0.75} />
                  <line x1={cx - 3} y1={yTop} x2={cx + 3} y2={yTop} stroke={obsColor} strokeWidth={1.2} opacity={0.75} />
                  <line x1={cx - 3} y1={yBot} x2={cx + 3} y2={yBot} stroke={obsColor} strokeWidth={1.2} opacity={0.75} />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHov ? 5 : 3.4}
                    fill={obsColor}
                    stroke={theme === 'nuit' ? '#0B101B' : '#FFFFFF'}
                    strokeWidth={1.2}
                  />
                </g>
              );
            })}
          </g>

          {/* RESIDUALS PANEL: (V_obs - V_mod) / errV */}
          <g transform={`translate(0, ${mainHeight})`}>
            {/* +/- 1 sigma shaded reference band */}
            <rect
              x={padL}
              y={yScaleRes(1)}
              width={plotW}
              height={Math.max(0, yScaleRes(-1) - yScaleRes(1))}
              fill={theme === 'nuit' ? '#1E293B' : '#E2E8F0'}
              opacity={0.55}
            />

            {/* Vertical gridlines aligned with main chart */}
            {xTicks.map((r) => {
              const x = xScale(r);
              return (
                <g key={`xr-${r}`}>
                  <line
                    x1={x}
                    y1={padTRes}
                    x2={x}
                    y2={padTRes + resPlotH}
                    stroke={gridStroke}
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={padTRes + resPlotH + 16}
                    textAnchor="middle"
                    fill={textFill}
                    fontSize={11}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {r}
                  </text>
                </g>
              );
            })}

            {/* Residual Y ticks (-resBound, 0, +resBound) */}
            {[-Math.round(resBound / 2), 0, Math.round(resBound / 2)].map((z) => {
              const y = yScaleRes(z);
              return (
                <g key={`yr-${z}`}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    stroke={z === 0 ? axisStroke : gridStroke}
                    strokeWidth={z === 0 ? 1.2 : 1}
                    strokeDasharray={z === 0 ? '4 3' : undefined}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill={textFill}
                    fontSize={10}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {z > 0 ? `+${z}σ` : `${z}σ`}
                  </text>
                </g>
              );
            })}

            {/* Residuals Frame */}
            <rect
              x={padL}
              y={padTRes}
              width={plotW}
              height={resPlotH}
              fill="none"
              stroke={axisStroke}
              strokeWidth={1}
            />

            {/* Residuals Y label */}
            <text
              x={16}
              y={padTRes + resPlotH / 2}
              textAnchor="middle"
              fill={textFill}
              fontSize={10}
              fontWeight={600}
              transform={`rotate(-90 16 ${padTRes + resPlotH / 2})`}
            >
              Résidus (σ)
            </text>

            {/* X Axis label */}
            <text
              x={padL + plotW / 2}
              y={resHeight - 4}
              textAnchor="middle"
              fill={textFill}
              fontSize={11}
              fontWeight={600}
            >
              Rayon galactocentrique R [kpc]
            </text>

            {/* Hover vertical guide */}
            {hoveredPoint && (
              <line
                x1={xScale(hoveredPoint.r)}
                y1={padTRes}
                x2={xScale(hoveredPoint.r)}
                y2={padTRes + resPlotH}
                stroke={theme === 'nuit' ? '#38BDF8' : '#1D4ED8'}
                strokeWidth={1}
                strokeDasharray="3 3"
                opacity={0.75}
              />
            )}

            {/* Active model residuals */}
            {activeIds.map((id) => {
              const ev = evaluations[id];
              const color = getModelStroke(id, theme);
              const residPath = pts
                .map((pt, i) => {
                  const z = (pt.vObs - (ev.vModel[i] ?? 0)) / Math.max(0.5, pt.errV);
                  return `${i === 0 ? 'M' : 'L'} ${xScale(pt.r).toFixed(1)} ${yScaleRes(z).toFixed(1)}`;
                })
                .join(' ');
              return (
                <g key={`res-${id}`}>
                  <path d={residPath} fill="none" stroke={color} strokeWidth={1.4} opacity={0.8} />
                  {pts.map((pt, i) => {
                    const z = (pt.vObs - (ev.vModel[i] ?? 0)) / Math.max(0.5, pt.errV);
                    return (
                      <circle
                        key={`res-pt-${id}-${i}`}
                        cx={xScale(pt.r)}
                        cy={yScaleRes(z)}
                        r={i === hoveredIndex ? 3.8 : 2.3}
                        fill={color}
                      />
                    );
                  })}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Compact Legend for Baryonic dashed lines & Researcher formula note */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        {showBaryons ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-slate-700 dark:border-slate-200" />
              Baryons totaux
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t border-dashed border-sky-600 dark:border-sky-400" />
              Gaz HI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t border-dashed border-slate-500 dark:border-slate-400" />
              Disque stellaire
            </span>
            {galaxy.hasBulge && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 border-t border-dashed border-pink-600 dark:border-pink-400" />
                Bulbe
              </span>
            )}
          </div>
        ) : (
          <span />
        )}
        <span className="font-mono-tabular text-[11px]">
          {appMode === 'researcher'
            ? 'Résidus : (V_obs − V_mod) / errV · Bande grisée = ±1σ'
            : 'Zone grisée du bas = marge d’erreur ±1σ'}
        </span>
      </div>
    </div>
  );
}
