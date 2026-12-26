import { useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Share2, ShieldCheck, Sunrise } from 'lucide-react';
import { BirthProfile, ChartStyle, JathagamChart, PlanetId, VargaType } from '../types/astro';
import { PLANET_META } from '../lib/constants';
import { downloadLuxuryJathagamHtml } from '../lib/pdfReport';
import { downloadCosmicStoryCard } from '../lib/cosmicCard';
import { getPublicSingleRemedy } from '../lib/singleRemedy';
import { formatTime12Hour } from '../lib/timeFormat';
import { VedicChart } from './VedicChart';
import { VerifyChartModal } from './VerifyChartModal';

interface JathagamViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
  onSwitchTab: (tab: 'predictions' | 'dasa' | 'prashna' | 'chat' | 'voice') => void;
}

const DIGNITY_COLORS: Record<string, string> = {
  Exalted: 'text-emerald-300',
  Own: 'text-[#E5C158]',
  Friendly: 'text-sky-300',
  Neutral: 'text-slate-300',
  Enemy: 'text-amber-300',
  Debilitated: 'text-rose-400',
};

const SECONDARY_VARGAS: { id: VargaType; label: string; focus: string }[] = [
  { id: 'D9', label: 'D9 Navamsa', focus: 'Marriage' },
  { id: 'D10', label: 'D10 Dasamsa', focus: 'Career' },
  { id: 'D4', label: 'D4 Chaturthamsa', focus: 'Property' },
  { id: 'D7', label: 'D7 Saptamsa', focus: 'Children' },
  { id: 'D2', label: 'D2 Hora', focus: 'Wealth' },
];

export function JathagamView({ profile, chart, onSwitchTab }: JathagamViewProps) {
  const [chartStyle, setChartStyle] = useState<ChartStyle>('south');
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetId | null>('Jupiter');
  const [secondaryVarga, setSecondaryVarga] = useState<VargaType>('D9');
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const lang = profile.language;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-8"
    >
      {/* Hero Summary Row */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-wide text-[#E5C158]/90">
              {chart.ayanamsaName} · {chart.ayanamsaDegrees.toFixed(4)}°
              {chart.isPrashnaFallback ? ' · Prashna Fallback Time' : ''}
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              {profile.name}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {profile.dob} · {profile.timeUnknown ? 'Unknown time (solar noon)' : formatTime12Hour(profile.tob)} · {profile.placeName} ({profile.utcOffsetLabel})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-white/10 bg-[#080C1D]/90 p-1">
              <button
                type="button"
                onClick={() => setChartStyle('south')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  chartStyle === 'south'
                    ? 'bg-[#E5C158] text-[#05060F]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                South Indian
              </button>
              <button
                type="button"
                onClick={() => setChartStyle('north')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  chartStyle === 'north'
                    ? 'bg-[#E5C158] text-[#05060F]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                North Indian
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowVerifyModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:border-[#E5C158]/45 hover:text-[#F0D788] whitespace-nowrap"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#E5C158]" />
              Verify My Chart
            </button>
            <button
              type="button"
              onClick={() => downloadCosmicStoryCard(profile, chart)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:border-[#E5C158]/45 hover:text-[#F0D788] whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5 text-[#E5C158]" />
              Share Cosmic Card
            </button>
            <button
              type="button"
              onClick={() => downloadLuxuryJathagamHtml(profile, chart)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5C158]/45 bg-[#E5C158]/12 px-3.5 py-2 text-xs font-semibold text-[#F0D788] transition hover:bg-[#E5C158]/22 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Download Luxury Jathagam PDF
            </button>
          </div>
        </div>

        {/* Key Identity Strip */}
        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/[0.08] pt-5 lg:grid-cols-4">
          <div>
            <p className="text-[11px] text-slate-400">Lagna (Ascendant)</p>
            <p className="mt-1 font-serif text-xl font-semibold text-white">
              {lang === 'ta' ? chart.lagna.rasiTamil : chart.lagna.rasiName.split(' ')[0]}
            </p>
            <p className="font-mono text-[11px] tabular-nums text-[#E5C158]">
              {chart.lagna.dms} · {chart.lagna.nakshatraName} P{chart.lagna.pada}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-400">Janma Rasi (Moon Sign)</p>
            <p className="mt-1 font-serif text-xl font-semibold text-white">
              {lang === 'ta' ? chart.moonRasi.tamil : chart.moonRasi.name.split(' ')[0]}
            </p>
            <p className="text-[11px] text-slate-300">
              {lang === 'ta' ? chart.moonRasi.nakshatraTamil : chart.moonRasi.nakshatraName} · Pada {chart.moonRasi.pada}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-400">Active Mahadasha / Bhukti</p>
            <p className="mt-1 font-serif text-xl font-semibold text-white">
              {chart.currentDasa.maha.lord} — {chart.currentDasa.bhukti.lord}
            </p>
            <p className="font-mono text-[11px] tabular-nums text-emerald-300/90">
              Antara: {chart.currentDasa.antara.lord} (till {chart.currentDasa.antara.endDate})
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-400">SAV Total & Sevvaai</p>
            <p className="mt-1 font-serif text-xl font-semibold text-white">
              {chart.ashtakavarga.totalBindus} Bindus
            </p>
            <p className="font-mono text-[11px] tabular-nums text-slate-300">
              Sevvaai: {chart.manglikStatus.hasSevvaaiDosham ? chart.manglikStatus.severity : chart.manglikStatus.isCancelled ? 'Cancelled' : 'Clear'} · Papa {chart.papasamyamScore}
            </p>
          </div>
        </div>

        {chart.vakkiyamNote && (
          <p className="mt-4 border-t border-white/[0.06] pt-3 text-xs text-amber-200/85">
            Vakkiyam Reference Note: {chart.vakkiyamNote}
          </p>
        )}
      </section>

      {/* Divisional Charts (Varga Suite) Switcher + Side-by-Side Interactive Charts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-white">
              Divisional Charts (Varga Suite)
            </h2>
            <p className="text-xs text-slate-400">
              D1 Rasi paired with your chosen harmonic Varga: {chart.vargas[secondaryVarga].focus}.
            </p>
          </div>
          <div className="cosmic-scroll flex items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-[#080C1D]/90 p-1">
            {SECONDARY_VARGAS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSecondaryVarga(v.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  secondaryVarga === v.id
                    ? 'bg-[#E5C158] text-[#05060F]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {v.id} · {v.focus}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <VedicChart
            chart={chart}
            type="D1"
            style={chartStyle}
            language={lang}
            selectedPlanet={selectedPlanet}
            onSelectPlanet={setSelectedPlanet}
          />
          <VedicChart
            chart={chart}
            type={secondaryVarga}
            style={chartStyle}
            language={lang}
            selectedPlanet={selectedPlanet}
            onSelectPlanet={setSelectedPlanet}
          />
        </div>
      </section>

      {/* Sarvashtakavarga (SAV) 12-House Bindu Heatmap & Shadbala Planet Strength */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-white">
                Sarvashtakavarga (SAV) Bindu Heatmap
              </h2>
              <p className="text-xs text-slate-400">
                28+ bindus = strong positive · 30+ = golden breakthrough · &lt;25 = transit caution.
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#E5C158]">
              Total: {chart.ashtakavarga.totalBindus} Bindus
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {chart.ashtakavarga.sarvaByHouse.map((bindu, idx) => {
              const house = chart.houses[idx];
              const isHigh = bindu >= 30;
              const isGood = bindu >= 28 && bindu < 30;
              const isLow = bindu < 25;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 text-center transition ${
                    isHigh
                      ? 'border-emerald-400/50 bg-emerald-500/[0.14] shadow-[0_0_24px_rgba(52,211,153,0.12)]'
                      : isGood
                        ? 'border-[#E5C158]/40 bg-[#E5C158]/[0.10]'
                        : isLow
                          ? 'border-rose-400/40 bg-rose-500/[0.10]'
                          : 'border-white/[0.08] bg-white/[0.02]'
                  }`}
                >
                  <p className="font-mono text-[10px] text-slate-400">
                    H{idx + 1} · {house.rasiName.slice(0, 3)}
                  </p>
                  <p
                    className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                      isHigh
                        ? 'text-emerald-300'
                        : isGood
                          ? 'text-[#F0D788]'
                          : isLow
                            ? 'text-rose-300'
                            : 'text-white'
                    }`}
                  >
                    {bindu}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {isHigh ? 'Peak' : isGood ? 'Strong' : isLow ? 'Caution' : 'Steady'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <h2 className="font-serif text-2xl font-semibold text-white">
            Shadbala Strength %
          </h2>
          <p className="text-xs text-slate-400">
            Combined Sthana, Dig, Kala, Cheshta, Naisargika & Drik Bala scores.
          </p>
          <div className="mt-5 space-y-3">
            {chart.shadbala.map((s) => {
              const color = PLANET_META[s.planet].color;
              return (
                <div key={s.planet} className="space-y-1">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-medium" style={{ color }}>
                      {s.planet}{' '}
                      <span className="text-[11px] text-slate-400">{s.tamilName}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-200">
                      {s.scorePercent}% · {s.rupas}R ·{' '}
                      <span className={s.scorePercent >= 70 ? 'text-emerald-300' : s.scorePercent < 50 ? 'text-rose-300' : 'text-slate-400'}>
                        {s.tier}
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${s.scorePercent}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Auto Yoga & Dosha Activation Scanner */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-white">
              Auto Yoga & Dosha Activation Scanner
            </h2>
            <p className="text-xs text-slate-400">
              Classical Yogas (Gajakesari, Pancha Mahapurusha, Neecha Bhanga, Vipareeta, Budhaditya, Dharma-Karma) & Doshas with exact Dasa-Bhukti activation years.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#E5C158]">
            {chart.yogaScan.length} Detected
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {chart.yogaScan.map((y) => {
            const isYoga = y.type === 'Yoga';
            const statusTone =
              y.status === 'Active'
                ? isYoga
                  ? 'text-emerald-300 border-emerald-400/35 bg-emerald-500/[0.08]'
                  : 'text-rose-300 border-rose-400/35 bg-rose-500/[0.07]'
                : y.status === 'Cancelled'
                  ? 'text-sky-300 border-sky-400/30 bg-sky-500/[0.05]'
                  : 'text-slate-300 border-white/[0.09] bg-white/[0.02]';
            return (
              <div key={y.id} className={`rounded-2xl border p-4 ${statusTone}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{y.name}</h3>
                    <p className="text-[11px] text-[#E5C158]/85">{y.tamilName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {y.strengthPct}%
                    </span>
                    <div className="text-[10px] font-medium">{y.status}</div>
                  </div>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-200">{y.detail}</p>
                {y.activationPeriods.length > 0 && (
                  <p className="mt-2.5 border-t border-white/10 pt-2 font-mono text-[10px] text-[#F0D788]">
                    Trigger: {y.activationPeriods.join(' · ')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Single Personalized Daily Prayer (Brahma Muhurtham) */}
      {(() => {
        const single = getPublicSingleRemedy(chart, lang);
        return (
          <section className="rounded-2xl border border-[#E5C158]/35 bg-gradient-to-br from-[#E5C158]/[0.08] via-[#0B1024]/90 to-[#070B1A]/90 p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/35 bg-[#E5C158]/15 text-[#F0D788]">
                <Sunrise className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
                  {lang === 'ta'
                    ? `தினசரி அமைதியான வழிபாடு · ${single.timeWindow}`
                    : `Daily Brahma Muhurtham Prayer · ${single.timeWindow}`}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-white">
                  {single.deity}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">
                  {single.message}
                </p>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Navagraha Precision Ephemeris Table */}
      <section className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-white">
              Navagraha Positions & Paarvai
            </h2>
            <p className="text-xs text-slate-400">
              Exact sidereal longitudes, Nakshatra Pada, D9 Navamsa, Dignity, Retrograde (Vakra), Combustion (Asthamanam), and house aspects.
            </p>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-slate-400">
            Click any row to highlight aspects
          </span>
        </div>

        <div className="cosmic-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] font-medium text-slate-400">
                <th className="px-5 py-3">Planet</th>
                <th className="px-3 py-3">Rasi</th>
                <th className="px-3 py-3">Degree</th>
                <th className="px-3 py-3">Nakshatra / Pada</th>
                <th className="px-3 py-3">House</th>
                <th className="px-3 py-3">D9 Navamsa</th>
                <th className="px-3 py-3">Dignity</th>
                <th className="px-3 py-3">Motion / State</th>
                <th className="px-5 py-3">Aspects (Paarvai)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {chart.planets.map((p) => {
                const isSel = selectedPlanet === p.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedPlanet(isSel ? null : p.id)}
                    className={`cursor-pointer transition ${
                      isSel ? 'bg-[#E5C158]/[0.08]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="px-5 py-3 font-medium">
                      <div className="flex flex-col">
                        <span style={{ color: PLANET_META[p.id].color }}>
                          {p.sanskritName}
                        </span>
                        <span className="text-[11px] text-slate-400">{p.tamilName}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-200">
                      <div>{p.rasiName.split(' ')[0]}</div>
                      <div className="text-[11px] text-slate-500">{p.rasiTamil}</div>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-white">{p.dms}</td>
                    <td className="px-3 py-3 text-slate-200">
                      <div>
                        {p.nakshatraName} <span className="font-mono text-[#E5C158]">P{p.pada}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">{p.nakshatraTamil}</div>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-200">
                      H{p.house}
                      {p.lordOfHouses.length > 0 && (
                        <span className="ml-1 text-[10px] text-slate-500">
                          (L:{p.lordOfHouses.join(',')})
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-300">
                      {p.navamsaRasiName.split(' ')[0]}
                    </td>
                    <td className={`px-3 py-3 font-medium ${DIGNITY_COLORS[p.dignity]}`}>
                      <div>{p.dignity}</div>
                      <div className="text-[11px] opacity-80">{p.dignityTamil}</div>
                    </td>
                    <td className="px-3 py-3 text-slate-300">
                      {[
                        p.isRetrograde ? (p.id === 'Rahu' || p.id === 'Ketu' ? 'Vakra (Node)' : 'Vakra (R)') : 'Direct',
                        p.isCombust ? 'Asthamanam' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-slate-300">
                      Houses {p.aspectsHouses.join(', ')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 12 Bhavas Deep Dive */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-white">12 Bhava Deep Dive</h2>
            <p className="mt-1 text-xs text-slate-400">
              Lordship, occupants, SAV bindus, and planetary aspects for every house from Lagna to Viraya Sthanam.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onSwitchTab('dasa')}
              className="rounded-xl border border-white/12 px-3.5 py-2 text-xs text-slate-200 hover:border-[#E5C158]/40 hover:text-[#F0D788]"
            >
              Open Dasa &amp; Kochara
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('predictions')}
              className="rounded-xl bg-[#E5C158]/15 px-3.5 py-2 text-xs font-semibold text-[#F0D788] hover:bg-[#E5C158]/25"
            >
              Full 5-Dimension Predictions
            </button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {chart.houses.map((h, i) => (
            <div
              key={h.houseNumber}
              className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#E5C158]">
                  House {h.houseNumber}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  SAV {chart.ashtakavarga.sarvaByHouse[i]}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-white">
                {lang === 'ta' ? h.tamilName : h.sanskritName}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">
                {h.signification}
              </p>
              <div className="mt-2.5 space-y-0.5 border-t border-white/[0.06] pt-2 text-[11px] text-slate-300">
                <p>
                  Lord: <span className="text-white">{h.lord}</span> in H{h.lordHouse} ({h.lordDignity})
                </p>
                <p className="truncate">
                  Occupants: {h.occupants.length ? h.occupants.join(', ') : 'Empty'}
                </p>
                <p className="truncate text-slate-400">
                  Aspect: {h.aspectedBy.length ? h.aspectedBy.join(', ') : 'None'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {showVerifyModal && (
        <VerifyChartModal
          profile={profile}
          chart={chart}
          onClose={() => setShowVerifyModal(false)}
        />
      )}
    </motion.div>
  );
}
