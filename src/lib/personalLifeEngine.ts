import {
  ConcreteBehaviorSignals,
  Dignity,
  EducationHiddenProfile,
  HomeEnvironmentProfile,
  JathagamChart,
  LifeTimelineEntry,
  LifeWindowCategory,
  ParentHiddenProfile,
  PersonalLifeFingerprint,
  PersonalityEvolutionHidden,
  PlanetId,
  PlanetPosition,
} from '../types/astro';
import { RASIS } from './constants';

const NATURAL_BENEFICS: PlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];
const NATURAL_MALEFICS: PlanetId[] = ['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun'];
const DUSTHANA_HOUSES = [6, 8, 12];
const TRINE_HOUSES = [1, 5, 9];
const KENDRA_HOUSES = [1, 4, 7, 10];
const GROWTH_HOUSES = [1, 2, 4, 5, 9, 10, 11];

const DIGNITY_SCORE: Record<Dignity, number> = {
  Exalted: 24,
  Own: 18,
  Friendly: 10,
  Neutral: 2,
  Enemy: -10,
  Debilitated: -20,
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(val)));

function getPlanet(chart: JathagamChart, id: PlanetId): PlanetPosition {
  return chart.planets.find((p) => p.id === id) || chart.planets[0];
}

function getShadbalaPct(chart: JathagamChart, id: PlanetId): number {
  return chart.shadbala.find((s) => s.planet === id)?.scorePercent ?? 50;
}

function parseIsoYear(iso: string): number {
  const yr = Number(iso.slice(0, 4));
  return Number.isFinite(yr) ? yr : new Date().getUTCFullYear();
}

function formatMonthYear(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 7);
  return dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function getCoOccupantsAndAspects(
  chart: JathagamChart,
  target: PlanetPosition
): { afflictedBy: PlanetId[]; supportedBy: PlanetId[] } {
  const afflictedBy: PlanetId[] = [];
  const supportedBy: PlanetId[] = [];

  for (const other of chart.planets) {
    if (other.id === target.id) continue;
    const conjunct = other.house === target.house;
    const aspects = other.aspectsHouses.includes(target.house);
    if (!conjunct && !aspects) continue;

    if (['Saturn', 'Rahu', 'Ketu', 'Mars'].includes(other.id)) {
      afflictedBy.push(other.id);
    } else if (['Jupiter', 'Venus'].includes(other.id)) {
      supportedBy.push(other.id);
    } else if (other.id === 'Mercury' && !other.isCombust) {
      supportedBy.push(other.id);
    }
  }

  return {
    afflictedBy: Array.from(new Set(afflictedBy)),
    supportedBy: Array.from(new Set(supportedBy)),
  };
}

function scorePeriodFavorability(
  chart: JathagamChart,
  mahaLord: PlanetId,
  bhuktiLord: PlanetId
): { favorability: number; intensity: number; domainFocus: string; reason: string; isTraumaHeavy: boolean } {
  const mahaP = getPlanet(chart, mahaLord);
  const bhuktiP = getPlanet(chart, bhuktiLord);
  const mahaShad = getShadbalaPct(chart, mahaLord);
  const bhuktiShad = getShadbalaPct(chart, bhuktiLord);

  let score = 0;

  // Dignity contribution
  score += DIGNITY_SCORE[mahaP.dignity] * 0.7;
  score += DIGNITY_SCORE[bhuktiP.dignity] * 1.05;

  // House placement contribution
  if (DUSTHANA_HOUSES.includes(bhuktiP.house)) score -= 22;
  if (TRINE_HOUSES.includes(bhuktiP.house)) score += 16;
  if (KENDRA_HOUSES.includes(bhuktiP.house)) score += 10;
  if (bhuktiP.house === 11) score += 18;
  if (DUSTHANA_HOUSES.includes(mahaP.house)) score -= 12;
  if (TRINE_HOUSES.includes(mahaP.house) || mahaP.house === 10 || mahaP.house === 11) score += 10;

  // House lordships
  const bOwnsDusthana = bhuktiP.lordOfHouses.some((h) => DUSTHANA_HOUSES.includes(h));
  const bOwnsGrowth = bhuktiP.lordOfHouses.some((h) => TRINE_HOUSES.includes(h) || h === 10 || h === 11);
  if (bOwnsDusthana && !bOwnsGrowth) score -= 16;
  if (bOwnsGrowth) score += 12;

  // Natural temperament & nodal intensity
  if (NATURAL_BENEFICS.includes(bhuktiLord) && bhuktiP.dignity !== 'Debilitated') score += 8;
  if (['Saturn', 'Rahu', 'Ketu'].includes(bhuktiLord)) {
    score -= bhuktiP.dignity === 'Exalted' || bhuktiP.dignity === 'Own' ? 3 : 12;
  }
  if (['Saturn', 'Rahu', 'Ketu'].includes(mahaLord)) {
    score -= mahaP.dignity === 'Exalted' || mahaP.dignity === 'Own' ? 2 : 8;
  }

  // Shadbala & SAV bindus in Bhukti house
  score += (bhuktiShad - 50) * 0.45;
  score += (mahaShad - 50) * 0.25;
  const bhuktiSav = chart.ashtakavarga.sarvaByHouse[bhuktiP.house - 1] ?? 28;
  score += (bhuktiSav - 28) * 2.1;

  // Moon & affliction cross-check for emotional trauma detection
  const moon = getPlanet(chart, 'Moon');
  const moonAff = getCoOccupantsAndAspects(chart, moon);
  const bhuktiAff = getCoOccupantsAndAspects(chart, bhuktiP);

  let isTraumaHeavy = false;
  if (
    (bhuktiLord === 'Moon' || bhuktiLord === 'Rahu' || bhuktiLord === 'Ketu' || bhuktiLord === 'Saturn') &&
    (bhuktiP.house === moon.house ||
      DUSTHANA_HOUSES.includes(bhuktiP.house) ||
      bhuktiP.house === 4 ||
      moonAff.afflictedBy.length >= 2)
  ) {
    isTraumaHeavy = true;
    score -= 10;
  }
  if (bhuktiAff.afflictedBy.length >= 2) score -= 10;
  if (bhuktiAff.supportedBy.includes('Jupiter')) score += 9;

  // Combust penalty
  if (bhuktiP.isCombust) score -= 9;

  // 6/8 or 2/12 mutual relationship between Maha & Bhukti lords
  const mutualDist = ((bhuktiP.rasiIndex - mahaP.rasiIndex + 12) % 12) + 1;
  if (mutualDist === 6 || mutualDist === 8) score -= 14;
  if (mutualDist === 2 || mutualDist === 12) score -= 6;
  if ([1, 5, 9].includes(mutualDist)) score += 10;

  // Determine domain focus from Bhukti house + lordships
  const primaryHouses = Array.from(new Set([bhuktiP.house, ...bhuktiP.lordOfHouses])).slice(0, 3);
  const domainParts: string[] = [];
  if (primaryHouses.some((h) => h === 4)) domainParts.push('home & emotional security');
  if (primaryHouses.some((h) => h === 5)) domainParts.push('studies, heart & creativity');
  if (primaryHouses.some((h) => h === 10 || h === 11)) domainParts.push('career & recognition');
  if (primaryHouses.some((h) => h === 2 || h === 11)) domainParts.push('money & family values');
  if (primaryHouses.some((h) => h === 7)) domainParts.push('relationships & trust');
  if (primaryHouses.some((h) => h === 9)) domainParts.push('father, guidance & higher growth');
  if (primaryHouses.some((h) => h === 6 || h === 8 || h === 12)) domainParts.push('pressure, health & quiet transitions');
  if (domainParts.length === 0) domainParts.push('self-identity & life direction');

  const intensity = clamp(
    45 +
      Math.abs(score) * 0.65 +
      (bhuktiLord === mahaLord ? 8 : 0) +
      (['Saturn', 'Rahu', 'Ketu', 'Jupiter'].includes(bhuktiLord) ? 8 : 0),
    28,
    98
  );

  const reason = `${mahaLord} MD / ${bhuktiLord} BD · H${bhuktiP.house} (${bhuktiP.dignity}), lords [${bhuktiP.lordOfHouses.join(',') || '-'}], SAV ${bhuktiSav}, Shad ${bhuktiShad}%, rel ${mutualDist}/12`;

  return {
    favorability: clamp(score, -100, 100),
    intensity,
    domainFocus: domainParts.slice(0, 2).join(' + '),
    reason,
    isTraumaHeavy,
  };
}

function classifyCategory(favorability: number, isTraumaHeavy: boolean, bhuktiLord: PlanetId): LifeWindowCategory {
  if (favorability >= 20) return 'success';
  if (favorability <= -20 && (isTraumaHeavy || ['Moon', 'Ketu', 'Rahu', 'Saturn'].includes(bhuktiLord))) {
    return 'trauma';
  }
  if (favorability <= -12) return 'failure';
  if (isTraumaHeavy && favorability < 5) return 'trauma';
  if (Math.abs(favorability) <= 10) return 'turning_point';
  return 'mixed';
}

function computeParentProfile(
  chart: JathagamChart,
  houseNumber: 4 | 9,
  karaka: 'Moon' | 'Sun'
): ParentHiddenProfile {
  const house = chart.houses.find((h) => h.houseNumber === houseNumber)!;
  const houseLordP = getPlanet(chart, house.lord);
  const karakaP = getPlanet(chart, karaka);
  const savBindus = chart.ashtakavarga.sarvaByHouse[houseNumber - 1] ?? 28;
  const karakaShadbalaPct = getShadbalaPct(chart, karaka);
  const { afflictedBy, supportedBy } = getCoOccupantsAndAspects(chart, karakaP);

  const houseBeneficCount = house.occupants.filter((p) => NATURAL_BENEFICS.includes(p)).length +
    house.aspectedBy.filter((p) => p === 'Jupiter' || p === 'Venus').length;
  const houseMaleficCount = house.occupants.filter((p) => NATURAL_MALEFICS.includes(p)).length +
    house.aspectedBy.filter((p) => ['Saturn', 'Mars'].includes(p)).length;

  let warmth = 55 + houseBeneficCount * 11 - houseMaleficCount * 7;
  if (supportedBy.includes('Jupiter')) warmth += 12;
  if (supportedBy.includes('Venus')) warmth += 7;
  if (afflictedBy.includes('Saturn') || afflictedBy.includes('Ketu')) warmth -= 13;
  if (afflictedBy.includes('Mars') || afflictedBy.includes('Rahu')) warmth -= 8;
  if (['Exalted', 'Own', 'Friendly'].includes(karakaP.dignity)) warmth += 8;
  if (karakaP.dignity === 'Debilitated' || karakaP.dignity === 'Enemy') warmth -= 10;
  warmth += (savBindus - 28) * 1.4;

  let strictness = 42 + houseMaleficCount * 12;
  if (afflictedBy.includes('Saturn')) strictness += 18;
  if (afflictedBy.includes('Mars')) strictness += 14;
  if (house.occupants.includes('Sun') || house.occupants.includes('Saturn')) strictness += 10;
  if (karaka === 'Sun') strictness += 10;
  if (supportedBy.includes('Jupiter')) strictness -= 8;
  if (['Mesham (Aries)', 'Simmam (Leo)', 'Makaram (Capricorn)', 'Viruchigam (Scorpio)'].includes(house.rasiName)) {
    strictness += 10;
  }

  let sacrifice = 45;
  if (DUSTHANA_HOUSES.includes(house.lordHouse)) sacrifice += 22;
  if (DUSTHANA_HOUSES.includes(karakaP.house)) sacrifice += 16;
  if (afflictedBy.includes('Saturn') || afflictedBy.includes('Rahu') || afflictedBy.includes('Ketu')) sacrifice += 14;
  if (karakaShadbalaPct < 48) sacrifice += 10;
  if (house.lordDignity === 'Debilitated' || karakaP.dignity === 'Debilitated') sacrifice += 12;
  if (savBindus < 26) sacrifice += 10;

  const warmthScore = clamp(warmth, 18, 96);
  const strictnessScore = clamp(strictness, 18, 96);
  const sacrificeOrStruggleScore = clamp(sacrifice, 20, 96);

  let bondStyle: ParentHiddenProfile['bondStyle'] = 'warm_but_protective';
  if (warmthScore >= 68 && strictnessScore < 55) bondStyle = 'close_nurturing';
  else if (warmthScore >= 58 && strictnessScore >= 55) bondStyle = 'warm_but_protective';
  else if (strictnessScore >= 70 && warmthScore < 52) bondStyle = 'proud_demanding';
  else if (warmthScore < 46 && sacrificeOrStruggleScore >= 62) bondStyle = 'complex_distant';
  else bondStyle = 'strict_respectful';

  const traits: string[] = [];
  if (karaka === 'Moon') {
    traits.push(warmthScore >= 60 ? 'deeply emotional & intuitive care' : 'quiet, guarded affection');
    traits.push(strictnessScore >= 58 ? 'disciplined household standards' : 'gentle emotional shelter');
    traits.push(sacrificeOrStruggleScore >= 60 ? 'carries silent family sacrifices without complaining' : 'steady stabilizing anchor at home');
    if (afflictedBy.includes('Saturn')) traits.push('worries deeply about security & carries heavy responsibility');
    if (afflictedBy.includes('Mars')) traits.push('quick-reacting yet fiercely protective');
    if (supportedBy.includes('Jupiter')) traits.push('wise moral compass in the home');
    if (houseLordP.house === 12 || karakaP.house === 12) traits.push('sometimes feels emotionally lonely despite doing everything for family');
  } else {
    traits.push(strictnessScore >= 60 ? 'values discipline, self-respect & principles' : 'encouraging, open-minded guide');
    traits.push(warmthScore >= 56 ? 'supportive pride even when quiet' : 'expresses love through duty rather than soft words');
    traits.push(sacrificeOrStruggleScore >= 60 ? 'faced real career/financial pressure to provide' : 'steady provider with strong reputation');
    if (afflictedBy.includes('Saturn') || house.occupants.includes('Saturn')) traits.push('tough exterior, slow to praise, hard-working');
    if (afflictedBy.includes('Rahu') || afflictedBy.includes('Ketu')) traits.push('unconventional path or periods of distance/misunderstanding');
    if (supportedBy.includes('Jupiter')) traits.push('fair-minded teacher who wants you to stand tall');
    if (houseLordP.house === 10 || karakaP.house === 10) traits.push('work-focused identity and high expectations');
  }

  return {
    houseNumber,
    houseRasi: house.rasiName,
    houseLord: house.lord,
    houseLordHouse: house.lordHouse,
    houseLordDignity: house.lordDignity,
    houseOccupants: house.occupants,
    houseAspectedBy: house.aspectedBy,
    savBindus,
    karaka,
    karakaHouse: karakaP.house,
    karakaRasi: karakaP.rasiName,
    karakaDignity: karakaP.dignity,
    karakaShadbalaPct,
    karakaAfflictedBy: afflictedBy,
    karakaSupportedBy: supportedBy,
    warmthScore,
    strictnessScore,
    sacrificeOrStruggleScore,
    bondStyle,
    keyTraitTags: traits.slice(0, 4),
  };
}

function computeHomeEnvironment(
  chart: JathagamChart,
  mother: ParentHiddenProfile,
  father: ParentHiddenProfile
): HomeEnvironmentProfile {
  const h2 = chart.houses.find((h) => h.houseNumber === 2)!;
  const h2Sav = chart.ashtakavarga.sarvaByHouse[1] ?? 28;
  const h4Sav = chart.ashtakavarga.sarvaByHouse[3] ?? 28;

  const h2Malefics = h2.occupants.filter((p) => ['Saturn', 'Rahu', 'Ketu', 'Mars'].includes(p)).length;
  const h2Benefics = h2.occupants.filter((p) => ['Jupiter', 'Venus'].includes(p)).length;

  const stability = clamp(
    52 + (h2Sav - 28) * 2.2 + (h4Sav - 28) * 2.0 + h2Benefics * 10 - h2Malefics * 11 +
      (['Exalted', 'Own', 'Friendly'].includes(h2.lordDignity) ? 10 : -8),
    20,
    95
  );

  const financialSwing = clamp(
    40 + h2Malefics * 16 + (DUSTHANA_HOUSES.includes(h2.lordHouse) ? 18 : 0) +
      (h2.occupants.includes('Rahu') ? 16 : 0) - h2Benefics * 10,
    18,
    94
  );

  const emotionalWarmth = clamp((mother.warmthScore * 0.65 + father.warmthScore * 0.35), 20, 95);
  const unspokenPressure = clamp(
    Math.max(mother.sacrificeOrStruggleScore, father.strictnessScore) * 0.6 +
      (100 - stability) * 0.4,
    20,
    95
  );

  let atmosphereTag = 'Balanced home with clear expectations';
  if (emotionalWarmth >= 66 && unspokenPressure < 58) {
    atmosphereTag = 'Warm, supportive upbringing with strong family roots';
  } else if (financialSwing >= 62 && unspokenPressure >= 60) {
    atmosphereTag = 'Financial ups and downs that forced early maturity';
  } else if (unspokenPressure >= 66) {
    atmosphereTag = 'Responsible home with unspoken emotional pressure';
  } else if (stability >= 68) {
    atmosphereTag = 'Steady, structured household focused on future security';
  }

  return {
    h2Lord: h2.lord,
    h2Dignity: h2.lordDignity,
    h2SavBindus: h2Sav,
    h4SavBindus: h4Sav,
    childhoodStabilityScore: stability,
    financialSwingScore: financialSwing,
    emotionalWarmthScore: emotionalWarmth,
    unspokenPressureScore: unspokenPressure,
    atmosphereTag,
  };
}

function computeEducationProfile(
  chart: JathagamChart,
  history: LifeTimelineEntry[]
): EducationHiddenProfile {
  const h4 = chart.houses.find((h) => h.houseNumber === 4)!;
  const h5 = chart.houses.find((h) => h.houseNumber === 5)!;
  const h9 = chart.houses.find((h) => h.houseNumber === 9)!;
  const mercury = getPlanet(chart, 'Mercury');
  const jupiter = getPlanet(chart, 'Jupiter');
  const mercuryShad = getShadbalaPct(chart, 'Mercury');
  const jupiterShad = getShadbalaPct(chart, 'Jupiter');

  const academicScore =
    (DIGNITY_SCORE[h4.lordDignity] + DIGNITY_SCORE[h5.lordDignity] + DIGNITY_SCORE[h9.lordDignity]) / 3 +
    (jupiterShad - 50) * 0.5;
  const practicalScore =
    (mercuryShad - 50) * 0.65 +
    (['Gemini', 'Virgo', 'Aquarius', 'Capricorn', 'Scorpio'].some((s) => mercury.rasiName.includes(s)) ? 14 : 0) +
    ([3, 6, 10, 11].includes(mercury.house) ? 14 : 0) +
    (['Rahu', 'Mars', 'Saturn'].some((id) => h5.occupants.includes(id as PlanetId)) ? 10 : 0);

  let learningStyle: EducationHiddenProfile['learningStyle'] = 'hybrid_versatile';
  if (practicalScore >= academicScore + 10) learningStyle = 'practical_street_smart';
  else if (academicScore >= practicalScore + 12) learningStyle = 'deep_academic';

  const skillVsDegreeEdge: EducationHiddenProfile['skillVsDegreeEdge'] =
    practicalScore >= academicScore + 8
      ? 'self_learned_skill'
      : academicScore >= practicalScore + 12
        ? 'formal_degree'
        : 'balanced_both';

  // Map exact Dasa-Bhukti windows overlapping ages 12..23
  const overlapping = history.filter((e) => e.endAge >= 12 && e.startAge <= 23);
  const studyYearsAge12To23: EducationHiddenProfile['studyYearsAge12To23'] = overlapping.slice(0, 8).map((e) => {
    let focusLevel: 'high_focus' | 'steady' | 'distracted' | 'break_or_shift' = 'steady';
    let internalNote = 'Moderate consistency in studies';

    if (e.favorabilityScore >= 20 || (['Mercury', 'Jupiter'].includes(e.bhuktiLord) && e.favorabilityScore >= 0)) {
      focusLevel = 'high_focus';
      internalNote = 'Strong mental absorption, exam clarity, or mentor support';
    } else if (['Rahu', 'Ketu'].includes(e.bhuktiLord) && e.favorabilityScore < 0) {
      focusLevel = 'break_or_shift';
      internalNote = 'Sudden change of stream, environment shift, or loss of interest in rote study';
    } else if (e.favorabilityScore <= -14) {
      focusLevel = 'distracted';
      internalNote = 'Emotional distraction, pressure at home, or demotivation affecting marks';
    }

    return {
      ageRangeLabel: e.ageRangeLabel,
      yearRangeLabel: e.yearRangeLabel,
      mahaLord: e.mahaLord,
      bhuktiLord: e.bhuktiLord,
      focusLevel,
      internalNote,
    };
  });

  const distractionRiskAges = studyYearsAge12To23
    .filter((s) => s.focusLevel === 'distracted' || s.focusLevel === 'break_or_shift')
    .map((s) => `${s.ageRangeLabel} (${s.yearRangeLabel})`);

  const peakFocusAges = studyYearsAge12To23
    .filter((s) => s.focusLevel === 'high_focus')
    .map((s) => `${s.ageRangeLabel} (${s.yearRangeLabel})`);

  return {
    h4Status: `H4 lord ${h4.lord} in H${h4.lordHouse} (${h4.lordDignity}) · occ [${h4.occupants.join(',') || 'none'}]`,
    h5Status: `H5 lord ${h5.lord} in H${h5.lordHouse} (${h5.lordDignity}) · occ [${h5.occupants.join(',') || 'none'}]`,
    h9Status: `H9 lord ${h9.lord} in H${h9.lordHouse} (${h9.lordDignity}) · occ [${h9.occupants.join(',') || 'none'}]`,
    mercuryDignity: mercury.dignity,
    mercuryHouse: mercury.house,
    mercuryShadbalaPct: mercuryShad,
    jupiterDignity: jupiter.dignity,
    jupiterHouse: jupiter.house,
    jupiterShadbalaPct: jupiterShad,
    learningStyle,
    skillVsDegreeEdge,
    studyYearsAge12To23,
    distractionRiskAges,
    peakFocusAges,
  };
}

function computePersonalityEvolution(
  chart: JathagamChart,
  history: LifeTimelineEntry[],
  upcoming: LifeTimelineEntry[]
): PersonalityEvolutionHidden {
  const moon = getPlanet(chart, 'Moon');
  const lagnaLordP = getPlanet(chart, chart.lagna.lord);
  const moonAff = getCoOccupantsAndAspects(chart, moon);
  const lagnaAff = getCoOccupantsAndAspects(chart, lagnaLordP);

  const earlyDashas = history
    .filter((e) => e.startAge <= 18)
    .slice(0, 4)
    .map((e) => `${e.mahaLord}-${e.bhuktiLord} (${e.ageRangeLabel})`);

  const pastMarkers: string[] = [];
  if (moonAff.afflictedBy.includes('Saturn')) pastMarkers.push('felt older than age, absorbed worries quietly');
  if (moonAff.afflictedBy.includes('Rahu') || moonAff.afflictedBy.includes('Ketu')) {
    pastMarkers.push('intense inner imagination, often felt misunderstood by peers/family');
  }
  if (moonAff.afflictedBy.includes('Mars')) pastMarkers.push('sensitive pride with sudden emotional reactions');
  if (moonAff.supportedBy.includes('Jupiter')) pastMarkers.push('kind-hearted idealist who trusted easily');
  if (DUSTHANA_HOUSES.includes(moon.house)) pastMarkers.push('kept private feelings hidden rather than asking for help');
  if (pastMarkers.length < 2) pastMarkers.push('eager to please family yet deeply observant of everyone around');

  const transitPressureCount = chart.gochara.filter((t) => t.status === 'Challenging').length;
  const transitSupportCount = chart.gochara.filter((t) => t.status === 'Favorable').length;

  const presentMarkers: string[] = [];
  if (['Exalted', 'Own', 'Friendly'].includes(lagnaLordP.dignity)) {
    presentMarkers.push('quiet self-reliance and sharper personal boundaries');
  } else {
    presentMarkers.push('rebuilding confidence through real-world lessons');
  }
  if (lagnaAff.afflictedBy.includes('Saturn')) presentMarkers.push('guarded trust, prefers proof over sweet talk');
  if (transitPressureCount >= 3) presentMarkers.push('carrying silent mental load while still showing up strong');
  if (transitSupportCount >= 4) presentMarkers.push('growing readiness to take decisive ownership of life');
  presentMarkers.push(
    `shaped by active ${chart.currentDasa.maha.lord}-${chart.currentDasa.bhukti.lord} chapter focus`
  );

  const d9 = chart.vargas.D9;
  const d9LagnaRasiObj = RASIS[d9.lagnaRasiIndex];
  const upcomingMahas = Array.from(
    new Set(
      chart.dashas
        .filter((d) => d.endDate >= new Date().toISOString().slice(0, 10))
        .slice(0, 3)
        .map((d) => `${d.lord} (${parseIsoYear(d.startDate)}–${parseIsoYear(d.endDate)})`)
    )
  );

  const maturationMarkers: string[] = [];
  if (['Jupiter', 'Sun', 'Mars'].includes(d9LagnaRasiObj.lord)) {
    maturationMarkers.push('emerges as a calm, authoritative decision-maker people naturally respect');
  } else if (['Saturn', 'Mercury'].includes(d9LagnaRasiObj.lord)) {
    maturationMarkers.push('masters emotional composure, long-term strategy, and selective inner circle');
  } else {
    maturationMarkers.push('gains deeper emotional peace, grace, and balanced judgment in relationships');
  }
  if (upcoming.some((u) => u.category === 'success')) {
    maturationMarkers.push('major confidence unlock as long-pending efforts begin compounding visibly');
  }
  maturationMarkers.push('no longer driven by fear of judgment — moves with calm self-assurance');

  return {
    past: {
      moonRasi: moon.rasiName,
      moonNakshatra: `${moon.nakshatraName} P${moon.pada}`,
      moonHouse: moon.house,
      moonDignity: moon.dignity,
      earlyDashas,
      coreMarkers: pastMarkers.slice(0, 4),
    },
    present: {
      lagnaRasi: chart.lagna.rasiName,
      lagnaLord: chart.lagna.lord,
      lagnaLordHouse: lagnaLordP.house,
      lagnaLordDignity: lagnaLordP.dignity,
      activeMaha: chart.currentDasa.maha.lord,
      activeBhukti: chart.currentDasa.bhukti.lord,
      activeAntara: chart.currentDasa.antara.lord,
      transitPressureCount,
      transitSupportCount,
      coreMarkers: presentMarkers.slice(0, 4),
    },
    future: {
      upcomingMahas,
      d9LagnaRasi: d9LagnaRasiObj.name,
      d9MoonRasi: RASIS[d9.planetRasis.Moon].name,
      d9SunRasi: RASIS[d9.planetRasis.Sun].name,
      d9JupiterRasi: RASIS[d9.planetRasis.Jupiter].name,
      d9SaturnRasi: RASIS[d9.planetRasis.Saturn].name,
      d9VenusRasi: RASIS[d9.planetRasis.Venus].name,
      d9LagnaLord: d9LagnaRasiObj.lord,
      maturationMarkers: maturationMarkers.slice(0, 4),
    },
  };
}

function computeConcreteBehaviorSignals(
  chart: JathagamChart,
  mother: ParentHiddenProfile,
  father: ParentHiddenProfile,
  home: HomeEnvironmentProfile,
  education: EducationHiddenProfile,
  spotlightPast: LifeTimelineEntry[],
  currentFav: number,
  closingPhaseDate: string,
  nextPhaseStartDate: string
): ConcreteBehaviorSignals {
  const moon = getPlanet(chart, 'Moon');
  const lagnaLord = getPlanet(chart, chart.lagna.lord);
  const venus = getPlanet(chart, 'Venus');
  const mars = getPlanet(chart, 'Mars');
  const saturn = getPlanet(chart, 'Saturn');
  const rahu = getPlanet(chart, 'Rahu');
  const jupiter = getPlanet(chart, 'Jupiter');
  const h2 = chart.houses.find((h) => h.houseNumber === 2)!;
  const h3 = chart.houses.find((h) => h.houseNumber === 3)!;
  const h11 = chart.houses.find((h) => h.houseNumber === 11)!;
  const moonAff = getCoOccupantsAndAspects(chart, moon);
  const lagnaAff = getCoOccupantsAndAspects(chart, lagnaLord);

  // 1. Sharp real-life strengths (zero clichés)
  const coreStrengths: string[] = [];
  if (['Exalted', 'Own', 'Friendly'].includes(lagnaLord.dignity)) {
    coreStrengths.push('Recovers quietly from setbacks and rebuilds without begging for sympathy');
  } else {
    coreStrengths.push('Spots hidden motives and red flags faster than people around them realize');
  }
  if (getShadbalaPct(chart, 'Mercury') >= 56 || [3, 6, 10, 11].includes(getPlanet(chart, 'Mercury').house)) {
    coreStrengths.push('Learns fast under real-world pressure — solves practical messes others freeze on');
  }
  if (['Exalted', 'Own', 'Friendly'].includes(saturn.dignity) || [3, 6, 10, 11].includes(saturn.house)) {
    coreStrengths.push('Outlasts impatient competitors once fully committed to one clear goal');
  }
  if (['Exalted', 'Own', 'Friendly'].includes(jupiter.dignity)) {
    coreStrengths.push('Natural credibility — people instinctively trust their judgment in tough calls');
  }
  if (coreStrengths.length < 3) {
    coreStrengths.push('Protects dignity fiercely — never easily bought or manipulated by empty flattery');
  }

  // 2. Uncomfortable real-life blind spots & flaws (hyper-specific)
  const uncomfortableBlindSpots: string[] = [];
  if (
    h11.occupants.some((p) => ['Rahu', 'Saturn', 'Ketu', 'Mars'].includes(p)) ||
    DUSTHANA_HOUSES.includes(h11.lordHouse) ||
    moonAff.supportedBy.includes('Jupiter')
  ) {
    uncomfortableBlindSpots.push(
      'Over-trusts charismatic friends or verbal promises -> repeated money leakage or delayed repayment'
    );
  }
  if (moonAff.afflictedBy.includes('Mars') || mars.house === 1 || mars.house === 2 || mars.house === 7) {
    uncomfortableBlindSpots.push(
      'Bottles frustration politely until one small trigger snaps -> sharp words followed by quiet regret'
    );
  }
  if (rahu.house === 1 || rahu.house === 5 || rahu.house === 10 || lagnaAff.afflictedBy.includes('Rahu')) {
    uncomfortableBlindSpots.push(
      'Starts big plans on adrenaline then loses focus mid-way when results feel slow'
    );
  }
  if (DUSTHANA_HOUSES.includes(moon.house) || mother.sacrificeOrStruggleScore >= 60 || h2.occupants.includes('Saturn')) {
    uncomfortableBlindSpots.push(
      'Struggles to say a firm "no" to family expectations even while quietly draining own energy or savings'
    );
  }
  if (['Debilitated', 'Enemy'].includes(venus.dignity) || [6, 8, 12].includes(venus.house)) {
    uncomfortableBlindSpots.push(
      'Ignores early gut warnings in relationships or spending because of wanting peace right now'
    );
  }
  if (uncomfortableBlindSpots.length < 3) {
    uncomfortableBlindSpots.push(
      'Overthinks worst-case scenarios in silence instead of asking for direct feedback early'
    );
  }

  // 3. Sharp childhood & parent realities (ages 0–16)
  const economicTone =
    home.financialSwingScore >= 62
      ? 'Tight budgets or sudden money swings in ages 0–16 made them hyper-aware of cash security early'
      : home.childhoodStabilityScore >= 68
        ? 'Stable middle-ground home comfort, though money was tied strictly to discipline and future safety'
        : 'Practical household where every big spend required careful discussion and quiet compromise';

  const parentalDynamic =
    mother.bondStyle === 'complex_distant' || father.bondStyle === 'complex_distant'
      ? 'Emotional distance or unspoken tension with at least one parent taught early self-protection'
      : father.strictnessScore >= 66 && mother.warmthScore >= 58
        ? 'Warm protective mother buffering a strict, duty-focused, slow-to-praise father'
        : mother.sacrificeOrStruggleScore >= 64
          ? 'Parents carried silent stress/sacrifices behind closed doors — praise felt rarer than expectations'
          : 'Supportive household with protective oversight that sometimes limited independent risk-taking';

  const h3Malefics = h3.occupants.filter((p) => ['Saturn', 'Mars', 'Rahu', 'Ketu'].includes(p)).length;
  const siblingOrRelativeFriction =
    h3Malefics >= 1 || DUSTHANA_HOUSES.includes(h3.lordHouse)
      ? 'Recurring comparison, jealousy, or misunderstanding with siblings, cousins, or close relatives'
      : 'Quiet sense of being the more responsible one among peers, cousins, or relatives';

  const schoolCollegeTruth =
    education.distractionRiskAges.length > 0
      ? `Sharp mind that drifted from boring theory during ${education.distractionRiskAges[0]} — thrived far more on hands-on skill than rote exams`
      : education.learningStyle === 'practical_street_smart'
        ? 'Street-smart practical learner who picked up real-world survival skills faster than textbook lessons'
        : 'Capable of intense focus when motivated, though emotional pressure at home swung exam consistency';

  // 4. Distinct high-impact past event themes (zero vague "ups and downs")
  const sharpPastEventThemes: ConcreteBehaviorSignals['sharpPastEventThemes'] = spotlightPast.map((w) => {
    const focus = w.domainFocus.toLowerCase();
    let theme: ConcreteBehaviorSignals['sharpPastEventThemes'][number]['theme'] = 'study_or_career_detour';
    let note = 'Sharp course-change forced rethinking plans from scratch.';

    if (w.category === 'success') {
      theme = 'proud_breakthrough';
      note = focus.includes('money') || focus.includes('career')
        ? 'Visible win, income step-up, or respect earned strictly through own effort.'
        : 'Clear confidence boost where stalled efforts finally opened up.';
    } else if (w.category === 'trauma') {
      if (focus.includes('relationship') || focus.includes('heart')) {
        theme = 'heartbreak_or_trust_break';
        note = 'Deep trust break or silent heartbreak that permanently changed how they guard feelings.';
      } else if (focus.includes('money')) {
        theme = 'money_loss_or_betrayal';
        note = 'Financial squeeze or misplaced trust that burned hard-earned money and stung deeply.';
      } else {
        theme = 'sudden_isolation';
        note = 'Heavy emotional loneliness — felt surrounded by people yet unable to explain inner pressure.';
      }
    } else if (focus.includes('money')) {
      theme = 'money_loss_or_betrayal';
      note = 'Money stuck, unreturned loan, or costly wrong commitment.';
    } else if (focus.includes('home') || focus.includes('studies')) {
      theme = 'study_or_career_detour';
      note = 'Disrupted focus, delayed exam/career step, or unwanted location/stream shift.';
    }

    return {
      ageRange: w.ageRangeLabel,
      yearRange: w.yearRangeLabel,
      theme,
      note,
    };
  });

  // 5. Brutally honest late 2026 / 2027 stuck reality
  const transitPressure = chart.gochara.filter((t) => t.status === 'Challenging').length;
  const primaryPainPoint =
    currentFav <= -14
      ? 'Mental exhaustion from carrying delayed results while everyone expects you to stay composed'
      : currentFav <= 4
        ? 'Career stagnation & feeling undervalued despite consistently doing the heavy lifting'
        : 'Fear of making the wrong bold leap while balancing steady bills and rising expectations';

  const hiddenLeakOrTrap =
    home.financialSwingScore >= 58 || h2.occupants.includes('Rahu')
      ? 'Money leakage through unplanned obligations, family rescue spends, or chasing quick fixes'
      : transitPressure >= 3
        ? 'Waiting for perfect external certainty instead of trimming one draining commitment right now'
        : 'Spreading energy across too many backup plans instead of committing sharply to the strongest lane';

  const whyItFeelsHeavyNow = `Old expectations and unfinished pressure are closing out up to ${closingPhaseDate} (${transitPressure} active pressure zones).`;
  const exactShiftTrigger = `Real traction and breathing room open once you pivot smartly approaching ${nextPhaseStartDate}.`;

  return {
    coreStrengths: coreStrengths.slice(0, 4),
    uncomfortableBlindSpots: uncomfortableBlindSpots.slice(0, 4),
    childhoodRealities: {
      economicTone,
      parentalDynamic,
      siblingOrRelativeFriction,
      schoolCollegeTruth,
    },
    sharpPastEventThemes,
    presentStuckReality: {
      primaryPainPoint,
      hiddenLeakOrTrap,
      whyItFeelsHeavyNow,
      exactShiftTrigger,
    },
  };
}

// =====================================================================
// LRU CACHE FOR DETERMINISTIC PERSONAL LIFE FINGERPRINT
// =====================================================================
const lifeFingerprintCache = new Map<string, PersonalLifeFingerprint>();
const LIFE_CACHE_MAX = 40;

export function buildPersonalLifeFingerprint(
  chart: JathagamChart,
  dob?: string,
  nowDate: Date = new Date()
): PersonalLifeFingerprint {
  const todayIso = nowDate.toISOString().slice(0, 10);
  const cacheKey = [
    chart.profileId,
    chart.lagna.siderealLongitude.toFixed(2),
    chart.moonRasi.index,
    chart.moonRasi.nakshatraIndex,
    dob || '',
    todayIso,
  ].join('|');

  const cached = lifeFingerprintCache.get(cacheKey);
  if (cached) return cached;

  const birthYear = dob ? parseIsoYear(dob) : parseIsoYear(chart.calculatedAtUtc);
  const currentYear = nowDate.getUTCFullYear();
  const currentAge = Math.max(0, currentYear - birthYear);

  const allEntries: LifeTimelineEntry[] = [];

  for (const maha of chart.dashas) {
    const subs = maha.subPeriods && maha.subPeriods.length > 0 ? maha.subPeriods : [maha];
    for (const sub of subs) {
      const startYear = Math.max(birthYear, parseIsoYear(sub.startDate));
      const endYear = Math.max(startYear, parseIsoYear(sub.endDate));
      const startAge = Math.max(0, startYear - birthYear);
      const endAge = Math.max(startAge, endYear - birthYear);
      const scored = scorePeriodFavorability(chart, maha.lord, sub.lord);
      const category = classifyCategory(scored.favorability, scored.isTraumaHeavy, sub.lord);
      const isCurrent = todayIso >= sub.startDate && todayIso < sub.endDate;

      allEntries.push({
        id: `${maha.lord}-${sub.lord}-${sub.startDate}`,
        mahaLord: maha.lord,
        bhuktiLord: sub.lord,
        startDate: sub.startDate,
        endDate: sub.endDate,
        startYear,
        endYear,
        startAge,
        endAge,
        ageRangeLabel: startAge === endAge ? `Age ${startAge}` : `Age ${startAge}–${endAge}`,
        yearRangeLabel:
          startYear === endYear ? `${startYear}` : `${startYear}–${endYear}`,
        category,
        intensityScore: scored.intensity,
        favorabilityScore: scored.favorability,
        domainFocus: scored.domainFocus,
        internalReason: scored.reason,
        isCurrent,
      });
    }
  }

  // Birth -> Present chronological history
  const ageMappedHistory = allEntries.filter((e) => e.startDate <= todayIso);

  // Select 6 vivid spotlight past chapters (balanced mix of trauma, failure, and success)
  const completedOrActivePast = ageMappedHistory.filter((e) => e.endYear >= birthYear + 3);
  const traumas = [...completedOrActivePast]
    .filter((e) => e.category === 'trauma')
    .sort((a, b) => a.favorabilityScore - b.favorabilityScore);
  const failures = [...completedOrActivePast]
    .filter((e) => e.category === 'failure')
    .sort((a, b) => a.favorabilityScore - b.favorabilityScore);
  const successes = [...completedOrActivePast]
    .filter((e) => e.category === 'success')
    .sort((a, b) => b.favorabilityScore - a.favorabilityScore);

  const pickedMap = new Map<string, LifeTimelineEntry>();
  traumas.slice(0, 2).forEach((e) => pickedMap.set(e.id, e));
  failures.slice(0, 2).forEach((e) => pickedMap.set(e.id, e));
  successes.slice(0, 2).forEach((e) => pickedMap.set(e.id, e));

  // Backfill if any bucket was smaller so we always get 4–6 meaningful chapters
  if (pickedMap.size < 5) {
    const byIntensity = [...completedOrActivePast].sort((a, b) => b.intensityScore - a.intensityScore);
    for (const item of byIntensity) {
      if (pickedMap.size >= 6) break;
      pickedMap.set(item.id, item);
    }
  }
  const spotlightPastWindows = Array.from(pickedMap.values())
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 6);

  // Upcoming 5 major Bhukti/Mahadasha transitions
  const upcomingWindows = allEntries
    .filter((e) => e.startDate > todayIso)
    .slice(0, 5);

  const motherProfile = computeParentProfile(chart, 4, 'Moon');
  const fatherProfile = computeParentProfile(chart, 9, 'Sun');
  const homeEnvironment = computeHomeEnvironment(chart, motherProfile, fatherProfile);
  const educationProfile = computeEducationProfile(chart, ageMappedHistory);
  const personalityEvolution = computePersonalityEvolution(chart, ageMappedHistory, upcomingWindows);

  const currentScored = scorePeriodFavorability(
    chart,
    chart.currentDasa.maha.lord,
    chart.currentDasa.bhukti.lord
  );
  const nextEntry = upcomingWindows[0];

  const toneFromScore = (s: number): 'growth' | 'pressure' | 'transition' | 'building' =>
    s >= 20 ? 'growth' : s <= -16 ? 'pressure' : s >= -4 ? 'building' : 'transition';

  const closingPhaseDate = formatMonthYear(chart.currentDasa.bhukti.endDate);
  const nextPhaseStartDate = nextEntry ? formatMonthYear(nextEntry.startDate) : closingPhaseDate;
  const concreteBehaviorSignals = computeConcreteBehaviorSignals(
    chart,
    motherProfile,
    fatherProfile,
    homeEnvironment,
    educationProfile,
    spotlightPastWindows,
    currentScored.favorability,
    closingPhaseDate,
    nextPhaseStartDate
  );

  const result: PersonalLifeFingerprint = {
    computedAtIso: nowDate.toISOString(),
    birthYear,
    currentYear,
    currentAge,
    ageMappedHistory,
    spotlightPastWindows,
    upcomingWindows,
    motherProfile,
    fatherProfile,
    homeEnvironment,
    educationProfile,
    personalityEvolution,
    concreteBehaviorSignals,
    presentSnapshot: {
      todayLabel: nowDate.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }),
      currentMahaRange: `${formatMonthYear(chart.currentDasa.maha.startDate)} – ${formatMonthYear(chart.currentDasa.maha.endDate)}`,
      currentBhuktiRange: `${formatMonthYear(chart.currentDasa.bhukti.startDate)} – ${formatMonthYear(chart.currentDasa.bhukti.endDate)}`,
      currentAntaraRange: `${formatMonthYear(chart.currentDasa.antara.startDate)} – ${formatMonthYear(chart.currentDasa.antara.endDate)}`,
      currentChapterTone: toneFromScore(currentScored.favorability),
      closingPhaseDate,
      nextPhaseStartDate,
      nextPhaseTone: nextEntry ? toneFromScore(nextEntry.favorabilityScore) : 'building',
    },
  };

  if (lifeFingerprintCache.size >= LIFE_CACHE_MAX) {
    const oldest = lifeFingerprintCache.keys().next().value;
    if (oldest !== undefined) lifeFingerprintCache.delete(oldest);
  }
  lifeFingerprintCache.set(cacheKey, result);
  return result;
}

/**
 * Compact zero-bloat version injected into Live Chat & Live Voice Call contexts
 * so the AI answers childhood, parents, studies, past hurts, present reality,
 * future roadmap, and personality evolution questions instantly with zero jargon.
 */
export function buildCompactLifeFingerprintForAI(fp: PersonalLifeFingerprint): Record<string, unknown> {
  return {
    ageNow: fp.currentAge,
    birthYear: fp.birthYear,
    today: fp.presentSnapshot.todayLabel,
    motherHiddenProfile: {
      warmthPct: fp.motherProfile.warmthScore,
      strictnessPct: fp.motherProfile.strictnessScore,
      sacrificePct: fp.motherProfile.sacrificeOrStruggleScore,
      bondStyle: fp.motherProfile.bondStyle,
      traits: fp.motherProfile.keyTraitTags,
    },
    fatherHiddenProfile: {
      warmthPct: fp.fatherProfile.warmthScore,
      strictnessPct: fp.fatherProfile.strictnessScore,
      strugglePct: fp.fatherProfile.sacrificeOrStruggleScore,
      bondStyle: fp.fatherProfile.bondStyle,
      traits: fp.fatherProfile.keyTraitTags,
    },
    childhoodHome: {
      stabilityPct: fp.homeEnvironment.childhoodStabilityScore,
      financialSwingPct: fp.homeEnvironment.financialSwingScore,
      warmthPct: fp.homeEnvironment.emotionalWarmthScore,
      unspokenPressurePct: fp.homeEnvironment.unspokenPressureScore,
      atmosphere: fp.homeEnvironment.atmosphereTag,
    },
    educationJourney: {
      learningStyle: fp.educationProfile.learningStyle,
      edge: fp.educationProfile.skillVsDegreeEdge,
      peakFocusAges: fp.educationProfile.peakFocusAges,
      distractionOrShiftAges: fp.educationProfile.distractionRiskAges,
    },
    pastSpotlightChapters: fp.spotlightPastWindows.map((w) => ({
      years: w.yearRangeLabel,
      age: w.ageRangeLabel,
      category: w.category,
      focus: w.domainFocus,
      favorability: w.favorabilityScore,
    })),
    presentState: fp.presentSnapshot,
    upcomingMilestones: fp.upcomingWindows.map((w) => ({
      period: `${formatMonthYear(w.startDate)} – ${formatMonthYear(w.endDate)}`,
      age: w.ageRangeLabel,
      category: w.category,
      focus: w.domainFocus,
      favorability: w.favorabilityScore,
    })),
    personalityEvolution: {
      pastTraits: fp.personalityEvolution.past.coreMarkers,
      presentTraits: fp.personalityEvolution.present.coreMarkers,
      futureTraits: fp.personalityEvolution.future.maturationMarkers,
    },
    concreteBehaviorSignals: fp.concreteBehaviorSignals,
  };
}
