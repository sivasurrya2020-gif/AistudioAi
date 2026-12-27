import { CompatibilityResult, JathagamChart, PlanetId } from '../types/astro';
import { NAKSHATRAS, RASIS } from './constants';

const SIGN_TEMPERAMENT: Record<number, { style: string; communication: string; emotionalNeed: string }> = {
  0: { style: 'direct, action-driven, impatient with hesitation', communication: 'blunt and fast', emotionalNeed: 'respect and independence' },
  1: { style: 'calm, steady, loyal, comfort-loving', communication: 'measured and practical', emotionalNeed: 'stability, warmth, and consistency' },
  2: { style: 'curious, witty, adaptable, mentally active', communication: 'playful and expressive', emotionalNeed: 'conversation and intellectual spark' },
  3: { style: 'deeply nurturing, protective, sensitive', communication: 'emotion-led and caring', emotionalNeed: 'reassurance and closeness' },
  4: { style: 'proud, generous, bold, leadership-minded', communication: 'confident and expressive', emotionalNeed: 'admiration and visible loyalty' },
  5: { style: 'detail-focused, analytical, thoughtful', communication: 'precise and problem-solving', emotionalNeed: 'order, honesty, and appreciation' },
  6: { style: 'balanced, diplomatic, aesthetic, peace-seeking', communication: 'polite and fair-minded', emotionalNeed: 'harmony, fairness, and partnership' },
  7: { style: 'intense, deeply loyal, private, determined', communication: 'guarded at first, fiercely honest once close', emotionalNeed: 'total trust and emotional depth' },
  8: { style: 'optimistic, freedom-loving, principled', communication: 'open and philosophical', emotionalNeed: 'growth, space, and shared vision' },
  9: { style: 'disciplined, ambitious, responsible, reserved', communication: 'concise and goal-oriented', emotionalNeed: 'reliability and long-term respect' },
  10: { style: 'independent, inventive, humane, future-minded', communication: 'logical and calm', emotionalNeed: 'mental freedom and mutual friendship' },
  11: { style: 'compassionate, intuitive, imaginative, gentle', communication: 'soft and empathetic', emotionalNeed: 'kindness, safety, and emotional understanding' },
};

function getAxisLabel(fromRasi: number, toRasi: number): string {
  const diff = ((toRasi - fromRasi + 12) % 12) + 1;
  if (diff === 1) return '1/1 (Same-sign reflection)';
  const pair: [number, number] = [Math.min(diff, 14 - diff), Math.max(diff, 14 - diff)];
  return `${pair[0]}/${pair[1]}`;
}

function getNext10YearTimeline(chart: JathagamChart): { period: string; lord: PlanetId; startYear: number; endYear: number }[] {
  const nowYear = new Date().getFullYear();
  const horizon = nowYear + 10;
  const rows: { period: string; lord: PlanetId; startYear: number; endYear: number }[] = [];

  for (const m of chart.dashas) {
    const ms = Number(m.startDate.slice(0, 4));
    const me = Number(m.endDate.slice(0, 4));
    if (me < nowYear || ms > horizon) continue;
    const subs = m.subPeriods || [];
    if (subs.length > 0) {
      for (const b of subs) {
        const bs = Number(b.startDate.slice(0, 4));
        const be = Number(b.endDate.slice(0, 4));
        if (be < nowYear || bs > horizon) continue;
        rows.push({
          period: `${m.lord}-${b.lord} (${b.startDate.slice(0, 7)} to ${b.endDate.slice(0, 7)})`,
          lord: b.lord,
          startYear: Math.max(nowYear, bs),
          endYear: Math.min(horizon, be),
        });
      }
    } else {
      rows.push({
        period: `${m.lord} (${m.startDate.slice(0, 7)} to ${m.endDate.slice(0, 7)})`,
        lord: m.lord,
        startYear: Math.max(nowYear, ms),
        endYear: Math.min(horizon, me),
      });
    }
  }
  return rows.slice(0, 8);
}

function getHouseSnap(chart: JathagamChart, num: number) {
  const h = chart.houses.find((x) => x.houseNumber === num);
  return h
    ? {
        sign: h.rasiName.split(' ')[0],
        lord: h.lord,
        lordHouse: h.lordHouse,
        lordDignity: h.lordDignity,
        occupants: h.occupants,
        aspectedBy: h.aspectedBy,
      }
    : null;
}

function getPlanetSnap(chart: JathagamChart, id: PlanetId) {
  const p = chart.planets.find((x) => x.id === id);
  return p
    ? {
        rasi: p.rasiName.split(' ')[0],
        degree: Number(p.degreeInRasi.toFixed(2)),
        house: p.house,
        dignity: p.dignity,
        navamsaRasi: p.navamsaRasiName.split(' ')[0],
        retrograde: p.isRetrograde,
      }
    : null;
}

/**
 * Builds a rich, chart-specific Couple Fingerprint JSON derived directly
 * from BOTH exact sidereal charts so Gemini generates a completely unique,
 * non-template 50-year Grandmaster analysis for every distinct pair.
 */
export function buildCoupleFingerprint(
  brideName: string,
  groomName: string,
  brideChart: JathagamChart,
  groomChart: JathagamChart,
  result: CompatibilityResult
): Record<string, unknown> {
  const bNak = NAKSHATRAS[brideChart.moonRasi.nakshatraIndex];
  const gNak = NAKSHATRAS[groomChart.moonRasi.nakshatraIndex];
  const bMoonTemp = SIGN_TEMPERAMENT[brideChart.moonRasi.index];
  const gMoonTemp = SIGN_TEMPERAMENT[groomChart.moonRasi.index];
  const bLagnaTemp = SIGN_TEMPERAMENT[brideChart.lagna.rasiIndex];
  const gLagnaTemp = SIGN_TEMPERAMENT[groomChart.lagna.rasiIndex];

  const moonAxis = getAxisLabel(brideChart.moonRasi.index, groomChart.moonRasi.index);
  const lagnaAxis = getAxisLabel(brideChart.lagna.rasiIndex, groomChart.lagna.rasiIndex);

  const passedPoruthams = result.poruthams.filter((p) => p.passed).map((p) => p.name);
  const failedPoruthams = result.poruthams.filter((p) => !p.passed).map((p) => p.name);

  const gb = result.granularBreakdown;

  const brideD10Career = brideChart.vargas?.D10?.planetRasis?.Saturn ?? 0;
  const groomD10Career = groomChart.vargas?.D10?.planetRasis?.Saturn ?? 0;

  return {
    couple: {
      brideName,
      groomName,
      finalVerdict: result.verdict,
      overallScorePct: result.overallScore,
      exactRawSum: gb.finalRawSum,
      severeDealbreakerReason: gb.severeDealbreakerReason,
    },
    exactSubScores: {
      kattaOutOf60: gb.kattaTotal,
      h7HarmonyOutOf15: gb.h7HarmonyPts,
      h8LongevityOutOf12: gb.h8LongevityPts,
      h2h12WealthAndIntimacyOutOf12: gb.h2h12Pts,
      doshaSamyamOutOf13: gb.doshaSamyamPts,
      dasaSyncOutOf8: gb.dasaSyncPts,
      poruthamOutOf25: gb.poruthamTotal,
      tharaOutOf15: gb.tharaTotal,
      tharaBrideToGroomOutOf7_5: gb.tharaBrideToGroomPts,
      tharaGroomToBrideOutOf7_5: gb.tharaGroomToBridePts,
      brideMaleficIndex: gb.brideMaleficIndex,
      groomMaleficIndex: gb.groomMaleficIndex,
      doshaDeltaPct: gb.doshaDeltaPct,
    },
    distinctChartProof: {
      bride: {
        lagnaSign: brideChart.lagna.rasiName.split(' ')[0],
        lagnaDegree: brideChart.lagna.dms,
        lagnaNavamsa: RASIS[brideChart.lagna.navamsaRasiIndex].name.split(' ')[0],
        moonSign: brideChart.moonRasi.name.split(' ')[0],
        moonDegree: brideChart.planets.find((p) => p.id === 'Moon')?.dms ?? '',
        nakshatra: `${bNak.name} Pada ${brideChart.moonRasi.pada}`,
        gana: bNak.gana,
        yoni: bNak.yoni,
        rajju: bNak.rajju,
      },
      groom: {
        lagnaSign: groomChart.lagna.rasiName.split(' ')[0],
        lagnaDegree: groomChart.lagna.dms,
        lagnaNavamsa: RASIS[groomChart.lagna.navamsaRasiIndex].name.split(' ')[0],
        moonSign: groomChart.moonRasi.name.split(' ')[0],
        moonDegree: groomChart.planets.find((p) => p.id === 'Moon')?.dms ?? '',
        nakshatra: `${gNak.name} Pada ${groomChart.moonRasi.pada}`,
        gana: gNak.gana,
        yoni: gNak.yoni,
        rajju: gNak.rajju,
      },
    },
    individualPsychology: {
      bride: {
        outerStyle: bLagnaTemp.style,
        innerEmotion: bMoonTemp.style,
        communicationStyle: bMoonTemp.communication,
        coreEmotionalNeed: bMoonTemp.emotionalNeed,
      },
      groom: {
        outerStyle: gLagnaTemp.style,
        innerEmotion: gMoonTemp.style,
        communicationStyle: gMoonTemp.communication,
        coreEmotionalNeed: gMoonTemp.emotionalNeed,
      },
      moonToMoonAxis: moonAxis,
      lagnaToLagnaAxis: lagnaAxis,
    },
    pillarSignals: {
      personalEmotional: {
        moonAxis,
        lagnaAxis,
        ganaPair: `${bNak.gana} vs ${gNak.gana}`,
        rasiyathipathiPassed: result.poruthams.find((p) => p.key === 'rasiyathipathi')?.passed ?? false,
        vedhaiPresent: !(result.poruthams.find((p) => p.key === 'vedhai')?.passed ?? true),
      },
      careerProfessional: {
        bride10th: getHouseSnap(brideChart, 10),
        groom10th: getHouseSnap(groomChart, 10),
        bride9th12thRelocation: { h9: getHouseSnap(brideChart, 9), h12: getHouseSnap(brideChart, 12) },
        groom9th12thRelocation: { h9: getHouseSnap(groomChart, 9), h12: getHouseSnap(groomChart, 12) },
        d10Contrast: `${RASIS[brideD10Career].name.split(' ')[0]} vs ${RASIS[groomD10Career].name.split(' ')[0]}`,
      },
      intimacyPhysical: {
        yoniPair: `${bNak.yoni} vs ${gNak.yoni}`,
        yoniPassed: result.poruthams.find((p) => p.key === 'yoni')?.passed ?? false,
        vasyaPassed: result.poruthams.find((p) => p.key === 'vasya')?.passed ?? false,
        brideVenus: getPlanetSnap(brideChart, 'Venus'),
        groomVenus: getPlanetSnap(groomChart, 'Venus'),
        brideMars: getPlanetSnap(brideChart, 'Mars'),
        groomMars: getPlanetSnap(groomChart, 'Mars'),
        bride12th: getHouseSnap(brideChart, 12),
        groom12th: getHouseSnap(groomChart, 12),
      },
      financeAndAssets: {
        bride2nd: getHouseSnap(brideChart, 2),
        groom2nd: getHouseSnap(groomChart, 2),
        bride11th: getHouseSnap(brideChart, 11),
        groom11th: getHouseSnap(groomChart, 11),
        bride4th: getHouseSnap(brideChart, 4),
        groom4th: getHouseSnap(groomChart, 4),
        brideJupiter: getPlanetSnap(brideChart, 'Jupiter'),
        groomJupiter: getPlanetSnap(groomChart, 'Jupiter'),
      },
      ayulLongevity: {
        bride8th: getHouseSnap(brideChart, 8),
        groom8th: getHouseSnap(groomChart, 8),
        rajjuPair: `${bNak.rajju} vs ${gNak.rajju}`,
        rajjuPassed: result.poruthams.find((p) => p.key === 'rajju')?.passed ?? false,
        doshaSamyamBalanced: result.kattaPorutham.sevvaaiMatch.balanced,
        doshaDeltaPct: gb.doshaDeltaPct,
        sevvaaiCancelledBride: result.hiddenMasterBreakdown.sevvaaiCancelledBride,
        sevvaaiCancelledGroom: result.hiddenMasterBreakdown.sevvaaiCancelledGroom,
      },
      babyParenthood: {
        bride5th: getHouseSnap(brideChart, 5),
        groom5th: getHouseSnap(groomChart, 5),
        mahendraPassed: result.poruthams.find((p) => p.key === 'mahendra')?.passed ?? false,
        streeDeerghaPassed: result.poruthams.find((p) => p.key === 'stree')?.passed ?? false,
        brideJupiterDignity: getPlanetSnap(brideChart, 'Jupiter')?.dignity,
        groomJupiterDignity: getPlanetSnap(groomChart, 'Jupiter')?.dignity,
      },
      familyInLaws: {
        bride2nd: getHouseSnap(brideChart, 2),
        groom2nd: getHouseSnap(groomChart, 2),
        bride4th: getHouseSnap(brideChart, 4),
        groom4th: getHouseSnap(groomChart, 4),
        d9BrideLag: RASIS[brideChart.lagna.navamsaRasiIndex].name.split(' ')[0],
        d9GroomLag: RASIS[groomChart.lagna.navamsaRasiIndex].name.split(' ')[0],
      },
      poruthamAudit: {
        passedCount: result.tenPoruthamCount,
        passedPoruthams,
        failedPoruthams,
        tharaBrideToGroom: `${result.tharaPalan.brideToGroom.taraName} (${result.tharaPalan.brideToGroom.quality}, ${gb.tharaBrideToGroomPts}/7.5)`,
        tharaGroomToBride: `${result.tharaPalan.groomToBride.taraName} (${result.tharaPalan.groomToBride.quality}, ${gb.tharaGroomToBridePts}/7.5)`,
      },
      next10YearDasaTimelines: {
        bride: getNext10YearTimeline(brideChart),
        groom: getNext10YearTimeline(groomChart),
        dasaSandhi: result.kattaPorutham.dasaSandhi,
      },
    },
    dualLagnaKattamSynastry: result.dualLagnaSynastry
      ? {
          lagnaAxis: result.dualLagnaSynastry.lagnaAxis,
          lagnaAxisQuality: result.dualLagnaSynastry.lagnaAxisQuality,
          lagnaAxisNote: result.dualLagnaSynastry.lagnaAxisNote,
          brideLagnaLord: result.dualLagnaSynastry.brideLagnaLord,
          groomLagnaLord: result.dualLagnaSynastry.groomLagnaLord,
          mutualFriendship: result.dualLagnaSynastry.mutualFriendship,
          naturalRelation: result.dualLagnaSynastry.naturalRelation,
          temporalRelation: result.dualLagnaSynastry.temporalRelation,
          dualLagnaScore: result.dualLagnaSynastry.dualLagnaScore,
          netKattamOverlayScore: result.dualLagnaSynastry.netKattamOverlayScore,
          capacityHarmonyScore: result.dualLagnaSynastry.capacityHarmonyScore,
          kattaAdjustmentPts: result.dualLagnaSynastry.kattaAdjustmentPts,
          bhagyaRiseCount: result.dualLagnaSynastry.bhagyaRiseCount,
          frictionDrainCount: result.dualLagnaSynastry.frictionDrainCount,
          dailyCollisionNote: result.dualLagnaSynastry.dailyCollisionNote,
          postMarriageShiftBride: result.dualLagnaSynastry.postMarriageShiftBride,
          postMarriageShiftGroom: result.dualLagnaSynastry.postMarriageShiftGroom,
          brideCapacityTraits: result.dualLagnaSynastry.brideCapacity.summaryTraits,
          groomCapacityTraits: result.dualLagnaSynastry.groomCapacity.summaryTraits,
          groomInBrideTopOverlays: result.dualLagnaSynastry.crossKattamGroomInBride.map(
            (o) => `${o.planet}->H${o.targetHouse} (${o.theme}: ${o.note})`
          ),
          brideInGroomTopOverlays: result.dualLagnaSynastry.crossKattamBrideInGroom.map(
            (o) => `${o.planet}->H${o.targetHouse} (${o.theme}: ${o.note})`
          ),
        }
      : undefined,
  };
}
