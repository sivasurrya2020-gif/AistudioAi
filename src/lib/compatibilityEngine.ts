import {
  CompatibilityResult,
  JathagamChart,
  Language,
  PlanetId,
  PoruthamItem,
  TharaPalanDirection,
  TharaPalanResult,
} from '../types/astro';
import { NAKSHATRAS, RASIS } from './constants';
import { buildMarriageAToZAnalysis } from './marriageAToZ';
import { analyzeDualLagnaAndKattam } from './dualLagnaSynastry';

const NINE_TARAS: {
  taraNumber: number;
  taraName: TharaPalanDirection['taraName'];
  taraTamil: string;
  meaningEn: string;
  quality: TharaPalanDirection['quality'];
  pts: number;
  score: number;
  plainNote: string;
}[] = [
  {
    taraNumber: 1,
    taraName: 'Janma',
    taraTamil: 'ஜன்ம தாரை',
    meaningEn: 'Same Star',
    quality: 'Not Compatible',
    pts: 3.6,
    score: 3.6 / 7.5,
    plainNote: 'Mirrors emotional stress on both sides at the same time instead of balancing each other.',
  },
  {
    taraNumber: 2,
    taraName: 'Sampat',
    taraTamil: 'சம்பத் தாரை',
    meaningEn: 'Wealth',
    quality: 'Favorable',
    pts: 7.2,
    score: 7.2 / 7.5,
    plainNote: 'Brings steady prosperity, comfort, and shared financial growth after marriage.',
  },
  {
    taraNumber: 3,
    taraName: 'Vipat',
    taraTamil: 'விபத் தாரை',
    meaningEn: 'Obstacles',
    quality: 'Not Compatible',
    pts: 1.3,
    score: 1.3 / 7.5,
    plainNote: 'Creates repeated setbacks and unnecessary tension in daily married life.',
  },
  {
    taraNumber: 4,
    taraName: 'Kshema',
    taraTamil: 'ஷேம தாரை',
    meaningEn: 'Well-being',
    quality: 'Favorable',
    pts: 6.3,
    score: 6.3 / 7.5,
    plainNote: 'Supports peace of mind, health, safety, and gentle emotional care at home.',
  },
  {
    taraNumber: 5,
    taraName: 'Pratyak',
    taraTamil: 'பிரத்யக் தாரை',
    meaningEn: 'Friction',
    quality: 'Not Compatible',
    pts: 2.2,
    score: 2.2 / 7.5,
    plainNote: 'Causes ongoing clashes in thinking, frequent arguments, and blocked decisions.',
  },
  {
    taraNumber: 6,
    taraName: 'Sadhana',
    taraTamil: 'சாதக தாரை',
    meaningEn: 'Achievement',
    quality: 'Favorable',
    pts: 6.7,
    score: 6.7 / 7.5,
    plainNote: 'Helps both partners reach life goals, build stability, and turn plans into reality.',
  },
  {
    taraNumber: 7,
    taraName: 'Naidhana',
    taraTamil: 'நைதன தாரை',
    meaningEn: 'Severe Conflict',
    quality: 'Not Compatible',
    pts: 0.5,
    score: 0.5 / 7.5,
    plainNote: 'Produces severe emotional distance, lasting unhappiness, and high risk of breakdown.',
  },
  {
    taraNumber: 8,
    taraName: 'Mitra',
    taraTamil: 'மித்ர தாரை',
    meaningEn: 'Friendly',
    quality: 'Favorable',
    pts: 5.8,
    score: 5.8 / 7.5,
    plainNote: 'Natural friendship, warmth, and easy everyday teamwork between both partners.',
  },
  {
    taraNumber: 9,
    taraName: 'Parama Mitra',
    taraTamil: 'பரம மித்ர தாரை',
    meaningEn: 'Best Friend',
    quality: 'Favorable',
    pts: 7.5,
    score: 1.0,
    plainNote: 'Deep lifelong companionship, effortless trust, and joyful mutual encouragement.',
  },
];

function computeTaraDirection(
  direction: TharaPalanDirection['direction'],
  fromIdx: number,
  toIdx: number
): TharaPalanDirection {
  const count = countForward(fromIdx, toIdx, 27);
  const mod = count % 9;
  const taraNumber = mod === 0 ? 9 : mod;
  const meta = NINE_TARAS[taraNumber - 1];
  const fromStar = NAKSHATRAS[fromIdx];
  const toStar = NAKSHATRAS[toIdx];
  return {
    direction,
    fromStar: fromStar.name,
    fromStarTamil: fromStar.tamil,
    toStar: toStar.name,
    toStarTamil: toStar.tamil,
    count,
    taraNumber,
    taraName: meta.taraName,
    taraTamil: meta.taraTamil,
    meaningEn: meta.meaningEn,
    quality: meta.quality,
    plainNote: meta.plainNote,
  };
}

// Classical Vedhai (inimical star) pairs by 0-based nakshatra index
const VEDHAI_PAIRS: [number, number][] = [
  [0, 17], // Ashwini - Jyeshtha
  [1, 16], // Bharani - Anuradha
  [2, 15], // Krittika - Vishakha
  [3, 14], // Rohini - Swati
  [5, 21], // Ardra - Shravana
  [6, 20], // Punarvasu - Uttara Ashadha
  [7, 19], // Pushya - Purva Ashadha
  [8, 18], // Ashlesha - Mula
  [9, 26], // Magha - Revati
  [10, 25], // Purva Phalguni - Uttara Bhadrapada
  [11, 24], // Uttara Phalguni - Purva Bhadrapada
  [12, 23], // Hasta - Shatabhisha
];
const MRIGASHIRA_CHITRA_DHANISHTA = [4, 13, 22];

// Natural planetary friendships for Rasiyathipathi Porutham
const PLANET_FRIEND: Record<PlanetId, PlanetId[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
  Rahu: ['Venus', 'Saturn'],
  Ketu: ['Mars', 'Jupiter'],
};

const INIMICAL_YONI: [string, string][] = [
  ['Cow', 'Tiger'],
  ['Elephant', 'Lion'],
  ['Horse', 'Buffalo'],
  ['Dog', 'Deer'],
  ['Cat', 'Rat'],
  ['Serpent', 'Mongoose'],
  ['Monkey', 'Sheep'],
];

// Vasya Rasi mapping (0-based Rasi index -> attracting Rasi indices)
const VASYA_MAP: Record<number, number[]> = {
  0: [4, 7], // Mesham -> Simmam, Viruchigam
  1: [3, 6], // Rishabam -> Katakam, Thulam
  2: [5], // Mithunam -> Kanni
  3: [7, 8], // Katakam -> Viruchigam, Dhanusu
  4: [6], // Simmam -> Thulam
  5: [2, 11], // Kanni -> Mithunam, Meenam
  6: [9, 5], // Thulam -> Makaram, Kanni
  7: [3], // Viruchigam -> Katakam
  8: [11], // Dhanusu -> Meenam
  9: [0, 10], // Makaram -> Mesham, Kumbam
  10: [0], // Kumbam -> Mesham
  11: [9], // Meenam -> Makaram
};

function countForward(from: number, to: number, mod: number): number {
  return ((to - from + mod) % mod) + 1;
}

function scoreD9VenusJupiter(chart: JathagamChart): number {
  const venus = chart.planets.find((p) => p.id === 'Venus')!;
  const jupiter = chart.planets.find((p) => p.id === 'Jupiter')!;
  const points = (d: string) =>
    d === 'Exalted' ? 5 : d === 'Own' ? 4.5 : d === 'Friendly' ? 3.5 : d === 'Neutral' ? 2.5 : d === 'Enemy' ? 1.5 : 0.8;
  return Number(Math.min(10, points(venus.dignity) + points(jupiter.dignity)).toFixed(1));
}

function checkDasaSandhi(bride: JathagamChart, groom: JathagamChart): {
  hasOverlap: boolean;
  riskLevel: 'Low' | 'Moderate' | 'High';
  note: string;
} {
  const nowYear = new Date().getFullYear();
  const brideEnds = bride.dashas
    .map((d) => Number(d.endDate.slice(0, 4)))
    .filter((y) => y >= nowYear && y <= nowYear + 20);
  const groomEnds = groom.dashas
    .map((d) => Number(d.endDate.slice(0, 4)))
    .filter((y) => y >= nowYear && y <= nowYear + 20);

  let minGap = 99;
  let pairYears = '';
  for (const bY of brideEnds) {
    for (const gY of groomEnds) {
      const gap = Math.abs(bY - gY);
      if (gap < minGap) {
        minGap = gap;
        pairYears = `${bY} / ${gY}`;
      }
    }
  }

  if (minGap === 0) {
    return {
      hasOverlap: true,
      riskLevel: 'High',
      note: `Both partners enter major new life chapters around the same time (${pairYears}) — patience and calm planning keep life steady.`,
    };
  }
  if (minGap <= 1) {
    return {
      hasOverlap: true,
      riskLevel: 'Moderate',
      note: `Major personal life shifts fall close together (${pairYears}) — gentle support for each other helps ease transitions.`,
    };
  }
  return {
    hasOverlap: false,
    riskLevel: 'Low',
    note: `Major life transitions are well spaced (${minGap}+ years apart) — smooth emotional balance over time.`,
  };
}

function summarizeHouseStatus(chart: JathagamChart, houseNum: number): { label: string; good: boolean } {
  const h = chart.houses.find((x) => x.houseNumber === houseNum)!;
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Moon', 'Mercury'];
  const malefics: PlanetId[] = ['Saturn', 'Mars', 'Rahu', 'Ketu'];
  const benOcc = h.occupants.filter((p) => benefics.includes(p)).length;
  const malOcc = h.occupants.filter((p) => malefics.includes(p)).length;
  const jupAspect = h.aspectedBy.includes('Jupiter');

  const good =
    h.lordDignity === 'Exalted' ||
    h.lordDignity === 'Own' ||
    h.lordDignity === 'Friendly' ||
    jupAspect ||
    benOcc > malOcc;

  if (good) {
    return {
      label: `${h.lord} (${h.lordDignity})${jupAspect ? ' · Guru Paarvai' : ''}`,
      good: true,
    };
  }
  return {
    label: `${h.lord} (${h.lordDignity})${malOcc > 0 ? ' · Malefic pressure' : ''}`,
    good: false,
  };
}

/**
 * Classical Tamil/Vedic Sevvaai (Mars) Dosha Cancellation check.
 * Neutralizes dosha when Mars sits in own/exalted signs, movable sign exemptions,
 * classical house-sign exceptions, or receives Jupiter's aspect/conjunction.
 */
function checkSevvaaiCancellation(chart: JathagamChart): {
  cancelled: boolean;
  effectiveActive: boolean;
} {
  const mars = chart.planets.find((p) => p.id === 'Mars')!;
  const jupiter = chart.planets.find((p) => p.id === 'Jupiter')!;
  const h7 = chart.houses.find((x) => x.houseNumber === 7)!;

  if (!chart.manglikStatus.hasSevvaaiDosham) {
    return { cancelled: true, effectiveActive: false };
  }

  const ownOrExalted = [0, 7, 9].includes(mars.rasiIndex); // Aries, Scorpio, Capricorn
  const movableSignException = [0, 3, 6, 9].includes(mars.rasiIndex) && [0, 3, 6, 9].includes(chart.lagna.rasiIndex);
  const classicHouseSignException =
    (mars.house === 2 && [2, 5].includes(mars.rasiIndex)) || // Gemini/Virgo
    (mars.house === 4 && [0, 7].includes(mars.rasiIndex)) || // Aries/Scorpio
    (mars.house === 7 && [9, 3].includes(mars.rasiIndex)) || // Capricorn/Cancer
    (mars.house === 8 && [8, 11].includes(mars.rasiIndex)) || // Sagittarius/Pisces
    (mars.house === 12 && [1, 6].includes(mars.rasiIndex)); // Taurus/Libra
  const marsHouse = chart.houses.find((x) => x.houseNumber === mars.house);
  const jupiterProtected =
    Boolean(marsHouse?.aspectedBy.includes('Jupiter')) ||
    jupiter.aspectsRasis.includes(mars.rasiIndex) ||
    h7.aspectedBy.includes('Jupiter') ||
    mars.rasiIndex === jupiter.rasiIndex;
  const leoAquariusException = [4, 10].includes(chart.lagna.rasiIndex);

  const cancelled =
    ownOrExalted ||
    movableSignException ||
    classicHouseSignException ||
    jupiterProtected ||
    leoAquariusException;

  return { cancelled, effectiveActive: !cancelled };
}

/**
 * Computes holistic malefic intensity across Mars/Sevvaai, Rahu-Ketu, Saturn, and Sun
 * affecting marital houses (1, 2, 4, 7, 8, 12) from Lagna & Moon.
 */
function computeMaleficIntensity(chart: JathagamChart, effectiveSevvaai: boolean): number {
  const weights: Partial<Record<PlanetId, number>> = {
    Mars: effectiveSevvaai ? 1.45 : 0.45,
    Saturn: 1.0,
    Rahu: 0.9,
    Ketu: 0.75,
    Sun: 0.55,
  };
  const sensitiveHouses = new Set([1, 2, 4, 7, 8, 12]);
  const moonRasi = chart.moonRasi.index;
  let score = 0;

  for (const p of chart.planets) {
    const w = weights[p.id];
    if (!w) continue;
    const hFromLagna = p.house;
    const hFromMoon = ((p.rasiIndex - moonRasi + 12) % 12) + 1;
    if (sensitiveHouses.has(hFromLagna)) {
      const houseMult = hFromLagna === 7 || hFromLagna === 8 ? 1.35 : hFromLagna === 2 || hFromLagna === 12 ? 1.1 : 0.9;
      score += w * houseMult * 10;
    }
    if (sensitiveHouses.has(hFromMoon)) {
      const moonMult = hFromMoon === 7 || hFromMoon === 8 ? 0.65 : 0.4;
      score += w * moonMult * 10;
    }
  }

  // Jupiter aspect on 7th or 8th softens total malefic pressure
  const h7 = chart.houses.find((x) => x.houseNumber === 7);
  const h8 = chart.houses.find((x) => x.houseNumber === 8);
  if (h7?.aspectedBy.includes('Jupiter')) score *= 0.84;
  if (h8?.aspectedBy.includes('Jupiter')) score *= 0.88;

  return Math.round(Math.min(100, Math.max(8, score)));
}

function round1(val: number): number {
  return Number(val.toFixed(1));
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

const PLANET_EXALT_RASI: Partial<Record<PlanetId, number>> = {
  Sun: 0,
  Moon: 1,
  Mars: 9,
  Mercury: 5,
  Jupiter: 3,
  Venus: 11,
  Saturn: 6,
};

const PLANET_DEBIL_RASI: Partial<Record<PlanetId, number>> = {
  Sun: 6,
  Moon: 7,
  Mars: 3,
  Mercury: 11,
  Jupiter: 9,
  Venus: 5,
  Saturn: 0,
};

const PLANET_OWN_RASIS: Partial<Record<PlanetId, number[]>> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
};

function scorePlanetInRasi(planetId: PlanetId, rasiIndex: number): number {
  if (PLANET_EXALT_RASI[planetId] === rasiIndex) return 95;
  if ((PLANET_OWN_RASIS[planetId] || []).includes(rasiIndex)) return 86;
  if (PLANET_DEBIL_RASI[planetId] === rasiIndex) return 28;
  const rasiLord = RASIS[rasiIndex]?.lord;
  if (!rasiLord) return 58;
  if ((PLANET_FRIEND[planetId] || []).includes(rasiLord)) return 73;
  if ((PLANET_FRIEND[rasiLord] || []).includes(planetId)) return 64;
  return 46;
}

function dignityScore(d: string): number {
  if (d === 'Exalted') return 95;
  if (d === 'Own') return 86;
  if (d === 'Friendly') return 74;
  if (d === 'Neutral') return 60;
  if (d === 'Enemy') return 42;
  return 26; // Debilitated
}

/**
 * Evaluates a house in the D9 (Navamsa) chart strictly from vargas.D9
 * so two couples with different birth minutes/times diverge cleanly.
 */
function scoreD9House(chart: JathagamChart, houseNum: number): number {
  const d9 = chart.vargas?.D9;
  if (!d9) return 58;
  const targetRasi = (d9.lagnaRasiIndex + (houseNum - 1)) % 12;
  const lord = RASIS[targetRasi].lord;
  const lordRasi = d9.planetRasis[lord];
  const lordScore = typeof lordRasi === 'number' ? scorePlanetInRasi(lord, lordRasi) : 58;

  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Moon', 'Mercury'];
  const malefics: PlanetId[] = ['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun'];
  let occAdj = 0;
  for (const pid of Object.keys(d9.planetRasis) as PlanetId[]) {
    if (d9.planetRasis[pid] !== targetRasi) continue;
    if (benefics.includes(pid)) occAdj += pid === 'Jupiter' || pid === 'Venus' ? 8 : 5;
    else if (malefics.includes(pid)) occAdj -= pid === 'Saturn' || pid === 'Rahu' ? 7 : 5;
  }

  // Jupiter aspect in D9 (5th, 7th, 9th from Jupiter's D9 sign)
  const jupRasi = d9.planetRasis.Jupiter;
  const jupDiff = ((targetRasi - jupRasi + 12) % 12) + 1;
  const jupAspectBonus = jupDiff === 5 || jupDiff === 7 || jupDiff === 9 ? 9 : 0;

  return clamp(lordScore + occAdj + jupAspectBonus, 18, 99);
}

/**
 * Continuous D1 marital house score incorporating exact lord dignity,
 * lord placement quality, exact degree-based planet health, benefic/malefic occupants,
 * and benefic vs malefic aspects.
 */
function scoreMaritalHouse(chart: JathagamChart, houseNum: number): number {
  const h = chart.houses.find((x) => x.houseNumber === houseNum)!;
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Moon', 'Mercury'];
  const malefics: PlanetId[] = ['Saturn', 'Mars', 'Rahu', 'Ketu'];
  const benOcc = h.occupants.filter((p) => benefics.includes(p)).length;
  const malOcc = h.occupants.filter((p) => malefics.includes(p)).length;
  const benAsp = h.aspectedBy.filter((p) => benefics.includes(p)).length;
  const malAsp = h.aspectedBy.filter((p) => malefics.includes(p)).length;
  const jupAspect = h.aspectedBy.includes('Jupiter');

  const base = dignityScore(h.lordDignity);
  // Subtle placement adjustment: lord in 1/4/7/10/5/9/11 helps, 6/8/12 softens (except 8th lord in 8th)
  const isDusthana = h.lordHouse === 6 || h.lordHouse === 8 || h.lordHouse === 12;
  const isKendraTrikona = [1, 4, 5, 7, 9, 10, 11].includes(h.lordHouse);
  const placementAdj =
    houseNum === 8 && h.lordHouse === 8
      ? 10 // Sarala/Viparita resilience
      : isKendraTrikona
        ? 6
        : isDusthana
          ? -9
          : 0;

  // Degree-aware lord maturity modifier (avoids flat identical dignity values; peak 10-20°, gentler at extremes 0-2 / 28-30)
  const lordPlanet = chart.planets.find((p) => p.id === h.lord);
  const deg = lordPlanet ? lordPlanet.degreeInRasi : 15;
  const maturityAdj = (1 - Math.abs(deg - 15) / 15) * 6 - 2;

  // Combust/retrograde subtle weight
  const stateAdj = (lordPlanet?.isCombust ? -6 : 0) + (lordPlanet?.isRetrograde ? -1.5 : 0);

  return clamp(
    base +
      placementAdj +
      maturityAdj +
      stateAdj +
      (jupAspect ? 9 : 0) +
      benOcc * 6.5 -
      malOcc * 5.8 +
      benAsp * 3.5 -
      malAsp * 3.2,
    18,
    99
  );
}

/**
 * Continuous 10-year Dasa synchronization & Dasa Sandhi scorer (0–8 pts).
 * Compares both partners' overlapping Mahadasha & Bhukti lords, benefic vs challenging weight,
 * and proximity of major Dasa transitions (Dasa Sandhi).
 */
function scoreDasaSynchronization(
  bride: JathagamChart,
  groom: JathagamChart,
  sandhiInfo: { riskLevel: 'Low' | 'Moderate' | 'High' }
): number {
  const lordWeight: Record<PlanetId, number> = {
    Jupiter: 1.0,
    Venus: 0.96,
    Mercury: 0.82,
    Moon: 0.78,
    Sun: 0.62,
    Mars: 0.48,
    Rahu: 0.42,
    Saturn: 0.36,
    Ketu: 0.34,
  };

  const nowYear = new Date().getFullYear();
  const sampleYears = Array.from({ length: 10 }, (_, i) => nowYear + i);

  const getActiveQuality = (chart: JathagamChart, year: number): number => {
    const m = chart.dashas.find(
      (d) => Number(d.startDate.slice(0, 4)) <= year && Number(d.endDate.slice(0, 4)) >= year
    );
    if (!m) return 0.6;
    const mW = lordWeight[m.lord] ?? 0.6;
    const b = (m.subPeriods || []).find(
      (s) => Number(s.startDate.slice(0, 4)) <= year && Number(s.endDate.slice(0, 4)) >= year
    );
    const bW = b ? (lordWeight[b.lord] ?? 0.6) : mW;
    return mW * 0.6 + bW * 0.4;
  };

  let sumQuality = 0;
  let opposingDipCount = 0;
  for (const yr of sampleYears) {
    const bQ = getActiveQuality(bride, yr);
    const gQ = getActiveQuality(groom, yr);
    // Reward mutual strength AND slight complementarity (one holds strong while other dips)
    const pairAvg = (bQ + gQ) / 2;
    const bothRoughPenalty = bQ < 0.48 && gQ < 0.48 ? 0.14 : 0;
    if (Math.abs(bQ - gQ) > 0.38) opposingDipCount += 1;
    sumQuality += Math.max(0.15, pairAvg - bothRoughPenalty);
  }

  const avg10Yr = sumQuality / sampleYears.length; // ~0.25 to ~0.95
  const sandhiPenalty =
    sandhiInfo.riskLevel === 'High' ? 2.1 : sandhiInfo.riskLevel === 'Moderate' ? 0.95 : 0;
  const opposingPenalty = (opposingDipCount / sampleYears.length) * 1.1;

  return round1(clamp(avg10Yr * 8.4 - sandhiPenalty - opposingPenalty, 0.8, 8.0));
}

const compatCache = new Map<string, CompatibilityResult>();
const COMPAT_CACHE_MAX = 40;

function makeCompatCacheKey(b: JathagamChart, g: JathagamChart, language: Language): string {
  const bMoon = b.planets.find((p) => p.id === 'Moon')?.siderealLongitude ?? 0;
  const gMoon = g.planets.find((p) => p.id === 'Moon')?.siderealLongitude ?? 0;
  return [
    b.lagna.siderealLongitude.toFixed(4),
    bMoon.toFixed(4),
    b.currentDasa.maha.lord,
    b.currentDasa.bhukti.startDate,
    g.lagna.siderealLongitude.toFixed(4),
    gMoon.toFixed(4),
    g.currentDasa.maha.lord,
    g.currentDasa.bhukti.startDate,
    language,
  ].join('|');
}

export function calculateCompatibility(
  brideChart: JathagamChart,
  groomChart: JathagamChart,
  language: Language = 'en'
): CompatibilityResult {
  const cacheKey = makeCompatCacheKey(brideChart, groomChart, language);
  const cached = compatCache.get(cacheKey);
  if (cached) {
    compatCache.delete(cacheKey);
    compatCache.set(cacheKey, cached);
    return cached;
  }

  const bNak = brideChart.moonRasi.nakshatraIndex;
  const gNak = groomChart.moonRasi.nakshatraIndex;
  const bRasi = brideChart.moonRasi.index;
  const gRasi = groomChart.moonRasi.index;
  const bStar = NAKSHATRAS[bNak];
  const gStar = NAKSHATRAS[gNak];

  const nakCount = countForward(bNak, gNak, 27);
  const rasiCount = countForward(bRasi, gRasi, 12);

  // 1. Dina Porutham
  const dinaMod = nakCount % 9;
  const dinaPass = [2, 4, 6, 8, 9, 0].includes(dinaMod) || nakCount === 27;
  const dinaItem: PoruthamItem = {
    key: 'dina',
    name: 'Dina Porutham',
    tamilName: 'தினப் பொருத்தம்',
    score: dinaPass ? 1 : 0,
    maxScore: 1,
    status: dinaPass ? 'Uttamam' : 'Porutham Illai',
    passed: dinaPass,
    detail: `Groom's star is ${nakCount}th from Bride's (${dinaPass ? 'supports daily health & harmony' : 'requires care for daily accord'}).`,
  };

  // 2. Gana Porutham
  let ganaStatus: PoruthamItem['status'] = 'Porutham Illai';
  if (bStar.gana === gStar.gana) ganaStatus = 'Uttamam';
  else if (
    (bStar.gana === 'Deva' && gStar.gana === 'Manushya') ||
    (bStar.gana === 'Manushya' && gStar.gana === 'Deva')
  )
    ganaStatus = 'Madhyamam';
  else if (bStar.gana === 'Rakshasa' && gStar.gana === 'Rakshasa') ganaStatus = 'Uttamam';
  else if (gStar.gana === 'Rakshasa' && bStar.gana === 'Manushya' && nakCount > 14) ganaStatus = 'Madhyamam';
  const ganaPass = ganaStatus !== 'Porutham Illai';
  const ganaItem: PoruthamItem = {
    key: 'gana',
    name: 'Gana Porutham',
    tamilName: 'கணப் பொருத்தம்',
    score: ganaStatus === 'Uttamam' ? 1 : ganaStatus === 'Madhyamam' ? 0.6 : 0,
    maxScore: 1,
    status: ganaStatus,
    passed: ganaPass,
    detail: `Bride: ${bStar.gana} Gana · Groom: ${gStar.gana} Gana — temperament alignment.`,
  };

  // 3. Mahendra Porutham
  const mahendraPass = [4, 7, 10, 13, 16, 19, 22, 25].includes(nakCount);
  const mahendraItem: PoruthamItem = {
    key: 'mahendra',
    name: 'Mahendra Porutham',
    tamilName: 'மகேந்திரப் பொருத்தம்',
    score: mahendraPass ? 1 : 0,
    maxScore: 1,
    status: mahendraPass ? 'Uttamam' : 'Porutham Illai',
    passed: mahendraPass,
    detail: `Count ${nakCount}: ${mahendraPass ? 'blesses prosperity and progeny.' : 'neutral/absent (optional if other strengths exist).'}`,
  };

  // 4. Stree Deergha Porutham
  const streeStatus: PoruthamItem['status'] =
    nakCount > 13 ? 'Uttamam' : nakCount >= 7 ? 'Madhyamam' : 'Porutham Illai';
  const streeItem: PoruthamItem = {
    key: 'streeDeergha',
    name: 'Stree Deergha',
    tamilName: 'ஸ்திரீ தீர்க்கப் பொருத்தம்',
    score: streeStatus === 'Uttamam' ? 1 : streeStatus === 'Madhyamam' ? 0.5 : 0,
    maxScore: 1,
    status: streeStatus,
    passed: streeStatus !== 'Porutham Illai',
    detail: `Distance ${nakCount} stars from Bride (${streeStatus === 'Uttamam' ? 'strong longevity & abundance' : streeStatus === 'Madhyamam' ? 'moderate' : 'short distance'}).`,
  };

  // 5. Yoni Porutham
  const isYoniEnemy = INIMICAL_YONI.some(
    ([a, b]) => (bStar.yoni === a && gStar.yoni === b) || (bStar.yoni === b && gStar.yoni === a)
  );
  const yoniStatus: PoruthamItem['status'] =
    bStar.yoni === gStar.yoni ? 'Uttamam' : isYoniEnemy ? 'Porutham Illai' : 'Madhyamam';
  const yoniItem: PoruthamItem = {
    key: 'yoni',
    name: 'Yoni Porutham',
    tamilName: 'யோனிப் பொருத்தம்',
    score: yoniStatus === 'Uttamam' ? 1 : yoniStatus === 'Madhyamam' ? 0.7 : 0,
    maxScore: 1,
    status: yoniStatus,
    passed: yoniStatus !== 'Porutham Illai',
    detail: `Bride: ${bStar.yoni} (${bStar.yoniGender}) · Groom: ${gStar.yoni} (${gStar.yoniGender}) — physical & emotional intimacy.`,
  };

  // 6. Rasi Porutham
  let rasiStatus: PoruthamItem['status'] = 'Porutham Illai';
  if (bRasi === gRasi || [7, 9, 10, 11, 12].includes(rasiCount)) rasiStatus = 'Uttamam';
  else if ([3, 4, 5].includes(rasiCount)) rasiStatus = 'Madhyamam';
  else if ([2, 6, 8].includes(rasiCount)) rasiStatus = 'Porutham Illai';
  const rasiItem: PoruthamItem = {
    key: 'rasi',
    name: 'Rasi Porutham',
    tamilName: 'ராசிப் பொருத்தம்',
    score: rasiStatus === 'Uttamam' ? 1 : rasiStatus === 'Madhyamam' ? 0.5 : 0,
    maxScore: 1,
    status: rasiStatus,
    passed: rasiStatus !== 'Porutham Illai',
    isCritical: true,
    detail: `Groom's Rasi is ${rasiCount}th from Bride's (${rasiStatus === 'Porutham Illai' ? '6-8 Shashtashtaka / 2-12 caution' : 'supportive lineage & bond'}).`,
  };

  // 7. Rasiyathipathi Porutham
  const bLord = RASIS[bRasi].lord;
  const gLord = RASIS[gRasi].lord;
  const bFriendly = PLANET_FRIEND[bLord].includes(gLord);
  const gFriendly = PLANET_FRIEND[gLord].includes(bLord);
  let rLordStatus: PoruthamItem['status'] = 'Porutham Illai';
  if (bLord === gLord || (bFriendly && gFriendly)) rLordStatus = 'Uttamam';
  else if (bFriendly || gFriendly) rLordStatus = 'Madhyamam';
  const rasiyathipathiItem: PoruthamItem = {
    key: 'rasiyathipathi',
    name: 'Rasiyathipathi',
    tamilName: 'ராசியாதிபதி பொருத்தம்',
    score: rLordStatus === 'Uttamam' ? 1 : rLordStatus === 'Madhyamam' ? 0.6 : 0,
    maxScore: 1,
    status: rLordStatus,
    passed: rLordStatus !== 'Porutham Illai',
    detail: `Lords: ${bLord} (Bride) & ${gLord} (Groom) — mental rapport & mutual support.`,
  };

  // 8. Vasya Porutham
  const vasyaPass = (VASYA_MAP[bRasi] || []).includes(gRasi) || (VASYA_MAP[gRasi] || []).includes(bRasi);
  const vasyaItem: PoruthamItem = {
    key: 'vasya',
    name: 'Vasya Porutham',
    tamilName: 'வசியப் பொருத்தம்',
    score: vasyaPass ? 1 : 0,
    maxScore: 1,
    status: vasyaPass ? 'Uttamam' : 'Porutham Illai',
    passed: vasyaPass,
    detail: vasyaPass ? 'Mutual magnetic attraction between Moon signs.' : 'Not a natural Vasya pair (balanced by other factors).',
  };

  // 9. Rajju Porutham (MOST CRITICAL in Tamil Porutham)
  const sameRajju = bStar.rajju === gStar.rajju;
  const rajjuPass = !sameRajju;
  const rajjuItem: PoruthamItem = {
    key: 'rajju',
    name: 'Rajju Porutham',
    tamilName: 'ரஜ்ஜுப் பொருத்தம்',
    score: rajjuPass ? 1 : 0,
    maxScore: 1,
    status: rajjuPass ? 'Uttamam' : 'Porutham Illai',
    passed: rajjuPass,
    isCritical: true,
    rajjuType: `${bStar.rajju} (${bStar.rajjuTamil}) vs ${gStar.rajju} (${gStar.rajjuTamil})`,
    detail: rajjuPass
      ? `Distinct Rajju groups (${bStar.rajju} / ${gStar.rajju}) — strong Mangalya & longevity indicator.`
      : `Same ${bStar.rajju} Rajju (${bStar.rajjuTamil}) — critical caution in traditional Tamil Porutham.`,
  };

  // 10. Vedhai Porutham
  const hasVedhai =
    VEDHAI_PAIRS.some(([a, b]) => (bNak === a && gNak === b) || (bNak === b && gNak === a)) ||
    (MRIGASHIRA_CHITRA_DHANISHTA.includes(bNak) &&
      MRIGASHIRA_CHITRA_DHANISHTA.includes(gNak) &&
      bNak !== gNak);
  const vedhaiPass = !hasVedhai;
  const vedhaiItem: PoruthamItem = {
    key: 'vedhai',
    name: 'Vedhai Porutham',
    tamilName: 'வேதைப் பொருத்தம்',
    score: vedhaiPass ? 1 : 0,
    maxScore: 1,
    status: vedhaiPass ? 'Uttamam' : 'Porutham Illai',
    passed: vedhaiPass,
    isCritical: true,
    detail: vedhaiPass
      ? 'No Vedhai affliction between birth stars — harmony free from friction.'
      : 'Birth stars form a classical Vedhai pair — potential friction & misunderstandings.',
  };

  const poruthams = [
    dinaItem,
    ganaItem,
    mahendraItem,
    streeItem,
    yoniItem,
    rasiItem,
    rasiyathipathiItem,
    vasyaItem,
    rajjuItem,
    vedhaiItem,
  ];

  const tenPoruthamCount = poruthams.filter((p) => p.passed).length;
  const tenPoruthamScore = Number(poruthams.reduce((acc, p) => acc + p.score, 0).toFixed(1));

  // ====================================================================
  // A. JATHAGA KATTA PORUTHAM — 60 POINTS MAX (GRANULAR CONTINUOUS MATH)
  // ====================================================================
  const bMang = brideChart.manglikStatus;
  const gMang = groomChart.manglikStatus;
  const bSevCheck = checkSevvaaiCancellation(brideChart);
  const gSevCheck = checkSevvaaiCancellation(groomChart);
  const bIntensity = computeMaleficIntensity(brideChart, bSevCheck.effectiveActive);
  const gIntensity = computeMaleficIntensity(groomChart, gSevCheck.effectiveActive);
  const maxIntensity = Math.max(bIntensity, gIntensity, 1);
  const doshaBalancePctDiff = Math.round((Math.abs(bIntensity - gIntensity) / maxIntensity) * 100);

  const doshaBalanced = doshaBalancePctDiff <= 25;
  const sevvaaiBalanced =
    bSevCheck.effectiveActive === gSevCheck.effectiveActive || doshaBalanced;

  const sevvaaiNote = sevvaaiBalanced
    ? bSevCheck.effectiveActive && gSevCheck.effectiveActive
      ? 'Both charts carry matching intensity — balanced via Dosha Samyam.'
      : bSevCheck.cancelled || gSevCheck.cancelled
        ? 'Neutralized through classical planetary cancellations and Jupiter protection.'
        : 'Neither chart carries active Sevvaai imbalance.'
    : `Asymmetric intensity gap (${doshaBalancePctDiff}% difference).`;

  const bSarpa = brideChart.sarpaDosham.hasDosham;
  const gSarpa = groomChart.sarpaDosham.hasDosham;
  const sarpaBalanced = bSarpa === gSarpa || doshaBalanced;
  const sarpaNote = sarpaBalanced
    ? 'Balanced nodal alignment between both charts.'
    : 'Mild nodal asymmetry softened by overall chart stability.';

  const papaDiff = Number(Math.abs(brideChart.papasamyamScore - groomChart.papasamyamScore).toFixed(1));
  const papaBalanced = papaDiff <= 3.5 || doshaBalanced;
  const papaNote = papaBalanced
    ? `Balanced malefic weight (Δ ${papaDiff}).`
    : `Noticeable malefic gap (Δ ${papaDiff}).`;

  const dasaSandhi = checkDasaSandhi(brideChart, groomChart);

  const houseCheck = [
    { house: '2nd House (Family & Speech)', b: summarizeHouseStatus(brideChart, 2), g: summarizeHouseStatus(groomChart, 2) },
    { house: '7th House (Spouse & Bond)', b: summarizeHouseStatus(brideChart, 7), g: summarizeHouseStatus(groomChart, 7) },
    { house: '8th House (Mangalya & Longevity)', b: summarizeHouseStatus(brideChart, 8), g: summarizeHouseStatus(groomChart, 8) },
    { house: '12th House (Bed Comfort & Peace)', b: summarizeHouseStatus(brideChart, 12), g: summarizeHouseStatus(groomChart, 12) },
  ].map((row) => ({
    house: row.house,
    brideStatus: row.b.label,
    groomStatus: row.g.label,
    aligned: row.b.good || row.g.good,
  }));

  // 1) 7th House & 7th Lord Harmony (D1 + D9 + Venus/Jupiter) — 0 to 15 pts
  const b7D1 = scoreMaritalHouse(brideChart, 7);
  const g7D1 = scoreMaritalHouse(groomChart, 7);
  const b7D9 = scoreD9House(brideChart, 7);
  const g7D9 = scoreD9House(groomChart, 7);
  const brideD9Score = scoreD9VenusJupiter(brideChart);
  const groomD9Score = scoreD9VenusJupiter(groomChart);
  const d9Pct = Math.round(((brideD9Score + groomD9Score) / 20) * 100);
  const h7AvgPct = (b7D1 + g7D1) * 0.25 + (b7D9 + g7D9) * 0.17 + d9Pct * 0.16;
  const h7HarmonyPts = round1(clamp(((h7AvgPct - 20) / 68) * 15, 1.0, 15));

  // 2) 8th House Longevity & Crisis Resilience (D1 + D9) — 0 to 12 pts
  const b8D1 = scoreMaritalHouse(brideChart, 8);
  const g8D1 = scoreMaritalHouse(groomChart, 8);
  const b8D9 = scoreD9House(brideChart, 8);
  const g8D9 = scoreD9House(groomChart, 8);
  const h8AvgPct = (b8D1 + g8D1) * 0.30 + (b8D9 + g8D9) * 0.20;
  const h8LongevityPts = round1(clamp(((h8AvgPct - 20) / 68) * 12, 0.8, 12));

  // 3) 2nd & 12th House (Family Wealth + Physical/Emotional Intimacy, D1 + D9) — 0 to 12 pts
  const b2D1 = scoreMaritalHouse(brideChart, 2);
  const g2D1 = scoreMaritalHouse(groomChart, 2);
  const b12D1 = scoreMaritalHouse(brideChart, 12);
  const g12D1 = scoreMaritalHouse(groomChart, 12);
  const b2D9 = scoreD9House(brideChart, 2);
  const g2D9 = scoreD9House(groomChart, 2);
  const b12D9 = scoreD9House(brideChart, 12);
  const g12D9 = scoreD9House(groomChart, 12);
  const h2h12AvgPct =
    ((b2D1 + g2D1 + b12D1 + g12D1) / 4) * 0.62 + ((b2D9 + g2D9 + b12D9 + g12D9) / 4) * 0.38;
  const h2h12Pts = round1(clamp(((h2h12AvgPct - 20) / 68) * 12, 0.8, 12));

  // 4) Exact Dosha Samyam Balance (continuous delta, zero buckets) — 0 to 13 pts
  const cancelBonus =
    (bSevCheck.cancelled && gSevCheck.cancelled ? 1.1 : 0) +
    (bSarpa === gSarpa ? 0.6 : 0) -
    Math.min(2.5, papaDiff * 0.24);
  const rawDoshaPts = 13 * Math.max(0, 1 - doshaBalancePctDiff / 70) + cancelBonus;
  const doshaSamyamPts = round1(clamp(rawDoshaPts, 0.5, 13));

  // 5) Dasa Synchronization & Dasa Sandhi (10-yr overlapping timelines) — 0 to 8 pts
  const dasaSyncPts = scoreDasaSynchronization(brideChart, groomChart, dasaSandhi);

  // 6) Deep Dual Lagna & Full 12-House Jathaga Kattam Inter-Chart Synastry
  const dualLagnaSynastry = analyzeDualLagnaAndKattam(brideChart, groomChart);

  const kattaTotal = round1(
    clamp(
      h7HarmonyPts +
        h8LongevityPts +
        h2h12Pts +
        doshaSamyamPts +
        dasaSyncPts +
        dualLagnaSynastry.kattaAdjustmentPts,
      5,
      60
    )
  );
  const kattaScore = Math.round((kattaTotal / 60) * 100);

  const bHouseAvg = (b2D1 + b7D1 + b8D1 + b12D1) / 4;
  const gHouseAvg = (g2D1 + g7D1 + g8D1 + g12D1) / 4;
  const b8Strong = b8D1 >= 56;
  const g8Strong = g8D1 >= 56;
  const b7Strong = b7D1 >= 56;
  const g7Strong = g7D1 >= 56;
  const severeDasaSandhi = dasaSandhi.riskLevel === 'High' && !b8Strong && !g8Strong;

  // ====================================================================
  // B. 10 PORUTHAM — 25 POINTS MAX (WEIGHTED SUM WITH TAMIL EXCEPTIONS)
  // ====================================================================
  const poruthamMaxWeights = {
    dina: 2.5,
    gana: 2.5,
    mahendra: 2.0,
    streeDeergha: 2.0,
    yoni: 3.0,
    rasi: 3.0,
    rasiyathipathi: 3.0,
    vasya: 2.0,
    rajju: 3.5,
    vedhai: 1.5,
  };

  // Authentic Tamil Vedic exceptions give nuanced partial/full credit
  const dinaEarned = round1(
    dinaItem.score * poruthamMaxWeights.dina + (bLord === gLord && !dinaPass ? 1.0 : 0)
  );
  const ganaEarned = round1(
    Math.min(
      poruthamMaxWeights.gana,
      ganaItem.score * poruthamMaxWeights.gana + (rasiyathipathiItem.passed && !ganaPass ? 0.9 : 0)
    )
  );
  const mahendraEarned = round1(mahendraItem.score * poruthamMaxWeights.mahendra);
  const streeEarned = round1(streeItem.score * poruthamMaxWeights.streeDeergha);
  const yoniEarned = round1(yoniItem.score * poruthamMaxWeights.yoni);
  const rasiEarned = round1(
    Math.min(
      poruthamMaxWeights.rasi,
      rasiItem.score * poruthamMaxWeights.rasi + (rasiyathipathiItem.passed && !rasiItem.passed ? 1.35 : 0)
    )
  );
  const rasiLordEarned = round1(rasiyathipathiItem.score * poruthamMaxWeights.rasiyathipathi);
  const vasyaEarned = round1(vasyaItem.score * poruthamMaxWeights.vasya);
  const rajjuEarned = round1(rajjuItem.score * poruthamMaxWeights.rajju);
  const vedhaiEarned = round1(vedhaiItem.score * poruthamMaxWeights.vedhai);

  const poruthamWeights: CompatibilityResult['granularBreakdown']['poruthamWeights'] = [
    { key: 'dina', name: 'Dina', earned: dinaEarned, max: poruthamMaxWeights.dina, passed: dinaItem.passed, note: dinaItem.detail },
    { key: 'gana', name: 'Gana', earned: ganaEarned, max: poruthamMaxWeights.gana, passed: ganaItem.passed, note: ganaItem.detail },
    { key: 'mahendra', name: 'Mahendra', earned: mahendraEarned, max: poruthamMaxWeights.mahendra, passed: mahendraItem.passed, note: mahendraItem.detail },
    { key: 'streeDeergha', name: 'Stree Deergha', earned: streeEarned, max: poruthamMaxWeights.streeDeergha, passed: streeItem.passed, note: streeItem.detail },
    { key: 'yoni', name: 'Yoni', earned: yoniEarned, max: poruthamMaxWeights.yoni, passed: yoniItem.passed, note: yoniItem.detail },
    { key: 'rasi', name: 'Rasi', earned: rasiEarned, max: poruthamMaxWeights.rasi, passed: rasiItem.passed, note: rasiItem.detail },
    { key: 'rasiyathipathi', name: 'Rasiyathipathi', earned: rasiLordEarned, max: poruthamMaxWeights.rasiyathipathi, passed: rasiyathipathiItem.passed, note: rasiyathipathiItem.detail },
    { key: 'vasya', name: 'Vasya', earned: vasyaEarned, max: poruthamMaxWeights.vasya, passed: vasyaItem.passed, note: vasyaItem.detail },
    { key: 'rajju', name: 'Rajju', earned: rajjuEarned, max: poruthamMaxWeights.rajju, passed: rajjuItem.passed, note: rajjuItem.detail },
    { key: 'vedhai', name: 'Vedhai', earned: vedhaiEarned, max: poruthamMaxWeights.vedhai, passed: vedhaiItem.passed, note: vedhaiItem.detail },
  ];

  const poruthamTotal = round1(
    clamp(poruthamWeights.reduce((acc, w) => acc + w.earned, 0), 0, 25)
  );
  const poruthamScorePct = Math.round((poruthamTotal / 25) * 100);

  // Reject on Rajju ONLY when severe same-Rajju (Head/Neck/Stomach) COMBINED with weak Katta (< 32/60)
  const isSevereRajjuType =
    bStar.rajju === 'Stomach' || bStar.rajju === 'Head' || bStar.rajju === 'Neck';
  const severeRajjuWithWeakKatta =
    !rajjuPass && isSevereRajjuType && kattaTotal < 32 && (!b7Strong || !g7Strong || (!b8Strong && !g8Strong));

  // ====================================================================
  // C. BIDIRECTIONAL THARA PALAN — 15 POINTS MAX (EXACT 9-FOLD RANK)
  // ====================================================================
  const bToG = computeTaraDirection('Bride to Groom', bNak, gNak);
  const gToB = computeTaraDirection('Groom to Bride', gNak, bNak);
  const tharaBrideToGroomPts = round1(NINE_TARAS[bToG.taraNumber - 1].pts);
  const tharaGroomToBridePts = round1(NINE_TARAS[gToB.taraNumber - 1].pts);
  const tharaTotal = round1(clamp(tharaBrideToGroomPts + tharaGroomToBridePts, 1.0, 15.0));
  const tharaScorePct = Math.round((tharaTotal / 15) * 100);

  const bFavTara = bToG.quality === 'Favorable';
  const gFavTara = gToB.quality === 'Favorable';
  const bSevereTara = bToG.taraName === 'Naidhana' || bToG.taraName === 'Vipat';
  const gSevereTara = gToB.taraName === 'Naidhana' || gToB.taraName === 'Vipat';
  const bothSevereTara = bSevereTara && gSevereTara;

  const tharaCompatible = !bothSevereTara || kattaTotal >= 39;
  const tharaOverallStatus: TharaPalanResult['overallStatus'] = tharaCompatible
    ? 'Strong'
    : 'Not Compatible';

  // ====================================================================
  // EXACT HOLISTIC FINAL SCORE = KATTA (60) + PORUTHAM (25) + THARA (15)
  // ====================================================================
  const finalRawSum = round1(kattaTotal + poruthamTotal + tharaTotal);
  const overallScore = Math.round(clamp(finalRawSum, 12, 97));

  const severeUncancelledDosha =
    !doshaBalanced && doshaBalancePctDiff > 52 && kattaTotal < 36;
  const severeBothTaraAndWeakKatta = bothSevereTara && kattaTotal < 34;

  let severeDealbreakerReason: string | null = null;
  if (severeUncancelledDosha) {
    severeDealbreakerReason = `High uncancelled Dosha Samyam gap (${doshaBalancePctDiff}%) with weak core chart stability (${kattaTotal}/60)`;
  } else if (severeRajjuWithWeakKatta) {
    severeDealbreakerReason = `Critical same-${bStar.rajju} Rajju paired with weak longevity/spouse support (${kattaTotal}/60)`;
  } else if (severeDasaSandhi) {
    severeDealbreakerReason = 'Overlapping major life transitions (Dasa Sandhi) combined with fragile 8th-house resilience';
  } else if (severeBothTaraAndWeakKatta) {
    severeDealbreakerReason = `Both directions fall in challenging Tara (${bToG.taraName} / ${gToB.taraName}) with weak core chart support`;
  }

  const isYes = overallScore >= 60 && !severeDealbreakerReason;
  const verdict: CompatibilityResult['verdict'] = isYes ? 'YES' : 'NO';
  const verdictLabel = isYes ? 'YES (Marriage Pannalam)' : 'NO (Marriage Panna Vendam)';
  const verdictTamil = isYes
    ? 'திருமணம் செய்யலாம் — நல்ல பொருத்தம்'
    : 'திருமணம் செய்ய வேண்டாம் — பொருத்தம் இல்லை';

  const granularBreakdown: CompatibilityResult['granularBreakdown'] = {
    kattaTotal,
    h7HarmonyPts,
    h8LongevityPts,
    h2h12Pts,
    doshaSamyamPts,
    dasaSyncPts,
    poruthamTotal,
    poruthamWeights,
    tharaTotal,
    tharaBrideToGroomPts,
    tharaGroomToBridePts,
    brideMaleficIndex: bIntensity,
    groomMaleficIndex: gIntensity,
    doshaDeltaPct: doshaBalancePctDiff,
    finalRawSum,
    severeDealbreakerReason,
  };

  // Localized plain-language Lifetime Stability, Evolution (2 / 5 / 10+ yrs), Positives & Negatives
  // STRICTLY ZERO Navagraha / planet / house / Dosha / Rajju / Vedhai / Thara jargon!
  const isTa = language === 'ta';
  const isTg = language === 'tanglish';

  const lifetimeCheck: CompatibilityResult['lifetimeCheck'] = isYes
    ? {
        isLongLasting: true,
        label: isTa
          ? 'நீண்ட காலம் நீடிக்கும் வலுவான பந்தம்'
          : isTg
            ? 'Long-Lasting Strong Bond (Nalla Vazhkkai)'
            : 'Strong Long-Lasting Lifelong Bond',
        labelTamil: 'ஆயுள் முழுவதும் நீடிக்கும் வலுவான பந்தம்',
        detail: isTa
          ? 'சிறிய கருத்து வேறுபாடுகள் வந்தாலும், இவர்கள் இருவரின் அடிப்படை புரிதலும் நம்பிக்கையும் வலுவாக இருப்பதால் திருமண வாழ்க்கை நீண்ட காலம் அமைதியாகவும் பாதுகாப்பாகவும் நீடிக்கும்.'
          : isTg
            ? 'Sila chinna misunderstandings vandhaalum, ivanga base understanding & loyalty romba strong-a irukku — so indha marriage life-long peaceful-a & steady-a last aagum.'
            : 'Even with natural everyday differences, the core emotional trust, loyalty, and family foundation are solid — supporting a peaceful, lasting marriage across every stage of life.',
      }
    : {
        isLongLasting: false,
        label: isTa
          ? 'நீண்ட கால மகிழ்ச்சியின்மை & பிரிவு அபாயம்'
          : isTg
            ? 'High Risk of Breakdown & Long-Term Unhappiness'
            : 'High Risk of Breakdown / Long-Term Unhappiness',
        labelTamil: 'நீண்ட கால மகிழ்ச்சியின்மை மற்றும் பிரிவு அபாயம் அதிகம்',
        detail: isTa
          ? 'இருவரின் மன அமைப்பும் நீண்ட காலப் பாதையும் ஒன்றோடு ஒன்று ஒத்துப்போகவில்லை. தொடர் மன அழுத்தம் மற்றும் கருத்து மோதல்கள் நீண்ட கால அமைதியைப் பாதிக்கும் என்பதால் இதைத் தவிர்ப்பது பாதுகாப்பானது.'
          : isTg
            ? 'Renduperoda emotional nature & long-term life path seri-a match aagala. Continuous stress, sharp clashes & distance vara chance adhigam — so idha skip panradhu safe.'
            : 'Deep long-term patterns show serious mismatches in emotional peace, communication, and stability that lead to recurring conflict and unhappiness over time. Stepping back protects both futures.',
      };

  const evolutionTimeline: CompatibilityResult['evolutionTimeline'] = isYes
    ? {
        year2: isTa
          ? 'முதல் 2 ஆண்டுகள்: புதிய பழக்கங்கள், செலவு முறை, வேலை நேரம் ஆகியவற்றைப் புரிந்துகொள்ளும் காலம். சிறிய விவாதங்கள் வந்தாலும் பாசம் வளரும்.'
          : isTg
            ? 'First 2 Years: Adjusting to habits, spending styles & schedules. Minor ego moments varum, aana love & trust fast-a build aagum.'
            : 'First 2 Years: Getting used to each other’s daily rhythm, spending habits, and family routines. Minor ego moments fade quickly as affection deepens.',
        year5: isTa
          ? '5-ஆம் ஆண்டு: குடும்பப் பொறுப்பு, வருமானம் மற்றும் பரஸ்பர மரியாதை மிகவும் வலுவாகும். இருவரும் சேர்ந்து பெரிய முடிவுகளைத் தைரியமாக எடுப்பீர்கள்.'
          : isTg
            ? 'By Year 5: Money growth, home comfort & teamwork nalla settle aagum. Renduperum ore mind-oda periya goals plan pannuveenga.'
            : 'By Year 5: Career teamwork, financial progress, and home harmony settle firmly. Shared goals become much easier to achieve together.',
        year10Plus: isTa
          ? '10+ ஆண்டுகள்: ஆழமான நட்பு, மன அமைதி, குழந்தைகள் மற்றும் குடும்பச் சந்தோஷம் நிலைத்து நீண்ட காலம் மகிழ்ச்சியாக வாழ்வீர்கள்.'
          : isTg
            ? '10+ Years: Deep lifelong friendship, peace at home & steady prosperity — strong partnership that grows calmer and closer with age.'
            : '10+ Years: Deep friendship, steady emotional security, family warmth, and lasting prosperity grow stronger and calmer with every decade.',
      }
    : {
        year2: isTa
          ? 'முதல் 2 ஆண்டுகள்: எதிர்பார்ப்புகள் ஒத்துப்போகாததால் அடிக்கடி வாக்குவாதங்களும் மன உளைச்சலும் ஏற்படலாம்.'
          : isTg
            ? 'First 2 Years: Frequent clashes over small things, misunderstandings & emotional stress buildup early.'
            : 'First 2 Years: Repeated misunderstandings, mismatched expectations, and sharp emotional tension surface quickly.',
        year5: isTa
          ? '5-ஆம் ஆண்டு: இருவருக்கும் இடையே மன இடைவெளி அதிகரிக்கவும், பணம் மற்றும் குடும்ப விஷயங்களில் நிம்மதி குறையவும் வாய்ப்புள்ளது.'
          : isTg
            ? 'By Year 5: Growing emotional distance, recurring money or family friction & tired communication.'
            : 'By Year 5: Emotional fatigue deepens alongside persistent disagreements around money, responsibilities, and family support.',
        year10Plus: isTa
          ? '10+ ஆண்டுகள்: நீண்ட கால இணைப்பு மற்றும் மன அமைதியைத் தக்கவைப்பது மிகவும் கடினமாக இருக்கும்.'
          : isTg
            ? '10+ Years: Sustaining peace and closeness long-term becomes very difficult with high risk of unhappiness.'
            : '10+ Years: Maintaining long-term peace and closeness remains deeply strained, carrying a high risk of chronic unhappiness or separation.',
      };

  // ALWAYS BUILD BOTH REAL-LIFE POSITIVES AND HONEST REAL-LIFE NEGATIVES
  const realLifePositives: string[] = [];
  const realLifeNegatives: string[] = [];

  // Positive signals (honest strengths present in the couple)
  if (doshaBalanced || sevvaaiBalanced) {
    realLifePositives.push(
      isTa
        ? 'இருவரின் ஆற்றல் மற்றும் பொறுப்புணர்வு சமமாக இருப்பதால் பெரிய பிரச்சினைகளைச் சேர்ந்து சமாளிப்பீர்கள்.'
        : isTg
          ? 'Renduperoda energy & handling capacity evenly balanced — tough phases-a kooda serndhu manage pannuveenga.'
          : 'Balanced emotional energy and resilience help both partners handle life pressure together without overwhelming each other.'
    );
  }
  if (d9Pct >= 62 || isYes) {
    realLifePositives.push(
      isTa
        ? 'திருமணத்திற்குப் பிறகு ஒருவருக்கு ஒருவர் மரியாதை, அன்பு மற்றும் மனப்பூர்வமான விசுவாசம் வலுவாக இருக்கும்.'
        : isTg
          ? 'Marriage-ku appuram mutual respect, genuine care & loyalty strong-a irukkum.'
          : 'Strong mutual respect, genuine warmth, and dependable loyalty form a reassuring core inside the home.'
    );
  }
  if (bFavTara || gFavTara || bToG.taraName === 'Sampat' || gToB.taraName === 'Sampat') {
    realLifePositives.push(
      isTa
        ? 'திருமணத்திற்குப் பிறகு வேலை, தொழில் மற்றும் பண வரவில் நல்ல முன்னேற்றமும் சேமிப்பும் உருவாகும்.'
        : isTg
          ? 'Marriage-ku appuram career backing, income growth & financial comfort nalla improve aagum.'
          : 'Clear financial growth and career backing after marriage — teamwork naturally lifts stability and savings.'
    );
  }
  if (bHouseAvg >= 60 || gHouseAvg >= 60) {
    realLifePositives.push(
      isTa
        ? 'குடும்ப ஒற்றுமை, வீட்டின் மகிழ்ச்சி மற்றும் குழந்தைகளின் வளர்ச்சியில் நல்ல ஆதரவு கிடைக்கும்.'
        : isTg
          ? 'Family support, home happiness & kids’ future-ku nalla foundation irukku.'
          : 'Solid support for family warmth, home comfort, and long-term happiness with children and elders.'
    );
  }
  if (tenPoruthamCount >= 6 || rasiyathipathiItem.passed) {
    realLifePositives.push(
      isTa
        ? 'அன்றாடப் பேச்சுவார்த்தை மற்றும் நடைமுறை முடிவுகளில் ஒருவரை ஒருவர் எளிதாகப் புரிந்துகொள்ளும் திறன் உள்ளது.'
        : isTg
          ? 'Daily conversations & practical decisions-la easy understanding & good friendship irukkum.'
          : 'Natural everyday companionship and practical teamwork make daily routines smooth and supportive.'
    );
  }
  // Ensure at least 3 meaningful positives even for challenging matches
  const fallbackPositives = [
    isTa
      ? 'இருவருக்கும் வாழ்க்கையில் முன்னேற வேண்டும் என்ற நல்ல உழைப்பும் லட்சியமும் உள்ளது.'
      : isTg
        ? 'Renduperukkum hard work & growth mindset irukku.'
        : 'Both partners bring strong personal ambition and willingness to work hard for their future.',
    isTa
      ? 'வெளிப்படையான நேர்மை மற்றும் சுயமரியாதையை இருவரும் மதிக்கின்றனர்.'
      : isTg
        ? 'Both value honesty and self-respect deeply.'
        : 'Both value personal honesty, independence, and standing firmly by their responsibilities.',
    isTa
      ? 'கஷ்டமான நேரங்களில் தனித்து நிற்கும் மன உறுதியும் தெளிவான சிந்தனையும் இருவரிடமும் உள்ளன.'
      : isTg
        ? 'Tough times-la strong willpower & practical thinking renduperukkum irukku.'
        : 'Each partner brings strong individual willpower and practical problem-solving ability.',
  ];
  for (const fp of fallbackPositives) {
    if (realLifePositives.length >= 3) break;
    realLifePositives.push(fp);
  }

  // Negative / Honest Challenge signals
  if (isYes) {
    // YES matches STILL show honest, realistic friction points every real marriage faces
    if (!ganaItem.passed || !vedhaiPass) {
      realLifeNegatives.push(
        isTa
          ? 'முதல் 1–2 ஆண்டுகளில் பேசும் விதம் மற்றும் பிடிவாதத்தால் சிறிய வாக்குவாதங்கள் வரலாம் — கோபத்தில் பேசாமல் அமைதியாகத் தீர்த்தால் விரைவில் சரியாகும்.'
          : isTg
            ? 'First 1–2 years-la speaking tone or stubbornness naala minor ego clashes varalam — calm-a pesina udane solve aagum.'
            : 'In the first 1–2 years, differences in speaking tone or stubbornness during heated moments can spark brief ego clashes.'
      );
    } else {
      realLifeNegatives.push(
        isTa
          ? 'ஆரம்பக் காலத்தில் இருவரின் எதிர்பார்ப்புகள் மற்றும் வீட்டுப் பழக்கங்களை ஒத்திசைக்க சிறிது பொறுமை தேவைப்படும்.'
          : isTg
            ? 'Early phase-la minor ego clashes & different daily habits adjust panna konjam patience eduthukkum.'
            : 'Early years may bring brief ego moments as both adjust to each other’s personal habits and family routines.'
      );
    }

    if (!bFavTara || !gFavTara) {
      realLifeNegatives.push(
        isTa
          ? 'பணத்தைச் செலவிடும் விதம் அல்லது சேமிப்புத் திட்டங்களில் சில நேரங்களில் வேறுபட்ட கருத்துகள் எழலாம்.'
          : isTg
            ? 'Spending vs saving style-la occasionally opinion gap varalam — clear monthly planning help pannum.'
            : 'Different spending vs. saving preferences can cause occasional money disagreements if budgets aren’t discussed openly.'
      );
    } else {
      realLifeNegatives.push(
        isTa
          ? 'வேலை அழுத்தம் அதிகமாக இருக்கும் மாதங்களில் ஒருவருக்கு ஒருவர் கொடுக்கும் நேரம் குறைய வாய்ப்புள்ளது.'
          : isTg
            ? 'Busy work schedules naala sila months-la quality time kuraiya chance irukku.'
            : 'Busy work schedules and responsibilities can occasionally cut into relaxed quality time together.'
      );
    }

    if (!sevvaaiBalanced || !papaBalanced || dasaSandhi.riskLevel !== 'Low') {
      realLifeNegatives.push(
        isTa
          ? 'இருவரும் ஒரே நேரத்தில் வேலை அல்லது தனிப்பட்ட அழுத்தத்தைச் சந்திக்கும் காலங்களில் மன அமைதியைக் காத்துக்கொள்வது அவசியம்.'
          : isTg
            ? 'Stressful work phases renduperukkum ore time-la varumbodhu tone soft-a vechukkonga.'
            : 'During high-pressure work phases, one partner may react faster than the other — pausing before reacting keeps the home peaceful.'
      );
    } else {
      realLifeNegatives.push(
        isTa
          ? 'சில சமயங்களில் குடும்பப் பெரியவர்களின் எதிர்பார்ப்புகள் குறித்து அமைதியான தெளிவு தேவைப்படும்.'
          : isTg
            ? 'Family expectations vishayathula occasionally calm clarity & boundaries nalla help pannum.'
            : 'Balancing expectations from both extended families will occasionally call for gentle, united communication.'
      );
    }
  } else {
    // NO matches explain exact severe real-life breakdowns clearly & empathetically
    if (!doshaBalanced || !sevvaaiBalanced) {
      realLifeNegatives.push(
        isTa
          ? 'இருவரின் கோபம், அழுத்தத்தைத் தாங்கும் சக்தி மற்றும் உணர்ச்சி வேகம் மிகவும் வேறுபடுகின்றன — இதனால் ஒருவரால் நிம்மதியாக வாழ முடியாத சூழல் உருவாகலாம்.'
          : isTg
            ? 'Sharp mismatch in temper, stress tolerance & emotional intensity — constant friction leads to mental exhaustion.'
            : 'Severe mismatch in temperament and emotional intensity creates ongoing friction where one partner feels constantly overwhelmed.'
      );
    }
    if (!b7Strong || !g7Strong || !b8Strong || !g8Strong) {
      realLifeNegatives.push(
        isTa
          ? 'நீண்ட கால நம்பிக்கை, மன அமைதி மற்றும் கஷ்டமான நேரங்களில் ஒருவருக்கு ஒருவர் துணை நிற்கும் அடித்தளம் மிகவும் பலவீனமாக உள்ளது.'
          : isTg
            ? 'Long-term trust, peace of mind & crisis resilience romba weak-a irukku — high risk of emotional breakdown or separation.'
            : 'The core foundation for long-term mental peace, loyalty under pressure, and emotional security is too weak to sustain a happy marriage.'
      );
    }
    if (!vedhaiPass || !rasiItem.passed || tenPoruthamCount < 6) {
      realLifeNegatives.push(
        isTa
          ? 'சிறிய கருத்து வேறுபாடுகள் கூட பெரிய சண்டையாக மாறும் வாய்ப்பு அதிகம்; பரஸ்பரப் புரிதல் எளிதில் அமையாது.'
          : isTg
            ? 'Chinna misunderstandings kooda periya arguments-a maarum — recurring emotional distance & lack of harmony.'
            : 'Even small disagreements escalate quickly into persistent misunderstandings, eroding affection and everyday peace.'
      );
    }
    if (bothSevereTara || severeDasaSandhi) {
      realLifeNegatives.push(
        isTa
          ? 'இருவரின் வாழ்க்கைச் சூழல்களும் ஒரே நேரத்தில் சவாலாக மாறும் வாய்ப்புள்ளதால், பணம் மற்றும் குடும்ப நிலைத்தன்மை பாதிக்கப்படும்.'
          : isTg
            ? 'Difficult life turns hit both sides together, hurting financial stability & family peace.'
            : 'Challenging life phases collide at the same time for both partners, creating heavy financial and family instability.'
      );
    }
    const fallbackNegatives = [
      isTa
        ? 'நீண்ட கால அடிப்படையில் நிம்மதியும் சந்தோஷமும் குறையும் அபாயம் அதிகமாக உள்ளதால் இந்தத் திருமணத்தைத் தவிர்ப்பதே பாதுகாப்பானது.'
        : isTg
          ? 'Overall peace, understanding & lifelong stability fall well below a safe marriage level.'
          : 'Overall emotional alignment, family harmony, and lifelong stability fall clearly below the standard needed for a safe, happy marriage.',
      isTa
        ? 'முக்கிய முடிவுகளை எடுக்கும்போது இருவருக்கும் இடையே ஒரே கருத்து உருவாகாமல் தொடர் மன அழுத்தம் ஏற்பட வாய்ப்புள்ளது.'
        : isTg
          ? 'Important life decisions-la consensus varama frequent mental stress buildup aagalam.'
          : 'Important life decisions struggle to reach calm agreement, creating ongoing emotional fatigue.',
      isTa
        ? 'இருவரின் அன்றாட எதிர்பார்ப்புகளும் முன்னுரிமைகளும் நீண்ட காலம் ஒத்திசைந்து செல்வது கடினம்.'
        : isTg
          ? 'Daily expectations & life priorities long-term sync aaguradhu romba kashtam.'
          : 'Everyday expectations and long-term priorities pull in conflicting directions over time.',
    ];
    for (const fn of fallbackNegatives) {
      if (realLifeNegatives.length >= 3) break;
      realLifeNegatives.push(fn);
    }
  }

  const realLifeReasons = isYes
    ? realLifePositives.slice(0, 5)
    : realLifeNegatives.slice(0, 5);

  const finalTakeaway = isYes
    ? isTa
      ? 'தயக்கமின்றி இந்தத் திருமணத்தை முன்னெடுக்கலாம் — சிறிய தினசரி சவால்களை இருவரும் எளிதாகக் கடந்து நீண்ட காலம் மகிழ்ச்சியாக வாழ்வீர்கள்.'
      : isTg
        ? 'Confident-a YES sollalam — minor everyday friction irundhaalum, core bond romba strong & peaceful life-long marriage!'
        : 'Move forward confidently with this marriage — everyday friction is completely manageable, and the core bond is built to last peacefully.'
    : isTa
      ? 'இந்தத் திருமணத்தைத் தவிர்ப்பதே இருவரின் எதிர்காலத்திற்கும் பாதுகாப்பானது — மன அமைதி தரும் நல்ல இணையைத் தேடுங்கள்.'
      : isTg
        ? 'Indha marriage-a skip panradhu renduperukkum safe — genuine peace & strong lifelong bond irukkura partner-a wait panni choose pannunga.'
        : 'Step away from this match calmly and protect both futures — wait for a partner who brings genuine long-term peace and stability.';

  const tharaSummary = isYes
    ? 'Both sides support healthy emotional balance and steady growth together over the long run.'
    : 'Repeated timing mismatches undermine emotional peace and long-term harmony.';

  const plainLifeOutlook: TharaPalanResult['plainLifeOutlook'] = {
    emotionalPeace: isYes
      ? 'Steady everyday reassurance with strong trust beneath occasional minor disagreements.'
      : 'Frequent emotional tension and mental stress erode peace at home.',
    financialGrowth:
      bToG.taraName === 'Sampat' || gToB.taraName === 'Sampat' || bToG.taraName === 'Sadhana' || gToB.taraName === 'Sadhana' || isYes
        ? 'Shared prosperity grows steadily through aligned teamwork and discipline.'
        : 'Mismatched priorities create repeated financial pressure and disagreements.',
    familyHarmony:
      sevvaaiBalanced && (rasiItem.passed || rasiyathipathiItem.passed)
        ? 'Warmth and mutual respect with both families build a peaceful home.'
        : 'Family expectations clash repeatedly and strain everyday peace.',
    trustAndBond: isYes
      ? 'Deep loyalty, genuine friendship, and strong closeness built to last a lifetime.'
      : 'Trust and closeness erode under recurring friction and mismatch.',
    keyFinding: finalTakeaway,
  };

  const tharaPalan: TharaPalanResult = {
    brideToGroom: bToG,
    groomToBride: gToB,
    overallStatus: tharaOverallStatus,
    scorePct: tharaScorePct,
    summary: tharaSummary,
    plainLifeOutlook,
  };

  const { d1d9Harmony, aToZReport } = buildMarriageAToZAnalysis({
    brideChart,
    groomChart,
    isYes,
    overallScore,
    kattaScore,
    doshaBalanced,
    sevvaaiBalanced,
    dasaSandhiRisk: dasaSandhi.riskLevel,
    tenPoruthamCount,
    yoniPassed: yoniItem.passed,
    vasyaPassed: vasyaItem.passed,
    ganaPassed: ganaItem.passed,
    mahendraPassed: mahendraItem.passed,
    streePassed: streeItem.passed,
    rasiPassed: rasiItem.passed,
    rasiLordPassed: rasiyathipathiItem.passed,
    rajjuPassed: rajjuItem.passed,
    vedhaiPassed: vedhaiItem.passed,
    d9Pct,
    tharaScorePct,
    language,
  });

  const finalResult: CompatibilityResult = {
    overallScore,
    verdict,
    verdictLabel,
    verdictTamil,
    lifetimeCheck,
    evolutionTimeline,
    d1d9Harmony,
    aToZReport,
    realLifePositives,
    realLifeNegatives,
    realLifeReasons,
    finalTakeaway,
    dualLagnaSynastry,
    hiddenMasterBreakdown: {
      kattaScore,
      poruthamScorePct,
      tharaScorePct,
      doshaBalancePctDiff,
      sevvaaiCancelledBride: bSevCheck.cancelled,
      sevvaaiCancelledGroom: gSevCheck.cancelled,
    },
    granularBreakdown,
    tenPoruthamScore,
    tenPoruthamCount,
    poruthams,
    tharaPalan,
    kattaPorutham: {
      sevvaaiMatch: {
        brideHas: bSevCheck.effectiveActive,
        groomHas: gSevCheck.effectiveActive,
        brideSeverity: bSevCheck.cancelled ? 'Cancelled/None' : bMang.severity,
        groomSeverity: gSevCheck.cancelled ? 'Cancelled/None' : gMang.severity,
        balanced: sevvaaiBalanced,
        note: sevvaaiNote,
      },
      sarpaDosham: {
        brideHas: bSarpa,
        groomHas: gSarpa,
        balanced: sarpaBalanced,
        note: sarpaNote,
      },
      papasamyam: {
        brideScore: brideChart.papasamyamScore,
        groomScore: groomChart.papasamyamScore,
        diff: papaDiff,
        balanced: papaBalanced,
        note: papaNote,
      },
      dasaSandhi,
      houseCheck,
      d9VenusJupiter: {
        brideScore: brideD9Score,
        groomScore: groomD9Score,
        summary:
          (brideD9Score + groomD9Score) / 2 >= 6.5
            ? 'Deep emotional warmth and steady loyalty support a lasting marriage.'
            : 'Love deepens over time with consistent appreciation, calm speech, and shared routines.',
      },
    },
    redFlags: realLifeNegatives,
    strengths: realLifePositives,
    brideChart,
    groomChart,
  };

  if (compatCache.size >= COMPAT_CACHE_MAX) {
    const oldest = compatCache.keys().next().value;
    if (oldest !== undefined) compatCache.delete(oldest);
  }
  compatCache.set(cacheKey, finalResult);
  return finalResult;
}
