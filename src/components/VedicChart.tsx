import { memo, useMemo, useState } from 'react';
import { ChartStyle, JathagamChart, Language, PlanetId, VargaType } from '../types/astro';
import { NORTH_INDIAN_HOUSE_CENTERS, PLANET_META, RASIS } from '../lib/constants';

interface VedicChartProps {
  chart: JathagamChart;
  type: VargaType;
  style: ChartStyle;
  language: Language;
  selectedPlanet: PlanetId | null;
  onSelectPlanet: (planet: PlanetId | null) => void;
  title?: string;
}

const SOUTH_CELL_COORDS: Record<number, { x: number; y: number }> = Object.fromEntries(
  RASIS.map((r, i) => [
    i,
    {
      x: r.southGridPos.col * 25 + 12.5,
      y: r.southGridPos.row * 25 + 12.5,
    },
  ])
);

function getAspectTargets(planet: PlanetId, fromIndex: number): number[] {
  const offsets =
    planet === 'Jupiter'
      ? [5, 7, 9]
      : planet === 'Saturn'
        ? [3, 7, 10]
        : planet === 'Mars'
          ? [4, 7, 8]
          : [7];
  return offsets.map((off) => (fromIndex + off - 1) % 12);
}

export const VedicChart = memo(function VedicChart({
  chart,
  type,
  style,
  language,
  selectedPlanet,
  onSelectPlanet,
  title,
}: VedicChartProps) {
  const [hoveredPlanet, setHoveredPlanet] = useState<PlanetId | null>(null);
  const [hoveredSign, setHoveredSign] = useState<number | null>(null);

  const activePlanetId = hoveredPlanet || selectedPlanet;
  const vargaData = chart.vargas?.[type];
  const lagnaRasi = vargaData
    ? vargaData.lagnaRasiIndex
    : type === 'D1'
      ? chart.lagna.rasiIndex
      : chart.lagna.navamsaRasiIndex;

  const getPlanetRasi = (p: (typeof chart.planets)[number]) =>
    vargaData
      ? vargaData.planetRasis[p.id]
      : type === 'D1'
        ? p.rasiIndex
        : p.navamsaRasiIndex;

  const occupantsByRasi = useMemo(() => {
    const map: Record<number, typeof chart.planets> = {};
    for (let i = 0; i < 12; i++) map[i] = [];
    for (const p of chart.planets) {
      const idx = getPlanetRasi(p);
      map[idx].push(p);
    }
    return map;
  }, [chart.planets, vargaData, type]);

  const activePlanetObj = activePlanetId
    ? chart.planets.find((p) => p.id === activePlanetId) || null
    : null;

  const aspectInfo = useMemo(() => {
    if (!activePlanetObj) return { fromRasi: null as number | null, targets: [] as number[], color: '#E5C158' };
    const fromRasi = getPlanetRasi(activePlanetObj);
    const targets = getAspectTargets(activePlanetObj.id, fromRasi);
    return {
      fromRasi,
      targets,
      color: PLANET_META[activePlanetObj.id].color,
    };
  }, [activePlanetObj, vargaData, type]);

  // If user hovers a house/sign directly (without hovering a specific planet), show who aspects it
  const incomingAspects = useMemo(() => {
    if (activePlanetObj || hoveredSign === null) return [];
    const list: { fromRasi: number; planet: PlanetId; color: string }[] = [];
    for (const p of chart.planets) {
      const pRasi = getPlanetRasi(p);
      const targets = getAspectTargets(p.id, pRasi);
      if (targets.includes(hoveredSign)) {
        list.push({ fromRasi: pRasi, planet: p.id, color: PLANET_META[p.id].color });
      }
    }
    return list;
  }, [activePlanetObj, hoveredSign, chart.planets, vargaData, type]);

  const chartTitle =
    title ||
    (vargaData
      ? language === 'ta'
        ? `${vargaData.tamilLabel} (${type})`
        : vargaData.label
      : type === 'D1'
        ? language === 'ta'
          ? 'ராசி கட்டம் (D1)'
          : 'Rasi Chart (D1)'
        : language === 'ta'
          ? 'நவாம்சம் (D9)'
          : 'Navamsa Chart (D9)');

  const getShortLabel = (p: (typeof chart.planets)[number]) =>
    language === 'ta' ? p.tamilShort : p.shortCode;

  return (
    <div className="glass-panel flex flex-col rounded-2xl p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-xl font-semibold tracking-tight text-white">
            {chartTitle}
          </h3>
          <p className="text-[11px] text-slate-400">
            {activePlanetObj
              ? `${activePlanetObj.sanskritName} (${activePlanetObj.tamilName}) aspects ${aspectInfo.targets.map((r) => RASIS[r].sanskrit).join(', ')}`
              : 'Click or hover any planet to inspect Paarvai (aspects)'}
          </p>
        </div>
        {selectedPlanet && (
          <button
            type="button"
            onClick={() => onSelectPlanet(null)}
            className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-[#E5C158]/40 hover:text-[#E5C158]"
          >
            Clear
          </button>
        )}
      </div>

      {style === 'south' ? (
        <div className="relative mx-auto aspect-square w-full max-w-[440px] select-none">
          {/* South Indian 4x4 Grid */}
          <div className="grid h-full w-full grid-cols-4 grid-rows-4 border border-[#E5C158]/35 bg-[#070B1A]/90">
            {Array.from({ length: 16 }).map((_, cellIdx) => {
              const row = Math.floor(cellIdx / 4);
              const col = cellIdx % 4;
              const isCenter = (row === 1 || row === 2) && (col === 1 || col === 2);

              if (isCenter) {
                if (row === 1 && col === 1) {
                  return (
                    <div
                      key={cellIdx}
                      className="col-span-2 row-span-2 flex flex-col items-center justify-center border border-[#E5C158]/20 bg-[#050814]/80 p-3 text-center"
                    >
                      <span className="font-mono text-[10px] tracking-[0.2em] text-[#E5C158]/80">
                        {vargaData ? vargaData.label.toUpperCase() : type}
                      </span>
                      <span className="mt-1 font-serif text-xl font-semibold text-white">
                        {RASIS[lagnaRasi].tamil}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-300">
                        {RASIS[lagnaRasi].name.split(' ')[0]} Lagna
                      </span>
                      <span className="mt-2 font-mono text-[10px] tabular-nums text-slate-400">
                        {type === 'D1' || type === 'D9'
                          ? `${language === 'ta' ? chart.moonRasi.tamil : chart.moonRasi.name.split(' ')[0]} · ${chart.moonRasi.nakshatraName}`
                          : vargaData?.focus.split(',')[0]}
                      </span>
                    </div>
                  );
                }
                return null;
              }

              const rasiIdx = RASIS.findIndex(
                (r) => r.southGridPos.row === row && r.southGridPos.col === col
              );
              const rasi = RASIS[rasiIdx];
              const isLagna = rasiIdx === lagnaRasi;
              const isAspectSource = aspectInfo.fromRasi === rasiIdx;
              const isAspectTarget = aspectInfo.targets.includes(rasiIdx);
              const isHoveredSign = hoveredSign === rasiIdx;
              const occupants = occupantsByRasi[rasiIdx] || [];
              const houseNum = ((rasiIdx - lagnaRasi + 12) % 12) + 1;

              return (
                <div
                  key={cellIdx}
                  onMouseEnter={() => setHoveredSign(rasiIdx)}
                  onMouseLeave={() => setHoveredSign(null)}
                  className={`relative flex flex-col justify-between border border-[#E5C158]/22 p-1.5 sm:p-2 transition-colors duration-150 ${
                    isAspectSource
                      ? 'bg-[#E5C158]/16'
                      : isAspectTarget
                        ? 'bg-[#6D28D9]/24'
                        : isHoveredSign
                          ? 'bg-white/[0.04]'
                          : 'bg-transparent'
                  }`}
                >
                  {/* Lagna diagonal corner mark */}
                  {isLagna && (
                    <svg
                      viewBox="0 0 100 100"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <line x1="0" y1="22" x2="22" y2="0" stroke="#E5C158" strokeWidth="2.4" />
                      <line x1="0" y1="30" x2="30" y2="0" stroke="#E5C158" strokeWidth="1" opacity="0.65" />
                    </svg>
                  )}

                  <div className="flex items-start justify-between gap-1">
                    <span className="font-mono text-[9px] tabular-nums text-slate-500">
                      {isLagna ? (
                        <span className="font-semibold text-[#E5C158]">
                          {language === 'ta' ? 'ல' : 'As'}
                        </span>
                      ) : (
                        `H${houseNum}`
                      )}
                    </span>
                    <span className="truncate text-[9px] text-slate-400">
                      {language === 'ta' ? rasi.tamil : rasi.sanskrit.slice(0, 4)}
                    </span>
                  </div>

                  {/* Planet tokens */}
                  <div className="flex flex-wrap items-center justify-center gap-1 py-0.5">
                    {occupants.map((p) => {
                      const isSel = activePlanetId === p.id;
                      const meta = PLANET_META[p.id];
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onMouseEnter={() => setHoveredPlanet(p.id)}
                          onMouseLeave={() => setHoveredPlanet(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectPlanet(selectedPlanet === p.id ? null : p.id);
                          }}
                          title={`${p.sanskritName} (${p.tamilName}) ${p.dms}${p.isRetrograde ? ' · Retrograde' : ''}${p.isCombust ? ' · Combust' : ''}`}
                          className={`relative z-10 rounded px-1 py-0.5 text-[11px] sm:text-xs font-semibold transition-transform duration-150 hover:scale-110 ${
                            isSel
                              ? 'bg-white/15 ring-1 ring-[#E5C158]'
                              : 'hover:bg-white/10'
                          }`}
                          style={{ color: meta.color }}
                        >
                          {getShortLabel(p)}
                          {p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu' && (
                            <sup className="ml-0.5 text-[8px] text-amber-300">R</sup>
                          )}
                          {p.isCombust && (
                            <sup className="ml-0.5 text-[8px] text-orange-400">*</sup>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="h-1" />
                </div>
              );
            })}
          </div>

          {/* Laser-like Paarvai (Aspect) Overlay Lines */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            <defs>
              <filter id={`glow-${type}`}>
                <feGaussianBlur stdDeviation="0.9" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {aspectInfo.fromRasi !== null &&
              aspectInfo.targets.map((targetRasi) => {
                const from = SOUTH_CELL_COORDS[aspectInfo.fromRasi!];
                const to = SOUTH_CELL_COORDS[targetRasi];
                return (
                  <g key={`${aspectInfo.fromRasi}-${targetRasi}`} filter={`url(#glow-${type})`}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={aspectInfo.color}
                      strokeWidth="0.7"
                      strokeDasharray="2 1.2"
                      opacity="0.9"
                    />
                    <circle cx={from.x} cy={from.y} r="1.4" fill={aspectInfo.color} />
                    <circle
                      cx={to.x}
                      cy={to.y}
                      r="1.9"
                      fill="none"
                      stroke={aspectInfo.color}
                      strokeWidth="0.7"
                    />
                  </g>
                );
              })}

            {!activePlanetObj &&
              hoveredSign !== null &&
              incomingAspects.map((inc) => {
                const from = SOUTH_CELL_COORDS[inc.fromRasi];
                const to = SOUTH_CELL_COORDS[hoveredSign];
                return (
                  <g key={`in-${inc.planet}`} filter={`url(#glow-${type})`}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={inc.color}
                      strokeWidth="0.55"
                      strokeDasharray="1.8 1.4"
                      opacity="0.8"
                    />
                    <circle cx={from.x} cy={from.y} r="1.1" fill={inc.color} />
                  </g>
                );
              })}
          </svg>
        </div>
      ) : (
        /* North Indian Diamond Chart */
        <div className="relative mx-auto aspect-square w-full max-w-[440px] select-none bg-[#070B1A]/90 border border-[#E5C158]/35">
          <svg viewBox="0 0 100 100" className="h-full w-full">
            <defs>
              <filter id={`nglow-${type}`}>
                <feGaussianBlur stdDeviation="0.9" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {/* Diamond geometry */}
            <rect x="0" y="0" width="100" height="100" fill="none" stroke="rgba(229,193,88,0.35)" strokeWidth="0.5" />
            <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(229,193,88,0.28)" strokeWidth="0.4" />
            <line x1="100" y1="0" x2="0" y2="100" stroke="rgba(229,193,88,0.28)" strokeWidth="0.4" />
            <polygon points="50,0 100,50 50,100 0,50" fill="none" stroke="rgba(229,193,88,0.35)" strokeWidth="0.45" />

            {/* Aspect laser lines */}
            {aspectInfo.fromRasi !== null &&
              aspectInfo.targets.map((targetRasi) => {
                const fromHouse = ((aspectInfo.fromRasi! - lagnaRasi + 12) % 12) + 1;
                const toHouse = ((targetRasi - lagnaRasi + 12) % 12) + 1;
                const from = NORTH_INDIAN_HOUSE_CENTERS[fromHouse];
                const to = NORTH_INDIAN_HOUSE_CENTERS[toHouse];
                return (
                  <g key={`n-${fromHouse}-${toHouse}`} filter={`url(#nglow-${type})`}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={aspectInfo.color}
                      strokeWidth="0.7"
                      strokeDasharray="2 1.2"
                      opacity="0.92"
                    />
                    <circle cx={to.x} cy={to.y} r="1.8" fill="none" stroke={aspectInfo.color} strokeWidth="0.7" />
                  </g>
                );
              })}

            {/* House signs & planets */}
            {Array.from({ length: 12 }, (_, idx) => {
              const houseNum = idx + 1;
              const rasiIdx = (lagnaRasi + idx) % 12;
              const center = NORTH_INDIAN_HOUSE_CENTERS[houseNum];
              const occupants = occupantsByRasi[rasiIdx] || [];
              const isTarget = aspectInfo.targets.includes(rasiIdx);

              return (
                <g key={houseNum}>
                  <text
                    x={center.x}
                    y={center.y - 5.2}
                    textAnchor="middle"
                    fontSize="2.7"
                    fill={isTarget ? '#E5C158' : 'rgba(148,163,184,0.75)'}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {rasiIdx + 1} {houseNum === 1 ? 'As' : ''}
                  </text>
                  {occupants.map((p, pIdx) => {
                    const offset = (pIdx - (occupants.length - 1) / 2) * 5.8;
                    const yShift = occupants.length > 3 ? (pIdx % 2) * 4.2 : 0;
                    const xShift = occupants.length > 3 ? ((Math.floor(pIdx / 2) - 0.5) * 6.5) : offset;
                    return (
                      <text
                        key={p.id}
                        x={center.x + xShift}
                        y={center.y + 1.5 + yShift}
                        textAnchor="middle"
                        fontSize="3.6"
                        fontWeight="600"
                        fill={PLANET_META[p.id].color}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredPlanet(p.id)}
                        onMouseLeave={() => setHoveredPlanet(null)}
                        onClick={() => onSelectPlanet(selectedPlanet === p.id ? null : p.id)}
                      >
                        {getShortLabel(p)}
                        {p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? 'ᴿ' : ''}
                      </text>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Quiet interactive planet legend */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-white/[0.06] pt-2.5 text-[11px]">
        {chart.planets.map((p) => {
          const active = activePlanetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPlanet(selectedPlanet === p.id ? null : p.id)}
              onMouseEnter={() => setHoveredPlanet(p.id)}
              onMouseLeave={() => setHoveredPlanet(null)}
              className={`rounded px-1.5 py-0.5 transition ${
                active ? 'bg-white/10 ring-1 ring-[#E5C158]/50' : 'hover:bg-white/[0.05]'
              }`}
              style={{ color: PLANET_META[p.id].color }}
            >
              {language === 'ta' ? p.tamilShort : p.shortCode}
            </button>
          );
        })}
        <span className="ml-1 text-[10px] text-slate-500">R: Vakra · *: Combust</span>
      </div>
    </div>
  );
});
