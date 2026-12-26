import {
  BusinessSynastryResult,
  ChildBlueprintResult,
  JathagamChart,
  PlanetId,
} from '../types/astro';

function shadbalaOf(chart: JathagamChart, planet: PlanetId): number {
  return chart.shadbala.find((s) => s.planet === planet)?.scorePercent ?? 58;
}

function clamp(n: number, min = 30, max = 98): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function pickRoleForChart(chart: JathagamChart): { role: string; strengths: string[] } {
  const me = shadbalaOf(chart, 'Mercury');
  const ju = shadbalaOf(chart, 'Jupiter');
  const ma = shadbalaOf(chart, 'Mars');
  const sa = shadbalaOf(chart, 'Saturn');
  const su = shadbalaOf(chart, 'Sun');
  const ve = shadbalaOf(chart, 'Venus');

  const ranked = [
    { id: 'Sun', score: su, role: 'Visionary CEO & Brand Authority', trait: 'Executive decision-making & public leadership' },
    { id: 'Mercury', score: me, role: 'Strategy, Sales & Analytics Head', trait: 'Commercial negotiation, tech & growth systems' },
    { id: 'Jupiter', score: ju, role: 'Advisor, Finance & Partnerships Lead', trait: 'Long-term strategy, trust & capital wisdom' },
    { id: 'Mars', score: ma, role: 'Operations & Execution Driver', trait: 'Fast execution, resilience & scaling momentum' },
    { id: 'Saturn', score: sa, role: 'Systems, Compliance & COO', trait: 'Process discipline, risk control & endurance' },
    { id: 'Venus', score: ve, role: 'Product, Design & Client Experience', trait: 'Brand appeal, diplomacy & customer delight' },
  ].sort((a, b) => b.score - a.score);

  return {
    role: ranked[0].role,
    strengths: [ranked[0].trait, ranked[1].trait],
  };
}

export function calculateBusinessSynastry(
  partnerAName: string,
  partnerAChart: JathagamChart,
  partnerBName: string,
  partnerBChart: JathagamChart
): BusinessSynastryResult {
  // 7th house = partnership trust, 10th house = career execution, 11th house = revenue gains
  const a7Sav = partnerAChart.ashtakavarga.sarvaByHouse[6];
  const b7Sav = partnerBChart.ashtakavarga.sarvaByHouse[6];
  const a10Sav = partnerAChart.ashtakavarga.sarvaByHouse[9];
  const b10Sav = partnerBChart.ashtakavarga.sarvaByHouse[9];
  const a11Sav = partnerAChart.ashtakavarga.sarvaByHouse[10];
  const b11Sav = partnerBChart.ashtakavarga.sarvaByHouse[10];

  const seventhHouseScore = clamp(((a7Sav + b7Sav) / 2) * 2.85 + 2);
  const tenthHouseScore = clamp(((a10Sav + b10Sav) / 2) * 2.7 + (shadbalaOf(partnerAChart, 'Saturn') + shadbalaOf(partnerBChart, 'Saturn')) * 0.14);
  const eleventhHouseScore = clamp(((a11Sav + b11Sav) / 2) * 2.7 + (shadbalaOf(partnerAChart, 'Jupiter') + shadbalaOf(partnerBChart, 'Jupiter')) * 0.14);

  // Moon Rasi relationship for mutual mental harmony
  const rasiDist = ((partnerBChart.moonRasi.index - partnerAChart.moonRasi.index + 12) % 12) + 1;
  const rasiBonus = [1, 3, 5, 7, 9, 11].includes(rasiDist) ? 10 : [6, 8].includes(rasiDist) ? -10 : 2;

  const financialTrustScore = clamp(
    (shadbalaOf(partnerAChart, 'Jupiter') +
      shadbalaOf(partnerBChart, 'Jupiter') +
      shadbalaOf(partnerAChart, 'Mercury') +
      shadbalaOf(partnerBChart, 'Mercury')) /
      4 +
      10 +
      rasiBonus * 0.5
  );

  // Dasa Alignment check between Co-Founders
  const aMaha = partnerAChart.currentDasa.maha.lord;
  const bMaha = partnerBChart.currentDasa.maha.lord;
  const aBhukti = partnerAChart.currentDasa.bhukti.lord;
  const bBhukti = partnerBChart.currentDasa.bhukti.lord;
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon', 'Sun'];
  const hardLords: PlanetId[] = ['Rahu', 'Ketu', 'Saturn'];
  const aGood = benefics.includes(aMaha) ? 1 : hardLords.includes(aMaha) ? -0.5 : 0.25;
  const bGood = benefics.includes(bMaha) ? 1 : hardLords.includes(bMaha) ? -0.5 : 0.25;
  const naturalEnemies: Record<PlanetId, PlanetId[]> = {
    Sun: ['Saturn', 'Venus', 'Rahu'],
    Moon: ['Rahu', 'Ketu'],
    Mars: ['Mercury', 'Rahu'],
    Mercury: ['Moon'],
    Jupiter: ['Mercury', 'Venus'],
    Venus: ['Sun', 'Moon'],
    Saturn: ['Sun', 'Moon', 'Mars'],
    Rahu: ['Sun', 'Moon', 'Mars'],
    Ketu: ['Moon', 'Sun'],
  };
  const mutualClash = naturalEnemies[aMaha]?.includes(bMaha) || naturalEnemies[bMaha]?.includes(aMaha);
  const dasaScore = clamp(
    68 + (aGood + bGood) * 14 + (aMaha === bMaha ? 8 : 0) + (mutualClash ? -22 : 6)
  );
  const dasaStatus: BusinessSynastryResult['dasaAlignment']['status'] =
    dasaScore >= 72 ? 'Aligned' : dasaScore >= 52 ? 'Mixed' : 'Conflicting';
  const dasaNote = mutualClash
    ? `${aMaha} & ${bMaha} Mahadashas operate with differing tempos — lock decision rights in writing before scaling.`
    : dasaStatus === 'Aligned'
      ? `${aMaha}–${aBhukti} and ${bMaha}–${bBhukti} harmonize smoothly, supporting coordinated growth and trust.`
      : `One partner's active cycle carries caution — balance bold expansion with conservative cash reserves.`;

  const overallScore = clamp(
    seventhHouseScore * 0.22 +
      tenthHouseScore * 0.22 +
      eleventhHouseScore * 0.22 +
      financialTrustScore * 0.18 +
      dasaScore * 0.16 +
      rasiBonus * 0.35
  );

  const verdict: BusinessSynastryResult['verdict'] =
    overallScore >= 72 && dasaStatus !== 'Conflicting'
      ? 'GO'
      : overallScore >= 52
        ? 'CAUTION'
        : 'NO-GO';

  const verdictLabel =
    verdict === 'GO'
      ? 'GO — Strong Co-Founder Synergy'
      : verdict === 'CAUTION'
        ? 'CAUTION — Proceed With Clear Terms'
        : 'NO-GO — High Structural Friction';

  const verdictTamil =
    verdict === 'GO'
      ? 'சிறந்த வணிகக் கூட்டணி (தொடங்கலாம்)'
      : verdict === 'CAUTION'
        ? 'கவனமான ஒப்பந்தத்துடன் இணைக'
        : 'தற்போதைய கூட்டாண்மை தவிர்ப்பது நலம்';

  const roleA = pickRoleForChart(partnerAChart);
  const roleB = pickRoleForChart(partnerBChart);

  const synergyHighlights: string[] = [
    `Combined 11th house (Labha) SAV averages ${Math.round((a11Sav + b11Sav) / 2)} bindus — ${((a11Sav + b11Sav) / 2) >= 28 ? 'strong recurring revenue potential.' : 'steady growth requiring disciplined cost control.'}`,
    `Moon sign distance is ${rasiDist}/${12} — ${[1, 3, 5, 7, 9, 11].includes(rasiDist) ? 'natural strategic alignment and easier conflict recovery.' : 'diverse thinking styles that thrive with written decision rules.'}`,
    `Dasa alignment is ${dasaStatus} (${dasaScore}%) across ${aMaha} × ${bMaha} Mahadashas.`,
    `${partnerAName} anchors ${roleA.role.split(' ')[0]} strength while ${partnerBName} reinforces ${roleB.role.split(' ')[0]} balance.`,
  ];

  const watchOuts: string[] = [];
  if (a7Sav < 25 || b7Sav < 25) {
    watchOuts.push('7th house SAV dips below 25 for at least one partner — put equity vesting and exit terms in writing early.');
  }
  if (rasiDist === 6 || rasiDist === 8) {
    watchOuts.push('Shashtashtaka (6/8) Moon axis — separate operational domains so ego clashes never stall launches.');
  }
  if (mutualClash) {
    watchOuts.push(`Mahadasha clash (${aMaha} vs ${bMaha}) — use a neutral advisor or formal voting rule for major spends.`);
  }
  if (partnerAChart.currentDasa.maha.lord === 'Rahu' || partnerBChart.currentDasa.maha.lord === 'Rahu') {
    watchOuts.push('Active Rahu Mahadasha — double-check vendor contracts, ambitious projections, and cash-flow buffers.');
  }
  if (watchOuts.length === 0) {
    watchOuts.push('Hold monthly financial reviews around waxing Moon (Shukla Paksha) to keep expectations transparent.');
  }

  return {
    overallScore,
    verdict,
    verdictLabel,
    verdictTamil,
    seventhHouseScore,
    tenthHouseScore,
    eleventhHouseScore,
    financialTrustScore,
    dasaAlignment: {
      score: dasaScore,
      status: dasaStatus,
      note: dasaNote,
      partnerADasa: `${aMaha}–${aBhukti}`,
      partnerBDasa: `${bMaha}–${bBhukti}`,
    },
    roleSplit: {
      partnerAName,
      partnerARole: roleA.role,
      partnerAStrengths: roleA.strengths,
      partnerBName,
      partnerBRole: roleB.role,
      partnerBStrengths: roleB.strengths,
    },
    synergyHighlights,
    watchOuts,
    partnerAChart,
    partnerBChart,
  };
}

export function calculateChildBlueprint(childChart: JathagamChart): ChildBlueprintResult {
  const me = shadbalaOf(childChart, 'Mercury');
  const ju = shadbalaOf(childChart, 'Jupiter');
  const ve = shadbalaOf(childChart, 'Venus');
  const ma = shadbalaOf(childChart, 'Mars');
  const su = shadbalaOf(childChart, 'Sun');
  const mo = shadbalaOf(childChart, 'Moon');
  const sa = shadbalaOf(childChart, 'Saturn');

  const strengths = [
    { area: 'Analytical & STEM Intellect', score: clamp(me * 0.7 + sa * 0.3), planetNote: `Mercury (${me}%) + Saturn (${sa}%)` },
    { area: 'Wisdom, Law & Teaching', score: clamp(ju * 0.75 + su * 0.25), planetNote: `Jupiter (${ju}%) + Sun (${su}%)` },
    { area: 'Creative Arts & Design', score: clamp(ve * 0.7 + mo * 0.3), planetNote: `Venus (${ve}%) + Moon (${mo}%)` },
    { area: 'Sports, Action & Engineering', score: clamp(ma * 0.7 + su * 0.3), planetNote: `Mars (${ma}%) + Sun (${su}%)` },
    { area: 'Emotional & People Intelligence', score: clamp(mo * 0.6 + ju * 0.4), planetNote: `Moon (${mo}%) + Jupiter (${ju}%)` },
  ].sort((a, b) => b.score - a.score);

  const top = strengths[0].area;
  let archetype = 'The Curious Polymath';
  let archetypeTamil = 'பன்முகத் திறமையாளர்';
  let idealStudyStreams = ['Data Science & Computer Systems', 'Applied Economics', 'Research Sciences'];
  let careerThemes = ['Product Architecture', 'Technology Leadership', 'Quantitative Strategy'];

  if (top.includes('Wisdom')) {
    archetype = 'The Guiding Mentor';
    archetypeTamil = 'ஞான வழிகாட்டி';
    idealStudyStreams = ['Law & Public Policy', 'Medicine / Life Sciences', 'Finance & Economics'];
    careerThemes = ['Advisory & Consulting', 'Healthcare Leadership', 'Academia / Judiciary'];
  } else if (top.includes('Creative')) {
    archetype = 'The Visionary Creator';
    archetypeTamil = 'கலை & கற்பனை நாயகன்';
    idealStudyStreams = ['Architecture & UX Design', 'Media, Film & Communications', 'Literature & Fine Arts'];
    careerThemes = ['Creative Direction', 'Luxury Brand & Design', 'Storytelling & Entrepreneurship'];
  } else if (top.includes('Sports')) {
    archetype = 'The Bold Trailblazer';
    archetypeTamil = 'வீர & செயல் முன்னோடி';
    idealStudyStreams = ['Mechanical / Robotics Engineering', 'Sports Science & Athletics', 'Aerospace / Civil'];
    careerThemes = ['Engineering Innovation', 'Aviation / Defense', 'Competitive Sports & Ops'];
  } else if (top.includes('Emotional')) {
    archetype = 'The Empathetic Leader';
    archetypeTamil = 'மனிதாபிமானத் தலைவர்';
    idealStudyStreams = ['Psychology & Neuroscience', 'Hospitality & Global Management', 'Healthcare'];
    careerThemes = ['Counseling & Medicine', 'People Operations', 'Social Enterprise'];
  }

  // Health Attention Areas derived gently from Shadbala & 6th house
  const healthAttentionAreas: string[] = [];
  if (mo < 56) {
    healthAttentionAreas.push('Sleep rhythm, hydration & cold/sinus sensitivity — protect calm, screen-free evenings.');
  }
  if (su < 56) {
    healthAttentionAreas.push('Eye strain, Vitamin D & daily energy — encourage morning sunlight and outdoor play.');
  }
  if (ma < 56) {
    healthAttentionAreas.push('Stamina & minor sports scrapes — warm up gently and balance fiery foods with cooling fruit.');
  }
  if (me < 56) {
    healthAttentionAreas.push('Nervous tension & posture during study — schedule short movement breaks every 45 minutes.');
  }
  if (sa < 56) {
    healthAttentionAreas.push('Digestive regularity & bone nutrition — consistent meal timings and calcium-rich foods help.');
  }
  if (healthAttentionAreas.length === 0) {
    healthAttentionAreas.push('Strong baseline vitality — sustain it with regular sleep, balanced whole foods, and outdoor sports.');
  }

  const fifthHouse = childChart.houses[4];
  const overallPotentialScore = clamp((strengths[0].score + strengths[1].score) / 2);

  return {
    overallPotentialScore,
    archetype,
    archetypeTamil,
    naturalStrengths: strengths,
    idealStudyStreams,
    careerThemes,
    healthAttentionAreas,
    parentingGuidance: [
      `5th house (intellect & creativity) is ruled by ${fifthHouse.lord} placed in House ${fifthHouse.lordHouse} — encourage learning through hands-on projects rather than rote memorization.`,
      mo >= 60
        ? 'Strong Moon supports emotional resilience — open dinner-table talks build deep confidence.'
        : 'Gentle Moon benefits from calm bedtime routines, quiet reading, and reassurance during exam pressure.',
      ju >= 65
        ? 'Blessing of strong Jupiter — expose them early to mentors, reading, and ethical role models.'
        : 'Nurture curiosity gradually with small wins, clear schedules, and consistent praise for effort.',
    ],
    emotionalSupportNote: `With ${childChart.moonRasi.nakshatraName} Janma Nakshatra (${childChart.moonRasi.name.split(' ')[0]} Rasi), reward effort over perfection so their natural brilliance unfolds without anxiety.`,
    childChart,
  };
}
