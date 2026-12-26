import { useState } from 'react';
import { Link2, Sparkles } from 'lucide-react';
import {
  ChartStyle,
  D1D9HarmonySummary,
  JathagamChart,
  Language,
  PlanetId,
} from '../types/astro';
import { VedicChart } from './VedicChart';

interface MarriageChartCompareBoardProps {
  brideName: string;
  groomName: string;
  brideChart: JathagamChart;
  groomChart: JathagamChart;
  harmony: D1D9HarmonySummary;
  language: Language;
}

type ViewMode = 'both' | 'D1' | 'D9';

export function MarriageChartCompareBoard({
  brideName,
  groomName,
  brideChart,
  groomChart,
  harmony,
  language,
}: MarriageChartCompareBoardProps) {
  const [chartStyle, setChartStyle] = useState<ChartStyle>('south');
  const [viewMode, setViewMode] = useState<ViewMode>('both');
  const [brideSelectedPlanet, setBrideSelectedPlanet] = useState<PlanetId | null>(null);
  const [groomSelectedPlanet, setGroomSelectedPlanet] = useState<PlanetId | null>(null);

  const isTa = language === 'ta';
  const showD1 = viewMode === 'both' || viewMode === 'D1';
  const showD9 = viewMode === 'both' || viewMode === 'D9';

  return (
    <section className="glass-panel rounded-2xl border border-[#E5C158]/25 p-5 sm:p-6 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
            {isTa
              ? 'மணமகள் & மணமகன் · D1 & D9 ஒப்பீடு'
              : 'Dual Chart Comparison · D1 (Rasi) & D9 (Navamsa)'}
          </p>
          <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
            {isTa
              ? `${brideName} × ${groomName} ஜாதக ஒப்பீடு`
              : `${brideName} × ${groomName} Side-by-Side Charts`}
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            {isTa
              ? 'ராசி (D1) அன்றாட வாழ்க்கை அடித்தளத்தையும், நவாம்சம் (D9) நீண்ட கால திருமண விதியையும் காட்டுகிறது.'
              : 'D1 reflects everyday marriage foundation while D9 reveals deep long-term destiny, closeness, and post-marriage fortune.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Toggle */}
          <div className="inline-flex rounded-xl border border-white/10 bg-[#080C1D]/90 p-1">
            {(
              [
                { id: 'both', label: 'D1 + D9' },
                { id: 'D1', label: 'D1 Only' },
                { id: 'D9', label: 'D9 Only' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setViewMode(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition whitespace-nowrap ${
                  viewMode === opt.id
                    ? 'bg-[#E5C158] text-[#05060F]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Chart Style Toggle */}
          <div className="inline-flex rounded-xl border border-white/10 bg-[#080C1D]/90 p-1">
            {(
              [
                { id: 'south', label: isTa ? 'தென்னிந்திய' : 'South Square' },
                { id: 'north', label: isTa ? 'வடஇந்திய' : 'North Diamond' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChartStyle(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition whitespace-nowrap ${
                  chartStyle === opt.id
                    ? 'bg-white/15 text-[#F9E8B0]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Golden Alignment Bar connecting Bride & Groom D1 + D9 */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E5C158]/30 bg-gradient-to-r from-[#F9A8D4]/[0.06] via-[#E5C158]/[0.10] to-[#93C5FD]/[0.06] p-4 sm:grid-cols-3 sm:items-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#F9A8D4]">
            {isTa ? 'D1 அன்றாட அடித்தளம்' : 'D1 Foundation Harmony'}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-xl font-semibold tabular-nums text-white">
              {harmony.d1Score}%
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <span
                className="block h-full rounded-full bg-gradient-to-r from-[#F9A8D4] to-[#E5C158]"
                style={{ width: `${harmony.d1Score}%` }}
              />
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-300">{harmony.d1Summary}</p>
        </div>

        <div className="flex flex-col items-center justify-center border-y border-[#E5C158]/20 py-2.5 text-center sm:border-x sm:border-y-0 sm:px-3">
          <div className="inline-flex items-center gap-1.5 text-[#F0D788]">
            <Link2 className="h-3.5 w-3.5 text-[#E5C158]" />
            <span className="font-mono text-[10px] uppercase tracking-widest">
              {isTa ? 'ஒத்திசைவு' : 'D1 × D9 Link'}
            </span>
            <Sparkles className="h-3.5 w-3.5 text-[#E5C158]" />
          </div>
          <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#F9E8B0]">
            {harmony.overallHarmony}%
          </p>
          <p className="text-[11px] text-slate-300">{harmony.label}</p>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#93C5FD]">
            {isTa ? 'D9 நீண்ட கால விதி' : 'D9 Destiny & Closeness'}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-xl font-semibold tabular-nums text-white">
              {harmony.d9Score}%
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <span
                className="block h-full rounded-full bg-gradient-to-r from-[#E5C158] to-[#93C5FD]"
                style={{ width: `${harmony.d9Score}%` }}
              />
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-300">{harmony.d9Summary}</p>
        </div>
      </div>

      {/* Side-by-Side Bride & Groom Chart Panels */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Bride Panel */}
        <div className="rounded-2xl border border-[#F9A8D4]/25 bg-[#F9A8D4]/[0.03] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#F9A8D4]">
                {isTa ? 'மணமகள் ஜாதகம்' : 'Bride’s Charts'}
              </p>
              <h4 className="font-serif text-xl font-semibold text-white">{brideName}</h4>
            </div>
            <span className="font-mono text-[10px] text-[#E5C158]/80">
              {viewMode === 'both' ? 'D1 + D9' : viewMode}
            </span>
          </div>
          <div className={`grid grid-cols-1 gap-4 ${viewMode === 'both' ? 'md:grid-cols-2' : ''}`}>
            {showD1 && (
              <VedicChart
                chart={brideChart}
                type="D1"
                style={chartStyle}
                language={language}
                selectedPlanet={brideSelectedPlanet}
                onSelectPlanet={setBrideSelectedPlanet}
                title={isTa ? 'ராசி கட்டம் (D1)' : 'Rasi (D1)'}
              />
            )}
            {showD9 && (
              <VedicChart
                chart={brideChart}
                type="D9"
                style={chartStyle}
                language={language}
                selectedPlanet={brideSelectedPlanet}
                onSelectPlanet={setBrideSelectedPlanet}
                title={isTa ? 'நவாம்சம் (D9)' : 'Navamsa (D9)'}
              />
            )}
          </div>
        </div>

        {/* Groom Panel */}
        <div className="rounded-2xl border border-[#93C5FD]/25 bg-[#93C5FD]/[0.03] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#93C5FD]">
                {isTa ? 'மணமகன் ஜாதகம்' : 'Groom’s Charts'}
              </p>
              <h4 className="font-serif text-xl font-semibold text-white">{groomName}</h4>
            </div>
            <span className="font-mono text-[10px] text-[#E5C158]/80">
              {viewMode === 'both' ? 'D1 + D9' : viewMode}
            </span>
          </div>
          <div className={`grid grid-cols-1 gap-4 ${viewMode === 'both' ? 'md:grid-cols-2' : ''}`}>
            {showD1 && (
              <VedicChart
                chart={groomChart}
                type="D1"
                style={chartStyle}
                language={language}
                selectedPlanet={groomSelectedPlanet}
                onSelectPlanet={setGroomSelectedPlanet}
                title={isTa ? 'ராசி கட்டம் (D1)' : 'Rasi (D1)'}
              />
            )}
            {showD9 && (
              <VedicChart
                chart={groomChart}
                type="D9"
                style={chartStyle}
                language={language}
                selectedPlanet={groomSelectedPlanet}
                onSelectPlanet={setGroomSelectedPlanet}
                title={isTa ? 'நவாம்சம் (D9)' : 'Navamsa (D9)'}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
