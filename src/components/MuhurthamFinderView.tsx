import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, Clock, ShieldCheck } from 'lucide-react';
import { BirthProfile, JathagamChart, MuhurthamEventType, MuhurthamWindow } from '../types/astro';
import { findTopMuhurthamsAsync, MUHURTHAM_EVENT_OPTIONS } from '../lib/muhurthamEngine';

interface MuhurthamFinderViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

export function MuhurthamFinderView({ profile, chart }: MuhurthamFinderViewProps) {
  const [eventType, setEventType] = useState<MuhurthamEventType>('business');
  const [startDate, setStartDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });
  const endDateLabel = useMemo(() => {
    const [y, m, d] = startDate.split('-').map(Number);
    const end = new Date(y, (m || 1) - 1, (d || 1) + 29);
    return Number.isNaN(end.getTime())
      ? ''
      : end.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }, [startDate]);

  const [windows, setWindows] = useState<MuhurthamWindow[]>([]);
  const [scanning, setScanning] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setScanning(true);
    void findTopMuhurthamsAsync(chart, eventType, 30, startDate, 6).then((result) => {
      if (!cancelled) {
        setWindows(result);
        setScanning(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [chart, eventType, startDate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-8"
    >
      <section className="glass-panel rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
              Personal Subha Muhurtham · 30-Day Window
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-white">
              Subha Muhurtham Finder (சுப முகூர்த்தம்)
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Scans real daily Panchangam (Tithi, Nakshatra, Yoga, Karana) against {profile.name}’s Janma Nakshatra ({chart.moonRasi.nakshatraName}) — automatically avoiding Rahu Kalam, Yamagandam, and Chandrashtama.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-white/12 bg-[#080C1D]/90 px-3 py-1.5">
              <label htmlFor="muhurtham-start" className="text-[11px] text-slate-400 whitespace-nowrap">
                Window Start
              </label>
              <input
                id="muhurtham-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent font-mono text-xs text-white outline-none [color-scheme:dark]"
              />
              {endDateLabel && (
                <span className="hidden sm:inline font-mono text-[10px] text-[#E5C158]/80 whitespace-nowrap">
                  → {endDateLabel}
                </span>
              )}
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] px-3 py-2 text-[11px] text-emerald-300 whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Chandrashtama Filtered</span>
            </div>
          </div>
        </div>

        {/* Event Type Selector */}
        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {MUHURTHAM_EVENT_OPTIONS.map((opt) => {
            const active = eventType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setEventType(opt.id)}
                className={`rounded-xl border px-4 py-3 text-left transition ${
                  active
                    ? 'border-[#E5C158]/60 bg-[#E5C158]/14 text-[#F9E8B0]'
                    : 'border-white/[0.08] bg-white/[0.02] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <p className="text-xs font-semibold">{opt.label}</p>
                <p className="mt-0.5 text-[10px] opacity-80">{opt.tamil}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Top 3 Auspicious Windows */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {scanning && windows.length === 0 &&
          Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="glass-panel h-72 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]"
            />
          ))}
        {windows.map((w) => (
          <div
            key={w.isoDate}
            className={`glass-panel flex flex-col justify-between rounded-2xl p-6 ${
              w.rank === 1 ? 'border-[#E5C158]/50 shadow-[0_0_40px_rgba(229,193,88,0.10)]' : ''
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] text-[#E5C158]">
                    {w.rank === 1 ? 'TOP PICK · #1' : `OPTION #${w.rank}`}
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-white">
                    {w.displayDate}
                  </h2>
                  <p className="text-xs text-slate-300">
                    {w.weekday} ({w.weekdayTamil})
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-300">
                    {w.score}%
                  </div>
                  <div className="text-[10px] text-slate-400">Shubha Score</div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-[#E5C158]/25 bg-[#E5C158]/[0.07] px-3.5 py-2.5 text-sm font-medium text-[#F9E8B0]">
                <Clock className="h-4 w-4 shrink-0 text-[#E5C158]" />
                <span>{w.timeWindow}</span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-y border-white/[0.08] py-4 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400">Tithi</span>
                  <p className="font-medium text-white">{w.tithi}</p>
                  <p className="text-[10px] text-slate-500">{w.paksha}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400">Nakshatra</span>
                  <p className="font-medium text-white">{w.nakshatra}</p>
                  <p className="text-[10px] text-slate-500">{w.nakshatraTamil}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400">Yoga / Karana</span>
                  <p className="font-medium text-white">{w.yoga}</p>
                  <p className="text-[10px] text-slate-500">{w.karana} Karana</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400">Tarabalam</span>
                  <p className="font-medium text-emerald-300">{w.tarabalamName}</p>
                  <p className="text-[10px] text-slate-500">Chandra H{w.chandrabalamHouse}</p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">
                {w.highlightReason}
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-[11px] text-slate-400">
              <div className="flex items-center gap-1.5 text-slate-200 font-medium mb-1">
                <CalendarClock className="h-3.5 w-3.5 text-[#E5C158]" />
                Avoided Inauspicious Slots
              </div>
              <p>Rahu Kalam: {w.avoidedRahuKalam}</p>
              <p>Yamagandam: {w.avoidedYamagandam}</p>
            </div>
          </div>
        ))}
      </section>
    </motion.div>
  );
}
