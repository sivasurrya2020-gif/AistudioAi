import * as Astronomy from 'astronomy-engine';
import { JathagamChart, MuhurthamEventType, MuhurthamWindow } from '../types/astro';
import { NAKSHATRAS } from './constants';
import { getLahiriAyanamsa, norm360 } from './vedicEngine';

const NAK_SPAN = 360 / 27;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_TAMIL = ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'];

const RAHU_KALAM = ['4:30 PM – 6:00 PM', '7:30 AM – 9:00 AM', '3:00 PM – 4:30 PM', '12:00 PM – 1:30 PM', '1:30 PM – 3:00 PM', '10:30 AM – 12:00 PM', '9:00 AM – 10:30 AM'];
const YAMAGANDAM = ['12:00 PM – 1:30 PM', '10:30 AM – 12:00 PM', '9:00 AM – 10:30 AM', '7:30 AM – 9:00 AM', '6:00 AM – 7:30 AM', '3:00 PM – 4:30 PM', '1:30 PM – 3:00 PM'];

// Safe daytime Muhurtham hour windows avoiding Rahu Kalam & Yamagandam per weekday
const SAFE_WINDOWS: Record<number, string[]> = {
  0: ['9:00 AM – 10:30 AM', '10:30 AM – 11:45 AM'],
  1: ['9:15 AM – 10:25 AM', '1:30 PM – 3:00 PM'],
  2: ['10:35 AM – 12:00 PM', '12:15 PM – 1:30 PM'],
  3: ['9:15 AM – 10:45 AM', '1:35 PM – 3:00 PM'],
  4: ['9:10 AM – 10:40 AM', '10:45 AM – 12:00 PM'],
  5: ['7:30 AM – 9:00 AM', '9:10 AM – 10:20 AM'],
  6: ['7:30 AM – 8:50 AM', '10:40 AM – 12:00 PM'],
};

const TITHI_NAMES = [
  'Prathama', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi',
  'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi',
  'Trayodashi', 'Chaturdashi', 'Purnima',
];

const YOGA_NAMES = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti',
];

const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'];

const TARA_INFO: { name: string; tamil: string; good: boolean; bonus: number }[] = [
  { name: 'Janma', tamil: 'ஜென்ம தாரை', good: false, bonus: -4 },
  { name: 'Sampat', tamil: 'சம்பத் தாரை', good: true, bonus: 18 },
  { name: 'Vipat', tamil: 'விபத் தாரை', good: false, bonus: -18 },
  { name: 'Kshema', tamil: 'க்ஷேம தாரை', good: true, bonus: 15 },
  { name: 'Pratyak', tamil: 'ப்ரத்யக் தாரை', good: false, bonus: -12 },
  { name: 'Sadhaka', tamil: 'சாதக தாரை', good: true, bonus: 19 },
  { name: 'Naidhana', tamil: 'வதை தாரை', good: false, bonus: -22 },
  { name: 'Mitra', tamil: 'மித்ர தாரை', good: true, bonus: 17 },
  { name: 'Parama Mitra', tamil: 'பரம மித்ர தாரை', good: true, bonus: 20 },
];

const EVENT_PREFS: Record<
  MuhurthamEventType,
  { label: string; tamil: string; nakIndices: number[]; weekdays: number[]; reasonTag: string }
> = {
  business: {
    label: 'Business Launch',
    tamil: 'தொழில் தொடக்கம்',
    nakIndices: [0, 3, 6, 7, 10, 11, 12, 14, 16, 20, 21, 22, 25, 26],
    weekdays: [1, 3, 4, 5],
    reasonTag: 'growth, wealth retention & steady partnerships',
  },
  property: {
    label: 'Property / Vehicle Purchase',
    tamil: 'சொத்து / வாகனம் வாங்குதல்',
    nakIndices: [3, 4, 6, 7, 11, 12, 14, 16, 20, 21, 22, 25, 26],
    weekdays: [1, 3, 4, 5],
    reasonTag: 'long-term stability, comfort & appreciation',
  },
  job: {
    label: 'Job / Interview',
    tamil: 'வேலை / நேர்காணல்',
    nakIndices: [0, 3, 6, 7, 11, 12, 14, 16, 20, 21, 22, 25, 26],
    weekdays: [0, 1, 3, 4, 5],
    reasonTag: 'authority favor, articulate speech & career rise',
  },
  marriage: {
    label: 'Marriage / Engagement',
    tamil: 'திருமணம் / நிச்சயதார்த்தம்',
    nakIndices: [3, 4, 10, 11, 12, 14, 16, 18, 20, 21, 25, 26],
    weekdays: [1, 3, 4, 5],
    reasonTag: 'lasting harmony, emotional devotion & family blessings',
  },
  travel: {
    label: 'Travel / Relocation',
    tamil: 'பயணம் / இடமாற்றம்',
    nakIndices: [0, 4, 6, 7, 12, 14, 16, 21, 22, 26],
    weekdays: [1, 3, 4, 5],
    reasonTag: 'smooth transit, safe arrival & joyful purpose',
  },
};

const AUSPICIOUS_YOGAS = new Set(['Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Sukarma', 'Dhriti', 'Vriddhi', 'Dhruva', 'Harshana', 'Siddhi', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra']);
const AVOID_YOGAS = new Set(['Vyatipata', 'Vaidhriti', 'Parigha', 'Vishkambha', 'Atiganda', 'Shula', 'Ganda', 'Vyaghata']);

function getSidereal(body: Astronomy.Body, date: Date): number {
  const t = Astronomy.MakeTime(date);
  const ecl = Astronomy.Ecliptic(Astronomy.GeoVector(body, t, true));
  return norm360(ecl.elon - getLahiriAyanamsa(date));
}

function getKaranaName(tithiDiffDeg: number): string {
  const halfIdx = Math.floor(tithiDiffDeg / 6); // 0..59
  if (halfIdx === 0) return 'Kimstughna';
  if (halfIdx === 57) return 'Shakuni';
  if (halfIdx === 58) return 'Chatushpada';
  if (halfIdx === 59) return 'Naga';
  return MOVABLE_KARANAS[(halfIdx - 1) % 7];
}

export function findTopMuhurthams(
  chart: JathagamChart,
  eventType: MuhurthamEventType,
  windowDays = 30,
  startDateIso?: string
): MuhurthamWindow[] {
  const prefs = EVENT_PREFS[eventType];
  const baseDate = (() => {
    if (startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(startDateIso)) {
      const [y, m, d] = startDateIso.split('-').map(Number);
      const parsed = new Date(y, m - 1, d, 9, 30, 0);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 30, 0);
  })();
  const candidates: Omit<MuhurthamWindow, 'rank'>[] = [];

  for (let d = 0; d < windowDays; d++) {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + d, 9, 30, 0);
    const wd = dt.getDay();

    const moonSid = getSidereal(Astronomy.Body.Moon, dt);
    const sunSid = getSidereal(Astronomy.Body.Sun, dt);

    const moonRasi = Math.floor(moonSid / 30);
    const moonNakIdx = Math.floor(moonSid / NAK_SPAN);

    // Strictly skip Chandrashtama (8th house from Janma Rasi)
    const chandrabalamHouse = ((moonRasi - chart.moonRasi.index + 12) % 12) + 1;
    if (chandrabalamHouse === 8) continue;

    // Tithi & Paksha
    const tithiDiff = norm360(moonSid - sunSid);
    const tithiIdx = Math.floor(tithiDiff / 12); // 0..29
    const paksha = tithiIdx < 15 ? 'Shukla Paksha' : 'Krishna Paksha';
    const tithi = tithiIdx === 29 ? 'Amavasya' : TITHI_NAMES[tithiIdx % 15];

    // Skip Rikta/Amavasya/Ashtami/Navami unless needed
    let tithiBonus = 0;
    if (tithi === 'Amavasya') tithiBonus = -26;
    else if (['Dwitiya', 'Tritiya', 'Panchami', 'Saptami', 'Dashami', 'Ekadashi', 'Trayodashi', 'Purnima'].includes(tithi)) tithiBonus = 12;
    else if (['Ashtami', 'Navami', 'Chaturthi', 'Chaturdashi'].includes(tithi)) tithiBonus = -12;
    if (paksha === 'Shukla Paksha') tithiBonus += 6;

    // Yoga
    const yogaIdx = Math.floor(norm360(moonSid + sunSid) / NAK_SPAN);
    const yoga = YOGA_NAMES[yogaIdx] || 'Siddha';
    const yogaBonus = AUSPICIOUS_YOGAS.has(yoga) ? 8 : AVOID_YOGAS.has(yoga) ? -10 : 0;

    // Karana
    const karana = getKaranaName(tithiDiff);
    const karanaBonus = karana === 'Vishti' ? -14 : ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija'].includes(karana) ? 5 : -6;

    // Personal Tarabalam
    const distNak = ((moonNakIdx - chart.moonRasi.nakshatraIndex + 27) % 27) + 1;
    const taraNum = ((distNak - 1) % 9) + 1;
    const tara = TARA_INFO[taraNum - 1];

    // Personal Chandrabalam
    const chandraBonus = [1, 3, 6, 7, 10, 11].includes(chandrabalamHouse)
      ? 14
      : [4, 12].includes(chandrabalamHouse)
        ? -8
        : 2;

    // Event-specific Nakshatra & Weekday harmony
    const nakBonus = prefs.nakIndices.includes(moonNakIdx) ? 14 : -4;
    const dayBonus = prefs.weekdays.includes(wd) ? 8 : -4;

    const score = Math.max(
      25,
      Math.min(98, Math.round(45 + tara.bonus + chandraBonus + tithiBonus + yogaBonus + karanaBonus + nakBonus + dayBonus))
    );

    const safeWin = SAFE_WINDOWS[wd]?.[d % 2] || '9:15 AM – 10:30 AM';

    candidates.push({
      isoDate: dt.toISOString().slice(0, 10),
      displayDate: dt.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }),
      weekday: WEEKDAYS[wd],
      weekdayTamil: WEEKDAYS_TAMIL[wd],
      timeWindow: safeWin,
      score,
      tithi,
      paksha,
      nakshatra: NAKSHATRAS[moonNakIdx].name,
      nakshatraTamil: NAKSHATRAS[moonNakIdx].tamil,
      yoga,
      karana,
      tarabalamName: tara.name,
      tarabalamTamil: tara.tamil,
      chandrabalamHouse,
      avoidedRahuKalam: RAHU_KALAM[wd],
      avoidedYamagandam: YAMAGANDAM[wd],
      highlightReason: `${tara.name} Tarabalam + ${chandrabalamHouse}th-house Chandrabalam with ${NAKSHATRAS[moonNakIdx].name} supports ${prefs.reasonTag}.`,
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  return candidates.slice(0, 3).map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}

export async function findTopMuhurthamsAsync(
  chart: JathagamChart,
  eventType: MuhurthamEventType,
  windowDays = 30,
  startDateIso?: string,
  batchSize = 6
): Promise<MuhurthamWindow[]> {
  const prefs = EVENT_PREFS[eventType];
  const baseDate = (() => {
    if (startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(startDateIso)) {
      const [y, m, d] = startDateIso.split('-').map(Number);
      const parsed = new Date(y, m - 1, d, 9, 30, 0);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 30, 0);
  })();
  const candidates: Omit<MuhurthamWindow, 'rank'>[] = [];

  for (let d = 0; d < windowDays; d++) {
    if (d > 0 && d % batchSize === 0) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    }
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + d, 9, 30, 0);
    const wd = dt.getDay();
    const moonSid = getSidereal(Astronomy.Body.Moon, dt);
    const sunSid = getSidereal(Astronomy.Body.Sun, dt);
    const moonRasi = Math.floor(moonSid / 30);
    const moonNakIdx = Math.floor(moonSid / NAK_SPAN);
    const chandrabalamHouse = ((moonRasi - chart.moonRasi.index + 12) % 12) + 1;
    if (chandrabalamHouse === 8) continue;

    const tithiDiff = norm360(moonSid - sunSid);
    const tithiIdx = Math.floor(tithiDiff / 12);
    const paksha = tithiIdx < 15 ? 'Shukla Paksha' : 'Krishna Paksha';
    const tithi = tithiIdx === 29 ? 'Amavasya' : TITHI_NAMES[tithiIdx % 15];
    let tithiBonus = 0;
    if (tithi === 'Amavasya') tithiBonus = -26;
    else if (['Dwitiya', 'Tritiya', 'Panchami', 'Saptami', 'Dashami', 'Ekadashi', 'Trayodashi', 'Purnima'].includes(tithi)) tithiBonus = 12;
    else if (['Ashtami', 'Navami', 'Chaturthi', 'Chaturdashi'].includes(tithi)) tithiBonus = -12;
    if (paksha === 'Shukla Paksha') tithiBonus += 6;

    const yogaIdx = Math.floor(norm360(moonSid + sunSid) / NAK_SPAN);
    const yoga = YOGA_NAMES[yogaIdx] || 'Siddha';
    const yogaBonus = AUSPICIOUS_YOGAS.has(yoga) ? 8 : AVOID_YOGAS.has(yoga) ? -10 : 0;
    const karana = getKaranaName(tithiDiff);
    const karanaBonus = karana === 'Vishti' ? -14 : ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija'].includes(karana) ? 5 : -6;
    const distNak = ((moonNakIdx - chart.moonRasi.nakshatraIndex + 27) % 27) + 1;
    const taraNum = ((distNak - 1) % 9) + 1;
    const tara = TARA_INFO[taraNum - 1];
    const chandraBonus = [1, 3, 6, 7, 10, 11].includes(chandrabalamHouse) ? 14 : [4, 12].includes(chandrabalamHouse) ? -8 : 2;
    const nakBonus = prefs.nakIndices.includes(moonNakIdx) ? 14 : -4;
    const dayBonus = prefs.weekdays.includes(wd) ? 8 : -4;
    const score = Math.max(25, Math.min(98, Math.round(45 + tara.bonus + chandraBonus + tithiBonus + yogaBonus + karanaBonus + nakBonus + dayBonus)));
    const safeWin = SAFE_WINDOWS[wd]?.[d % 2] || '9:15 AM – 10:30 AM';

    candidates.push({
      isoDate: dt.toISOString().slice(0, 10),
      displayDate: dt.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }),
      weekday: WEEKDAYS[wd],
      weekdayTamil: WEEKDAYS_TAMIL[wd],
      timeWindow: safeWin,
      score,
      tithi,
      paksha,
      nakshatra: NAKSHATRAS[moonNakIdx].name,
      nakshatraTamil: NAKSHATRAS[moonNakIdx].tamil,
      yoga,
      karana,
      tarabalamName: tara.name,
      tarabalamTamil: tara.tamil,
      chandrabalamHouse,
      avoidedRahuKalam: RAHU_KALAM[wd],
      avoidedYamagandam: YAMAGANDAM[wd],
      highlightReason: `${tara.name} Tarabalam + ${chandrabalamHouse}th-house Chandrabalam with ${NAKSHATRAS[moonNakIdx].name} supports ${prefs.reasonTag}.`,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 3).map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export const MUHURTHAM_EVENT_OPTIONS: { id: MuhurthamEventType; label: string; tamil: string }[] =
  (Object.keys(EVENT_PREFS) as MuhurthamEventType[]).map((id) => ({
    id,
    label: EVENT_PREFS[id].label,
    tamil: EVENT_PREFS[id].tamil,
  }));
