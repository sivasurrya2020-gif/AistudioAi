export type TimePeriod = 'AM' | 'PM';

export interface Time12Parts {
  hour12: string; // '01'..'12'
  minute: string; // '00'..'59'
  period: TimePeriod;
}

/**
 * Parses a 24-hour "HH:MM" string into strict 12-hour parts ('01'..'12', '00'..'59', 'AM'|'PM').
 */
export function parse24HourTo12Hour(tob24?: string): Time12Parts {
  const safe = tob24 && /^\d{1,2}:\d{1,2}$/.test(tob24.trim()) ? tob24.trim() : '09:30';
  const [rawH, rawM] = safe.split(':').map((n) => Number(n));
  const h24 = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 9;
  const min = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 30;
  const period: TimePeriod = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

  return {
    hour12: String(h12).padStart(2, '0'),
    minute: String(min).padStart(2, '0'),
    period,
  };
}

/**
 * Accurately converts 12-hour AM/PM selection to 24-hour "HH:MM" for astronomy-engine:
 *  - 12:xx AM -> 00:xx
 *  - 01:xx AM .. 11:xx AM -> 01:xx .. 11:xx
 *  - 12:xx PM -> 12:xx
 *  - 01:xx PM .. 11:xx PM -> 13:xx .. 23:xx
 */
export function convert12HourTo24Hour(
  hour12: string | number,
  minute: string | number,
  period: TimePeriod
): string {
  const parsedH = Number(hour12);
  const h12 = Number.isFinite(parsedH) ? Math.max(1, Math.min(12, Math.floor(parsedH))) : 12;
  const parsedM = Number(minute);
  const min = Number.isFinite(parsedM) ? Math.max(0, Math.min(59, Math.floor(parsedM))) : 0;

  let h24: number;
  if (period === 'AM') {
    h24 = h12 === 12 ? 0 : h12;
  } else {
    h24 = h12 === 12 ? 12 : h12 + 12;
  }

  return `${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/**
 * Formats a 24-hour "HH:MM" string strictly as "hh:mm AM/PM" (e.g., "06:45 PM").
 */
export function formatTime12Hour(tob24?: string, timeUnknown = false): string {
  if (timeUnknown) return 'Unknown Time';
  const { hour12, minute, period } = parse24HourTo12Hour(tob24);
  return `${hour12}:${minute} ${period}`;
}
