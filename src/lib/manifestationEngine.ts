import {
  Dignity,
  JathagamChart,
  Language,
  ManifestationMatrixItem,
  ManifestationProfile,
  ManifestationTechniqueId,
  ManifestationTier,
  PlanetId,
} from '../types/astro';
import { getPublicSingleRemedy } from './singleRemedy';
import { RASIS } from './constants';

const DIGNITY_PTS: Record<Dignity, number> = {
  Exalted: 24,
  Own: 18,
  Friendly: 11,
  Neutral: 3,
  Enemy: -9,
  Debilitated: -16,
};

const clamp = (val: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(val)));

// Element mapping by sidereal rasi index (0=Aries .. 11=Pisces)
const RASI_ELEMENT: Record<number, 'Fire' | 'Earth' | 'Air' | 'Water'> = {
  0: 'Fire',
  1: 'Earth',
  2: 'Air',
  3: 'Water',
  4: 'Fire',
  5: 'Earth',
  6: 'Air',
  7: 'Water',
  8: 'Fire',
  9: 'Earth',
  10: 'Air',
  11: 'Water',
};

const MOVABLE_RASIS = new Set([0, 3, 6, 9]);

function getPlanet(chart: JathagamChart, id: PlanetId) {
  return chart.planets.find((p) => p.id === id) || chart.planets[0];
}

function getHouse(chart: JathagamChart, num: number) {
  return chart.houses.find((h) => h.houseNumber === num) || chart.houses[0];
}

function getShadbala(chart: JathagamChart, id: PlanetId): number {
  return chart.shadbala.find((s) => s.planet === id)?.scorePercent ?? 52;
}

function planetPower(chart: JathagamChart, id: PlanetId): number {
  const p = getPlanet(chart, id);
  const shad = getShadbala(chart, id);
  const houseBonus = [1, 2, 4, 5, 9, 10, 11].includes(p.house)
    ? 8
    : [6, 8, 12].includes(p.house)
      ? -10
      : 0;
  return clamp(50 + DIGNITY_PTS[p.dignity] * 0.8 + (shad - 50) * 0.5 + houseBonus, 16, 98);
}

function scoreHouseWiring(chart: JathagamChart, houseNum: number): number {
  const h = getHouse(chart, houseNum);
  const lordP = getPlanet(chart, h.lord);
  const lordShad = getShadbala(chart, h.lord);
  const sav = chart.ashtakavarga.sarvaByHouse[houseNum - 1] ?? 28;
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];
  const benOcc = h.occupants.filter((p) => benefics.includes(p)).length;
  const malOcc = h.occupants.filter((p) => ['Saturn', 'Mars', 'Rahu', 'Ketu'].includes(p)).length;
  const jupAsp = h.aspectedBy.includes('Jupiter') ? 9 : 0;
  const placementBonus = [1, 2, 4, 5, 9, 10, 11].includes(h.lordHouse)
    ? 8
    : [6, 8, 12].includes(h.lordHouse)
      ? -9
      : 0;

  return clamp(
    50 +
      DIGNITY_PTS[lordP.dignity] * 0.72 +
      (lordShad - 50) * 0.42 +
      (sav - 28) * 1.9 +
      benOcc * 7 -
      malOcc * 4 +
      jupAsp +
      placementBonus,
    18,
    98
  );
}

function computeElements(chart: JathagamChart) {
  const counts = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
  // Lagna gets extra weight
  counts[RASI_ELEMENT[chart.lagna.rasiIndex]] += 2;
  // Moon & Sun get slightly higher weight
  for (const p of chart.planets) {
    const w = p.id === 'Moon' || p.id === 'Sun' ? 1.5 : 1;
    counts[RASI_ELEMENT[p.rasiIndex]] += w;
  }
  const rounded = {
    Fire: Math.round(counts.Fire * 10) / 10,
    Earth: Math.round(counts.Earth * 10) / 10,
    Air: Math.round(counts.Air * 10) / 10,
    Water: Math.round(counts.Water * 10) / 10,
  };
  const entries = (Object.entries(rounded) as Array<[keyof typeof rounded, number]>).sort(
    (a, b) => b[1] - a[1]
  );
  return { counts: rounded, dominant: entries[0][0], secondary: entries[1][0] };
}

function computeUpcomingGoldenMonths(chart: JathagamChart, lang: Language): string[] {
  const now = new Date();
  const months: string[] = [];
  const favorablePlanets = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon', 'Sun']);

  const fmtMonth = (d: Date) => {
    if (lang === 'ta') {
      const ta = [
        'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்',
        'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்',
      ];
      return `${ta[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    }
    return d.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  };

  for (let offset = 1; offset <= 14; offset++) {
    const probe = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 15));
    const iso = probe.toISOString().slice(0, 10);
    const maha = chart.dashas.find((d) => iso >= d.startDate && iso <= d.endDate) || chart.currentDasa.maha;
    const bhukti =
      maha.subPeriods?.find((b) => iso >= b.startDate && iso <= b.endDate) || chart.currentDasa.bhukti;
    const antara =
      bhukti.subPeriods?.find((a) => iso >= a.startDate && iso <= a.endDate) || chart.currentDasa.antara;

    const score =
      (favorablePlanets.has(bhukti.lord) ? 2 : 0) +
      (favorablePlanets.has(antara.lord) ? 2 : 0) +
      (favorablePlanets.has(maha.lord) ? 1 : 0) +
      (chart.ashtakavarga.sarvaByHouse[getPlanet(chart, bhukti.lord).house - 1] >= 29 ? 1 : 0);

    if (score >= 3 || (months.length === 0 && offset >= 4)) {
      months.push(fmtMonth(probe));
    }
    if (months.length >= 3) break;
  }

  if (months.length === 0) {
    months.push(fmtMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 15))));
    months.push(fmtMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 5, 15))));
  }
  return months;
}

interface RawTechniqueSpec {
  id: ManifestationTechniqueId;
  rawScore: number;
  debugFactors: string;
}

/**
 * Deterministic 12-Technique Chart Compatibility Matrix Scorer.
 * Strictly uses exact D1, D9, Lagna, Moon, Elements, Houses (1..12), and active Dasa-Bhukti.
 * Normalizes cleanly into a realistic 18%..96% spread so every unique chart produces a distinct ranking.
 */
export function scoreAllManifestationTechniques(
  chart: JathagamChart,
  language: Language = 'en'
): {
  matrix: ManifestationMatrixItem[];
  elements: ReturnType<typeof computeElements>;
  scores: {
    h1: number;
    h2: number;
    h3: number;
    h4: number;
    h5: number;
    h8: number;
    h9: number;
    h10: number;
    h11: number;
    h12: number;
    moonP: number;
    mercP: number;
    venusP: number;
    jupP: number;
    sunP: number;
    marsP: number;
    satP: number;
    ketuP: number;
    overthinkingRisk: number;
    currentTimingScore: number;
    identityActionScore: number;
    moonAndTwelfthScore: number;
    thirdHouseMercuryScore: number;
  };
} {
  const isTa = language === 'ta';
  const isTg = language === 'tanglish';

  const h1 = scoreHouseWiring(chart, 1);
  const h2 = scoreHouseWiring(chart, 2);
  const h3 = scoreHouseWiring(chart, 3);
  const h4 = scoreHouseWiring(chart, 4);
  const h5 = scoreHouseWiring(chart, 5);
  const h8 = scoreHouseWiring(chart, 8);
  const h9 = scoreHouseWiring(chart, 9);
  const h10 = scoreHouseWiring(chart, 10);
  const h11 = scoreHouseWiring(chart, 11);
  const h12 = scoreHouseWiring(chart, 12);

  const sun = getPlanet(chart, 'Sun');
  const moon = getPlanet(chart, 'Moon');
  const mars = getPlanet(chart, 'Mars');
  const mercury = getPlanet(chart, 'Mercury');
  const jupiter = getPlanet(chart, 'Jupiter');
  const venus = getPlanet(chart, 'Venus');
  const saturn = getPlanet(chart, 'Saturn');
  const rahu = getPlanet(chart, 'Rahu');
  const ketu = getPlanet(chart, 'Ketu');

  const sunP = planetPower(chart, 'Sun');
  const moonP = planetPower(chart, 'Moon');
  const marsP = planetPower(chart, 'Mars');
  const mercP = planetPower(chart, 'Mercury');
  const venusP = planetPower(chart, 'Venus');
  const jupP = planetPower(chart, 'Jupiter');
  const satP = planetPower(chart, 'Saturn');
  const ketuP = planetPower(chart, 'Ketu');

  const elements = computeElements(chart);
  const el = elements.counts;
  const totalEl = Math.max(1, el.Fire + el.Earth + el.Air + el.Water);
  const fireRatio = el.Fire / totalEl;
  const earthRatio = el.Earth / totalEl;
  const airRatio = el.Air / totalEl;
  const waterRatio = el.Water / totalEl;

  // D9 maturity bonuses
  const d9LagnaEl = RASI_ELEMENT[chart.vargas.D9.lagnaRasiIndex];
  const d9MoonEl = RASI_ELEMENT[chart.vargas.D9.planetRasis.Moon];
  const d9VenusEl = RASI_ELEMENT[chart.vargas.D9.planetRasis.Venus];
  const d9MarsEl = RASI_ELEMENT[chart.vargas.D9.planetRasis.Mars];

  // Restlessness / movable energy
  const movableCount =
    (MOVABLE_RASIS.has(chart.lagna.rasiIndex) ? 1.5 : 0) +
    (MOVABLE_RASIS.has(moon.rasiIndex) ? 1.5 : 0) +
    (MOVABLE_RASIS.has(mars.rasiIndex) ? 1 : 0) +
    (MOVABLE_RASIS.has(mercury.rasiIndex) ? 0.8 : 0);

  // Overthinking & clinging risk
  const overthinkingRisk = clamp(
    40 +
      ([6, 8, 12].includes(moon.house) ? 18 : 0) +
      (moon.house === rahu.house || moon.house === saturn.house || moon.house === ketu.house ? 18 : 0) +
      (getHouse(chart, 12).occupants.includes('Rahu') || getHouse(chart, 12).occupants.includes('Moon') ? 9 : 0) +
      (moon.dignity === 'Debilitated' || moon.dignity === 'Enemy' ? 12 : 0) +
      (RASI_ELEMENT[moon.rasiIndex] === 'Water' || RASI_ELEMENT[moon.rasiIndex] === 'Air' ? 6 : 0) -
      (moon.house === jupiter.house || getHouse(chart, moon.house).aspectedBy.includes('Jupiter') ? 13 : 0),
    18,
    96
  );

  // Active Dasa-Bhukti & Gochara speed
  const favTransits = chart.gochara.filter((t) => t.status === 'Favorable').length;
  const hardTransits = chart.gochara.filter((t) => t.status === 'Challenging').length;
  const mahaP = getPlanet(chart, chart.currentDasa.maha.lord);
  const bhuktiP = getPlanet(chart, chart.currentDasa.bhukti.lord);

  const currentTimingScore = clamp(
    48 +
      (getShadbala(chart, chart.currentDasa.maha.lord) - 50) * 0.3 +
      (getShadbala(chart, chart.currentDasa.bhukti.lord) - 50) * 0.38 +
      DIGNITY_PTS[bhuktiP.dignity] * 0.45 +
      ([1, 2, 5, 9, 10, 11].includes(bhuktiP.house) ? 9 : [6, 8, 12].includes(bhuktiP.house) ? -11 : 0) +
      (favTransits - hardTransits) * 4,
    18,
    96
  );

  // Active Dasa subtle boost for matching planetary methods
  const activeLords = new Set<PlanetId>([chart.currentDasa.maha.lord, chart.currentDasa.bhukti.lord]);
  const dasaBoost = (ids: PlanetId[]) => (ids.some((id) => activeLords.has(id)) ? 6 : 0);

  // Unique 12 deterministic raw scores (every chart produces distinct spread)
  const rawSpecs: RawTechniqueSpec[] = [
    {
      id: 'self_talk',
      rawScore:
        mercP * 0.30 +
        moonP * 0.24 +
        h2 * 0.20 +
        h3 * 0.16 +
        airRatio * 22 +
        (d9MoonEl === 'Air' ? 5 : 0) +
        dasaBoost(['Mercury', 'Moon']),
      debugFactors: `Me:${mercP} Mo:${moonP} H2:${h2} H3:${h3} Air:${(airRatio * 100).toFixed(0)}%`,
    },
    {
      id: 'visualization',
      rawScore:
        moonP * 0.28 +
        venusP * 0.24 +
        h5 * 0.24 +
        h12 * 0.14 +
        (waterRatio + fireRatio) * 14 +
        (d9VenusEl === 'Water' || d9VenusEl === 'Fire' ? 6 : 0) +
        dasaBoost(['Moon', 'Venus']),
      debugFactors: `Mo:${moonP} Ve:${venusP} H5:${h5} H12:${h12} Wa+Fi:${((waterRatio + fireRatio) * 100).toFixed(0)}%`,
    },
    {
      id: 'scripting',
      rawScore:
        mercP * 0.34 +
        h3 * 0.28 +
        earthRatio * 22 +
        airRatio * 18 +
        (satP > 60 ? 6 : -4) -
        (movableCount >= 3.5 ? 10 : 0) +
        dasaBoost(['Mercury', 'Saturn']),
      debugFactors: `Me:${mercP} H3:${h3} Ea:${(earthRatio * 100).toFixed(0)}% Ai:${(airRatio * 100).toFixed(0)}% Mov:${movableCount}`,
    },
    {
      id: 'gratitude_journaling',
      rawScore:
        jupP * 0.34 +
        moonP * 0.20 +
        h4 * 0.24 +
        h9 * 0.22 +
        (earthRatio + waterRatio) * 10 +
        (d9LagnaEl === 'Water' || d9LagnaEl === 'Earth' ? 5 : 0) +
        dasaBoost(['Jupiter', 'Moon']),
      debugFactors: `Ju:${jupP} Mo:${moonP} H4:${h4} H9:${h9}`,
    },
    {
      id: 'water_manifestation',
      rawScore:
        moonP * 0.30 +
        venusP * 0.20 +
        h4 * 0.20 +
        h12 * 0.18 +
        waterRatio * 42 +
        (RASI_ELEMENT[moon.rasiIndex] === 'Water' ? 11 : 0) +
        (d9MoonEl === 'Water' ? 6 : 0) +
        dasaBoost(['Moon', 'Venus']),
      debugFactors: `Mo:${moonP} Ve:${venusP} H4:${h4} H12:${h12} Water:${(waterRatio * 100).toFixed(0)}%`,
    },
    {
      id: 'pillow_method',
      rawScore:
        h12 * 0.34 +
        moonP * 0.28 +
        ketuP * 0.18 +
        (RASI_ELEMENT[moon.rasiIndex] === 'Water' ? 10 : 0) +
        (getHouse(chart, 12).occupants.length > 0 ? 7 : 0) -
        (overthinkingRisk > 78 ? 8 : 0) +
        dasaBoost(['Moon', 'Ketu']),
      debugFactors: `H12:${h12} Mo:${moonP} Ke:${ketuP} Overthink:${overthinkingRisk}`,
    },
    {
      id: 'mirror_work',
      rawScore:
        sunP * 0.32 +
        h1 * 0.26 +
        h2 * 0.28 +
        fireRatio * 20 +
        (getHouse(chart, 2).occupants.includes('Jupiter') || getHouse(chart, 2).occupants.includes('Sun')
          ? 8
          : 0) -
        (sun.dignity === 'Debilitated' || h2 < 45 ? 10 : 0) +
        dasaBoost(['Sun']),
      debugFactors: `Su:${sunP} H1:${h1} H2:${h2} Fire:${(fireRatio * 100).toFixed(0)}%`,
    },
    {
      id: 'vision_board',
      rawScore:
        venusP * 0.32 +
        h2 * 0.18 +
        h5 * 0.22 +
        h11 * 0.24 +
        (earthRatio + fireRatio) * 10 -
        (overthinkingRisk > 74 ? 9 : 0) +
        dasaBoost(['Venus', 'Rahu']),
      debugFactors: `Ve:${venusP} H2:${h2} H5:${h5} H11:${h11}`,
    },
    {
      id: 'act_as_if',
      rawScore:
        marsP * 0.30 +
        sunP * 0.22 +
        h1 * 0.18 +
        h10 * 0.22 +
        h11 * 0.14 +
        (fireRatio + earthRatio) * 16 +
        (d9MarsEl === 'Fire' || d9MarsEl === 'Earth' ? 5 : 0) +
        dasaBoost(['Mars', 'Sun']),
      debugFactors: `Ma:${marsP} Su:${sunP} H1:${h1} H10:${h10} H11:${h11}`,
    },
    {
      id: 'detachment_release',
      rawScore:
        satP * 0.22 +
        ketuP * 0.22 +
        h8 * 0.16 +
        h12 * 0.16 +
        overthinkingRisk * 0.38 +
        (currentTimingScore < 50 ? 10 : 0) +
        dasaBoost(['Saturn', 'Ketu']),
      debugFactors: `Sa:${satP} Ke:${ketuP} H8:${h8} H12:${h12} Overthink:${overthinkingRisk}`,
    },
    {
      id: 'walking_intention',
      rawScore:
        marsP * 0.28 +
        h3 * 0.24 +
        movableCount * 11 +
        fireRatio * 18 +
        (earthRatio < 0.25 ? 8 : -6) +
        dasaBoost(['Mars', 'Rahu', 'Mercury']),
      debugFactors: `Ma:${marsP} H3:${h3} Mov:${movableCount.toFixed(1)} Fire:${(fireRatio * 100).toFixed(0)}%`,
    },
    {
      id: 'brahma_muhurtham_quiet',
      rawScore:
        h5 * 0.24 +
        h9 * 0.28 +
        jupP * 0.20 +
        sunP * 0.12 +
        ketuP * 0.16 +
        ((chart.ashtakavarga.sarvaByHouse[8] ?? 28) >= 29 ? 7 : 0) +
        dasaBoost(['Jupiter', 'Sun', 'Ketu']),
      debugFactors: `H5:${h5} H9:${h9} Ju:${jupP} Su:${sunP} Ke:${ketuP}`,
    },
  ];

  // Spread raw scores cleanly into realistic 22%..95% compatibility range while strictly preserving relative differences
  const rawVals = rawSpecs.map((r) => r.rawScore);
  const minRaw = Math.min(...rawVals);
  const maxRaw = Math.max(...rawVals);
  const span = Math.max(8, maxRaw - minRaw);

  const normalized = rawSpecs
    .map((r) => {
      const pct = clamp(24 + ((r.rawScore - minRaw) / span) * 70, 20, 96);
      return { ...r, score: pct };
    })
    .sort((a, b) => b.score - a.score || b.rawScore - a.rawScore);

  // Content library for all 12 techniques (ZERO jargon, ZERO angel numbers, ZERO mantras, ZERO audio)
  const copyMap: Record<
    ManifestationTechniqueId,
    {
      name: string;
      tamilName: string;
      bestTime: string;
      whyGood: string;
      whyBad: string;
      supportNote: string;
      steps: string[];
    }
  > = {
    self_talk: {
      name: isTg ? 'Self-Talk (Inner Dialogue)' : 'Self-Talk (Inner Dialogue)',
      tamilName: 'உள்மன உரையாடல்',
      bestTime: isTa ? 'நாள் முழுவதும் (சிறிய 1 நிமிட இடைவெளிகள்)' : 'Short 1-minute resets during the day',
      whyGood: isTa
        ? 'உங்கள் மனம் எப்போதும் உள்ளுக்குள் பேசிக்கொண்டே இருப்பதால், எதிர்மறை வாக்கியங்களை அமைதியான நேர்மறை உரையாடலாக மாற்றினாலே முடிவுகள் வேகமாகத் திரும்பும்.'
        : isTg
          ? 'Unga mind nonstop-a inner dialogue run pannum. Anxious thoughts-a calm grounded self-talk-a shift pannaa confidence & results super fast-a maarum.'
          : 'Your mind constantly runs an internal commentary. Replacing harsh self-doubt with calm, believable inner sentences shifts your decisions and results faster than long rituals.',
      whyBad: isTa
        ? 'நீங்கள் எப்போதும் உள்ளுக்குள் சொற்களை மாற்றிக்கொண்டே இருந்தால் உங்கள் மனம் சோர்வடைந்து செயற்கையாக உணரும்.'
        : 'Forced positive self-talk feels fake to your mind right now and triggers inner pushback instead of belief.',
      supportNote: isTa ? 'முக்கிய பயிற்சியின் போது எதிர்மறை எண்ணங்களை நிறுத்த மட்டும் உதவும்.' : 'Use lightly whenever sudden self-doubt pops up mid-day.',
      steps: isTa
        ? [
            '“எனக்கு இது நடக்காது” என்ற எண்ணம் வந்தவுடன் அதை நிறுத்தி விடுங்கள்.',
            '“இதை நோக்கி நான் தெளிவாக நகர்கிறேன்; நல்ல வாய்ப்பு எனக்குத் திறக்கிறது” என்று மனதில் அமைதியாகச் சொல்லுங்கள்.',
            'அந்த வார்த்தையைத் தொடர்ந்து அன்றைய சிறு வேலையை உடனே செய்யுங்கள்.',
          ]
        : [
            'Catch negative inner lines the moment they appear during work or stress.',
            'Swap them gently for one believable line: “I am steadily opening the right path for this.”',
            'Immediately follow the calmer thought with one small practical task.',
          ],
    },
    visualization: {
      name: isTg ? 'Visualization (Mental Movie)' : 'Visualization (Mental Movie)',
      tamilName: 'மனத்திரை காட்சி முறை',
      bestTime: isTa ? 'இரவு தூங்கும் முன் (5–8 நிமிடங்கள்)' : 'Quiet 5–8 minutes before sleep or early morning',
      whyGood: isTa
        ? 'உங்கள் ஆழ்மனம் வார்த்தைகளைவிட உணர்ச்சியுடன் கூடிய தெளிவான காட்சிகளையே மிக விரைவாக உள்வாங்கும்.'
        : isTg
          ? 'Unga subconscious words-a vida vivid emotional mental scenes-a 3x faster-a absorb pannum — calm relief feel pannumbodhu doors fast-a open aagum.'
          : 'Your subconscious responds far stronger to vivid emotional scenes than dry lists. Playing one realistic 20-second “already done” movie deeply rewires your focus.',
      whyBad: isTa
        ? 'காட்சிப்படுத்தும்போது உங்கள் மனம் பதற்றமாக “இது இன்னும் நடக்கவில்லையே” என்று ஒப்பிட்டு ஏமாற்றமடையும்.'
        : 'Visualizing intensely makes your mind painfully notice what is still missing, triggering impatience instead of calm trust.',
      supportNote: isTa ? 'வாரம் 2 முறை மட்டும் லேசாகக் கற்பனை செய்தால் போதும்.' : 'Keep it brief (under 2 minutes) only as an occasional boost.',
      steps: isTa
        ? [
            'கண்களை மூடி 3 முறை நிதானமாக மூச்சு விட்டு உடலைத் தளர்த்துங்கள்.',
            'ஆசை நிறைவேறிய பின் வரும் 20 வினாடி எளிய காட்சியை (புன்னகை / வாழ்த்து / நிம்மதி) மனதில் பாருங்கள்.',
            'பதற்றமின்றி “நன்றி, இது நன்றாக நடக்கிறது” என்ற உணர்வோடு முடித்துக் கொள்ளுங்கள்.',
          ]
        : [
            'Close your eyes and take three slow breaths until your shoulders drop.',
            'Replay one ordinary 20-second scene after the goal is achieved — focus on calm relief, not drama.',
            'End with quiet gratitude and avoid anxiously checking results right after.',
          ],
    },
    scripting: {
      name: isTg ? 'Scripting (Handwritten Clarity)' : 'Scripting (Handwritten Clarity)',
      tamilName: 'கையால் தெளிவாக எழுதுதல்',
      bestTime: isTa ? 'காலை 6:00–8:00 (அமைதியான மேசை)' : 'Quiet morning desk time (7–10 mins)',
      whyGood: isTa
        ? 'கையால் காகிதத்தில் எழுதும்போது உங்கள் மூளை குழப்பமின்றி தெளிவான இலக்கையும் நடைமுறைத் திட்டத்தையும் விரைவாக உருவாக்கும்.'
        : isTg
          ? 'Hand-writing paper-la clear-a ezhudhumbodhu unga mind sharp-a focus lock panni vague wishes-a real execution-a maathum.'
          : 'Your mind locks onto goals deeply when your hand writes them on paper. Clear, calm present-tense paragraphs turn scattered desires into steady real-life action.',
      whyBad: isTa
        ? 'தினமும் அமர்ந்து பக்கக்கணக்கில் எழுதுவது உங்களுக்கு எரிச்சலையும் சலிப்பையும் ஏற்படுத்தி 4 நாட்களில் விட்டுவிட வைக்கும் — கட்டாயப்படுத்த வேண்டாம்!'
        : 'Sitting still to write long pages triggers impatience and mechanical boredom for your mind — causing you to quit within days. Stop forcing scripting!',
      supportNote: isTa ? 'மாதம் ஒருமுறை தெளிவான திட்டத்தைக் குறிப்பெடுக்க மட்டும் பயன்படுத்துங்கள்.' : 'Helpful once a week for clarifying priorities, not every single day.',
      steps: isTa
        ? [
            'தனி நோட்டில் 3–4 எளிய வரிகளில் உங்கள் இலக்கு ஏற்கனவே நிறைவேறியதைப் போலக் கையால் எழுதுங்கள்.',
            'கீழே “இன்று நான் எடுக்கும் ஒரே நேர்மையான செயல்” என்று ஒரு சிறு அடியை எழுதுங்கள்.',
            'நோட்டை மூடி வைத்துவிட்டு அந்த ஒரு செயலை அமைதியாக முடித்துவிடுங்கள்.',
          ]
        : [
            'In a dedicated notebook, hand-write 3–4 calm present-tense lines describing your achieved outcome.',
            'Underneath, write one realistic physical task you will finish today.',
            'Close the notebook without re-reading obsessively and go complete that task.',
          ],
    },
    gratitude_journaling: {
      name: isTg ? 'Gratitude Journaling' : 'Gratitude Journaling',
      tamilName: 'நன்றி குறிப்பு எழுதுதல்',
      bestTime: isTa ? 'இரவு தூங்கும் முன் (3 நிமிடங்கள்)' : '3 minutes before bed',
      whyGood: isTa
        ? 'உங்களிடம் ஏற்கனவே இருக்கும் நல்ல விஷயங்களை நினைவூட்டும்போது மனதில் உள்ள “இல்லை என்ற பற்றாக்குறை” உணர்வு விலகி வாய்ப்புகள் எளிதில் ஈர்க்கப்படும்.'
        : isTg
          ? 'Already unga life-la irukka small wins-a acknowledge pannumbodhu scarcity stress poyi calm abundance flow fast-a activate aagum.'
          : 'Acknowledging real wins already in your life quickly clears scarcity anxiety and opens emotional readiness for bigger opportunities.',
      whyBad: isTa
        ? 'சவாலான நேரத்தில் கட்டாயமாக நன்றி எழுதுவது உங்கள் உண்மையான மன அழுத்தத்தை மறைக்கிற மாதிரி தோன்றி சோர்வடையச் செய்யும்.'
        : 'Forcing gratitude lists while you feel stuck can feel hollow and dismissive of real issues — pair with direct action instead.',
      supportNote: isTa ? 'மன அழுத்தம் அதிகமாக இருக்கும் இரவுகளில் மட்டும் 3 வரிகள் எழுதுங்கள்.' : 'Great as a gentle Sunday evening reset for emotional balance.',
      steps: isTa
        ? [
            'இன்று நடந்த மிகச் சிறிய 3 நல்ல விஷயங்களை (ஒரு உதவி, ஒரு நிம்மதியான உணவு, ஒரு முன்னேற்றம்) குறிப்பெடுங்கள்.',
            'ஒவ்வொன்றிற்கும் “இதற்காக நான் உண்மையாக நன்றியுடன் இருக்கிறேன்” என்று மனதார உணருங்கள்.',
            'நிம்மதியான மனநிலையுடன் அடுத்த நாளைத் தொடங்குங்கள்.',
          ]
        : [
            'Write three specific, ordinary things that went right today (no generic filler).',
            'Pause for ten seconds to genuinely feel relieved and grateful for each one.',
            'Let that calm satisfaction lower nighttime stress before sleep.',
          ],
    },
    water_manifestation: {
      name: isTg ? 'Water Manifestation' : 'Water Manifestation',
      tamilName: 'நீர் வழி எண்ணப் பதிவு',
      bestTime: isTa ? 'காலை வெறும் வயிற்றில் / இரவு தூங்கும் முன்' : 'First glass in morning or calm night',
      whyGood: isTa
        ? 'நீர் உங்கள் உணர்ச்சிகளையும் அமைதியையும் பிரதிபலிக்கும். அமைதியான மனதுடன் ஒரு எளிய எண்ணத்தை நினைத்துக் குடிப்பது உங்கள் ஆழ்மனத்தைத் தெளிவாகவும் மென்மையாகவும் தயார் செய்யும் (மந்திரம் எதுவும் தேவையில்லை).'
        : isTg
          ? 'Calm water + 1 pure heartfelt intention unga sensitive emotional wiring-ku romba smooth-a set aagum (no mantras needed — just quiet clarity).'
          : 'Your emotional wiring absorbs gentle, quiet rituals effortlessly. Holding one clear, calm intention over a glass of drinking water centers your nervous system before the day begins (zero mantras needed).',
      whyBad: isTa
        ? 'நீங்கள் செயல் மற்றும் தெளிவான திட்டத்தை விரும்புபவர் — அமைதியாகத் தண்ணீரைப் பார்த்து நினைப்பது உங்களுக்குப் போதிய நம்பிக்கையைத் தராது.'
        : 'Your mind trusts visible action and concrete strategy over subtle symbolic rituals — Water Manifestation alone will feel too passive for you.',
      supportNote: isTa ? 'காலை தொடக்கத்தை அமைதிப்படுத்தும் எளிய பழக்கமாக மட்டும் பயன்படுத்துங்கள்.' : 'Use simply as a calming morning pause alongside your top method.',
      steps: isTa
        ? [
            'காலை சுத்தமான கண்ணாடி டம்ளரில் தண்ணீரை எடுத்து இரண்டு கைகளிலும் அமைதியாகப் பிடித்துக் கொள்ளுங்கள்.',
            'மந்திரம் எதுவும் இன்றி, “என் வாழ்க்கையில் அமைதியும் இந்த இலக்கும் தெளிவாக நிறைவேறுகிறது” என்ற எளிய எண்ணத்தை 15 வினாடிகள் மனதில் நினைங்கள்.',
            'அந்தத் தண்ணீரை அவசரமின்றி, முழு கவனத்துடனும் அமைதியுடனும் பருகுங்கள்.',
          ]
        : [
            'Hold a clean glass of drinking water with both hands in a quiet spot for 15 seconds.',
            'Using plain everyday words (no mantras), hold one calm intention: “I welcome steady progress and peace into my goal today.”',
            'Sip the water slowly and calmly before checking your phone.',
          ],
    },
    pillow_method: {
      name: isTg ? 'Pre-Sleep / Pillow Method' : 'Pre-Sleep / Pillow Method',
      tamilName: 'தூங்கும் முன் தலையணை முறை',
      bestTime: isTa ? 'விளக்கு அணைத்துப் படுக்கும் 5 நிமிடங்களுக்கு முன்' : '5 minutes before falling asleep',
      whyGood: isTa
        ? 'உங்கள் தூக்கத்திற்கு முந்தைய அமைதியான நிலையில் ஆழ்மனம் மிகத் திறந்திருக்கும் — அப்போது வைக்கும் ஒரே தெளிவான எண்ணம் இரவு முழுவதும் உள்ளுக்குள் வேலை செய்யும்.'
        : isTg
          ? 'Thoongura munnadi unga subconscious gate wide open-a irukkum — short clear wish note or calm thought vachittu thoongaa overnight sink aagum.'
          : 'Your subconscious opens widest right before sleep. Dropping one simple written intention beneath your pillow (no repetition tricks) lets your mind absorb it effortlessly overnight.',
      whyBad: isTa
        ? 'இரவு தாமதமாகப் பல விஷயங்களை நினைத்துப் பதற்றப்படுவதால், படுக்கையில் இலக்கை நினைப்பது தூக்கத்தையே கெடுக்கும்.'
        : 'Thinking about big goals in bed keeps your racing mind awake and fuels late-night stress instead of deep sleep.',
      supportNote: isTa ? 'ரொம்ப சோர்வில்லாத அமைதியான இரவுகளில் மட்டும் முயலுங்கள்.' : 'Try lightly on peaceful weekends when your mind feels rested.',
      steps: isTa
        ? [
            'ஒரு சிறிய காகிதத்தில் உங்கள் ஒரே முக்கிய ஆசையை 1–2 எளிய வரிகளில் எழுதுங்கள்.',
            'தூங்கும் முன் அதை அமைதியாகப் படித்து, தலையணைக்குக் கீழே வையுங்கள் (திரும்பத் திரும்ப எழுத வேண்டாம்).',
            'நிம்மதியான மூச்சுடன் கவலையை விட்டுத் தூங்குங்கள்.',
          ]
        : [
            'Write your single primary wish in 1–2 calm everyday lines on a small slip of paper.',
            'Read it once quietly right before turning off the light and tuck it under your pillow (no repeating numbers).',
            'Take three slow breaths and let your mind fully rest.',
          ],
    },
    mirror_work: {
      name: isTg ? 'Mirror Work (Spoken Conviction)' : 'Mirror Work (Spoken Conviction)',
      tamilName: 'கண்ணாடி முன் உறுதிப் பேச்சு',
      bestTime: isTa ? 'காலை குளித்து முடித்த பின் தனிமையில் (3 நிமிடங்கள்)' : '3 minutes privately each morning',
      whyGood: isTa
        ? 'உங்கள் சொந்தக் குரலில் அமைதியாகவும் நேர்மையாகவும் சொல்லப்படும் வார்த்தைகள் தயக்கத்தை நீக்கி தன்னம்பிக்கையை உடனே உயர்த்தும்.'
        : isTg
          ? 'Unga own voice-ku natural weight irukku. Calm-a eye contact vachittu 3 simple lines sonnaa self-doubt instant-a cut aagum.'
          : 'Hearing calm, grounded declarations in your own voice cuts through hesitation rapidly and builds genuine self-assurance.',
      whyBad: isTa
        ? 'கண்ணாடி முன் வாய்விட்டுச் சொல்வது உங்களுக்குச் சங்கடமாகவும் செயற்கையாகவும் தோன்றி உள்ளுக்குள் எதிர்ப்பை உருவாக்கும்.'
        : 'Looking into a mirror repeating bold lines feels awkward or self-conscious for your wiring and triggers silent doubt.',
      supportNote: isTa ? 'முக்கிய நேர்காணல் அல்லது சந்திப்புக்கு முன் மட்டும் பயன்படுத்தலாம்.' : 'Reserve only for quick confidence resets before big meetings.',
      steps: isTa
        ? [
            'தனிமையில் கண்ணாடி முன் தோள்களைத் தளர்த்தி அமைதியாக உங்கள் கண்களைப் பாருங்கள்.',
            '“நான் இதற்குத் தகுதியானவன்; என் முயற்சிக்கு நிச்சயம் பலன் கிடைக்கும்” என 3 முறை நிதானமாகச் சொல்லுங்கள் (சத்தம் வேண்டாம்).',
            'அன்றைய நாளில் உங்களை நீங்களே குறைவாகப் பேசும் பழக்கத்தைத் தவிர்த்து விடுங்கள்.',
          ]
        : [
            'Stand calmly in private, soften your gaze into your own eyes, and drop your shoulders.',
            'Speak 2–3 grounded everyday lines aloud three times calmly — no shouting, no mantras.',
            'Avoid casual self-deprecating jokes about your luck or money for the rest of the day.',
          ],
    },
    vision_board: {
      name: isTg ? 'Vision Board (Visual Anchor)' : 'Vision Board (Visual Anchor)',
      tamilName: 'இலக்குப் படப் பலகை',
      bestTime: isTa ? 'காலை மேசையில் அமரும்போது 1 நிமிடம்' : '1-minute glance at your desk or wallpaper',
      whyGood: isTa
        ? 'தெளிவான காட்சி நினைவூட்டல் உங்கள் விருப்பத்தைத் தினமும் கண்முன்னே நிறுத்தி, சிதறும் கவனத்தை ஒரே பாதையில் இழுக்கும்.'
        : isTg
          ? 'Clean visual cues (desk card or wallpaper) unga brain reward focus-a sharpen panni distractions-a cut pannum.'
          : 'Clean, uncluttered visual cues act as a steady reward anchor, reminding your brain daily where your energy belongs.',
      whyBad: isTa
        ? 'தினமும் அந்தப் படங்களைப் பார்ப்பது “இன்னும் இது என் கையில் இல்லையே” என்ற ஏக்கத்தையும் பதற்றத்தையும் அதிகரிக்கும்.'
        : 'Staring at a vision board daily makes you painfully notice what is still missing instead of feeling calm confidence.',
      supportNote: isTa ? 'குறைந்த 2–3 படங்கள் மட்டும் வைத்துப் போன் வால்பேப்பராகப் பயன்படுத்தலாம்.' : 'Keep it ultra-minimal (2–3 clean photos max) rather than a crowded board.',
      steps: isTa
        ? [
            '20 படங்களுக்குப் பதிலாக உங்களுக்கு உண்மையிலேயே முக்கியமான 3–4 தெளிவான படங்களை மட்டும் தேர்ந்தெடுங்கள்.',
            'போன் வால்பேப்பராகவோ மேசையிலோ அமைதியாக வையுங்கள்.',
            'தினமும் காலை 30 வினாடிகள் மட்டும் நிதானமாகப் பார்த்துவிட்டு, அன்றைய வேலையில் இறங்குங்கள்.',
          ]
        : [
            'Pick only 3–4 calm, realistic images that truly represent your priority (avoid clutter).',
            'Place them quietly as a phone lock-screen or desk card.',
            'Glance for 30 seconds each morning with calm focus, then go work on one concrete task.',
          ],
    },
    act_as_if: {
      name: isTg ? 'Act-As-If (Micro-Action)' : 'Act-As-If (Micro-Action)',
      tamilName: 'செயல் வழி அடையாள மாற்றம்',
      bestTime: isTa ? 'காலை முதல் வேலைத் தொடக்கத்தில் (10 நிமிடங்கள்)' : 'First 10 minutes of your main work block',
      whyGood: isTa
        ? 'வெறும் கற்பனையை உங்கள் மனம் நம்பாது — சிறு நிஜ நடவடிக்கையைச் செய்தவுடன் “நான் தயாராக இருக்கிறேன்” என்று முழு நம்பிக்கையோடு வாய்ப்புகளைத் திறக்கும்.'
        : isTg
          ? 'Unga mind empty daydreaming-a nambaadhu — 1 tiny physical move finish pannaa udane “idhu real!” nu fast-a results unlock pannum.'
          : 'Your mind ignores passive wishing. The instant your daily behavior shifts through one tiny real-world step, your confidence and opportunities accelerate.',
      whyBad: isTa
        ? 'ஓய்வின்றித் தொடர்ந்து செயலில் மட்டும் குதித்தால் மனச் சோர்வும் எரிச்சலும் அதிகரிக்கும் — முதலில் மன அமைதி முக்கியம்.'
        : 'Pushing hard action without inner calm first leads to burnout and frustration — pace yourself gently.',
      supportNote: isTa ? 'உங்கள் முக்கிய பயிற்சியின் பின் வாரம் 3 நாள் ஒரு சிறு அடி எடுங்கள்.' : 'Add one tiny 10-minute physical move right after your primary daily practice.',
      steps: isTa
        ? [
            '“இதை ஏற்கனவே அடைந்த நபர் இன்று காலை முதலில் என்ன செய்வார்?” எனக் கேளுங்கள்.',
            '10 நிமிடத்திற்குள் முடியும் ஒரே சிறு நிஜச் செயலை (தொடர்பு / சேமிப்பு / மேசை ஒழுங்கு / விண்ணப்பம்) உடனே முடியுங்கள்.',
            'அந்த ஒழுக்கத்தைத் தினமும் ஒரே நேரத்தில் தொடருங்கள்.',
          ]
        : [
            'Ask once each morning: “What is the smallest step my future self would do in 10 minutes?”',
            'Complete that concrete move right away (send the email, save the amount, tidy your workspace, draft the pitch).',
            'Repeat calmly without waiting to “feel motivated.”',
          ],
    },
    detachment_release: {
      name: isTg ? 'Detachment / Letting Go' : 'Detachment / Letting Go',
      tamilName: 'விடுவித்தல் & அமைதியான நம்பிக்கை',
      bestTime: isTa ? 'ஆசைக்காகப் பதற்றம் எழும் ஒவ்வொரு நேரமும்' : 'Whenever impatience or worry spikes',
      whyGood: isTa
        ? 'அதிகமாகத் துரத்துவதும் “எப்போது நடக்கும்?” என்று சோதிப்பதுமே உங்கள் ஆசைகளைத் தடுக்கிறது. தெளிவாகக் கேட்டுவிட்டு முழுமையாக விட்டால் வழிகள் இயல்பாகத் திறக்கும்.'
        : isTg
          ? 'Overthinking & desperate chasing dhaan unga #1 block! Clear intention vachittu calm-a let go pannumbodhu unexpected openings varum.'
          : 'Because your mind runs deep and easily clings to timelines, anxious chasing is actually what stalls your progress. Setting the wish clearly and releasing control clears that block fast.',
      whyBad: isTa
        ? 'முற்றிலும் விட்டுவிடுவது உங்களுக்குச் சோம்பலாகவோ முயற்சியை நிறுத்துவதாகவோ மாறிவிடும் — கவனம் & தொடர்ச்சி தேவை.'
        : 'Letting go too passively can make you lose momentum — you thrive best with steady, engaged follow-through.',
      supportNote: isTa ? 'முயற்சி முடிந்த பின் முடிவுகளுக்காகக் காத்திருக்கும்போது மட்டும் பயன்படுத்துங்கள்.' : 'Use after completing your daily effort so you don’t obsess over outcomes.',
      steps: isTa
        ? [
            'உங்கள் ஆசையையும் அதற்கான இன்றைய நேர்மையான முயற்சியையும் தெளிவாக முடித்து விடுங்கள்.',
            'அதன்பின் “எப்போது கிடைக்கும்?” எனத் தொடர்ந்து ஆராய்வதை நிறுத்துங்கள்.',
            '“சரியான வழியும் நேரமும் திறக்கும்” என நம்பி, உங்கள் அன்றாட வாழ்க்கையை நிம்மதியாக வாழுங்கள்.',
          ]
        : [
            'Finish your clear intention and your one realistic step for the day.',
            'Consciously stop checking for updates, “signs,” or worrying about timelines.',
            'Redirect your full attention to living today calmly and trusting steady timing.',
          ],
    },
    walking_intention: {
      name: isTg ? 'Movement / Walking Intention' : 'Movement / Walking Intention',
      tamilName: 'நடைப்பயிற்சி எண்ண முறை',
      bestTime: isTa ? 'காலை அல்லது மாலை 10–15 நிமிட நடை' : '10–15 minute brisk outdoor walk',
      whyGood: isTa
        ? 'ஒரே இடத்தில் அமர்ந்தால் உங்கள் மனம் அலைபாயும். ஆனால் நடந்துகொண்டே தெளிவாகச் சிந்திக்கும்போது தேக்கம் விலகிப் புதிய யோசனைகளும் உறுதியும் வேகமாக வரும்.'
        : isTg
          ? 'Oru idathula sit panna unga mind distracted aagum — light walking-la goal-a focus pannaa clarity & drive 2x boost aagum!'
          : 'Sitting completely still makes restless mental energy scatter. Focusing calmly on one goal while taking a brisk walk channels your momentum straight into clarity.',
      whyBad: isTa
        ? 'உடல் இயங்கும்போது உங்கள் மனம் சிதறி ஆழமான அமைதியைப் பெறாது — நீங்கள் அமைதியாக அமர்ந்தே ஆழமாகச் சிந்திக்க வேண்டும்.'
        : 'Walking divides your focus when you actually need quiet stillness to absorb intentions deeply.',
      supportNote: isTa ? 'மனம் பாரமாக இருக்கும் மாலை நேரங்களில் 10 நிமிடம் நடந்து தெளிவு பெறுங்கள்.' : 'Great as a quick evening energy reset whenever you feel stuck at a desk.',
      steps: isTa
        ? [
            'போனில் பாடல்/வீடியோ எதுவும் கேட்காமல் 10–15 நிமிடங்கள் திறந்தவெளியில் நடக்கத் தொடங்குங்கள்.',
            'முதல் 5 நிமிடங்களில் உங்கள் இலக்கு ஏற்கனவே நகர்ந்துகொண்டிருப்பதை அமைதியாக உணருங்கள்.',
            'நடை முடிந்தவுடன் வந்த முதல் நல்ல யோசனையை உடனே குறித்து வையுங்கள்.',
          ]
        : [
            'Take a 10–15 minute walk with zero music, podcasts, or phone scrolling.',
            'Hold one calm, grounded thought of your goal moving forward with each steady step.',
            'Jot down the first practical idea that surfaces once you finish walking.',
          ],
    },
    brahma_muhurtham_quiet: {
      name: isTg ? 'Brahma Muhurtham Quiet Intention' : 'Brahma Muhurtham Quiet Intention',
      tamilName: 'பிரம்ம முகூர்த்த அமைதி (3–5 AM)',
      bestTime: isTa ? 'அதிகாலை 3:00 – 5:00 மணி (5 நிமிடங்கள்)' : '3:00 AM – 5:00 AM (5–7 quiet minutes)',
      whyGood: isTa
        ? 'உலகமே அமைதியாக இருக்கும் அதிகாலை 3–5 மணியில் உங்கள் மனத்தின் ஆழமான தெளிவும் ஆன்மீக இணக்கமும் உச்சத்தில் இருக்கும் — 5 நிமிட அமைதி முழு நாளையும் வழிநடத்தும்.'
        : isTg
          ? '3:00 – 5:00 AM silence-la unga intuition & calm clarity peak-la irukkum — simple heartfelt intention full day-ai steady-a steer pannum (no mantras needed).'
          : 'Your inner clarity aligns unusually strongly with early-morning stillness. Five quiet minutes between 3:00 AM and 5:00 AM with one sincere everyday intention steadies your entire day.',
      whyBad: isTa
        ? 'தூக்கம் கெட்டு அதிகாலையில் வலுக்கட்டாயமாக எழுந்தால் உங்கள் ஆற்றல் குறைந்து பகலில் எரிச்சலே அதிகரிக்கும் — உங்கள் இயல்பான நேரத்திலேயே செய்யுங்கள்.'
        : 'Forcing broken sleep before dawn drains your daytime focus right now — pick a peaceful waking hour instead.',
      supportNote: isTa ? 'விழிப்பு வரும் நாட்களில் மட்டும் 3 நிமிடங்கள் அமைதியாகப் பிரார்த்தனை செய்யுங்கள்.' : 'Enjoy gently on days you wake naturally before sunrise.',
      steps: isTa
        ? [
            'அதிகாலை 3:00–5:00 மணியில் போனைப் பார்க்காமல் அமைதியாக அமர்ந்து 5 மெதுவான மூச்சுகள் எடுங்கள்.',
            'மந்திரம் எதுவும் இன்றி, உங்கள் ஒரே ஆசையை அமைதியான மனதுடன் உங்கள் இறைவனிடம் சமர்ப்பியுங்கள்.',
            '“சரியான வழியும் நேரமும் எனக்குத் திறக்கும்” என்ற நம்பிக்கையுடன் அன்றைய பணிகளைத் தொடங்குங்கள்.',
          ]
        : [
            'Sit quietly during 3:00 AM – 5:00 AM before touching your phone and take five calm breaths.',
            'Using plain heartfelt words (no mantras or slokas), place your single priority calmly in prayer.',
            'Release urgency and enter your day grounded and focused.',
          ],
    },
    // Unused legacy aliases mapped cleanly to avoid TS missing-key errors
    night_visualization: { name: '', tamilName: '', bestTime: '', whyGood: '', whyBad: '', supportNote: '', steps: [] },
    clarity_scripting: { name: '', tamilName: '', bestTime: '', whyGood: '', whyBad: '', supportNote: '', steps: [] },
    spoken_conviction: { name: '', tamilName: '', bestTime: '', whyGood: '', whyBad: '', supportNote: '', steps: [] },
    action_anchoring: { name: '', tamilName: '', bestTime: '', whyGood: '', whyBad: '', supportNote: '', steps: [] },
    brahma_muhurtham_release: { name: '', tamilName: '', bestTime: '', whyGood: '', whyBad: '', supportNote: '', steps: [] },
  };

  const matrix: ManifestationMatrixItem[] = normalized.map((item, idx) => {
    const rank = idx + 1;
    const tier: ManifestationTier =
      rank <= 3 ? 'set_aagum' : rank >= 9 ? 'set_aagadhu' : 'support';
    const c = copyMap[item.id];
    const badge =
      tier === 'set_aagum'
        ? isTa
          ? 'உங்களுக்கு சிறப்பாக செட் ஆகும்'
          : isTg
            ? 'WORKS BEST FOR YOU'
            : 'WORKS BEST FOR YOU'
        : tier === 'set_aagadhu'
          ? isTa
            ? 'செட் ஆகாது — தவிர்க்கவும்'
            : isTg
              ? 'WILL NOT WORK FOR YOU'
              : 'WILL NOT WORK FOR YOU'
          : isTa
            ? 'துணைப் பயிற்சி மட்டும்'
            : 'SUPPORT ONLY';

    return {
      id: item.id,
      name: c.name,
      tamilName: c.tamilName,
      score: item.score,
      rank,
      tier,
      badge,
      whyForYou: tier === 'set_aagadhu' ? c.whyBad : c.whyGood,
      supportNote: c.supportNote,
      steps: c.steps,
      bestTime: c.bestTime,
      debugFactors: item.debugFactors,
    };
  });

  const identityActionScore = clamp(h1 * 0.28 + h9 * 0.3 + h10 * 0.42, 20, 98);
  const moonAndTwelfthScore = clamp(moonP * 0.56 + h12 * 0.44, 20, 98);
  const thirdHouseMercuryScore = clamp(h3 * 0.48 + mercP * 0.52, 20, 98);

  return {
    matrix,
    elements,
    scores: {
      h1,
      h2,
      h3,
      h4,
      h5,
      h8,
      h9,
      h10,
      h11,
      h12,
      moonP,
      mercP,
      venusP,
      jupP,
      sunP,
      marsP,
      satP,
      ketuP,
      overthinkingRisk,
      currentTimingScore,
      identityActionScore,
      moonAndTwelfthScore,
      thirdHouseMercuryScore,
    },
  };
}

const manifestationCache = new Map<string, ManifestationProfile>();
const MANIFEST_CACHE_MAX = 40;

/**
 * Complete Manifestation Studio Profile Builder with deterministic 12-technique ranking.
 * Zero astrology jargon exposed in user-facing copy.
 */
export function buildManifestationProfile(
  chart: JathagamChart,
  language: Language = 'en'
): ManifestationProfile {
  const cacheKey = [
    chart.profileId,
    chart.lagna.siderealLongitude.toFixed(2),
    chart.moonRasi.index,
    chart.currentDasa.maha.lord,
    chart.currentDasa.bhukti.lord,
    chart.currentDasa.antara.lord,
    language,
    'v4_12tech',
  ].join('|');

  const cached = manifestationCache.get(cacheKey);
  if (cached) return cached;

  const isTa = language === 'ta';
  const isTg = language === 'tanglish';

  const { matrix, elements, scores } = scoreAllManifestationTechniques(chart, language);
  const setAagumTop3 = matrix.filter((m) => m.tier === 'set_aagum');
  const supportMiddle = matrix.filter((m) => m.tier === 'support');
  const setAagadhuAvoid = matrix.filter((m) => m.tier === 'set_aagadhu');

  const top1 = setAagumTop3[0];
  const top2 = setAagumTop3[1];
  const worst1 = setAagadhuAvoid[setAagadhuAvoid.length - 1];

  const goldenMonths = computeUpcomingGoldenMonths(chart, language);
  const singleRemedy = getPublicSingleRemedy(chart, language);
  const d9Lagna = RASIS[chart.vargas.D9.lagnaRasiIndex]?.name.split(' ')[0] || '—';

  const phaseMode: ManifestationProfile['phaseMode'] =
    scores.currentTimingScore >= 68
      ? 'fast_track'
      : scores.currentTimingScore >= 49
        ? 'steady'
        : 'foundation';

  const phaseLabel =
    phaseMode === 'fast_track'
      ? isTa
        ? 'வேகமான முன்னேற்றக் காலம் (Fast-Track)'
        : isTg
          ? 'Fast-Track Window'
          : 'Fast-Track Window'
      : phaseMode === 'steady'
        ? isTa
          ? 'சீரான வளர்ச்சிக் காலம் (Steady Phase)'
          : isTg
            ? 'Steady Step-by-Step'
            : 'Steady Step-by-Step'
        : isTa
          ? 'அடித்தளம் அமைக்கும் காலம் (Foundation)'
          : isTg
            ? 'Foundation Phase'
            : 'Foundation Phase';

  const phaseSummary =
    phaseMode === 'fast_track'
      ? isTa
        ? `இப்போது உங்கள் முயற்சிகளுக்கு நல்ல வேகம் கிடைக்கும் நேரம். ${goldenMonths.slice(0, 2).join(' – ')} மாதங்களில் தெளிவான முடிவுகள் தெரியும்.`
        : isTg
          ? `Ippo unga efforts-ku strong momentum irukku. ${goldenMonths.slice(0, 2).join(' – ')} kulla visible breakthroughs start aagum.`
          : `Momentum is backing focused consistency right now. Clear breakthroughs open around ${goldenMonths.slice(0, 2).join(' – ')}.`
      : phaseMode === 'steady'
        ? isTa
          ? `சீரான தினசரிப் பயிற்சிக்குப் பலன் நிச்சயம் கிடைக்கும். ${goldenMonths[0]} வாக்கில் நல்ல மாற்றம் தெரியும்.`
          : isTg
            ? `Consistent daily practice wins here — ${goldenMonths[0]} pakkam clear lift varum.`
            : `Skip overnight shortcuts — steady daily repetition compounds strongly, opening sharper results around ${goldenMonths[0]}.`
        : isTa
          ? `பொறுமையுடன் அடித்தளம் போடும் காலம். ${goldenMonths[0]} முதல் தடைகள் விலகி வேகமான பலன் தெரியும்.`
          : isTg
            ? `Ippo quiet foundation build panra phase. ${goldenMonths[0]} lerndhu obstacles clear aagi momentum varum.`
            : `This is a quiet foundation stretch, not a dead end. Protect consistency now — sharper momentum opens around ${goldenMonths[0]}.`;

  const masterFormulaHeadline = isTa
    ? `${top1.tamilName} + ${top2.tamilName}`
    : `${top1.name} + ${top2.name}`;

  const masterFormulaSub = isTa
    ? `உங்கள் மன அமைப்பிற்கு "${worst1.tamilName}" போன்ற முறைகளை விட இந்த இரட்டைக் கூட்டணி 3 மடங்கு வேகமாக வேலை செய்யும்.`
    : isTg
      ? `Unga mind-ku "${worst1.name}" madhiri forces methods vida "${top1.name} + ${top2.name}" 3x faster-a work aagum.`
      : `For your exact wiring, pairing ${top1.name} with ${top2.name} delivers far faster traction than forcing ${worst1.name}.`;

  const hiddenMainBlock =
    scores.overthinkingRisk >= 70
      ? isTa
        ? 'அடிக்கடி “எப்போது நடக்கும்?” எனச் சோதிப்பதும், அதிகமாகச் சிந்தித்துப் பதற்றப்படுவதும் உங்கள் ஆசையைத் தடுக்கும் #1 பழக்கம்.'
        : isTg
          ? 'Results-a daily anxious-a check panradhum overthinking chase panradhum dhaan unga #1 hidden manifestation block.'
          : 'Anxiously checking “when will it happen?” and overthinking outcomes is your #1 hidden block — desperate chasing slows your results.'
      : scores.identityActionScore < 54
        ? isTa
          ? 'சிறு நிஜ நடவடிக்கைகளைத் தள்ளிப்போட்டு 3 நாட்களுக்குப் பின் ஆர்வத்தை விடுவது உங்கள் #1 தடை.'
          : isTg
            ? '3 days-ku appuram consistency drop panradhum tiny real-world action postpone panradhum dhaan unga #1 block.'
            : 'Dropping consistency after day three or waiting passively without pairing a small physical action is your #1 hidden block.'
        : isTa
          ? 'பல ஆசைகளை ஒரே நேரத்தில் கலப்பதும், திட்டத்தை முன்கூட்டியே நம்பிக்கை இல்லாதவர்களிடம் பகிர்வதும் உங்கள் #1 தடை.'
          : isTg
            ? 'Ore time-la 5 wishes mix panradhum skeptical friends kitta early-a reveal panradhum dhaan unga #1 hidden block.'
            : 'Splitting attention across too many wishes at once and sharing plans early with skeptical people is your #1 hidden block.';

  const h11 = getHouse(chart, 11);
  const h5 = getHouse(chart, 5);
  const h12 = getHouse(chart, 12);
  const h2 = getHouse(chart, 2);
  const h3 = getHouse(chart, 3);
  const moon = getPlanet(chart, 'Moon');
  const mercury = getPlanet(chart, 'Mercury');
  const mahaP = getPlanet(chart, chart.currentDasa.maha.lord);
  const bhuktiP = getPlanet(chart, chart.currentDasa.bhukti.lord);
  const favTransits = chart.gochara.filter((t) => t.status === 'Favorable').length;
  const hardTransits = chart.gochara.filter((t) => t.status === 'Challenging').length;

  const profile: ManifestationProfile = {
    primaryTechniqueId: top1.id,
    primaryTechniqueTitle: isTa ? top1.tamilName : top1.name,
    masterFormulaHeadline,
    masterFormulaSub,
    hiddenMainBlock,
    whyItWorksForYou: top1.whyForYou,
    dailyDuration: isTa ? '5–10 நிமிடங்கள்' : '5–10 mins',
    bestTimeOfDay: top1.bestTime,
    doDailySteps: top1.steps,
    stopDoingList: setAagadhuAvoid.map((x) =>
      isTa ? `${x.tamilName} (${x.score}%) — ${x.whyForYou}` : `${x.name} (${x.score}%) — ${x.whyForYou}`
    ),
    timeWastingTechniques: setAagadhuAvoid.slice(-2).map((x) => ({
      title: isTa ? x.tamilName : x.name,
      whyItBackfires: x.whyForYou,
    })),
    techniquesMatrix: matrix,
    setAagumTop3,
    supportMiddle,
    setAagadhuAvoid,
    phaseMode,
    phaseLabel,
    phaseSummary,
    goldenMonths,
    brahmaMuhurthamAnchor: {
      deity: singleRemedy.deity,
      timeWindow: singleRemedy.timeWindow,
      message: singleRemedy.message,
    },
    debugWiring: {
      eleventhHouseScore: scores.h11,
      fifthHouseScore: scores.h5,
      moonAndTwelfthScore: scores.moonAndTwelfthScore,
      overthinkingRiskScore: scores.overthinkingRisk,
      secondHouseSpeechScore: scores.h2,
      thirdHouseMercuryScore: scores.thirdHouseMercuryScore,
      identityActionScore: scores.identityActionScore,
      currentTimingScore: scores.currentTimingScore,
      dominantElement: elements.dominant,
      elementCounts: elements.counts,
      notes: [
        `Top 3 Set Aagum: ${setAagumTop3.map((t) => `${t.id}(${t.score}%)`).join(', ')}`,
        `Bottom Set Aagadhu: ${setAagadhuAvoid.map((t) => `${t.id}(${t.score}%)`).join(', ')}`,
        `Dominant Element: ${elements.dominant} (${JSON.stringify(elements.counts)})`,
        `Active timing: ${chart.currentDasa.maha.lord}-${chart.currentDasa.bhukti.lord}-${chart.currentDasa.antara.lord} (${favTransits}+/${hardTransits}-)`,
      ],
      eleventhDetail: `H11 lord ${h11.lord} in H${h11.lordHouse} (${h11.lordDignity}) · SAV ${chart.ashtakavarga.sarvaByHouse[10] ?? 28}`,
      fifthDetail: `H5 lord ${h5.lord} in H${h5.lordHouse} (${h5.lordDignity}) · SAV ${chart.ashtakavarga.sarvaByHouse[4] ?? 28}`,
      twelfthDetail: `Moon ${moon.rasiName.split(' ')[0]} H${moon.house} (${moon.dignity}) · H12 lord ${h12.lord} in H${h12.lordHouse}`,
      secondDetail: `H2 lord ${h2.lord} in H${h2.lordHouse} (${h2.lordDignity}) · occ [${h2.occupants.join(',') || 'none'}]`,
      thirdDetail: `H3 lord ${h3.lord} in H${h3.lordHouse} (${h3.lordDignity}) · Mercury H${mercury.house} (${mercury.dignity})`,
      timingDetail: `${mahaP.id} MD / ${bhuktiP.id} BD (${bhuktiP.dignity}, H${bhuktiP.house}) · Gochara ${favTransits}+ / ${hardTransits}-`,
      d9MaturityDetail: `D9 Lagna: ${d9Lagna} · Exec avg: ${scores.identityActionScore}`,
    },
  };

  if (manifestationCache.size >= MANIFEST_CACHE_MAX) {
    const oldest = manifestationCache.keys().next().value;
    if (oldest !== undefined) manifestationCache.delete(oldest);
  }
  manifestationCache.set(cacheKey, profile);
  return profile;
}

/**
 * Compact zero-jargon payload injected into Live Chat, Goal Blueprint, and Live Voice Call
 * so AI answers stay 100% consistent with the user's Top 3 Set Aagum & Bottom Set Aagadhu matrix.
 */
export function buildCompactManifestationForAI(mp: ManifestationProfile): Record<string, unknown> {
  return {
    masterFormula: mp.masterFormulaHeadline,
    primaryTechnique: mp.primaryTechniqueTitle,
    dailyDuration: mp.dailyDuration,
    bestTimeOfDay: mp.bestTimeOfDay,
    hiddenMainBlock: mp.hiddenMainBlock,
    phaseMode: mp.phaseMode,
    phaseLabel: mp.phaseLabel,
    goldenMonths: mp.goldenMonths,
    setAagumTop3: mp.setAagumTop3.map((t) => ({
      name: t.name,
      score: `${t.score}%`,
      why: t.whyForYou,
    })),
    setAagadhuAvoid: mp.setAagadhuAvoid.map((t) => ({
      name: t.name,
      score: `${t.score}%`,
      whyItFails: t.whyForYou,
    })),
    fullMatrixSummary: mp.techniquesMatrix.map((t) => `${t.name}:${t.score}%(${t.tier})`).join('|'),
  };
}
