import {
  convert12HourTo24Hour,
  parse24HourTo12Hour,
  TimePeriod,
} from '../lib/timeFormat';

interface TimePicker12HourProps {
  value: string; // Stored internally as 24-hour "HH:MM"
  onChange: (nextTob24: string) => void;
  disabled?: boolean;
  idPrefix?: string;
}

const HOURS_12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function TimePicker12Hour({
  value,
  onChange,
  disabled = false,
  idPrefix = 'birth-time',
}: TimePicker12HourProps) {
  const { hour12, minute, period } = parse24HourTo12Hour(value);

  const handleHourChange = (nextH: string) => {
    onChange(convert12HourTo24Hour(nextH, minute, period));
  };

  const handleMinuteChange = (nextM: string) => {
    onChange(convert12HourTo24Hour(hour12, nextM, period));
  };

  const handlePeriodChange = (nextPeriod: TimePeriod) => {
    onChange(convert12HourTo24Hour(hour12, minute, nextPeriod));
  };

  return (
    <div
      className={`grid grid-cols-[1fr_1fr_auto] items-center gap-2 ${
        disabled ? 'pointer-events-none opacity-40' : ''
      }`}
    >
      <select
        id={`${idPrefix}-hour`}
        value={hour12}
        disabled={disabled}
        onChange={(e) => handleHourChange(e.target.value)}
        aria-label="Hour (01 to 12)"
        className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-2.5 py-2 font-mono text-xs tabular-nums text-white outline-none transition focus:border-[#E5C158]/60"
      >
        {HOURS_12.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>

      <select
        id={`${idPrefix}-minute`}
        value={minute}
        disabled={disabled}
        onChange={(e) => handleMinuteChange(e.target.value)}
        aria-label="Minute (00 to 59)"
        className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-2.5 py-2 font-mono text-xs tabular-nums text-white outline-none transition focus:border-[#E5C158]/60"
      >
        {MINUTES_60.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>

      <div
        role="group"
        aria-label="AM or PM"
        className="inline-flex rounded-xl border border-white/10 bg-[#080C1D]/90 p-0.5"
      >
        {(['AM', 'PM'] as const).map((opt) => {
          const active = period === opt;
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => handlePeriodChange(opt)}
              aria-pressed={active}
              className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-semibold transition whitespace-nowrap ${
                active
                  ? 'bg-[#E5C158] text-[#05060F] shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}
