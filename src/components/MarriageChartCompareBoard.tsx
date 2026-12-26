import { memo, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, PanInfo } from 'framer-motion';
import { Maximize2, Minus, Plus, Sparkles, X } from 'lucide-react';
import { D1D9HarmonySummary, JathagamChart, Language, PlanetId } from '../types/astro';
import { PLANET_META, RASIS } from '../lib/constants';

interface MarriageChartCompareBoardProps {
  brideName: string;
  groomName: string;
  brideChart: JathagamChart;
  groomChart: JathagamChart;
  harmony: D1D9HarmonySummary;
  language: Language;
}

type DesktopViewMode = 'focused' | 'matrix';
type ActiveVarga = 'D1' | 'D9';
type MobileLayoutMode = 'stack' | 'bride' | 'groom';

interface LightboxState {
  owner: 'bride' | 'groom';
  ownerName: string;
  chart: JathagamChart;
  varga: ActiveVarga;
}

/**
 * Strict responsive aspect-square 4x4 South Indian chart built with fluid
 * CSS Grid + clamp() typography so planet codes never wrap or overflow
 * from 360px phones to 1920px laptops.
 */
function LiquidSouthIndianChart({
  chart,
  ownerName,
  ownerRole,
  accent,
  varga,
  language,
  compact = false,
  onExpand,
}: {
  chart: JathagamChart;
  ownerName: string;
  ownerRole: 'bride' | 'groom';
  accent: string;
  varga: ActiveVarga;
  language: Language;
  compact?: boolean;
  onExpand?: () => void;
}) {
  const isTa = language === 'ta';
  const vargaData = chart.vargas?.[varga];
  const lagnaRasi = vargaData
    ? vargaData.lagnaRasiIndex
    : varga === 'D1'
      ? chart.lagna.rasiIndex
      : chart.lagna.navamsaRasiIndex;

  const occupantsByRasi = useMemo(() => {
    const map: Record<number, typeof chart.planets> = {};
    for (let i = 0; i < 12; i++) map[i] = [];
    for (const p of chart.planets) {
      const idx = vargaData
        ? vargaData.planetRasis[p.id]
        : varga === 'D1'
          ? p.rasiIndex
          : p.navamsaRasiIndex;
      if (map[idx]) map[idx].push(p);
    }
    return map;
  }, [chart.planets, vargaData, varga]);

  const vargaLabel =
    varga === 'D1'
      ? isTa
        ? 'ராசி (D1)'
        : 'D1 (Rasi)'
      : isTa
        ? 'நவாம்சம் (D9)'
        : 'D9 (Navamsa)';

  const getShortLabel = (p: (typeof chart.planets)[number]) =>
    isTa ? p.tamilShort : p.shortCode;

  return (
    <div
      role={onExpand ? 'button' : undefined}
      tabIndex={onExpand ? 0 : undefined}
      onClick={onExpand}
      onKeyDown={
        onExpand
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onExpand();
              }
            }
          : undefined
      }
      aria-label={onExpand ? `Open fullscreen ${ownerName} ${vargaLabel} chart` : undefined}
      className={`group relative mx-auto aspect-square w-full select-none overflow-hidden rounded-2xl border border-amber-300/25 bg-[#060918]/80 shadow-[inset_0_0_32px_rgba(229,193,88,0.06)] backdrop-blur-xl transition-transform duration-200 ${
        onExpand ? 'cursor-pointer hover:border-amber-300/45 active:scale-[0.99]' : ''
      }`}
    >
      {onExpand && (
        <span className="pointer-events-none absolute right-2 top-2 z-20 flex h-6 w-6 items-center justify-center rounded-lg border border-white/15 bg-[#05060F]/75 text-amber-200/80 opacity-80 transition group-hover:opacity-100">
          <Maximize2 className="h-3 w-3" />
        </span>
      )}

      <div className="grid h-full w-full grid-cols-4 grid-rows-4">
        {Array.from({ length: 16 }).map((_, cellIdx) => {
          const row = Math.floor(cellIdx / 4);
          const col = cellIdx % 4;
          const isCenter = (row === 1 || row === 2) && (col === 1 || col === 2);

          if (isCenter) {
            if (row === 1 && col === 1) {
              return (
                <div
                  key={cellIdx}
                  className="col-span-2 row-span-2 flex flex-col items-center justify-center border border-amber-300/20 bg-gradient-to-br from-[#0A1026]/95 via-[#070B1A]/95 to-[#0D1022]/95 p-2 text-center"
                >
                  <span
                    className="font-medium tracking-wider uppercase"
                    style={{
                      color: accent,
                      fontSize: compact ? 'clamp(8px, 0.7vw, 10px)' : 'clamp(9px, 0.85vw, 11px)',
                    }}
                  >
                    {ownerRole === 'bride' ? (isTa ? 'மணமகள்' : 'Bride') : isTa ? 'மணமகன்' : 'Groom'}
                  </span>
                  <span
                    className="mt-0.5 max-w-full truncate font-serif font-semibold text-white"
                    style={{
                      fontSize: compact ? 'clamp(12px, 1.15vw, 16px)' : 'clamp(14px, 1.5vw, 20px)',
                    }}
                  >
                    {ownerName}
                  </span>
                  <span
                    className="mt-1 font-mono font-medium text-[#F0D788]"
                    style={{
                      fontSize: compact ? 'clamp(9px, 0.78vw, 11px)' : 'clamp(10px, 0.9vw, 12px)',
                    }}
                  >
                    {vargaLabel}
                  </span>
                  <span
                    className="mt-1 max-w-full truncate text-slate-400"
                    style={{
                      fontSize: compact ? 'clamp(8px, 0.65vw, 10px)' : 'clamp(9px, 0.78vw, 11px)',
                    }}
                  >
                    {isTa ? RASIS[lagnaRasi].tamil : RASIS[lagnaRasi].name.split(' ')[0]} ·{' '}
                    {chart.moonRasi.nakshatraName}
                  </span>
                </div>
              );
            }
            return null;
          }

          const rasiIdx = RASIS.findIndex(
            (r) => r.southGridPos.row === row && r.southGridPos.col === col
          );
          const isLagna = rasiIdx === lagnaRasi;
          const occupants = occupantsByRasi[rasiIdx] || [];
          const houseNum = ((rasiIdx - lagnaRasi + 12) % 12) + 1;

          return (
            <div
              key={cellIdx}
              className={`relative flex min-w-0 flex-col justify-between overflow-hidden border border-amber-300/20 bg-white/[0.015] p-1 sm:p-1.5 ${
                isLagna ? 'bg-amber-300/[0.07] shadow-[inset_0_0_14px_rgba(229,193,88,0.14)]' : ''
              }`}
            >
              {isLagna && (
                <svg
                  viewBox="0 0 100 100"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  preserveAspectRatio="none"
                >
                  <line x1="0" y1="22" x2="22" y2="0" stroke="#E5C158" strokeWidth="2.8" />
                  <line x1="0" y1="30" x2="30" y2="0" stroke="#E5C158" strokeWidth="1.2" opacity="0.65" />
                </svg>
              )}

              <div className="flex items-center justify-between gap-0.5 leading-none">
                <span
                  className="font-mono font-semibold tabular-nums"
                  style={{
                    color: isLagna ? '#F0D788' : 'rgba(148,163,184,0.65)',
                    fontSize: compact ? 'clamp(7px, 0.58vw, 9px)' : 'clamp(8px, 0.72vw, 10px)',
                  }}
                >
                  {isLagna ? 'ASC' : `H${houseNum}`}
                </span>
                <span
                  className="truncate text-slate-500/75"
                  style={{
                    fontSize: compact ? 'clamp(6.5px, 0.52vw, 8px)' : 'clamp(7px, 0.62vw, 9px)',
                  }}
                >
                  {isTa ? RASIS[rasiIdx].tamil.slice(0, 3) : RASIS[rasiIdx].sanskrit.slice(0, 3)}
                </span>
              </div>

              <div className="mt-auto flex flex-wrap content-end items-center gap-x-1 gap-y-0.5">
                {occupants.map((p) => {
                  const color = PLANET_META[p.id as PlanetId]?.color || '#E2E8F0';
                  return (
                    <span
                      key={p.id}
                      className="whitespace-nowrap font-mono font-semibold leading-tight"
                      style={{
                        color,
                        fontSize: compact
                          ? 'clamp(8px, 0.72vw, 11px)'
                          : 'clamp(9.5px, 0.92vw, 13px)',
                      }}
                    >
                      {getShortLabel(p)}
                      {p.isRetrograde ? '®' : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CosmicHarmonyBridge({
  harmonyScore,
  label,
  vertical = false,
}: {
  harmonyScore: number;
  label: string;
  vertical?: boolean;
}) {
  if (vertical) {
    return (
      <div className="flex flex-col items-center justify-center py-2">
        <div className="relative h-8 w-px overflow-hidden bg-amber-300/20">
          <motion.span
            className="absolute left-0 top-0 h-4 w-full bg-gradient-to-b from-transparent via-[#E5C158] to-transparent"
            animate={{ y: [-16, 32] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
          />
        </div>
        <div className="my-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-[#080C1D]/90 px-3 py-1 shadow-[0_0_24px_rgba(229,193,88,0.22)]">
          <Sparkles className="h-3 w-3 text-[#E5C158]" />
          <span className="font-mono text-xs font-semibold tabular-nums text-[#F9E8B0]">
            {harmonyScore}% Harmony
          </span>
        </div>
        <div className="relative h-8 w-px overflow-hidden bg-amber-300/20">
          <motion.span
            className="absolute left-0 top-0 h-4 w-full bg-gradient-to-b from-transparent via-[#E5C158] to-transparent"
            animate={{ y: [-16, 32] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'linear', delay: 0.45 }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center px-2">
      <svg viewBox="0 0 120 40" className="w-24 lg:w-28 overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="harmony-beam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F9A8D4" stopOpacity="0.25" />
            <stop offset="50%" stopColor="#E5C158" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        <path
          d="M 0 20 Q 30 6 60 20 T 120 20"
          fill="none"
          stroke="url(#harmony-beam)"
          strokeWidth="2"
        />
        <motion.circle
          r="3.2"
          fill="#F9E8B0"
          animate={{ cx: [4, 116], cy: [20, 20], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.circle
          r="2.4"
          fill="#F9A8D4"
          animate={{ cx: [116, 4], cy: [20, 20], opacity: [0, 0.9, 0.9, 0] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
        />
      </svg>
      <div className="mt-1 flex flex-col items-center rounded-2xl border border-amber-300/35 bg-[#080C1D]/90 px-4 py-2 text-center shadow-[0_0_28px_rgba(229,193,88,0.2)] backdrop-blur-xl">
        <span className="font-mono text-2xl font-semibold tabular-nums text-[#F9E8B0]">
          {harmonyScore}%
        </span>
        <span className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
          {label}
        </span>
      </div>
      <svg viewBox="0 0 120 20" className="mt-1 w-24 lg:w-28" aria-hidden="true">
        <path
          d="M 0 10 Q 60 22 120 10"
          fill="none"
          stroke="url(#harmony-beam)"
          strokeWidth="1.5"
          opacity="0.7"
        />
      </svg>
    </div>
  );
}

export const MarriageChartCompareBoard = memo(function MarriageChartCompareBoard({
  brideName,
  groomName,
  brideChart,
  groomChart,
  harmony,
  language,
}: MarriageChartCompareBoardProps) {
  const [desktopMode, setDesktopMode] = useState<DesktopViewMode>('focused');
  const [activeVarga, setActiveVarga] = useState<ActiveVarga>('D1');
  const [mobileLayout, setMobileLayout] = useState<MobileLayoutMode>('stack');
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState<number>(1);

  const isTa = language === 'ta';
  const harmonyDisplay = activeVarga === 'D1' ? harmony.d1Score : harmony.d9Score;

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const openLightbox = (owner: 'bride' | 'groom', varga: ActiveVarga) => {
    setLightboxZoom(1);
    setLightbox({
      owner,
      ownerName: owner === 'bride' ? brideName : groomName,
      chart: owner === 'bride' ? brideChart : groomChart,
      varga,
    });
  };

  const handleMobileSwipe = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (mobileLayout === 'bride' && info.offset.x < -50) setMobileLayout('groom');
    else if (mobileLayout === 'groom' && info.offset.x > 50) setMobileLayout('bride');
  };

  return (
    <section className="mx-auto w-full max-w-6xl space-y-4 overflow-x-hidden rounded-3xl border border-amber-300/20 bg-[#070B19]/75 p-4 shadow-[0_0_50px_rgba(229,193,88,0.06)] backdrop-blur-xl sm:p-6">
      {/* Section Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#E5C158]">
            {isTa
              ? `${brideName} × ${groomName} · D1 & D9 ஜாதக ஒப்பீடு`
              : `${brideName} × ${groomName} · Visual Chart Comparison`}
          </p>
          <h3 className="mt-0.5 font-serif text-xl sm:text-2xl font-semibold text-white">
            {isTa
              ? 'மணமகள் & மணமகன் கட்ட ஒப்பீடு'
              : 'Side-by-Side Foundation & Destiny Charts'}
          </h3>
        </div>

        {/* DESKTOP Glass View Switcher Bar */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl border border-white/10 bg-[#050814]/90 p-1">
            {(
              [
                { id: 'focused', label: 'Focused Compare' },
                { id: 'matrix', label: 'All-4 Matrix' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDesktopMode(opt.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  desktopMode === opt.id
                    ? 'bg-[#E5C158] text-[#05060F]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* DESKTOP Focused D1 / D9 Flip Switcher */}
      {desktopMode === 'focused' && (
        <div className="hidden md:flex justify-center">
          <div className="inline-flex items-center rounded-2xl border border-amber-300/25 bg-[#050814]/85 p-1 backdrop-blur-xl">
            {(
              [
                { id: 'D1', label: isTa ? 'D1 — ராசி (அடித்தளம்)' : 'D1 — Foundation Chart' },
                { id: 'D9', label: isTa ? 'D9 — நவாம்சம் (ஆயுள் விதி)' : 'D9 — Lifetime Destiny Chart' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveVarga(opt.id)}
                className={`rounded-xl px-5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                  activeVarga === opt.id
                    ? 'bg-gradient-to-r from-[#F0D788] to-[#E5C158] text-[#05060F] shadow-[0_0_20px_rgba(229,193,88,0.28)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MOBILE Sticky Thumb-Friendly Dual Pill Switcher (< 768px) */}
      <div className="sticky top-[56px] z-20 -mx-1 space-y-1.5 rounded-2xl border border-white/10 bg-[#060916]/92 p-2 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'D1', label: isTa ? 'D1 (ராசி)' : 'D1 (Rasi)' },
              { id: 'D9', label: isTa ? 'D9 (நவாம்சம்)' : 'D9 (Navamsa)' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setActiveVarga(opt.id)}
              className={`min-h-[38px] rounded-xl px-2 text-xs font-semibold transition whitespace-nowrap ${
                activeVarga === opt.id
                  ? 'bg-[#E5C158] text-[#05060F]'
                  : 'bg-white/[0.04] text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'stack', label: 'Stack' },
              { id: 'bride', label: 'Bride Only' },
              { id: 'groom', label: 'Groom Only' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMobileLayout(opt.id)}
              className={`min-h-[36px] rounded-xl px-2 text-[11px] font-medium transition whitespace-nowrap ${
                mobileLayout === opt.id
                  ? 'border border-amber-300/45 bg-amber-300/15 text-[#F9E8B0]'
                  : 'border border-white/[0.06] bg-white/[0.02] text-slate-400'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* DESKTOP STAGE */}
      <div className="hidden md:block">
        {desktopMode === 'focused' ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeVarga}
              initial={{ opacity: 0, rotateY: 12, scale: 0.97 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: -12, scale: 0.97 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              style={{ perspective: 1200 }}
              className="grid grid-cols-[minmax(0,380px)_auto_minmax(0,380px)] items-center justify-center gap-4 lg:gap-6"
            >
              <div className="w-full max-w-[380px]">
                <LiquidSouthIndianChart
                  chart={brideChart}
                  ownerName={brideName}
                  ownerRole="bride"
                  accent="#F9A8D4"
                  varga={activeVarga}
                  language={language}
                  onExpand={() => openLightbox('bride', activeVarga)}
                />
              </div>

              <CosmicHarmonyBridge
                harmonyScore={harmonyDisplay}
                label={activeVarga === 'D1' ? 'Daily Bond' : 'Lifetime Bond'}
              />

              <div className="w-full max-w-[380px]">
                <LiquidSouthIndianChart
                  chart={groomChart}
                  ownerName={groomName}
                  ownerRole="groom"
                  accent="#93C5FD"
                  varga={activeVarga}
                  language={language}
                  onExpand={() => openLightbox('groom', activeVarga)}
                />
              </div>
            </motion.div>
          </AnimatePresence>
        ) : (
          /* All-4 Matrix Mode: fits all 4 charts cleanly in a single laptop viewport */
          <div className="grid grid-cols-2 gap-5 lg:gap-8">
            <div className="space-y-3 rounded-2xl border border-[#F9A8D4]/20 bg-[#F9A8D4]/[0.025] p-4">
              <p className="text-center font-serif text-lg font-semibold text-[#F9A8D4]">
                {brideName} · D1 &amp; D9
              </p>
              <div className="grid grid-cols-2 gap-3 justify-items-center">
                <div className="w-full max-w-[240px]">
                  <LiquidSouthIndianChart
                    chart={brideChart}
                    ownerName={brideName}
                    ownerRole="bride"
                    accent="#F9A8D4"
                    varga="D1"
                    language={language}
                    compact
                    onExpand={() => openLightbox('bride', 'D1')}
                  />
                </div>
                <div className="w-full max-w-[240px]">
                  <LiquidSouthIndianChart
                    chart={brideChart}
                    ownerName={brideName}
                    ownerRole="bride"
                    accent="#F9A8D4"
                    varga="D9"
                    language={language}
                    compact
                    onExpand={() => openLightbox('bride', 'D9')}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#93C5FD]/20 bg-[#93C5FD]/[0.025] p-4">
              <p className="text-center font-serif text-lg font-semibold text-[#93C5FD]">
                {groomName} · D1 &amp; D9
              </p>
              <div className="grid grid-cols-2 gap-3 justify-items-center">
                <div className="w-full max-w-[240px]">
                  <LiquidSouthIndianChart
                    chart={groomChart}
                    ownerName={groomName}
                    ownerRole="groom"
                    accent="#93C5FD"
                    varga="D1"
                    language={language}
                    compact
                    onExpand={() => openLightbox('groom', 'D1')}
                  />
                </div>
                <div className="w-full max-w-[240px]">
                  <LiquidSouthIndianChart
                    chart={groomChart}
                    ownerName={groomName}
                    ownerRole="groom"
                    accent="#93C5FD"
                    varga="D9"
                    language={language}
                    compact
                    onExpand={() => openLightbox('groom', 'D9')}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE STAGE (< 768px) */}
      <div className="md:hidden">
        {mobileLayout === 'stack' ? (
          <div className="space-y-1">
            <div className="mx-auto w-full max-w-[300px]">
              <LiquidSouthIndianChart
                chart={brideChart}
                ownerName={brideName}
                ownerRole="bride"
                accent="#F9A8D4"
                varga={activeVarga}
                language={language}
                compact
                onExpand={() => openLightbox('bride', activeVarga)}
              />
            </div>
            <CosmicHarmonyBridge
              harmonyScore={harmonyDisplay}
              label={activeVarga === 'D1' ? 'Daily Bond' : 'Lifetime Bond'}
              vertical
            />
            <div className="mx-auto w-full max-w-[300px]">
              <LiquidSouthIndianChart
                chart={groomChart}
                ownerName={groomName}
                ownerRole="groom"
                accent="#93C5FD"
                varga={activeVarga}
                language={language}
                compact
                onExpand={() => openLightbox('groom', activeVarga)}
              />
            </div>
          </div>
        ) : (
          <motion.div
            key={`${mobileLayout}-${activeVarga}`}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragEnd={handleMobileSwipe}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="mx-auto w-full max-w-[340px]"
          >
            {mobileLayout === 'bride' ? (
              <LiquidSouthIndianChart
                chart={brideChart}
                ownerName={brideName}
                ownerRole="bride"
                accent="#F9A8D4"
                varga={activeVarga}
                language={language}
                onExpand={() => openLightbox('bride', activeVarga)}
              />
            ) : (
              <LiquidSouthIndianChart
                chart={groomChart}
                ownerName={groomName}
                ownerRole="groom"
                accent="#93C5FD"
                varga={activeVarga}
                language={language}
                onExpand={() => openLightbox('groom', activeVarga)}
              />
            )}
            <p className="mt-2 text-center text-[11px] text-slate-400">
              Swipe left/right to switch partner · Tap chart to zoom fullscreen
            </p>
          </motion.div>
        )}
      </div>

      {/* Subtle Bottom D1 / D9 Plain Summary */}
      <div className="grid grid-cols-1 gap-3 border-t border-white/[0.08] pt-3.5 text-xs text-slate-300 sm:grid-cols-2">
        <p>
          <strong className="text-[#F0D788]">
            {isTa ? 'D1 அன்றாட அடித்தளம்' : 'Foundation Outlook'} ({harmony.d1Score}%):
          </strong>{' '}
          {harmony.d1Summary}
        </p>
        <p>
          <strong className="text-[#F0D788]">
            {isTa ? 'D9 நீண்ட கால விதி' : 'Lifetime Destiny'} ({harmony.d9Score}%):
          </strong>{' '}
          {harmony.d9Summary}
        </p>
      </div>

      {/* 1-Tap Fullscreen Zoomable Lightbox */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#03050C]/92 p-4 backdrop-blur-xl"
            onClick={() => setLightbox(null)}
          >
            <div
              className="flex w-full max-w-[540px] flex-col gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-serif text-xl font-semibold text-white">
                    {lightbox.ownerName} · {lightbox.varga === 'D1' ? 'D1 (Rasi)' : 'D9 (Navamsa)'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLightboxZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                    aria-label="Zoom out"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-200 hover:text-white"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-12 text-center font-mono text-xs tabular-nums text-[#F0D788]">
                    {Math.round(lightboxZoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setLightboxZoom((z) => Math.min(1.75, Number((z + 0.25).toFixed(2))))}
                    aria-label="Zoom in"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-200 hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightbox(null)}
                    aria-label="Close fullscreen chart"
                    className="ml-1 flex h-10 w-10 items-center justify-center rounded-xl border border-amber-300/35 bg-amber-300/15 text-[#F9E8B0]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="cosmic-scroll max-h-[78vh] w-full overflow-auto rounded-2xl">
                <div
                  className="mx-auto transition-transform duration-200"
                  style={{ width: `${lightboxZoom * 100}%`, maxWidth: `${lightboxZoom * 520}px` }}
                >
                  <LiquidSouthIndianChart
                    chart={lightbox.chart}
                    ownerName={lightbox.ownerName}
                    ownerRole={lightbox.owner}
                    accent={lightbox.owner === 'bride' ? '#F9A8D4' : '#93C5FD'}
                    varga={lightbox.varga}
                    language={language}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
});
