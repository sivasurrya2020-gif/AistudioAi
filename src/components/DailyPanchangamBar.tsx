import { memo, useMemo } from 'react';
import { Clock, ShieldAlert, ShieldCheck, Sun } from 'lucide-react';
import { BirthProfile, JathagamChart } from '../types/astro';
import { calculateDailyPanchangam } from '../lib/panchangamAndPrashna';

interface DailyPanchangamBarProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

export const DailyPanchangamBar = memo(function DailyPanchangamBar({
  profile,
  chart,
}: DailyPanchangamBarProps) {
  const data = useMemo(() => calculateDailyPanchangam(chart), [chart]);
  const isTa = profile.language === 'ta';

  const taraColor =
    data.tarabalam.quality === 'Favorable'
      ? 'text-emerald-300'
      : data.tarabalam.quality === 'Caution'
        ? 'text-amber-300'
        : 'text-sky-300';

  const gowriColor =
    data.gowriPanchangam.quality === 'Auspicious'
      ? 'text-emerald-300'
      : data.gowriPanchangam.quality === 'Inauspicious'
        ? 'text-rose-300'
        : 'text-slate-200';

  return (
    <section
      className={`mb-6 rounded-2xl border p-4 sm:px-5 sm:py-3.5 backdrop-blur-xl ${
        data.chandrashtama.isActive
          ? 'border-amber-400/50 bg-gradient-to-r from-amber-950/60 via-rose-950/35 to-[#0B1026]/80'
          : 'border-[#E5C158]/16 bg-[#090E22]/75'
      }`}
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Left: Today header & Chandrashtama Shield */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Sun className="h-4 w-4 shrink-0 text-[#E5C158]" />
            <div className="text-xs">
              <span className="font-semibold text-white">Today&apos;s Energy</span>
              <span className="ml-2 text-slate-400">
                {data.dateLabel} · {isTa ? data.currentMoonNakTamil : data.currentMoonNakName} ({data.tithiName})
              </span>
            </div>
          </div>

          {data.chandrashtama.isActive ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {isTa ? 'சந்திராஷ்டமம் எச்சரிக்கை' : 'Chandrashtama Active'}
                {data.chandrashtama.endTimeLabel ? ` · Ends ${data.chandrashtama.endTimeLabel}` : ''}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300/95">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{isTa ? 'சந்திராஷ்டமம் இல்லை' : 'Chandrashtama Shield Clear'}</span>
            </div>
          )}
        </div>

        {/* Right: Key live Panchangam metrics */}
        <div className="grid grid-cols-2 gap-x-5 gap-y-2 border-t border-white/[0.07] pt-2.5 text-[11px] sm:flex sm:flex-wrap sm:items-center xl:border-0 xl:pt-0">
          <div>
            <span className="text-slate-400">Tarabalam: </span>
            <span className={`font-semibold ${taraColor}`}>
              {isTa ? data.tarabalam.tamilName : `${data.tarabalam.name} (${data.tarabalam.taraNumber}/9)`}
            </span>
          </div>

          <div>
            <span className="text-slate-400">Gowri: </span>
            <span className={`font-semibold ${gowriColor}`}>
              {isTa ? data.gowriPanchangam.tamilName : data.gowriPanchangam.currentName}
            </span>
          </div>

          <div className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-rose-300/80" />
            <span className="text-slate-400">Rahu: </span>
            <span className="font-mono tabular-nums text-slate-200">{data.rahuKalam}</span>
          </div>

          <div>
            <span className="text-slate-400">Subha Hora: </span>
            <span className="font-mono tabular-nums text-[#F0D788]">
              {isTa ? data.bestSubhaHora.tamilPlanet : data.bestSubhaHora.planet} · {data.bestSubhaHora.windowLabel}
            </span>
          </div>
        </div>
      </div>

      {data.chandrashtama.isActive && (
        <p className="mt-2 border-t border-amber-400/20 pt-2 text-[11px] text-amber-100/90">
          {data.chandrashtama.note}
        </p>
      )}
    </section>
  );
});
