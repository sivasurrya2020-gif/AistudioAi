import {
  AshtakavargaData,
  DasaPeriod,
  PlanetId,
  PlanetPosition,
  ShadbalaEntry,
  VargaChartData,
  VargaType,
  YogaScanItem,
} from '../types/astro';
import { PLANET_META, RASIS } from './constants';

const SEVEN_PLANETS: PlanetId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];

// Classical Brihat Parashara Hora Shastra Bhinna Ashtakavarga (BAV) benefic houses
// Each row gives the 1-indexed house offsets from the reference planet/Lagna where a bindu is granted.
// Sums: Sun=48, Moon=49, Mars=39, Mercury=54, Jupiter=56, Venus=52, Saturn=39 -> Total SAV = EXACTLY 337!
type RefKey = PlanetId | 'Lagna';
const BAV_TABLES: Partial<Record<PlanetId, Partial<Record<RefKey, number[]>>>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
};

export function calculateAshtakavarga(
  planets: PlanetPosition[],
  lagnaRasiIndex: number
): AshtakavargaData {
  const rasiOf: Record<RefKey, number> = {
    Lagna: lagnaRasiIndex,
    Sun: 0,
    Moon: 0,
    Mars: 0,
    Mercury: 0,
    Jupiter: 0,
    Venus: 0,
    Saturn: 0,
    Rahu: 0,
    Ketu: 0,
  };
  for (const p of planets) rasiOf[p.id] = p.rasiIndex;

  const bhinnaByPlanet: Partial<Record<PlanetId, number[]>> = {};
  const sarvaByRasi = Array(12).fill(0);

  for (const targetPlanet of SEVEN_PLANETS) {
    const bav = Array(12).fill(0);
    const rules = BAV_TABLES[targetPlanet];
    if (!rules) continue;
    for (const [refKey, offsets] of Object.entries(rules) as [RefKey, number[]][]) {
      const baseRasi = rasiOf[refKey];
      for (const off of offsets) {
        const idx = (baseRasi + off - 1) % 12;
        bav[idx] += 1;
        sarvaByRasi[idx] += 1;
      }
    }
    bhinnaByPlanet[targetPlanet] = bav;
  }

  const sarvaByHouse = Array.from({ length: 12 }, (_, h) => sarvaByRasi[(lagnaRasiIndex + h) % 12]);
  const totalBindus = sarvaByRasi.reduce((a, b) => a + b, 0);

  return {
    sarvaByRasi,
    sarvaByHouse,
    totalBindus,
    bhinnaByPlanet,
  };
}

// Classical Naisargika Bala in Virupas (max 60)
const NAISARGIKA_VIRUPAS: Record<PlanetId, number> = {
  Sun: 60.0,
  Moon: 51.43,
  Venus: 42.86,
  Jupiter: 34.29,
  Mercury: 25.71,
  Mars: 17.14,
  Saturn: 8.57,
  Rahu: 24.0,
  Ketu: 18.0,
};

// Classical ideal Dig Bala house for each planet
const DIG_BALA_BEST_HOUSE: Partial<Record<PlanetId, number>> = {
  Sun: 10,
  Mars: 10,
  Jupiter: 1,
  Mercury: 1,
  Moon: 4,
  Venus: 4,
  Saturn: 7,
};

// Classical Shadbala required minimum in Rupas
const REQUIRED_RUPAS: Record<PlanetId, number> = {
  Sun: 6.5,
  Moon: 6.0,
  Mars: 5.0,
  Mercury: 7.0,
  Jupiter: 6.5,
  Venus: 5.5,
  Saturn: 5.0,
  Rahu: 5.0,
  Ketu: 5.0,
};

const DIGNITY_STHANA_SCORE: Record<string, number> = {
  Exalted: 96,
  Own: 84,
  Friendly: 68,
  Neutral: 54,
  Enemy: 38,
  Debilitated: 24,
};

function circularHouseDist(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2);
  return Math.min(diff, 12 - diff);
}

export function calculateShadbala(planets: PlanetPosition[]): ShadbalaEntry[] {
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];
  const sunHouse = planets.find((p) => p.id === 'Sun')?.house ?? 1;
  const isDayBirth = sunHouse >= 7 && sunHouse <= 12;

  return SEVEN_PLANETS.map((id) => {
    const p = planets.find((x) => x.id === id)!;

    // 1. Sthana Bala (dignity + Kendra/Trikona placement + degree bonus)
    let sthana = DIGNITY_STHANA_SCORE[p.dignity] ?? 50;
    if ([1, 4, 7, 10].includes(p.house)) sthana += 8;
    else if ([5, 9].includes(p.house)) sthana += 6;
    else if ([6, 8, 12].includes(p.house)) sthana -= 8;
    if (p.isCombust) sthana -= 12;
    sthana = Math.max(15, Math.min(100, sthana));

    // 2. Dig Bala (directional strength from ideal house)
    const bestH = DIG_BALA_BEST_HOUSE[id] ?? 1;
    const dist = circularHouseDist(p.house, bestH);
    const dig = Math.round(((6 - dist) / 6) * 85 + 15);

    // 3. Kala Bala (day/night lordship alignment)
    const dayStrong = ['Sun', 'Jupiter', 'Saturn'].includes(id);
    const nightStrong = ['Moon', 'Mars', 'Venus'].includes(id);
    const kala =
      id === 'Mercury'
        ? 78
        : (isDayBirth && dayStrong) || (!isDayBirth && nightStrong)
          ? 80
          : 48;

    // 4. Cheshta Bala (motional / retrograde strength)
    const cheshta =
      id === 'Sun' || id === 'Moon'
        ? isDayBirth && id === 'Sun'
          ? 76
          : !isDayBirth && id === 'Moon'
            ? 76
            : 58
        : p.isRetrograde
          ? 92
          : Math.min(82, Math.max(42, 62 + (Math.abs(p.speedDegPerDay) < 0.2 ? 12 : 0)));

    // 5. Naisargika Bala normalized
    const naisargika = Math.round((NAISARGIKA_VIRUPAS[id] / 60) * 100);

    // 6. Drik Bala (net aspectual influence)
    let drik = 55;
    for (const other of planets) {
      if (other.id === id) continue;
      if (other.aspectsRasis.includes(p.rasiIndex)) {
        drik += benefics.includes(other.id) ? 16 : -10;
      }
    }
    drik = Math.max(15, Math.min(100, drik));

    // Weighted total score in Virupas -> Rupas
    const totalPct = Math.round(
      sthana * 0.32 + dig * 0.16 + kala * 0.16 + cheshta * 0.14 + naisargika * 0.1 + drik * 0.12
    );
    const req = REQUIRED_RUPAS[id];
    const rupas = Number((req * (0.65 + (totalPct / 100) * 0.9)).toFixed(2));
    const tier: ShadbalaEntry['tier'] =
      totalPct >= 76 ? 'Very Strong' : totalPct >= 62 ? 'Strong' : totalPct >= 48 ? 'Moderate' : 'Weak';

    return {
      planet: id,
      tamilName: PLANET_META[id].tamil,
      scorePercent: totalPct,
      rupas,
      tier,
      sthana: Math.round(sthana),
      dig,
      kala,
      cheshta,
      naisargika,
      drik,
    };
  });
}

// Classical Parashara Divisional Chart formulas (Varga Suite)
function norm12(i: number): number {
  return ((i % 12) + 12) % 12;
}

function getD2HoraRasi(lon: number): number {
  const rasi = Math.floor(lon / 30);
  const deg = lon % 30;
  const isOddSign = rasi % 2 === 0; // Mesham=0 (1st, odd sign)
  if (isOddSign) {
    return deg < 15 ? 4 : 3; // Leo (Sun Hora) / Cancer (Moon Hora)
  }
  return deg < 15 ? 3 : 4; // Cancer / Leo
}

function getD4ChaturthamsaRasi(lon: number): number {
  const rasi = Math.floor(lon / 30);
  const deg = lon % 30;
  const part = Math.floor(deg / 7.5); // 0..3
  return norm12(rasi + part * 3);
}

function getD7SaptamsaRasi(lon: number): number {
  const rasi = Math.floor(lon / 30);
  const deg = lon % 30;
  const part = Math.floor(deg / (30 / 7)); // 0..6
  const isOddSign = rasi % 2 === 0;
  return isOddSign ? norm12(rasi + part) : norm12(rasi + 6 + part);
}

function getD10DasamsaRasi(lon: number): number {
  const rasi = Math.floor(lon / 30);
  const deg = lon % 30;
  const part = Math.floor(deg / 3); // 0..9
  const isOddSign = rasi % 2 === 0;
  return isOddSign ? norm12(rasi + part) : norm12(rasi + 8 + part); // 9th from sign for even signs
}

function getD9NavamsaRasi(lon: number): number {
  return norm12(Math.floor(lon / (30 / 9)));
}

export function calculateVargas(
  lagnaSiderealLon: number,
  planets: PlanetPosition[]
): Record<VargaType, VargaChartData> {
  const build = (
    type: VargaType,
    label: string,
    tamilLabel: string,
    focus: string,
    fn: (lon: number) => number
  ): VargaChartData => {
    const planetRasis = {} as Record<PlanetId, number>;
    for (const p of planets) {
      planetRasis[p.id] = fn(p.siderealLongitude);
    }
    return {
      type,
      label,
      tamilLabel,
      focus,
      lagnaRasiIndex: fn(lagnaSiderealLon),
      planetRasis,
    };
  };

  return {
    D1: build('D1', 'D1 Rasi', 'ராசி கட்டம்', 'Core Destiny, Body & Overall Life', (lon) =>
      Math.floor(lon / 30)
    ),
    D9: build('D9', 'D9 Navamsa', 'நவாம்சம்', 'Marriage, Dharma & Inner Strength', getD9NavamsaRasi),
    D10: build('D10', 'D10 Dasamsa', 'தசாம்சம்', 'Career, Authority, Status & Fame', getD10DasamsaRasi),
    D4: build('D4', 'D4 Chaturthamsa', 'சதுர்த்தாம்சம்', 'Property, Real Estate & Fixed Assets', getD4ChaturthamsaRasi),
    D7: build('D7', 'D7 Saptamsa', 'சப்தாம்சம்', 'Children, Progeny & Creative Legacy', getD7SaptamsaRasi),
    D2: build('D2', 'D2 Hora', 'ஹோரா', 'Wealth Accumulation & Liquid Assets', getD2HoraRasi),
  };
}

function findActivationWindows(lords: PlanetId[], dashas: DasaPeriod[]): string[] {
  const nowYear = new Date().getFullYear();
  const windows: string[] = [];
  for (const m of dashas) {
    const mStart = Number(m.startDate.slice(0, 4));
    const mEnd = Number(m.endDate.slice(0, 4));
    if (mEnd < nowYear - 15 || mStart > nowYear + 35) continue;

    if (lords.includes(m.lord)) {
      windows.push(`${m.lord} Maha (${mStart}–${mEnd})`);
    } else if (m.subPeriods) {
      for (const b of m.subPeriods) {
        const bStart = Number(b.startDate.slice(0, 4));
        const bEnd = Number(b.endDate.slice(0, 4));
        if (lords.includes(b.lord) && bEnd >= nowYear && bStart <= nowYear + 20) {
          windows.push(`${m.lord}–${b.lord} (${bStart}–${bEnd})`);
          if (windows.length >= 3) break;
        }
      }
    }
    if (windows.length >= 3) break;
  }
  return windows.slice(0, 3);
}

function isHouseDist(fromRasi: number, toRasi: number): number {
  return ((toRasi - fromRasi + 12) % 12) + 1;
}

const DEBIL_LORD: Record<number, PlanetId> = {
  0: 'Mars', // Saturn debilitated in Aries
  3: 'Moon', // Mars debilitated in Cancer
  5: 'Mercury', // Venus debilitated in Virgo
  6: 'Venus', // Sun debilitated in Libra
  7: 'Mars', // Moon debilitated in Scorpio
  9: 'Saturn', // Jupiter debilitated in Capricorn
  11: 'Jupiter', // Mercury debilitated in Pisces
};

export function runYogaDoshaScanner(
  planets: PlanetPosition[],
  lagnaRasiIndex: number,
  dashas: DasaPeriod[],
  currentMahaLord: PlanetId,
  currentBhuktiLord: PlanetId,
  manglikStatus: { hasSevvaaiDosham: boolean; isCancelled: boolean; severity: string; reasons: string[] }
): YogaScanItem[] {
  const byId = Object.fromEntries(planets.map((p) => [p.id, p])) as Record<PlanetId, PlanetPosition>;
  const results: YogaScanItem[] = [];
  const activeCheck = (lords: PlanetId[]) =>
    lords.includes(currentMahaLord) || lords.includes(currentBhuktiLord);

  // 1. Gajakesari Yoga
  const jupFromMoon = isHouseDist(byId.Moon.rasiIndex, byId.Jupiter.rasiIndex);
  if ([1, 4, 7, 10].includes(jupFromMoon)) {
    const lords: PlanetId[] = ['Jupiter', 'Moon'];
    results.push({
      id: 'gajakesari',
      name: 'Gajakesari Yoga',
      tamilName: 'கஜகேசரி யோகம்',
      type: 'Yoga',
      status: activeCheck(lords) ? 'Active' : 'Latent',
      strengthPct: byId.Jupiter.dignity === 'Exalted' || byId.Jupiter.dignity === 'Own' ? 92 : 76,
      activationPeriods: findActivationWindows(lords, dashas),
      detail: `Jupiter is in the ${jupFromMoon}th Kendra from Moon, granting lasting wisdom, credibility, and resilience.`,
    });
  }

  // 2. Pancha Mahapurusha Yogas
  const mahas: { id: PlanetId; name: string; tamil: string; desc: string }[] = [
    { id: 'Mars', name: 'Ruchaka Yoga', tamil: 'ருசக யோகம்', desc: 'Bold leadership, vitality, land/property mastery.' },
    { id: 'Mercury', name: 'Bhadra Yoga', tamil: 'பத்ர யோகம்', desc: 'Sharp intellect, commerce, eloquence, strategic mind.' },
    { id: 'Jupiter', name: 'Hamsa Yoga', tamil: 'ஹம்ச யோகம்', desc: 'Dharmic respect, advisory authority, prosperity.' },
    { id: 'Venus', name: 'Malavya Yoga', tamil: 'மாளவ்ய யோகம்', desc: 'Artistic refinement, luxury comforts, harmonious alliances.' },
    { id: 'Saturn', name: 'Sasa Yoga', tamil: 'சச யோகம்', desc: 'Commanding endurance, institutional authority, massive scale.' },
  ];
  for (const m of mahas) {
    const p = byId[m.id];
    if ([1, 4, 7, 10].includes(p.house) && (p.dignity === 'Exalted' || p.dignity === 'Own')) {
      results.push({
        id: `maha-${m.id}`,
        name: m.name,
        tamilName: m.tamil,
        type: 'Yoga',
        status: activeCheck([m.id]) ? 'Active' : 'Latent',
        strengthPct: p.isCombust ? 62 : p.dignity === 'Exalted' ? 95 : 86,
        activationPeriods: findActivationWindows([m.id], dashas),
        detail: `${p.sanskritName} sits in ${p.dignity} sign in ${p.house}th Kendra — ${m.desc}`,
      });
    }
  }

  // 3. Neecha Bhanga Raja Yoga
  for (const p of SEVEN_PLANETS.map((id) => byId[id])) {
    if (p.dignity !== 'Debilitated') continue;
    const signLord = DEBIL_LORD[p.rasiIndex];
    const lordP = signLord ? byId[signLord] : null;
    const fromLagnaKendra = lordP && [1, 4, 7, 10].includes(lordP.house);
    const fromMoonKendra = lordP && [1, 4, 7, 10].includes(isHouseDist(byId.Moon.rasiIndex, lordP.rasiIndex));
    const cancelledByRetro = p.isRetrograde;
    if (fromLagnaKendra || fromMoonKendra || cancelledByRetro) {
      const lords: PlanetId[] = signLord ? [p.id, signLord] : [p.id];
      results.push({
        id: `neecha-bhanga-${p.id}`,
        name: `Neecha Bhanga Raja Yoga (${p.sanskritName})`,
        tamilName: `நீச பங்க ராஜயோகம் (${p.tamilName})`,
        type: 'Yoga',
        status: activeCheck(lords) ? 'Active' : 'Latent',
        strengthPct: fromLagnaKendra && fromMoonKendra ? 88 : 74,
        activationPeriods: findActivationWindows(lords, dashas),
        detail: `Debilitation of ${p.sanskritName} in ${p.rasiName.split(' ')[0]} is cancelled — turns early struggle into late-stage rise.`,
      });
    }
  }

  // 4. Vipareeta Raja Yoga (6th, 8th, 12th lords in 6, 8, 12)
  const dusthanas = [6, 8, 12];
  for (const hNum of dusthanas) {
    const hRasi = (lagnaRasiIndex + hNum - 1) % 12;
    const lord = RASIS[hRasi].lord;
    const lp = byId[lord];
    if (dusthanas.includes(lp.house)) {
      const vName = hNum === 6 ? 'Harsha' : hNum === 8 ? 'Sarala' : 'Vimala';
      results.push({
        id: `vipareeta-${hNum}`,
        name: `${vName} Vipareeta Raja Yoga`,
        tamilName: 'விபரீத ராஜயோகம்',
        type: 'Yoga',
        status: activeCheck([lord]) ? 'Active' : 'Latent',
        strengthPct: 72,
        activationPeriods: findActivationWindows([lord], dashas),
        detail: `${hNum}th lord (${lp.sanskritName}) placed in ${lp.house}th dusthana — resilience and unexpected victories over rivals.`,
      });
      break; // avoid duplicating visually with too many cards
    }
  }

  // 5. Budhaditya Yoga
  if (byId.Sun.rasiIndex === byId.Mercury.rasiIndex) {
    const lords: PlanetId[] = ['Sun', 'Mercury'];
    results.push({
      id: 'budhaditya',
      name: 'Budhaditya Yoga',
      tamilName: 'புதாதித்ய யோகம்',
      type: 'Yoga',
      status: activeCheck(lords) ? 'Active' : 'Latent',
      strengthPct: byId.Mercury.isCombust ? 64 : 84,
      activationPeriods: findActivationWindows(lords, dashas),
      detail: `Sun & Mercury unite in ${byId.Sun.rasiName.split(' ')[0]} — strengthens intellect, writing, leadership, and financial judgment.`,
    });
  }

  // 6. Dharma-Karmadhipathi Yoga (9th & 10th lords conjunct/exchange)
  const lord9 = RASIS[(lagnaRasiIndex + 8) % 12].lord;
  const lord10 = RASIS[(lagnaRasiIndex + 9) % 12].lord;
  if (lord9 !== lord10) {
    const sameSign = byId[lord9].rasiIndex === byId[lord10].rasiIndex;
    const mutualAspect =
      byId[lord9].aspectsRasis.includes(byId[lord10].rasiIndex) &&
      byId[lord10].aspectsRasis.includes(byId[lord9].rasiIndex);
    if (sameSign || mutualAspect) {
      results.push({
        id: 'dharma-karma',
        name: 'Dharma-Karmadhipathi Rajayoga',
        tamilName: 'தர்ம-கர்மாதிபதி ராஜயோகம்',
        type: 'Yoga',
        status: activeCheck([lord9, lord10]) ? 'Active' : 'Latent',
        strengthPct: sameSign ? 90 : 80,
        activationPeriods: findActivationWindows([lord9, lord10], dashas),
        detail: `9th lord (${lord9}) & 10th lord (${lord10}) connect — powerful career fortune & ethical leadership.`,
      });
    }
  }

  // ---- DOSHA SCAN ----
  // 7. Kaal Sarpa Dosha (all 7 classical planets on one arc between Rahu & Ketu)
  const rahuLon = byId.Rahu.siderealLongitude;
  const ketuLon = byId.Ketu.siderealLongitude;
  const arcCheck = (from: number, to: number, val: number) => {
    const span = (to - from + 360) % 360;
    const dist = (val - from + 360) % 360;
    return dist <= span;
  };
  const allOneSide =
    SEVEN_PLANETS.every((id) => arcCheck(rahuLon, ketuLon, byId[id].siderealLongitude)) ||
    SEVEN_PLANETS.every((id) => arcCheck(ketuLon, rahuLon, byId[id].siderealLongitude));
  if (allOneSide) {
    results.push({
      id: 'kaal-sarpa',
      name: 'Kaal Sarpa Dosham',
      tamilName: 'கால சர்ப்ப தோஷம்',
      type: 'Dosha',
      status: activeCheck(['Rahu', 'Ketu']) ? 'Active' : 'Latent',
      strengthPct: 80,
      activationPeriods: findActivationWindows(['Rahu', 'Ketu'], dashas),
      detail: 'All seven classical planets fall within the Rahu–Ketu nodal axis — intense destiny swings followed by breakthrough after age 33–36.',
    });
  }

  // 8. Kemadruma Dosha (no planet other than Sun/Rahu/Ketu in 2nd or 12th from Moon)
  const moonRasi = byId.Moon.rasiIndex;
  const r2 = (moonRasi + 1) % 12;
  const r12 = (moonRasi + 11) % 12;
  const flanking = (['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as PlanetId[]).some(
    (id) => byId[id].rasiIndex === r2 || byId[id].rasiIndex === r12
  );
  if (!flanking) {
    const jupKendra = [1, 4, 7, 10].includes(jupFromMoon);
    results.push({
      id: 'kemadruma',
      name: 'Kemadruma Yoga / Dosha',
      tamilName: 'கேமத்ரும தோஷம்',
      type: 'Dosha',
      status: jupKendra ? 'Cancelled' : activeCheck(['Moon']) ? 'Active' : 'Latent',
      strengthPct: jupKendra ? 28 : 66,
      activationPeriods: findActivationWindows(['Moon'], dashas),
      detail: jupKendra
        ? 'Moon has empty flanking houses, but Jupiter in Kendra from Moon cancels the isolation effect.'
        : 'Moon sits without adjacent physical planets — occasional emotional solitude; self-reliance becomes a superpower.',
    });
  }

  // 9. Punarphoo Dosha (Saturn & Moon conjunct or mutually aspecting)
  const moonSatSame = byId.Moon.rasiIndex === byId.Saturn.rasiIndex;
  const satAspectsMoon = byId.Saturn.aspectsRasis.includes(byId.Moon.rasiIndex);
  if (moonSatSame || satAspectsMoon) {
    results.push({
      id: 'punarphoo',
      name: 'Punarphoo Dosham',
      tamilName: 'புனர்பூ தோஷம்',
      type: 'Dosha',
      status: activeCheck(['Moon', 'Saturn']) ? 'Active' : 'Latent',
      strengthPct: moonSatSame ? 74 : 52,
      activationPeriods: findActivationWindows(['Saturn', 'Moon'], dashas),
      detail: moonSatSame
        ? 'Saturn and Moon conjoin directly — may bring delays or second thoughts before marriage/commitments.'
        : 'Saturn casts Paarvai on Moon — encourages patience, discipline, and thoughtful decisions.',
    });
  }

  // 10. Pitru Dosha (Sun conjoined with Rahu or Ketu in same Rasi)
  if (
    byId.Sun.rasiIndex === byId.Rahu.rasiIndex ||
    byId.Sun.rasiIndex === byId.Ketu.rasiIndex
  ) {
    const node: PlanetId = byId.Sun.rasiIndex === byId.Rahu.rasiIndex ? 'Rahu' : 'Ketu';
    results.push({
      id: 'pitru-dosha',
      name: 'Pitru Dosham',
      tamilName: 'பித்ரு தோஷம்',
      type: 'Dosha',
      status: activeCheck(['Sun', node]) ? 'Active' : 'Latent',
      strengthPct: 68,
      activationPeriods: findActivationWindows(['Sun', node], dashas),
      detail: `Sun conjoins ${node} in ${byId.Sun.rasiName.split(' ')[0]} — highlights ancestral karmic lessons and father/authority dynamics.`,
    });
  }

  // 11. Kuja / Sevvaai Dosham card
  if (manglikStatus.hasSevvaaiDosham || manglikStatus.isCancelled) {
    results.push({
      id: 'kuja-dosha',
      name: 'Kuja / Sevvaai Dosham',
      tamilName: 'செவ்வாய் தோஷம்',
      type: 'Dosha',
      status: manglikStatus.isCancelled
        ? 'Cancelled'
        : activeCheck(['Mars'])
          ? 'Active'
          : 'Latent',
      strengthPct: manglikStatus.isCancelled ? 25 : manglikStatus.severity === 'High' ? 88 : 64,
      activationPeriods: findActivationWindows(['Mars'], dashas),
      detail: manglikStatus.reasons.join(' · '),
    });
  }

  return results;
}
