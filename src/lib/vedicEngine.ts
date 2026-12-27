import * as Astronomy from 'astronomy-engine';
import {
  BirthProfile,
  DasaPeriod,
  Dignity,
  HouseInfo,
  JathagamChart,
  PlanetId,
  PlanetPosition,
  TransitPosition,
} from '../types/astro';
import {
  DIGNITY_TAMIL,
  HOUSE_META,
  NAKSHATRAS,
  PLANET_META,
  RASIS,
  VIMSHOTTARI_ORDER,
} from './constants';
import {
  calculateAshtakavarga,
  calculateShadbala,
  calculateVargas,
  runYogaDoshaScanner,
} from './advancedVedic';
import { computeSingleBrahmaMuhurthamRemedy } from './singleRemedy';
import {
  buildAllRealLifeModules,
  computePrivateAskOnlyLuckyNumbers,
} from './realLifeModules';
import {
  buildCompactLifeFingerprintForAI,
  buildPersonalLifeFingerprint,
} from './personalLifeEngine';
import {
  buildCompactManifestationForAI,
  buildManifestationProfile,
} from './manifestationEngine';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const NAK_SPAN = 360 / 27; // 13.333333 deg
const NAVAMSA_SPAN = 30 / 9; // 3.333333 deg
const MS_PER_YEAR = 365.2425 * 24 * 60 * 60 * 1000;

export function norm360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function shortestAngleDiff(a: number, b: number): number {
  let d = (b - a) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function formatDMS(deg: number): string {
  const d = Math.floor(deg);
  const mFloat = (deg - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  const adjM = s === 60 ? m + 1 : m;
  const adjS = s === 60 ? 0 : s;
  const adjD = adjM === 60 ? d + 1 : d;
  return `${String(adjD % 30).padStart(2, '0')}°${String(adjM % 60).padStart(2, '0')}'${String(adjS).padStart(2, '0')}"`;
}

// Julian Day from Date
function dateToJulianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

// Standard Chitra Paksha / Lahiri Ayanamsa (matches Swiss Ephemeris SE_SIDM_LAHIRI within arcseconds)
export function getLahiriAyanamsa(date: Date): number {
  const jd = dateToJulianDay(date);
  const T = (jd - 2451545.0) / 36525.0;
  return 23.85708 + 1.39697128 * T + 0.0003086 * T * T;
}

// Mean Lunar Ascending Node (Rahu) — standard in South Indian Thirukanitham
function getMeanRahuTropical(date: Date): number {
  const jd = dateToJulianDay(date);
  const T = (jd - 2451545.0) / 36525.0;
  const omega =
    125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000;
  return norm360(omega);
}

// Geocentric tropical ecliptic longitude for major bodies using astronomy-engine
function getBodyTropicalLon(body: Astronomy.Body, date: Date): number {
  const time = Astronomy.MakeTime(date);
  const vec = Astronomy.GeoVector(body, time, true);
  const ecl = Astronomy.Ecliptic(vec);
  return norm360(ecl.elon);
}

// Exact tropical Ascendant (Lagna) via GMST -> LST and obliquity of ecliptic
function getTropicalAscendant(date: Date, latDeg: number, lngDeg: number): number {
  const time = Astronomy.MakeTime(date);
  const gmstHours = Astronomy.SiderealTime(time);
  const lstDeg = norm360(gmstHours * 15 + lngDeg);
  const lstRad = lstDeg * DEG2RAD;
  const epsRad = Astronomy.e_tilt(time).tobl * DEG2RAD;
  const latRad = latDeg * DEG2RAD;

  const y = Math.cos(lstRad);
  const x = -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad));
  return norm360(Math.atan2(y, x) * RAD2DEG);
}

const EXALTATION_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 0, // Aries
  Moon: 1, // Taurus
  Mars: 9, // Capricorn
  Mercury: 5, // Virgo
  Jupiter: 3, // Cancer
  Venus: 11, // Pisces
  Saturn: 6, // Libra
  Rahu: 1, // Taurus (traditional)
  Ketu: 7, // Scorpio (traditional)
};

const DEBILITATION_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 6,
  Moon: 7,
  Mars: 3,
  Mercury: 11,
  Jupiter: 9,
  Venus: 5,
  Saturn: 0,
  Rahu: 7,
  Ketu: 1,
};

const OWN_SIGNS: Record<PlanetId, number[]> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
  Rahu: [10],
  Ketu: [7],
};

// Naisargika Maitri (Natural Friendship) table
const FRIENDS: Record<PlanetId, PlanetId[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
  Rahu: ['Venus', 'Saturn', 'Mercury'],
  Ketu: ['Mars', 'Jupiter', 'Venus'],
};

const ENEMIES: Record<PlanetId, PlanetId[]> = {
  Sun: ['Venus', 'Saturn'],
  Moon: [],
  Mars: ['Mercury'],
  Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'],
  Venus: ['Sun', 'Moon'],
  Saturn: ['Sun', 'Moon', 'Mars'],
  Rahu: ['Sun', 'Moon', 'Mars'],
  Ketu: ['Sun', 'Moon'],
};

export function getDignity(planet: PlanetId, rasiIndex: number): Dignity {
  if (EXALTATION_SIGN[planet] === rasiIndex) return 'Exalted';
  if (DEBILITATION_SIGN[planet] === rasiIndex) return 'Debilitated';
  if (OWN_SIGNS[planet].includes(rasiIndex)) return 'Own';
  const signLord = RASIS[rasiIndex].lord;
  if (FRIENDS[planet].includes(signLord)) return 'Friendly';
  if (ENEMIES[planet].includes(signLord)) return 'Enemy';
  return 'Neutral';
}

function getAspectOffsets(planet: PlanetId): number[] {
  if (planet === 'Jupiter') return [5, 7, 9];
  if (planet === 'Saturn') return [3, 7, 10];
  if (planet === 'Mars') return [4, 7, 8];
  return [7];
}

function isCombustCheck(planet: PlanetId, planetLon: number, sunLon: number, isRetro: boolean): boolean {
  if (planet === 'Sun' || planet === 'Rahu' || planet === 'Ketu') return false;
  const diff = Math.abs(shortestAngleDiff(sunLon, planetLon));
  switch (planet) {
    case 'Moon':
      return diff <= 12;
    case 'Mars':
      return diff <= 17;
    case 'Mercury':
      return diff <= (isRetro ? 12 : 14);
    case 'Jupiter':
      return diff <= 11;
    case 'Venus':
      return diff <= (isRetro ? 8 : 10);
    case 'Saturn':
      return diff <= 15;
  }
}

export function getNavamsaRasiIndex(siderealLon: number): number {
  const index = Math.floor(norm360(siderealLon) / NAVAMSA_SPAN);
  return index % 12;
}

function getHouseFrom(refRasi: number, targetRasi: number): number {
  return ((targetRasi - refRasi + 12) % 12) + 1;
}

function formatDateISO(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function buildVimshottari(birthUtcMs: number, moonSidereal: number, nowMs: number): {
  dashas: DasaPeriod[];
  current: { maha: DasaPeriod; bhukti: DasaPeriod; antara: DasaPeriod };
} {
  const nakIndex = Math.floor(norm360(moonSidereal) / NAK_SPAN);
  const posInNak = norm360(moonSidereal) % NAK_SPAN;
  const fractionElapsed = posInNak / NAK_SPAN;
  const startOrderIdx = nakIndex % 9;

  const dashas: DasaPeriod[] = [];
  let cursorMs = birthUtcMs;
  const targetEndMs = birthUtcMs + 105 * MS_PER_YEAR;

  let cycleOffset = 0;
  while (cursorMs < targetEndMs && dashas.length < 10) {
    const orderIdx = (startOrderIdx + cycleOffset) % 9;
    const entry = VIMSHOTTARI_ORDER[orderIdx];
    const fullDurationYears = entry.years;
    const isFirst = cycleOffset === 0;
    const durationYears = isFirst ? fullDurationYears * (1 - fractionElapsed) : fullDurationYears;
    const mahaStart = cursorMs;
    const mahaEnd = mahaStart + durationYears * MS_PER_YEAR;
    const isMahaCurrent = nowMs >= mahaStart && nowMs < mahaEnd;

    // Virtual full start for exact Bhukti boundaries inside the first Dasa
    const virtualFullStart = isFirst ? mahaEnd - fullDurationYears * MS_PER_YEAR : mahaStart;
    const bhuktis: DasaPeriod[] = [];
    let bCursor = virtualFullStart;

    for (let b = 0; b < 9; b++) {
      const bEntry = VIMSHOTTARI_ORDER[(orderIdx + b) % 9];
      const bYears = (fullDurationYears * bEntry.years) / 120;
      const bStart = bCursor;
      const bEnd = bStart + bYears * MS_PER_YEAR;
      bCursor = bEnd;

      if (bEnd <= birthUtcMs) continue;
      const clampedStart = Math.max(bStart, birthUtcMs);
      const isBhuktiCurrent = nowMs >= clampedStart && nowMs < bEnd;

      // Antara sub-periods
      const antaras: DasaPeriod[] = [];
      let aCursor = bStart;
      for (let a = 0; a < 9; a++) {
        const aEntry = VIMSHOTTARI_ORDER[(orderIdx + b + a) % 9];
        const aYears = (bYears * aEntry.years) / 120;
        const aStart = aCursor;
        const aEnd = aStart + aYears * MS_PER_YEAR;
        aCursor = aEnd;
        if (aEnd <= birthUtcMs) continue;
        const aClampedStart = Math.max(aStart, birthUtcMs);
        antaras.push({
          lord: aEntry.lord,
          tamilLord: PLANET_META[aEntry.lord].tamil,
          startDate: formatDateISO(aClampedStart),
          endDate: formatDateISO(aEnd),
          durationYears: Number(aYears.toFixed(3)),
          isCurrent: nowMs >= aClampedStart && nowMs < aEnd,
        });
      }

      bhuktis.push({
        lord: bEntry.lord,
        tamilLord: PLANET_META[bEntry.lord].tamil,
        startDate: formatDateISO(clampedStart),
        endDate: formatDateISO(bEnd),
        durationYears: Number(bYears.toFixed(2)),
        isCurrent: isBhuktiCurrent,
        subPeriods: antaras,
      });
    }

    dashas.push({
      lord: entry.lord,
      tamilLord: PLANET_META[entry.lord].tamil,
      startDate: formatDateISO(mahaStart),
      endDate: formatDateISO(mahaEnd),
      durationYears: Number(durationYears.toFixed(2)),
      isCurrent: isMahaCurrent,
      subPeriods: bhuktis,
    });

    cursorMs = mahaEnd;
    cycleOffset += 1;
  }

  const fallbackMaha = dashas[0];
  const currentMaha = dashas.find((d) => d.isCurrent) || fallbackMaha;
  const fallbackBhukti = currentMaha.subPeriods?.[0] || currentMaha;
  const currentBhukti = currentMaha.subPeriods?.find((b) => b.isCurrent) || fallbackBhukti;
  const fallbackAntara = currentBhukti.subPeriods?.[0] || currentBhukti;
  const currentAntara = currentBhukti.subPeriods?.find((a) => a.isCurrent) || fallbackAntara;

  return {
    dashas,
    current: {
      maha: currentMaha,
      bhukti: currentBhukti,
      antara: currentAntara,
    },
  };
}

function getTransitEvaluation(planet: PlanetId, houseFromMoon: number): {
  status: 'Favorable' | 'Neutral' | 'Challenging';
  tamilLabel: string;
  summary: string;
} {
  // Classical Gochara Vedha-free general house favorability from Janma Rasi
  const goodHouses: Record<PlanetId, number[]> = {
    Sun: [3, 6, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [3, 6, 11],
    Mercury: [2, 4, 6, 8, 10, 11],
    Jupiter: [2, 5, 7, 9, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Saturn: [3, 6, 11],
    Rahu: [3, 6, 11],
    Ketu: [3, 6, 11],
  };

  if (planet === 'Saturn') {
    if (houseFromMoon === 12) {
      return { status: 'Challenging', tamilLabel: 'விரய சனி (ஏழரை)', summary: 'Beginning phase of Sade Sati — focus on discipline and calm planning.' };
    }
    if (houseFromMoon === 1) {
      return { status: 'Challenging', tamilLabel: 'ஜென்ம சனி (ஏழரை)', summary: 'Peak Sade Sati transit — steady patience and health care reward you long-term.' };
    }
    if (houseFromMoon === 2) {
      return { status: 'Challenging', tamilLabel: 'பாத சனி (ஏழரை)', summary: 'Closing phase of Sade Sati — watch speech, savings, and family harmony.' };
    }
    if (houseFromMoon === 8) {
      return { status: 'Challenging', tamilLabel: 'அஷ்டம சனி', summary: 'Ashtama Sani — avoid impulsive risks and honor elders and routines.' };
    }
    if (houseFromMoon === 4) {
      return { status: 'Challenging', tamilLabel: 'அர்த்தாஷ்டம சனி', summary: 'Arthashtama Sani — balance home responsibilities and work pressure.' };
    }
  }

  if (goodHouses[planet].includes(houseFromMoon)) {
    return {
      status: 'Favorable',
      tamilLabel: 'சுப கோச்சாரம்',
      summary: `${PLANET_META[planet].sanskrit} transiting ${houseFromMoon}th from Moon supports progress and clarity.`,
    };
  }
  if (planet === 'Jupiter' && [1, 3, 4, 6, 8, 10, 12].includes(houseFromMoon)) {
    return {
      status: [6, 8, 12].includes(houseFromMoon) ? 'Challenging' : 'Neutral',
      tamilLabel: houseFromMoon === 1 ? 'ஜென்ம குரு' : 'சமநிலை குரு',
      summary: `Guru in ${houseFromMoon}th from Moon encourages inner growth, measured expansion, and ethical decisions.`,
    };
  }
  return {
    status: [1, 4, 7, 8, 12].includes(houseFromMoon) ? 'Challenging' : 'Neutral',
    tamilLabel: 'கவனத்திற்குரியது',
    summary: `${PLANET_META[planet].sanskrit} in ${houseFromMoon}th from Moon asks for mindful pacing.`,
  };
}

function parseBirthUtcDate(profile: BirthProfile): { date: Date; isPrashna: boolean } {
  const [y, m, d] = profile.dob.split('-').map(Number);
  if (profile.timeUnknown) {
    // Use local solar noon for exact Moon/planetary longitudes on birth date (Prashna fallback)
    const utcMs = Date.UTC(y, (m || 1) - 1, d || 1, 12, 0) - profile.utcOffsetMinutes * 60_000;
    return { date: new Date(utcMs), isPrashna: true };
  }
  const [hh, mm] = profile.tob.split(':').map(Number);
  const utcMs =
    Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0) - profile.utcOffsetMinutes * 60_000;
  return { date: new Date(utcMs), isPrashna: false };
}

function computeManglik(planets: PlanetPosition[], lagnaRasi: number): JathagamChart['manglikStatus'] {
  const mars = planets.find((p) => p.id === 'Mars')!;
  const moon = planets.find((p) => p.id === 'Moon')!;
  const venus = planets.find((p) => p.id === 'Venus')!;
  const jupiter = planets.find((p) => p.id === 'Jupiter')!;

  const marsHouseFromLagna = getHouseFrom(lagnaRasi, mars.rasiIndex);
  const marsHouseFromMoon = getHouseFrom(moon.rasiIndex, mars.rasiIndex);
  const marsHouseFromVenus = getHouseFrom(venus.rasiIndex, mars.rasiIndex);

  // Traditional South Indian Sevvaai Dosham houses: 2, 4, 7, 8, 12 (some include 1)
  const doshaHouses = [2, 4, 7, 8, 12];
  const fromLagna = doshaHouses.includes(marsHouseFromLagna);
  const fromMoon = doshaHouses.includes(marsHouseFromMoon);
  const fromVenus = doshaHouses.includes(marsHouseFromVenus);

  const rawCount = (fromLagna ? 1 : 0) + (fromMoon ? 1 : 0) + (fromVenus ? 1 : 0);
  const reasons: string[] = [];

  if (fromLagna) reasons.push(`Mars in ${marsHouseFromLagna}th from Lagna`);
  if (fromMoon) reasons.push(`Mars in ${marsHouseFromMoon}th from Moon`);
  if (fromVenus) reasons.push(`Mars in ${marsHouseFromVenus}th from Venus`);

  // Classical cancellation rules (Dosha Samyam / Pariharam)
  let isCancelled = false;
  if (rawCount > 0) {
    if (mars.rasiIndex === 0 || mars.rasiIndex === 7 || mars.rasiIndex === 9) {
      isCancelled = true;
      reasons.push(`Cancelled: Mars is strong in ${RASIS[mars.rasiIndex].name} (${mars.dignity})`);
    }
    if (mars.rasiIndex === jupiter.rasiIndex || jupiter.aspectsRasis.includes(mars.rasiIndex)) {
      isCancelled = true;
      reasons.push('Cancelled: Jupiter aspects or conjoins Mars (Guru Paarvai)');
    }
    if (mars.rasiIndex === moon.rasiIndex) {
      isCancelled = true;
      reasons.push('Cancelled: Chandra-Mangala Yoga with Moon');
    }
    if (marsHouseFromLagna === 2 && (mars.rasiIndex === 2 || mars.rasiIndex === 5)) {
      isCancelled = true;
      reasons.push('Cancelled: Mars in 2nd house in Gemini/Virgo');
    }
    if (marsHouseFromLagna === 4 && (mars.rasiIndex === 0 || mars.rasiIndex === 7)) {
      isCancelled = true;
      reasons.push('Cancelled: Mars in 4th house in Aries/Scorpio');
    }
    if (marsHouseFromLagna === 8 && (mars.rasiIndex === 8 || mars.rasiIndex === 11)) {
      isCancelled = true;
      reasons.push('Cancelled: Mars in 8th house in Sagittarius/Pisces');
    }
    if (marsHouseFromLagna === 12 && (mars.rasiIndex === 1 || mars.rasiIndex === 6)) {
      isCancelled = true;
      reasons.push('Cancelled: Mars in 12th house in Taurus/Libra');
    }
    if (lagnaRasi === 3 || lagnaRasi === 4) {
      isCancelled = true;
      reasons.push('Cancelled: Mars is Yogakaraka for Cancer/Leo Lagna');
    }
  }

  let severity: 'None' | 'Mild' | 'Moderate' | 'High' = 'None';
  if (rawCount > 0 && !isCancelled) {
    if (fromLagna && (marsHouseFromLagna === 7 || marsHouseFromLagna === 8)) {
      severity = rawCount >= 2 ? 'High' : 'Moderate';
    } else if (rawCount >= 2) {
      severity = 'Moderate';
    } else {
      severity = 'Mild';
    }
  } else if (rawCount > 0 && isCancelled) {
    severity = 'Mild';
  }

  return {
    hasSevvaaiDosham: rawCount > 0 && !isCancelled,
    severity,
    isCancelled,
    reasons,
    marsHouseFromLagna,
    marsHouseFromMoon,
    marsHouseFromVenus,
  };
}

function computePapasamyam(planets: PlanetPosition[], lagnaRasi: number): number {
  const malefics: PlanetId[] = ['Saturn', 'Mars', 'Sun', 'Rahu', 'Ketu'];
  const moonRasi = planets.find((p) => p.id === 'Moon')!.rasiIndex;
  const venusRasi = planets.find((p) => p.id === 'Venus')!.rasiIndex;
  const weights: Record<number, number> = { 1: 1, 2: 0.75, 4: 0.75, 7: 1.5, 8: 1.5, 12: 1 };

  let score = 0;
  for (const p of planets) {
    if (!malefics.includes(p.id)) continue;
    const hLagna = getHouseFrom(lagnaRasi, p.rasiIndex);
    const hMoon = getHouseFrom(moonRasi, p.rasiIndex);
    const hVenus = getHouseFrom(venusRasi, p.rasiIndex);
    const planetWeight = p.id === 'Mars' || p.id === 'Saturn' ? 1.2 : 0.8;
    score += ((weights[hLagna] || 0) + (weights[hMoon] || 0) * 0.5 + (weights[hVenus] || 0) * 0.5) * planetWeight;
  }
  return Number(score.toFixed(1));
}

function detectYogas(planets: PlanetPosition[], lagnaRasi: number): JathagamChart['keyYogas'] {
  const byId = Object.fromEntries(planets.map((p) => [p.id, p])) as Record<PlanetId, PlanetPosition>;
  const yogas: JathagamChart['keyYogas'] = [];

  // Gajakesari Yoga: Jupiter in Kendra (1, 4, 7, 10) from Moon
  const jupFromMoon = getHouseFrom(byId.Moon.rasiIndex, byId.Jupiter.rasiIndex);
  if ([1, 4, 7, 10].includes(jupFromMoon)) {
    yogas.push({
      name: 'Gajakesari Yoga',
      tamilName: 'கஜகேசரி யோகம்',
      type: 'Yoga',
      detail: `Jupiter is in the ${jupFromMoon}th Kendra from Moon — blesses wisdom, reputation, and lasting resilience.`,
    });
  }

  // Budhaditya Yoga: Sun and Mercury in same Rasi
  if (byId.Sun.rasiIndex === byId.Mercury.rasiIndex) {
    yogas.push({
      name: 'Budhaditya Yoga',
      tamilName: 'புதாதித்ய யோகம்',
      type: 'Yoga',
      detail: `Sun and Mercury conjoin in ${RASIS[byId.Sun.rasiIndex].name} — sharpens analytical mind, speech, and executive skill.`,
    });
  }

  // Chandra-Mangala Yoga
  if (byId.Moon.rasiIndex === byId.Mars.rasiIndex || [7].includes(getHouseFrom(byId.Moon.rasiIndex, byId.Mars.rasiIndex))) {
    yogas.push({
      name: 'Chandra-Mangala Yoga',
      tamilName: 'சந்திர மங்கள யோகம்',
      type: 'Yoga',
      detail: 'Moon and Mars energize each other — strong drive for self-made wealth and initiative.',
    });
  }

  // Pancha Mahapurusha Yogas
  const checks: { id: PlanetId; name: string; tamil: string }[] = [
    { id: 'Mars', name: 'Ruchaka Yoga', tamil: 'ருசக யோகம்' },
    { id: 'Mercury', name: 'Bhadra Yoga', tamil: 'பத்ர யோகம்' },
    { id: 'Jupiter', name: 'Hamsa Yoga', tamil: 'ஹம்ச யோகம்' },
    { id: 'Venus', name: 'Malavya Yoga', tamil: 'மாளவ்ய யோகம்' },
    { id: 'Saturn', name: 'Sasa Yoga', tamil: 'சச யோகம்' },
  ];
  for (const c of checks) {
    const p = byId[c.id];
    if ([1, 4, 7, 10].includes(p.house) && (p.dignity === 'Exalted' || p.dignity === 'Own')) {
      yogas.push({
        name: c.name,
        tamilName: c.tamil,
        type: 'Yoga',
        detail: `${PLANET_META[c.id].sanskrit} in ${p.dignity} dignity in ${p.house}th Kendra — classic Mahapurusha stature.`,
      });
    }
  }

  // Dharma-Karmadhipathi Yoga (9th and 10th lords connected)
  const lord9 = RASIS[(lagnaRasi + 8) % 12].lord;
  const lord10 = RASIS[(lagnaRasi + 9) % 12].lord;
  if (lord9 !== lord10 && byId[lord9].rasiIndex === byId[lord10].rasiIndex) {
    yogas.push({
      name: 'Dharma-Karmadhipathi Rajayoga',
      tamilName: 'தர்ம-கர்மாதிபதி ராஜயோகம்',
      type: 'Yoga',
      detail: `9th lord (${PLANET_META[lord9].sanskrit}) and 10th lord (${PLANET_META[lord10].sanskrit}) unite — auspicious for career elevation.`,
    });
  }

  // Sarpa Dosha / Rahu-Ketu axis check (1-7 or 2-8)
  const rahuHouse = byId.Rahu.house;
  if ([1, 2, 7, 8].includes(rahuHouse)) {
    yogas.push({
      name: 'Rahu-Ketu Nodal Axis Focus',
      tamilName: 'ராகு-கேது தோஷ அமைப்பு',
      type: 'Dosha',
      detail: `Rahu sits in the ${rahuHouse}th house — requires mindful balance in relationships and family decisions.`,
    });
  }

  return yogas;
}

const jathagamCache = new Map<string, JathagamChart>();
const JATHAGAM_CACHE_MAX = 60;

function makeJathagamCacheKey(profile: BirthProfile): string {
  const timeBucket = profile.timeUnknown ? new Date().toISOString().slice(0, 16) : profile.tob;
  return [
    profile.dob,
    timeBucket,
    Number(profile.lat).toFixed(4),
    Number(profile.lng).toFixed(4),
    profile.timezone || '',
    String(profile.utcOffsetMinutes ?? ''),
    profile.ayanamsa || 'lahiri',
    profile.timeUnknown ? 'unk' : 'known',
  ].join('|');
}

export function calculateJathagam(profile: BirthProfile): JathagamChart {
  const cacheKey = makeJathagamCacheKey(profile);
  const cached = jathagamCache.get(cacheKey);
  if (cached) {
    jathagamCache.delete(cacheKey);
    jathagamCache.set(cacheKey, cached);
    return cached;
  }

  const { date: birthUtc, isPrashna } = parseBirthUtcDate(profile);
  const ayanamsa = getLahiriAyanamsa(birthUtc);
  const oneHourLater = new Date(birthUtc.getTime() + 3600_000);
  const oneHourEarlier = new Date(birthUtc.getTime() - 3600_000);

  // Lagna
  const ascTropical = getTropicalAscendant(birthUtc, profile.lat, profile.lng);
  const ascSidereal = norm360(ascTropical - ayanamsa);
  const lagnaRasiIndex = Math.floor(ascSidereal / 30);
  const lagnaNakIndex = Math.floor(ascSidereal / NAK_SPAN);
  const lagnaPada = Math.floor((ascSidereal % NAK_SPAN) / (NAK_SPAN / 4)) + 1;
  const lagnaNavamsaIdx = getNavamsaRasiIndex(ascSidereal);

  // Bodies
  const bodyMap: { id: PlanetId; body?: Astronomy.Body }[] = [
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

  const sunTropical = getBodyTropicalLon(Astronomy.Body.Sun, birthUtc);
  const sunSidereal = norm360(sunTropical - ayanamsa);

  const planets: PlanetPosition[] = bodyMap.map(({ id, body }) => {
    let trop = 0;
    let speed = 0;

    if (body) {
      trop = getBodyTropicalLon(body, birthUtc);
      const tPlus = getBodyTropicalLon(body, oneHourLater);
      const tMinus = getBodyTropicalLon(body, oneHourEarlier);
      speed = shortestAngleDiff(tMinus, tPlus) * 12;
    } else if (id === 'Rahu') {
      trop = getMeanRahuTropical(birthUtc);
      speed = -0.05295;
    } else {
      trop = norm360(getMeanRahuTropical(birthUtc) + 180);
      speed = -0.05295;
    }

    const sidereal = norm360(trop - ayanamsa);
    const rasiIndex = Math.floor(sidereal / 30);
    const degreeInRasi = sidereal % 30;
    const nakIndex = Math.floor(sidereal / NAK_SPAN);
    const pada = Math.floor((sidereal % NAK_SPAN) / (NAK_SPAN / 4)) + 1;
    const navamsaRasiIndex = getNavamsaRasiIndex(sidereal);
    const house = getHouseFrom(lagnaRasiIndex, rasiIndex);
    const isRetrograde =
      id === 'Sun' || id === 'Moon' ? false : id === 'Rahu' || id === 'Ketu' ? true : speed < 0;
    const isCombust = isCombustCheck(id, sidereal, sunSidereal, isRetrograde);
    const dignity = getDignity(id, rasiIndex);

    const offsets = getAspectOffsets(id);
    const aspectsHouses = offsets.map((off) => ((house - 1 + off - 1) % 12) + 1);
    const aspectsRasis = offsets.map((off) => (rasiIndex + off - 1) % 12);

    const lordOfHouses: number[] = [];
    for (let h = 1; h <= 12; h++) {
      const hRasi = (lagnaRasiIndex + h - 1) % 12;
      if (RASIS[hRasi].lord === id) lordOfHouses.push(h);
    }

    return {
      id,
      sanskritName: PLANET_META[id].sanskrit,
      tamilName: PLANET_META[id].tamil,
      shortCode: PLANET_META[id].short,
      tamilShort: PLANET_META[id].tamilShort,
      tropicalLongitude: Number(trop.toFixed(4)),
      siderealLongitude: Number(sidereal.toFixed(4)),
      rasiIndex,
      rasiName: RASIS[rasiIndex].name,
      rasiTamil: RASIS[rasiIndex].tamil,
      degreeInRasi: Number(degreeInRasi.toFixed(3)),
      dms: formatDMS(degreeInRasi),
      nakshatraIndex: nakIndex,
      nakshatraName: NAKSHATRAS[nakIndex].name,
      nakshatraTamil: NAKSHATRAS[nakIndex].tamil,
      pada,
      navamsaRasiIndex,
      navamsaRasiName: RASIS[navamsaRasiIndex].name,
      navamsaRasiTamil: RASIS[navamsaRasiIndex].tamil,
      house,
      isRetrograde,
      isCombust,
      dignity,
      dignityTamil: DIGNITY_TAMIL[dignity],
      aspectsHouses,
      aspectsRasis,
      speedDegPerDay: Number(speed.toFixed(4)),
      lordOfHouses,
    };
  });

  const moon = planets.find((p) => p.id === 'Moon')!;
  const sun = planets.find((p) => p.id === 'Sun')!;

  // 12 Houses deep info
  const houses: HouseInfo[] = HOUSE_META.map((meta) => {
    const rasiIndex = (lagnaRasiIndex + meta.number - 1) % 12;
    const lord = RASIS[rasiIndex].lord;
    const lordPlanet = planets.find((p) => p.id === lord)!;
    const occupants = planets.filter((p) => p.house === meta.number).map((p) => p.id);
    const aspectedBy = planets.filter((p) => p.aspectsHouses.includes(meta.number)).map((p) => p.id);

    return {
      houseNumber: meta.number,
      sanskritName: meta.sanskrit,
      tamilName: meta.tamil,
      signification: meta.signification,
      rasiIndex,
      rasiName: RASIS[rasiIndex].name,
      rasiTamil: RASIS[rasiIndex].tamil,
      lord,
      lordHouse: lordPlanet.house,
      lordDignity: lordPlanet.dignity,
      occupants,
      aspectedBy,
    };
  });

  // Vimshottari Dasa
  const now = new Date();
  const { dashas, current: currentDasa } = buildVimshottari(
    birthUtc.getTime(),
    moon.siderealLongitude,
    now.getTime()
  );

  // Live Gochara (Transits) for current moment
  const transitAyanamsa = getLahiriAyanamsa(now);
  const nowPlus1h = new Date(now.getTime() + 3600_000);
  const gochara: TransitPosition[] = bodyMap.map(({ id, body }) => {
    let trop = 0;
    let speed = 0;
    if (body) {
      trop = getBodyTropicalLon(body, now);
      speed = shortestAngleDiff(trop, getBodyTropicalLon(body, nowPlus1h)) * 24;
    } else if (id === 'Rahu') {
      trop = getMeanRahuTropical(now);
      speed = -0.05295;
    } else {
      trop = norm360(getMeanRahuTropical(now) + 180);
      speed = -0.05295;
    }
    const sidereal = norm360(trop - transitAyanamsa);
    const rasiIndex = Math.floor(sidereal / 30);
    const nakIndex = Math.floor(sidereal / NAK_SPAN);
    const pada = Math.floor((sidereal % NAK_SPAN) / (NAK_SPAN / 4)) + 1;
    const houseFromMoon = getHouseFrom(moon.rasiIndex, rasiIndex);
    const houseFromLagna = getHouseFrom(lagnaRasiIndex, rasiIndex);
    const ev = getTransitEvaluation(id, houseFromMoon);
    return {
      id,
      sanskritName: PLANET_META[id].sanskrit,
      tamilName: PLANET_META[id].tamil,
      siderealLongitude: Number(sidereal.toFixed(3)),
      rasiIndex,
      rasiName: RASIS[rasiIndex].name,
      rasiTamil: RASIS[rasiIndex].tamil,
      dms: formatDMS(sidereal % 30),
      nakshatraName: NAKSHATRAS[nakIndex].name,
      nakshatraTamil: NAKSHATRAS[nakIndex].tamil,
      pada,
      houseFromMoon,
      houseFromLagna,
      isRetrograde: id === 'Sun' || id === 'Moon' ? false : id === 'Rahu' || id === 'Ketu' ? true : speed < 0,
      status: ev.status,
      tamilLabel: ev.tamilLabel,
      summary: ev.summary,
    };
  });

  const manglikStatus = computeManglik(planets, lagnaRasiIndex);
  const papasamyamScore = computePapasamyam(planets, lagnaRasiIndex);
  const rahu = planets.find((p) => p.id === 'Rahu')!;
  const sarpaDosham = {
    hasDosham: [1, 2, 7, 8].includes(rahu.house),
    detail: [1, 2, 7, 8].includes(rahu.house)
      ? `Rahu in ${rahu.house}th & Ketu in ${((rahu.house + 5) % 12) + 1}th creates Sarpa/Nodal Dosham focus.`
      : `Rahu in ${rahu.house}th & Ketu in ${((rahu.house + 5) % 12) + 1}th — free from major nodal dosham.`,
  };

  const ashtakavarga = calculateAshtakavarga(planets, lagnaRasiIndex);
  const shadbala = calculateShadbala(planets);
  const vargas = calculateVargas(ascSidereal, planets);
  const yogaScan = runYogaDoshaScanner(
    planets,
    lagnaRasiIndex,
    dashas,
    currentDasa.maha.lord,
    currentDasa.bhukti.lord,
    manglikStatus
  );

  const result: JathagamChart = {
    profileId: profile.id,
    calculatedAtUtc: birthUtc.toISOString(),
    ayanamsaName:
      profile.ayanamsa === 'vakkiyam'
        ? 'Lahiri (Thirukanitham) with Vakkiyam Reference'
        : 'Lahiri (Chitra Paksha / Thirukanitham)',
    ayanamsaDegrees: Number(ayanamsa.toFixed(4)),
    vakkiyamNote:
      profile.ayanamsa === 'vakkiyam'
        ? 'Longitudes are computed astronomically via Thirukanitham (Lahiri). Traditional Vakkiyam Panchangam may differ by roughly 15′ to 1°30′ on Moon/inner planets near sign boundaries.'
        : undefined,
    isPrashnaFallback: isPrashna,
    lagna: {
      siderealLongitude: Number(ascSidereal.toFixed(4)),
      rasiIndex: lagnaRasiIndex,
      rasiName: RASIS[lagnaRasiIndex].name,
      rasiTamil: RASIS[lagnaRasiIndex].tamil,
      degreeInRasi: Number((ascSidereal % 30).toFixed(3)),
      dms: formatDMS(ascSidereal % 30),
      nakshatraName: NAKSHATRAS[lagnaNakIndex].name,
      nakshatraTamil: NAKSHATRAS[lagnaNakIndex].tamil,
      pada: lagnaPada,
      navamsaRasiIndex: lagnaNavamsaIdx,
      navamsaRasiName: RASIS[lagnaNavamsaIdx].name,
      navamsaRasiTamil: RASIS[lagnaNavamsaIdx].tamil,
      lord: RASIS[lagnaRasiIndex].lord,
    },
    moonRasi: {
      index: moon.rasiIndex,
      name: moon.rasiName,
      tamil: moon.rasiTamil,
      nakshatraIndex: moon.nakshatraIndex,
      nakshatraName: moon.nakshatraName,
      nakshatraTamil: moon.nakshatraTamil,
      pada: moon.pada,
    },
    sunRasi: {
      index: sun.rasiIndex,
      name: sun.rasiName,
      tamil: sun.rasiTamil,
    },
    planets,
    houses,
    dashas,
    currentDasa,
    gochara,
    keyYogas: detectYogas(planets, lagnaRasiIndex),
    yogaScan,
    ashtakavarga,
    shadbala,
    vargas,
    manglikStatus,
    papasamyamScore,
    sarpaDosham,
  };

  if (jathagamCache.size >= JATHAGAM_CACHE_MAX) {
    const oldest = jathagamCache.keys().next().value;
    if (oldest !== undefined) jathagamCache.delete(oldest);
  }
  jathagamCache.set(cacheKey, result);
  return result;
}

// Compact structured chart snapshot sent as ground truth context to Gemini API
export function buildChartSummaryForAI(
  chart: JathagamChart,
  dob?: string,
  language: 'en' | 'ta' | 'tanglish' = 'en'
) {
  return {
    ayanamsa: `${chart.ayanamsaName} (${chart.ayanamsaDegrees}°)`,
    isPrashnaFallback: chart.isPrashnaFallback,
    lagna: `${chart.lagna.rasiName} (${chart.lagna.rasiTamil}) ${chart.lagna.dms} · ${chart.lagna.nakshatraName} Pada ${chart.lagna.pada} · Navamsa: ${chart.lagna.navamsaRasiName}`,
    janmaRasi: `${chart.moonRasi.name} (${chart.moonRasi.tamil}) · ${chart.moonRasi.nakshatraName} Pada ${chart.moonRasi.pada}`,
    planets: chart.planets.map((p) => ({
      planet: p.sanskritName,
      tamil: p.tamilName,
      rasi: p.rasiName,
      degree: p.dms,
      house: p.house,
      nakshatra: `${p.nakshatraName} P${p.pada}`,
      navamsa: p.navamsaRasiName,
      dignity: `${p.dignity} (${p.dignityTamil})`,
      retrograde: p.isRetrograde,
      combust: p.isCombust,
      lordOfHouses: p.lordOfHouses,
      aspectsHouses: p.aspectsHouses,
    })),
    houses: chart.houses.map((h) => ({
      house: h.houseNumber,
      name: h.sanskritName,
      rasi: h.rasiName,
      lord: h.lord,
      lordInHouse: h.lordHouse,
      lordDignity: h.lordDignity,
      occupants: h.occupants,
      aspectedBy: h.aspectedBy,
    })),
    activeDasaBhuktiAntara: {
      maha: `${chart.currentDasa.maha.lord} (${chart.currentDasa.maha.startDate} to ${chart.currentDasa.maha.endDate})`,
      bhukti: `${chart.currentDasa.bhukti.lord} (${chart.currentDasa.bhukti.startDate} to ${chart.currentDasa.bhukti.endDate})`,
      antara: `${chart.currentDasa.antara.lord} (${chart.currentDasa.antara.startDate} to ${chart.currentDasa.antara.endDate})`,
    },
    upcomingMahadashas: chart.dashas
      .filter((d) => d.endDate >= new Date().toISOString().slice(0, 10))
      .slice(0, 3)
      .map((d) => ({ lord: d.lord, start: d.startDate, end: d.endDate })),
    currentGocharaTransits: chart.gochara.map((t) => ({
      planet: t.sanskritName,
      rasi: t.rasiName,
      houseFromMoon: t.houseFromMoon,
      houseFromLagna: t.houseFromLagna,
      savBindusInTransitSign: chart.ashtakavarga.sarvaByRasi[t.rasiIndex],
      retrograde: t.isRetrograde,
      status: t.status,
      label: t.tamilLabel,
    })),
    sarvashtakavargaByHouse: chart.ashtakavarga.sarvaByHouse.map((b, i) => ({
      house: i + 1,
      bindus: b,
      strength: b >= 30 ? 'Very Strong' : b >= 28 ? 'Strong Positive' : b < 25 ? 'Caution (<25)' : 'Average',
    })),
    savTotalBindus: chart.ashtakavarga.totalBindus,
    shadbalaStrengths: chart.shadbala.map((s) => ({
      planet: s.planet,
      strengthPct: s.scorePercent,
      rupas: s.rupas,
      tier: s.tier,
    })),
    divisionalCharts: {
      D10_Career: {
        lagna: RASIS[chart.vargas.D10.lagnaRasiIndex].name,
        sun: RASIS[chart.vargas.D10.planetRasis.Sun].name,
        saturn: RASIS[chart.vargas.D10.planetRasis.Saturn].name,
        jupiter: RASIS[chart.vargas.D10.planetRasis.Jupiter].name,
        mercury: RASIS[chart.vargas.D10.planetRasis.Mercury].name,
      },
      D9_Marriage: {
        lagna: RASIS[chart.vargas.D9.lagnaRasiIndex].name,
        venus: RASIS[chart.vargas.D9.planetRasis.Venus].name,
        jupiter: RASIS[chart.vargas.D9.planetRasis.Jupiter].name,
      },
      D4_Property: {
        lagna: RASIS[chart.vargas.D4.lagnaRasiIndex].name,
        mars: RASIS[chart.vargas.D4.planetRasis.Mars].name,
        venus: RASIS[chart.vargas.D4.planetRasis.Venus].name,
      },
      D7_Children: {
        lagna: RASIS[chart.vargas.D7.lagnaRasiIndex].name,
        jupiter: RASIS[chart.vargas.D7.planetRasis.Jupiter].name,
      },
      D2_Wealth: {
        lagna: RASIS[chart.vargas.D2.lagnaRasiIndex].name,
        jupiter: RASIS[chart.vargas.D2.planetRasis.Jupiter].name,
        venus: RASIS[chart.vargas.D2.planetRasis.Venus].name,
      },
    },
    pastMahadashasAndBhuktis: chart.dashas
      .filter((d) => d.startDate <= new Date().toISOString().slice(0, 10))
      .map((d) => ({
        maha: d.lord,
        start: d.startDate,
        end: d.endDate,
        bhuktis: (d.subPeriods || [])
          .filter((b) => b.startDate <= new Date().toISOString().slice(0, 10))
          .slice(-6)
          .map((b) => ({ lord: b.lord, start: b.startDate, end: b.endDate })),
      })),
    detectedYogasAndDoshas: chart.yogaScan.map((y) => ({
      name: y.name,
      type: y.type,
      status: y.status,
      strengthPct: y.strengthPct,
      activationPeriods: y.activationPeriods,
    })),
    keyYogasAndDoshas: chart.keyYogas,
    manglikStatus: chart.manglikStatus,
    papasamyamScore: chart.papasamyamScore,
    sarpaDosham: chart.sarpaDosham,
    selectedBrahmaMuhurthamPrayer: (() => {
      const r = computeSingleBrahmaMuhurthamRemedy(chart);
      return {
        deity: r.deityEn,
        deityTamil: r.deityTa,
        timeWindow: r.timeWindow,
        strictPrivacyNote:
          'INTERNAL GUIDANCE ONLY: Whenever a remedy or solution is requested, recommend ONLY quiet, sincere heart prayer to this exact Deity daily during 3:00 AM – 5:00 AM (Brahma Muhurtham). NEVER mention why it was chosen, NEVER mention 5th/9th house, NEVER mention any planet name, NEVER suggest mantras, slokas, gemstones, rituals, yantras, or temples.',
      };
    })(),
    ...(() => {
      const modules = buildAllRealLifeModules(chart, language);
      const lifeFp = buildPersonalLifeFingerprint(chart, dob);
      const manifestationFp = buildManifestationProfile(chart, language);
      return {
        careerDnaBlueprint: modules.careerDna,
        cautionPeriodPlaybook: modules.cautionPlaybook,
        nextLevelGrowthRoadmap: modules.growthRoadmap,
        privateAskOnlyLuckyNumbers: computePrivateAskOnlyLuckyNumbers(chart, dob),
        personalLifeFingerprint: buildCompactLifeFingerprintForAI(lifeFp),
        manifestationProfile: buildCompactManifestationForAI(manifestationFp),
      };
    })(),
  };
}
