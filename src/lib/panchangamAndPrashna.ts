import * as Astronomy from 'astronomy-engine';
import {
  DailyPanchangam,
  JamakkolData,
  JathagamChart,
  PlanetId,
} from '../types/astro';
import { NAKSHATRAS, PLANET_META, RASIS } from './constants';
import { getLahiriAyanamsa, norm360, formatDMS } from './vedicEngine';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const NAK_SPAN = 360 / 27;

const TARA_TABLE: { name: string; tamil: string; quality: 'Favorable' | 'Neutral' | 'Caution'; note: string }[] = [
  { name: 'Janma', tamil: 'ஜென்ம தாரை', quality: 'Caution', note: 'Conserve energy and avoid hasty arguments.' },
  { name: 'Sampat', tamil: 'சம்பத் தாரை', quality: 'Favorable', note: 'Excellent for finances, deals, and productive momentum.' },
  { name: 'Vipat', tamil: 'விபத் தாரை', quality: 'Caution', note: 'Watch small obstacles, travel rush, and paperwork.' },
  { name: 'Kshema', tamil: 'க்ஷேம தாரை', quality: 'Favorable', note: 'Supportive for comfort, family, health, and peace.' },
  { name: 'Pratyak', tamil: 'ப்ரத்யக் தாரை', quality: 'Neutral', note: 'Stick to routine; postpone risky confrontations.' },
  { name: 'Sadhaka', tamil: 'சாதக தாரை', quality: 'Favorable', note: 'Strong achievement energy for important tasks.' },
  { name: 'Naidhana (Vadha)', tamil: 'வதை தாரை', quality: 'Caution', note: 'Keep plans conservative and prioritize rest.' },
  { name: 'Mitra', tamil: 'மித்ர தாரை', quality: 'Favorable', note: 'Warm collaboration, mentors, and relationship harmony.' },
  { name: 'Parama Mitra', tamil: 'பரம மித்ர தாரை', quality: 'Favorable', note: 'Deeply auspicious flow and supportive timing.' },
];

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_TAMIL = ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'];

// Standard 90-minute Rahu Kalam, Yamagandam, Kuligai (from 6 AM sunrise standard)
const RAHU_KALAM = ['4:30 PM – 6:00 PM', '7:30 AM – 9:00 AM', '3:00 PM – 4:30 PM', '12:00 PM – 1:30 PM', '1:30 PM – 3:00 PM', '10:30 AM – 12:00 PM', '9:00 AM – 10:30 AM'];
const YAMAGANDAM = ['12:00 PM – 1:30 PM', '10:30 AM – 12:00 PM', '9:00 AM – 10:30 AM', '7:30 AM – 9:00 AM', '6:00 AM – 7:30 AM', '3:00 PM – 4:30 PM', '1:30 PM – 3:00 PM'];
const KULIGAI = ['3:00 PM – 4:30 PM', '1:30 PM – 3:00 PM', '12:00 PM – 1:30 PM', '10:30 AM – 12:00 PM', '9:00 AM – 10:30 AM', '7:30 AM – 9:00 AM', '6:00 AM – 7:30 AM'];

// Gowri Panchangam daytime slots (8 slots of 1.5h starting 6:00 AM)
const GOWRI_DAY: Record<number, { name: string; tamil: string; quality: 'Auspicious' | 'Neutral' | 'Inauspicious' }[]> = {
  0: [
    { name: 'Udhyogam', tamil: 'உத்யோகம்', quality: 'Neutral' },
    { name: 'Amirtham', tamil: 'அமிர்தம்', quality: 'Auspicious' },
    { name: 'Rogam', tamil: 'ரோகம்', quality: 'Inauspicious' },
    { name: 'Labham', tamil: 'லாபம்', quality: 'Auspicious' },
    { name: 'Dhanam', tamil: 'தனம்', quality: 'Auspicious' },
    { name: 'Sugam', tamil: 'சுகம்', quality: 'Auspicious' },
    { name: 'Visham', tamil: 'விஷம்', quality: 'Inauspicious' },
    { name: 'Shubham', tamil: 'சுபம்', quality: 'Auspicious' },
  ],
  1: [
    { name: 'Amirtham', tamil: 'அமிர்தம்', quality: 'Auspicious' },
    { name: 'Visham', tamil: 'விஷம்', quality: 'Inauspicious' },
    { name: 'Labham', tamil: 'லாபம்', quality: 'Auspicious' },
    { name: 'Dhanam', tamil: 'தனம்', quality: 'Auspicious' },
    { name: 'Sugam', tamil: 'சுகம்', quality: 'Auspicious' },
    { name: 'Rogam', tamil: 'ரோகம்', quality: 'Inauspicious' },
    { name: 'Shubham', tamil: 'சுபம்', quality: 'Auspicious' },
    { name: 'Udhyogam', tamil: 'உத்யோகம்', quality: 'Neutral' },
  ],
  2: [
    { name: 'Rogam', tamil: 'ரோகம்', quality: 'Inauspicious' },
    { name: 'Labham', tamil: 'லாபம்', quality: 'Auspicious' },
    { name: 'Dhanam', tamil: 'தனம்', quality: 'Auspicious' },
    { name: 'Sugam', tamil: 'சுகம்', quality: 'Auspicious' },
    { name: 'Shubham', tamil: 'சுபம்', quality: 'Auspicious' },
    { name: 'Visham', tamil: 'விஷம்', quality: 'Inauspicious' },
    { name: 'Udhyogam', tamil: 'உத்யோகம்', quality: 'Neutral' },
    { name: 'Amirtham', tamil: 'அமிர்தம்', quality: 'Auspicious' },
  ],
  3: [
    { name: 'Labham', tamil: 'லாபம்', quality: 'Auspicious' },
    { name: 'Dhanam', tamil: 'தனம்', quality: 'Auspicious' },
    { name: 'Sugam', tamil: 'சுகம்', quality: 'Auspicious' },
    { name: 'Visham', tamil: 'விஷம்', quality: 'Inauspicious' },
    { name: 'Shubham', tamil: 'சுபம்', quality: 'Auspicious' },
    { name: 'Udhyogam', tamil: 'உத்யோகம்', quality: 'Neutral' },
    { name: 'Amirtham', tamil: 'அமிர்தம்', quality: 'Auspicious' },
    { name: 'Rogam', tamil: 'ரோகம்', quality: 'Inauspicious' },
  ],
  4: [
    { name: 'Dhanam', tamil: 'தனம்', quality: 'Auspicious' },
    { name: 'Sugam', tamil: 'சுகம்', quality: 'Auspicious' },
    { name: 'Visham', tamil: 'விஷம்', quality: 'Inauspicious' },
    { name: 'Shubham', tamil: 'சுபம்', quality: 'Auspicious' },
    { name: 'Rogam', tamil: 'ரோகம்', quality: 'Inauspicious' },
    { name: 'Amirtham', tamil: 'அமிர்தம்', quality: 'Auspicious' },
    { name: 'Labham', tamil: 'லாபம்', quality: 'Auspicious' },
    { name: 'Udhyogam', tamil: 'உத்யோகம்', quality: 'Neutral' },
  ],
  5: [
    { name: 'Sugam', tamil: 'சுகம்', quality: 'Auspicious' },
    { name: 'Visham', tamil: 'விஷம்', quality: 'Inauspicious' },
    { name: 'Shubham', tamil: 'சுபம்', quality: 'Auspicious' },
    { name: 'Udhyogam', tamil: 'உத்யோகம்', quality: 'Neutral' },
    { name: 'Amirtham', tamil: 'அமிர்தம்', quality: 'Auspicious' },
    { name: 'Labham', tamil: 'லாபம்', quality: 'Auspicious' },
    { name: 'Dhanam', tamil: 'தனம்', quality: 'Auspicious' },
    { name: 'Rogam', tamil: 'ரோகம்', quality: 'Inauspicious' },
  ],
  6: [
    { name: 'Visham', tamil: 'விஷம்', quality: 'Inauspicious' },
    { name: 'Shubham', tamil: 'சுபம்', quality: 'Auspicious' },
    { name: 'Udhyogam', tamil: 'உத்யோகம்', quality: 'Neutral' },
    { name: 'Amirtham', tamil: 'அமிர்தம்', quality: 'Auspicious' },
    { name: 'Rogam', tamil: 'ரோகம்', quality: 'Inauspicious' },
    { name: 'Labham', tamil: 'லாபம்', quality: 'Auspicious' },
    { name: 'Dhanam', tamil: 'தனம்', quality: 'Auspicious' },
    { name: 'Sugam', tamil: 'சுகம்', quality: 'Auspicious' },
  ],
};

// Chaldean Hora sequence starting at weekday ruler from 6:00 AM
const HORA_SEQUENCE: PlanetId[] = ['Sun', 'Venus', 'Mercury', 'Moon', 'Saturn', 'Jupiter', 'Mars'];
const DAY_START_HORA: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

const TITHI_NAMES = [
  'Prathama', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi',
  'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi',
  'Trayodashi', 'Chaturdashi', 'Purnima',
];

function getBodySidereal(body: Astronomy.Body, date: Date): number {
  const time = Astronomy.MakeTime(date);
  const ecl = Astronomy.Ecliptic(Astronomy.GeoVector(body, time, true));
  return norm360(ecl.elon - getLahiriAyanamsa(date));
}

function getMeanRahuSidereal(date: Date): number {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;
  const omega = 125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000;
  return norm360(omega - getLahiriAyanamsa(date));
}

function getAscendantSidereal(date: Date, latDeg: number, lngDeg: number): number {
  const time = Astronomy.MakeTime(date);
  const gmst = Astronomy.SiderealTime(time);
  const lstRad = norm360(gmst * 15 + lngDeg) * DEG2RAD;
  const epsRad = Astronomy.e_tilt(time).tobl * DEG2RAD;
  const latRad = latDeg * DEG2RAD;
  const y = Math.cos(lstRad);
  const x = -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad));
  return norm360(Math.atan2(y, x) * RAD2DEG - getLahiriAyanamsa(date));
}

function fmtHourMin(totalMinutes: number): string {
  const m = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const min = m % 60;
  const ap = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(min).padStart(2, '0')} ${ap}`;
}

export function calculateDailyPanchangam(chart: JathagamChart): DailyPanchangam {
  const now = new Date();
  const moonSid = getBodySidereal(Astronomy.Body.Moon, now);
  const sunSid = getBodySidereal(Astronomy.Body.Sun, now);

  const curMoonRasi = Math.floor(moonSid / 30);
  const curMoonNakIdx = Math.floor(moonSid / NAK_SPAN);

  // Tithi
  const tithiDiff = norm360(moonSid - sunSid);
  const tithiIdx = Math.floor(tithiDiff / 12); // 0..29
  const paksha = tithiIdx < 15 ? 'Shukla Paksha' : 'Krishna Paksha';
  const tithiName =
    tithiIdx === 29 ? 'Amavasya' : TITHI_NAMES[tithiIdx % 15];

  // Tarabalam relative to user's Janma Nakshatra
  const janmaNak = chart.moonRasi.nakshatraIndex;
  const distNak = ((curMoonNakIdx - janmaNak + 27) % 27) + 1;
  const taraNum = ((distNak - 1) % 9) + 1; // 1..9
  const taraMeta = TARA_TABLE[taraNum - 1];

  // Chandrashtama Shield (Moon transiting 8th Rasi from Janma Rasi)
  const eighthRasi = (chart.moonRasi.index + 7) % 12;
  const isChandrashtama = curMoonRasi === eighthRasi;
  let endTimeLabel: string | undefined;
  let hoursRemaining: number | undefined;
  if (isChandrashtama) {
    // Step forward in 30-min increments to pinpoint exact exit from 8th sign
    for (let step = 1; step <= 130; step++) {
      const future = new Date(now.getTime() + step * 30 * 60_000);
      const futRasi = Math.floor(getBodySidereal(Astronomy.Body.Moon, future) / 30);
      if (futRasi !== eighthRasi) {
        hoursRemaining = Number(((step * 30) / 60).toFixed(1));
        endTimeLabel = future.toLocaleString([], {
          weekday: 'short',
          hour: 'numeric',
          minute: '2-digit',
        });
        break;
      }
    }
  }

  // Gowri Panchangam current slot
  const wd = now.getDay();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const slotIdx = Math.floor((((minutesNow - 360) % 720) + 720) % 720 / 90) % 8;
  const gowri = GOWRI_DAY[wd][slotIdx];
  const slotStartMin = 360 + slotIdx * 90 + (minutesNow >= 1080 || minutesNow < 360 ? 720 : 0);

  // Best Subha Hora window (prioritize Jupiter Hora, else Venus Hora during daytime 6AM-6PM)
  const startPlanet = DAY_START_HORA[wd];
  const startIdx = HORA_SEQUENCE.indexOf(startPlanet);
  let bestHora = {
    planet: 'Jupiter' as PlanetId,
    tamilPlanet: PLANET_META.Jupiter.tamil,
    windowLabel: '6:00 AM – 7:00 AM',
    purpose: 'Wisdom, important meetings, agreements & finances',
  };
  for (let h = 0; h < 12; h++) {
    const p = HORA_SEQUENCE[(startIdx + h) % 7];
    if (p === 'Jupiter' || (p === 'Venus' && bestHora.windowLabel === '6:00 AM – 7:00 AM')) {
      const wStart = 360 + h * 60;
      bestHora = {
        planet: p,
        tamilPlanet: PLANET_META[p].tamil,
        windowLabel: `${fmtHourMin(wStart)} – ${fmtHourMin(wStart + 60)}`,
        purpose:
          p === 'Jupiter'
            ? 'Guru Hora — Ideal for key decisions, money & spiritual starts'
            : 'Sukra Hora — Ideal for harmony, deals, art & travel',
      };
      if (p === 'Jupiter') break;
    }
  }

  return {
    dateLabel: now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    weekday: WEEKDAYS[wd],
    weekdayTamil: WEEKDAYS_TAMIL[wd],
    tithiName,
    paksha,
    currentMoonRasiIndex: curMoonRasi,
    currentMoonRasiName: RASIS[curMoonRasi].name,
    currentMoonRasiTamil: RASIS[curMoonRasi].tamil,
    currentMoonNakName: NAKSHATRAS[curMoonNakIdx].name,
    currentMoonNakTamil: NAKSHATRAS[curMoonNakIdx].tamil,
    tarabalam: {
      taraNumber: taraNum,
      name: taraMeta.name,
      tamilName: taraMeta.tamil,
      quality: taraMeta.quality,
      note: taraMeta.note,
    },
    chandrashtama: {
      isActive: isChandrashtama,
      rasiName: RASIS[eighthRasi].name,
      rasiTamil: RASIS[eighthRasi].tamil,
      endTimeLabel,
      hoursRemaining,
      note: isChandrashtama
        ? `Moon transits your 8th Rasi (${RASIS[eighthRasi].name}). Avoid signing major deals, long travel risks, or heated debates until it clears.`
        : `Safe — Chandrashtama is inactive. Moon is ${((curMoonRasi - chart.moonRasi.index + 12) % 12) + 1}th from your Janma Rasi.`,
    },
    gowriPanchangam: {
      currentName: gowri.name,
      tamilName: gowri.tamil,
      quality: gowri.quality,
      windowLabel: `${fmtHourMin(slotStartMin)} – ${fmtHourMin(slotStartMin + 90)}`,
    },
    rahuKalam: RAHU_KALAM[wd],
    yamagandam: YAMAGANDAM[wd],
    kuligai: KULIGAI[wd],
    bestSubhaHora: bestHora,
  };
}

// Live Jamakkol Prashna calculation for the exact current moment & user location
export function calculateJamakkolPrashna(
  lat: number,
  lng: number,
  placeName: string
): JamakkolData {
  const now = new Date();
  const prashnaAsc = getAscendantSidereal(now, lat, lng);
  const pRasi = Math.floor(prashnaAsc / 30);
  const pNakIdx = Math.floor(prashnaAsc / NAK_SPAN);

  const sunSid = getBodySidereal(Astronomy.Body.Sun, now);
  const sunRasi = Math.floor(sunSid / 30);

  // Jamakkol Udayam: moves 1 sign every 90 minutes (1 Jamam) in reverse from Sun's sign
  const localMinutes = now.getHours() * 60 + now.getMinutes();
  const minsSinceSunrise = (((localMinutes - 360) % 1440) + 1440) % 1440;
  const jamamIndex = Math.floor(minsSinceSunrise / 90);
  const udayamRasi = ((sunRasi - jamamIndex) % 12 + 12) % 12;
  const degInJamam = ((minsSinceSunrise % 90) / 90) * 30;

  // Aaroodam: derived classically from the exact minute of the hour (5 min per sign)
  const aaroodamRasi = Math.floor(now.getMinutes() / 5) % 12;

  // Kavippu: traditional obstruction sign computed from Sun + (Udayam - Aaroodam)
  const kavippuRasi = ((sunRasi + (udayamRasi - aaroodamRasi)) % 12 + 12) % 12;

  const bodies: { id: PlanetId; body?: Astronomy.Body }[] = [
    { id: 'Sun', body: Astronomy.Body.Sun },
    { id: 'Moon', body: Astronomy.Body.Moon },
    { id: 'Mars', body: Astronomy.Body.Mars },
    { id: 'Mercury', body: Astronomy.Body.Mercury },
    { id: 'Jupiter', body: Astronomy.Body.Jupiter },
    { id: 'Venus', body: Astronomy.Body.Venus },
    { id: 'Saturn', body: Astronomy.Body.Saturn },
    { id: 'Rahu' },
    { id: 'Ketu' },
  ];

  const livePlanets = bodies.map(({ id, body }) => {
    const sid = body
      ? getBodySidereal(body, now)
      : id === 'Rahu'
        ? getMeanRahuSidereal(now)
        : norm360(getMeanRahuSidereal(now) + 180);
    const rasiIndex = Math.floor(sid / 30);
    return {
      id,
      sanskritName: PLANET_META[id].sanskrit,
      tamilName: PLANET_META[id].tamil,
      rasiIndex,
      rasiName: RASIS[rasiIndex].name,
      rasiTamil: RASIS[rasiIndex].tamil,
      dms: formatDMS(sid % 30),
    };
  });

  const kavippuBlocksUdayam = kavippuRasi === udayamRasi;
  const kavippuBlocksAaroodam = kavippuRasi === aaroodamRasi;
  const aaroodamFromUdayam = ((aaroodamRasi - udayamRasi + 12) % 12) + 1;
  const udayamHouseFromLagna = ((udayamRasi - pRasi + 12) % 12) + 1;

  // Determine Jamakkol preliminary bias
  const beneficsInUdayam = livePlanets.some(
    (p) => ['Jupiter', 'Venus', 'Mercury', 'Moon'].includes(p.id) && p.rasiIndex === udayamRasi
  );
  const maleficsInUdayam = livePlanets.some(
    (p) => ['Saturn', 'Mars', 'Rahu', 'Ketu'].includes(p.id) && p.rasiIndex === udayamRasi
  );

  let preliminaryBias: 'Yes' | 'Delayed' | 'No' = 'Delayed';
  let biasReason = `Aaroodam falls ${aaroodamFromUdayam}th from Udayam — steady effort yields gradual resolution.`;

  if (kavippuBlocksUdayam || kavippuBlocksAaroodam) {
    preliminaryBias = kavippuBlocksUdayam && kavippuBlocksAaroodam ? 'No' : 'Delayed';
    biasReason = `Kavippu (${RASIS[kavippuRasi].name.split(' ')[0]}) casts obstruction on ${kavippuBlocksUdayam ? 'Udayam' : 'Aaroodam'} — expect temporary hurdle or delay.`;
  } else if ([1, 3, 4, 5, 7, 9, 10, 11].includes(aaroodamFromUdayam) && (beneficsInUdayam || !maleficsInUdayam)) {
    preliminaryBias = 'Yes';
    biasReason = `Aaroodam occupies auspicious ${aaroodamFromUdayam}th house from Udayam with unobstructed Kavippu.`;
  } else if ([6, 8, 12].includes(aaroodamFromUdayam) && maleficsInUdayam) {
    preliminaryBias = 'No';
    biasReason = `Aaroodam sits in challenging ${aaroodamFromUdayam}th house with malefic influence in Udayam.`;
  }

  return {
    timestampIso: now.toISOString(),
    placeName,
    questionTimeLabel: now.toLocaleString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }),
    prashnaLagna: {
      rasiIndex: pRasi,
      rasiName: RASIS[pRasi].name,
      rasiTamil: RASIS[pRasi].tamil,
      dms: formatDMS(prashnaAsc % 30),
      nakshatraName: NAKSHATRAS[pNakIdx].name,
    },
    udayam: {
      rasiIndex: udayamRasi,
      rasiName: RASIS[udayamRasi].name,
      rasiTamil: RASIS[udayamRasi].tamil,
      degreeInRasi: formatDMS(degInJamam),
    },
    aaroodam: {
      rasiIndex: aaroodamRasi,
      rasiName: RASIS[aaroodamRasi].name,
      rasiTamil: RASIS[aaroodamRasi].tamil,
    },
    kavippu: {
      rasiIndex: kavippuRasi,
      rasiName: RASIS[kavippuRasi].name,
      rasiTamil: RASIS[kavippuRasi].tamil,
      meaning:
        kavippuBlocksUdayam
          ? 'Direct veil on Udayam — hidden obstacle currently slowing progress.'
          : kavippuBlocksAaroodam
            ? 'Veil on Aaroodam — wait for clarity before committing.'
            : `Obstruction sits away in ${RASIS[kavippuRasi].name.split(' ')[0]} — path of query is relatively open.`,
    },
    jamakkolHouseMap: {
      udayamHouseFromLagna,
      aaroodamFromUdayam,
      kavippuBlocksUdayam,
      kavippuBlocksAaroodam,
    },
    livePlanets,
    preliminaryBias,
    biasReason,
  };
}

