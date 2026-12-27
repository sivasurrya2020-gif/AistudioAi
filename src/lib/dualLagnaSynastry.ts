import {
  Dignity,
  DualLagnaKattamSynastry,
  DualLagnaOverlayPlanet,
  IndividualMarriageCapacityAudit,
  JathagamChart,
  PlanetId,
} from '../types/astro';
import { RASIS } from './constants';

const NATURAL_FRIENDS: Record<PlanetId, PlanetId[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
  Rahu: ['Venus', 'Saturn', 'Mercury'],
  Ketu: ['Mars', 'Jupiter'],
};

const NATURAL_ENEMIES: Record<PlanetId, PlanetId[]> = {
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

const FIXED_SIGNS = new Set([1, 4, 7, 10]); // Taurus, Leo, Scorpio, Aquarius
const MOVABLE_SIGNS = new Set([0, 3, 6, 9]);

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
const round1 = (val: number) => Number(val.toFixed(1));

function getHouseDistance(fromRasi: number, toRasi: number): number {
  return ((toRasi - fromRasi + 12) % 12) + 1;
}

function getAxisCode(dist: number): string {
  if (dist === 1) return '1/1';
  const a = Math.min(dist, 14 - dist);
  const b = Math.max(dist, 14 - dist);
  return `${a}/${b}`;
}

function getRasiDignity(planet: PlanetId, rasiIndex: number): Dignity {
  if (PLANET_EXALT_RASI[planet] === rasiIndex) return 'Exalted';
  if ((PLANET_OWN_RASIS[planet] || []).includes(rasiIndex)) return 'Own';
  if (PLANET_DEBIL_RASI[planet] === rasiIndex) return 'Debilitated';
  const lord = RASIS[rasiIndex]?.lord;
  if (!lord) return 'Neutral';
  if (NATURAL_FRIENDS[planet]?.includes(lord)) return 'Friendly';
  if (NATURAL_ENEMIES[planet]?.includes(lord)) return 'Enemy';
  return 'Neutral';
}

function dignityToScore(d: Dignity): number {
  switch (d) {
    case 'Exalted':
      return 94;
    case 'Own':
      return 86;
    case 'Friendly':
      return 72;
    case 'Neutral':
      return 58;
    case 'Enemy':
      return 41;
    case 'Debilitated':
      return 25;
  }
}

function getNaturalPairRelation(a: PlanetId, b: PlanetId): number {
  if (a === b) return 1;
  const aF = NATURAL_FRIENDS[a]?.includes(b) ? 1 : NATURAL_ENEMIES[a]?.includes(b) ? -1 : 0;
  const bF = NATURAL_FRIENDS[b]?.includes(a) ? 1 : NATURAL_ENEMIES[b]?.includes(a) ? -1 : 0;
  return aF + bF; // -2 to +2
}

function formatNaturalRelation(score: number): DualLagnaKattamSynastry['naturalRelation'] {
  if (score >= 2) return 'Best Friends';
  if (score === 1) return 'Friends';
  if (score === 0) return 'Neutral';
  return 'Enemies';
}

function evaluateMutualPanchadha(
  aLord: PlanetId,
  aRasi: number,
  bLord: PlanetId,
  bRasi: number
): {
  naturalRelation: DualLagnaKattamSynastry['naturalRelation'];
  temporalRelation: DualLagnaKattamSynastry['temporalRelation'];
  mutualFriendship: DualLagnaKattamSynastry['mutualFriendship'];
  numericScore: number; // 0..100
} {
  const natScore = getNaturalPairRelation(aLord, bLord);
  const dist = getHouseDistance(aRasi, bRasi);
  // Classical temporal friendship: 2,3,4,10,11,12 from each other = friends
  const isTemporalFriend = [2, 3, 4, 10, 11, 12].includes(dist);
  const tempVal = isTemporalFriend ? 1 : -1;

  // Panchadha Maitri blend
  const combined = natScore + tempVal; // -3..+3
  let mutualFriendship: DualLagnaKattamSynastry['mutualFriendship'] = 'Neutral';
  let numericScore = 58;

  if (combined >= 2) {
    mutualFriendship = 'Best Friends';
    numericScore = 90;
  } else if (combined === 1) {
    mutualFriendship = 'Friends';
    numericScore = 76;
  } else if (combined === 0) {
    mutualFriendship = 'Neutral';
    numericScore = 58;
  } else {
    mutualFriendship = 'Enemies';
    numericScore = combined <= -2 ? 28 : 42;
  }

  return {
    naturalRelation: formatNaturalRelation(natScore),
    temporalRelation: isTemporalFriend ? 'Temporal Friend' : 'Temporal Enemy',
    mutualFriendship,
    numericScore,
  };
}

function scoreD1House(chart: JathagamChart, houseNum: number): number {
  const h = chart.houses.find((x) => x.houseNumber === houseNum);
  if (!h) return 55;
  const base = dignityToScore(h.lordDignity);
  const benOcc = h.occupants.filter((p) => ['Jupiter', 'Venus', 'Moon', 'Mercury'].includes(p)).length;
  const malOcc = h.occupants.filter((p) => ['Saturn', 'Mars', 'Rahu', 'Ketu'].includes(p)).length;
  const jupAsp = h.aspectedBy.includes('Jupiter') ? 9 : 0;
  const dusthanaPenalty =
    houseNum !== 8 && [6, 8, 12].includes(h.lordHouse) ? -10 : [1, 4, 5, 7, 9, 10, 11].includes(h.lordHouse) ? 6 : 0;
  return Math.round(clamp(base + dusthanaPenalty + jupAsp + benOcc * 6 - malOcc * 6, 18, 97));
}

function scoreD9House(chart: JathagamChart, houseNum: number): number {
  const d9 = chart.vargas?.D9;
  if (!d9) return 55;
  const targetRasi = (d9.lagnaRasiIndex + (houseNum - 1)) % 12;
  const lord = RASIS[targetRasi].lord;
  const lordRasi = d9.planetRasis[lord];
  const base = typeof lordRasi === 'number' ? dignityToScore(getRasiDignity(lord, lordRasi)) : 56;

  let occAdj = 0;
  for (const pid of Object.keys(d9.planetRasis) as PlanetId[]) {
    if (d9.planetRasis[pid] !== targetRasi) continue;
    if (pid === 'Jupiter' || pid === 'Venus') occAdj += 8;
    else if (pid === 'Moon' || pid === 'Mercury') occAdj += 4;
    else if (pid === 'Saturn' || pid === 'Rahu') occAdj -= 7;
    else if (pid === 'Mars' || pid === 'Ketu') occAdj -= 5;
  }
  const jupDiff = getHouseDistance(d9.planetRasis.Jupiter, targetRasi);
  const jupAsp = [5, 7, 9].includes(jupDiff) ? 8 : 0;
  return Math.round(clamp(base + occAdj + jupAsp, 18, 97));
}

function buildCapacityAudit(chart: JathagamChart): IndividualMarriageCapacityAudit {
  const housesMeta: Array<{ house: 1 | 2 | 4 | 5 | 7 | 8 | 12; label: string }> = [
    { house: 1, label: 'Self & Ego' },
    { house: 2, label: 'Speech & Family Money' },
    { house: 4, label: 'Peace at Home' },
    { house: 5, label: 'Affection & Joy' },
    { house: 7, label: 'Partnership Bond' },
    { house: 8, label: 'Longevity & Crisis' },
    { house: 12, label: 'Intimacy & Rest' },
  ];

  const auditedHouses = housesMeta.map((m) => ({
    house: m.house,
    label: m.label,
    d1Score: scoreD1House(chart, m.house),
    d9Score: scoreD9House(chart, m.house),
  }));

  const byHouse = Object.fromEntries(auditedHouses.map((h) => [h.house, h]));
  const lagnaLordP = chart.planets.find((p) => p.id === chart.lagna.lord)!;
  const mars = chart.planets.find((p) => p.id === 'Mars')!;
  const saturn = chart.planets.find((p) => p.id === 'Saturn')!;
  const d9 = chart.vargas?.D9;
  const d9LagnaLordRasi = d9 ? d9.planetRasis[chart.lagna.lord] : chart.lagna.navamsaRasiIndex;
  const d9LagnaLordDignity = getRasiDignity(chart.lagna.lord, d9LagnaLordRasi);

  const stubbornnessScore = Math.round(
    clamp(
      42 +
        (FIXED_SIGNS.has(chart.lagna.rasiIndex) ? 20 : MOVABLE_SIGNS.has(chart.lagna.rasiIndex) ? 8 : -4) +
        (FIXED_SIGNS.has(chart.moonRasi.index) ? 14 : 0) +
        ([1, 2, 7].includes(mars.house) ? 12 : 0) +
        ([1, 4, 7].includes(saturn.house) ? 8 : 0) -
        (byHouse[7].d9Score >= 72 ? 10 : 0),
      18,
      95
    )
  );

  const financialDisciplineScore = Math.round(
    clamp((byHouse[2].d1Score * 0.55 + byHouse[2].d9Score * 0.45 + (saturn.dignity === 'Exalted' || saturn.dignity === 'Own' ? 10 : 0)), 22, 96)
  );

  const loyaltyScore = Math.round(
    clamp((byHouse[4].d1Score * 0.25 + byHouse[5].d1Score * 0.2 + byHouse[7].d9Score * 0.35 + byHouse[8].d9Score * 0.2), 24, 96)
  );

  const longevityResilienceScore = Math.round(
    clamp((byHouse[8].d1Score * 0.52 + byHouse[8].d9Score * 0.48), 22, 96)
  );

  const closenessVsFreedom: IndividualMarriageCapacityAudit['closenessVsFreedom'] =
    [0, 4, 8, 10].includes(chart.lagna.rasiIndex) || [0, 2, 8, 10].includes(chart.moonRasi.index)
      ? [3, 1, 5, 7, 11].includes(chart.moonRasi.index)
        ? 'balanced'
        : 'independence_driven'
      : [3, 1, 7, 11].includes(chart.moonRasi.index)
        ? 'closeness_seeking'
        : 'balanced';

  const summaryTraits: string[] = [];
  if (closenessVsFreedom === 'independence_driven') summaryTraits.push('needs personal breathing room & autonomy');
  else if (closenessVsFreedom === 'closeness_seeking') summaryTraits.push('craves steady closeness & verbal reassurance');
  else summaryTraits.push('balances partnership closeness with personal space');

  if (stubbornnessScore >= 68) summaryTraits.push('holds firm opinions — dislikes being rushed or dictated to');
  else if (stubbornnessScore <= 42) summaryTraits.push('flexible and willing to meet halfway during conflict');

  if (financialDisciplineScore >= 70) summaryTraits.push('disciplined planner & protective saver with money');
  else if (financialDisciplineScore <= 46) summaryTraits.push('spontaneous spender — needs a shared monthly budget');

  if (loyaltyScore >= 72) summaryTraits.push('deeply committed once trust is earned');
  else if (loyaltyScore <= 48) summaryTraits.push('guarded emotionally until safety feels proven');

  return {
    lagnaSign: chart.lagna.rasiName.split(' ')[0],
    lagnaLord: chart.lagna.lord,
    lagnaLordD1Dignity: lagnaLordP.dignity,
    lagnaLordD9Rasi: RASIS[d9LagnaLordRasi]?.name.split(' ')[0] || '—',
    lagnaLordD9Score: dignityToScore(d9LagnaLordDignity),
    auditedHouses,
    closenessVsFreedom,
    stubbornnessScore,
    financialDisciplineScore,
    loyaltyScore,
    longevityResilienceScore,
    summaryTraits,
  };
}

function classifyOverlay(
  planet: PlanetId,
  targetHouse: number
): { theme: DualLagnaOverlayPlanet['theme']; note: string; weight: number } {
  const isBenefic = planet === 'Jupiter' || planet === 'Venus';
  const isHard = planet === 'Saturn' || planet === 'Rahu' || planet === 'Ketu' || planet === 'Mars';

  if (isBenefic) {
    if ([1, 2, 5, 7, 9, 10, 11].includes(targetHouse)) {
      return {
        theme: 'bhagya_rise',
        note: `lifts ${targetHouse === 9 || targetHouse === 11 ? 'fortune & growth' : targetHouse === 10 ? 'career rise' : targetHouse === 2 ? 'family prosperity' : targetHouse === 5 ? 'joy & children' : 'warmth & respect'}`,
        weight: planet === 'Jupiter' ? 4.8 : 3.9,
      };
    }
    if (targetHouse === 4) {
      return { theme: 'harmony_support', note: 'brings peace and comfort inside the home', weight: 3.4 };
    }
    if (targetHouse === 12) {
      return {
        theme: planet === 'Venus' ? 'harmony_support' : 'growth_drive',
        note: planet === 'Venus' ? 'deepens affection & private closeness' : 'supports quiet healing & foreign ties',
        weight: 2.0,
      };
    }
    return { theme: 'harmony_support', note: 'softens daily stress gently', weight: 1.5 };
  }

  // Lagna Lord of partner (if not Jupiter/Venus)
  if (!isHard) {
    if ([1, 2, 4, 5, 7, 9, 10, 11].includes(targetHouse)) {
      return { theme: 'growth_drive', note: 'naturally aligns goals and practical decisions', weight: 3.1 };
    }
    if ([6, 8, 12].includes(targetHouse)) {
      return { theme: 'karmic_lesson', note: 'creates occasional misunderstandings or extra effort', weight: -2.2 };
    }
  }

  // Hard planets (Saturn, Mars, Rahu, Ketu)
  if ([6, 8, 12].includes(targetHouse)) {
    return {
      theme: 'drain_friction',
      note:
        planet === 'Saturn'
          ? 'can feel emotionally heavy or slow during tough phases'
          : planet === 'Mars'
            ? 'triggers impatience, blunt tone, or sudden flares under pressure'
            : 'creates confusion, unspoken worries, or sudden detours',
      weight: targetHouse === 8 ? -4.2 : -3.2,
    };
  }
  if ([1, 4, 7].includes(targetHouse)) {
    return {
      theme: 'karmic_lesson',
      note:
        planet === 'Saturn'
          ? 'adds serious responsibility & high expectations at home'
          : planet === 'Mars'
            ? 'stirs strong spark mixed with quick ego clashes'
            : 'adds intense pull mixed with occasional mistrust or restlessness',
      weight: targetHouse === 7 ? -2.8 : -1.8,
    };
  }
  if (targetHouse === 2) {
    return {
      theme: 'drain_friction',
      note: 'sharpens tone during money or family disagreements',
      weight: -2.4,
    };
  }
  if (targetHouse === 10 || targetHouse === 11) {
    return {
      theme: 'growth_drive',
      note: 'pushes shared ambition and practical hustle after marriage',
      weight: planet === 'Saturn' || planet === 'Mars' ? 1.8 : 1.0,
    };
  }
  return { theme: 'karmic_lesson', note: 'demands patience and clear boundaries', weight: -0.8 };
}

function buildCrossKattam(
  sourceChart: JathagamChart,
  targetChart: JathagamChart,
  fromPartner: 'Bride' | 'Groom'
): { list: DualLagnaOverlayPlanet[]; rawSum: number; riseCount: number; drainCount: number } {
  const planetsToTrack: PlanetId[] = Array.from(
    new Set<PlanetId>([sourceChart.lagna.lord, 'Jupiter', 'Venus', 'Saturn', 'Mars', 'Rahu', 'Ketu'])
  );

  const list: DualLagnaOverlayPlanet[] = [];
  let rawSum = 0;
  let riseCount = 0;
  let drainCount = 0;

  for (const pid of planetsToTrack) {
    const p = sourceChart.planets.find((x) => x.id === pid);
    if (!p) continue;
    const targetHouse = getHouseDistance(targetChart.lagna.rasiIndex, p.rasiIndex);
    const cls = classifyOverlay(pid, targetHouse);
    rawSum += cls.weight;
    if (cls.theme === 'bhagya_rise' || cls.theme === 'harmony_support') riseCount += 1;
    if (cls.theme === 'drain_friction') drainCount += 1;
    list.push({
      planet: pid,
      fromPartner,
      targetHouse,
      theme: cls.theme,
      note: cls.note,
    });
  }

  return { list, rawSum, riseCount, drainCount };
}

/**
 * Pure deterministic Dual Lagna & Full 12-House Jathaga Kattam Inter-Chart Synastry.
 * Zero circular imports — depends only on astro types and sign constants.
 */
export function analyzeDualLagnaAndKattam(
  brideChart: JathagamChart,
  groomChart: JathagamChart
): DualLagnaKattamSynastry {
  const dist = getHouseDistance(brideChart.lagna.rasiIndex, groomChart.lagna.rasiIndex);
  const lagnaAxis = getAxisCode(dist);

  let lagnaAxisQuality: DualLagnaKattamSynastry['lagnaAxisQuality'] = 'Neutral';
  let axisScore = 60;
  let lagnaAxisNote = 'Balanced lifestyle pace with natural room to adapt.';

  if (dist === 7) {
    lagnaAxisQuality = 'Magnetic';
    axisScore = 88;
    lagnaAxisNote = 'Opposite-mirror pull — strong chemistry and complementary life strengths.';
  } else if (dist === 1) {
    lagnaAxisQuality = 'Harmonious';
    axisScore = 82;
    lagnaAxisNote = 'Same core wavelength — similar daily priorities, though both can get stubborn at once.';
  } else if (dist === 5 || dist === 9) {
    lagnaAxisQuality = 'Harmonious';
    axisScore = 92;
    lagnaAxisNote = 'Effortless value alignment — natural teamwork, respect, and long-term vision.';
  } else if (dist === 3 || dist === 11) {
    lagnaAxisQuality = 'Harmonious';
    axisScore = 79;
    lagnaAxisNote = 'Friendly everyday rapport that supports practical teamwork and shared goals.';
  } else if (dist === 4 || dist === 10) {
    lagnaAxisQuality = 'Neutral';
    axisScore = 62;
    lagnaAxisNote = 'Strong drive with noticeable career-vs-home priority differences requiring coordination.';
  } else if (dist === 2 || dist === 12) {
    lagnaAxisQuality = 'Friction';
    axisScore = 44;
    lagnaAxisNote = 'Different spending rhythms and comfort needs — small habits can quietly drain patience.';
  } else if (dist === 6 || dist === 8) {
    lagnaAxisQuality = 'Heavy Clash';
    axisScore = 30;
    lagnaAxisNote = 'Sharp lifestyle and reaction mismatch — daily perspectives frequently collide under stress.';
  }

  const bLordP = brideChart.planets.find((p) => p.id === brideChart.lagna.lord)!;
  const gLordP = groomChart.planets.find((p) => p.id === groomChart.lagna.lord)!;

  const panchadha = evaluateMutualPanchadha(
    brideChart.lagna.lord,
    bLordP.rasiIndex,
    groomChart.lagna.lord,
    gLordP.rasiIndex
  );

  const bD9 = brideChart.vargas?.D9;
  const gD9 = groomChart.vargas?.D9;
  const bLordD9Rasi = bD9 ? bD9.planetRasis[brideChart.lagna.lord] : brideChart.lagna.navamsaRasiIndex;
  const gLordD9Rasi = gD9 ? gD9.planetRasis[groomChart.lagna.lord] : groomChart.lagna.navamsaRasiIndex;
  const brideLordD9Dignity = getRasiDignity(brideChart.lagna.lord, bLordD9Rasi);
  const groomLordD9Dignity = getRasiDignity(groomChart.lagna.lord, gLordD9Rasi);

  const groomInBride = buildCrossKattam(groomChart, brideChart, 'Groom');
  const brideInGroom = buildCrossKattam(brideChart, groomChart, 'Bride');

  const combinedOverlayRaw = groomInBride.rawSum + brideInGroom.rawSum; // roughly -22 .. +28
  const netKattamOverlayScore = Math.round(clamp(55 + combinedOverlayRaw * 1.9, 14, 96));

  const brideCapacity = buildCapacityAudit(brideChart);
  const groomCapacity = buildCapacityAudit(groomChart);

  const freedomMismatch =
    brideCapacity.closenessVsFreedom !== groomCapacity.closenessVsFreedom &&
    brideCapacity.closenessVsFreedom !== 'balanced' &&
    groomCapacity.closenessVsFreedom !== 'balanced';
  const bothStubborn = brideCapacity.stubbornnessScore >= 68 && groomCapacity.stubbornnessScore >= 68;
  const moneyGap = Math.abs(brideCapacity.financialDisciplineScore - groomCapacity.financialDisciplineScore);

  const avgCapacity =
    (brideCapacity.loyaltyScore +
      groomCapacity.loyaltyScore +
      brideCapacity.longevityResilienceScore +
      groomCapacity.longevityResilienceScore +
      brideCapacity.financialDisciplineScore +
      groomCapacity.financialDisciplineScore) /
    6;
  const capacityHarmonyScore = Math.round(
    clamp(avgCapacity - (freedomMismatch ? 10 : 0) - (bothStubborn ? 7 : 0) - Math.max(0, (moneyGap - 18) * 0.4), 18, 95)
  );

  const lordStrengthAvg =
    (dignityToScore(bLordP.dignity) +
      dignityToScore(gLordP.dignity) +
      dignityToScore(brideLordD9Dignity) +
      dignityToScore(groomLordD9Dignity)) /
    4;

  const dualLagnaScore = Math.round(
    clamp(axisScore * 0.42 + panchadha.numericScore * 0.36 + lordStrengthAvg * 0.22, 16, 96)
  );

  // Integrated adjustment into the 60-point Katta Porutham weight (continuous, non-flat)
  const composite = dualLagnaScore * 0.42 + netKattamOverlayScore * 0.36 + capacityHarmonyScore * 0.22;
  const kattaAdjustmentPts = round1(clamp(((composite - 58) / 38) * 7.5, -7.5, 7.5));

  const dailyCollisionNote = bothStubborn
    ? 'Both stand firm when pushed — deciding who cools down first prevents silent stalemates.'
    : freedomMismatch
      ? 'One craves close reassurance while the other needs breathing room — mismatched expectations spark tension unless spoken calmly.'
      : moneyGap >= 24
        ? 'Noticeable contrast in spending vs saving style — shared monthly clarity prevents quiet resentment.'
        : lagnaAxisQuality === 'Heavy Clash'
          ? 'Daily tempo and instincts pull in opposite directions — even routine choices take extra patience.'
          : 'Everyday habits and pacing blend naturally once early routines settle.';

  const postMarriageShiftBride =
    groomInBride.riseCount >= groomInBride.drainCount + 2
      ? 'Bride gains noticeable luck boost, confidence, and career/family momentum after marriage.'
      : groomInBride.drainCount >= groomInBride.riseCount
        ? 'Bride absorbs extra emotional/responsibility pressure post-marriage — needs firm boundaries and calm support.'
        : 'Bride sees steady practical growth balanced with realistic household responsibilities.';

  const postMarriageShiftGroom =
    brideInGroom.riseCount >= brideInGroom.drainCount + 2
      ? 'Groom gains visible financial luck, emotional steadiness, and career backing after marriage.'
      : brideInGroom.drainCount >= brideInGroom.riseCount
        ? 'Groom faces heightened expectations, impatient spells, or career-home strain after marriage.'
        : 'Groom sees grounded long-term maturity alongside steady everyday duties.';

  return {
    lagnaAxis,
    lagnaAxisDistance: dist,
    lagnaAxisQuality,
    lagnaAxisNote,
    brideLagnaLord: brideChart.lagna.lord,
    groomLagnaLord: groomChart.lagna.lord,
    mutualFriendship: panchadha.mutualFriendship,
    naturalRelation: panchadha.naturalRelation,
    temporalRelation: panchadha.temporalRelation,
    brideToGroomInD1: dist,
    brideLordD1Dignity: bLordP.dignity,
    groomLordD1Dignity: gLordP.dignity,
    brideLordD9Dignity,
    groomLordD9Dignity,
    crossKattamGroomInBride: groomInBride.list,
    crossKattamBrideInGroom: brideInGroom.list,
    bhagyaRiseCount: groomInBride.riseCount + brideInGroom.riseCount,
    frictionDrainCount: groomInBride.drainCount + brideInGroom.drainCount,
    netKattamOverlayScore,
    dualLagnaScore,
    capacityHarmonyScore,
    kattaAdjustmentPts,
    brideCapacity,
    groomCapacity,
    dailyCollisionNote,
    postMarriageShiftBride,
    postMarriageShiftGroom,
  };
}
