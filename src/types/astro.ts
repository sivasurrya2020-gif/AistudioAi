export type Language = 'ta' | 'en' | 'tanglish';
export type Gender = 'male' | 'female' | 'other';
export type AyanamsaSystem = 'lahiri' | 'vakkiyam';
export type ChartStyle = 'south' | 'north';
export type PlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

export type Dignity =
  | 'Exalted'
  | 'Own'
  | 'Friendly'
  | 'Neutral'
  | 'Enemy'
  | 'Debilitated';

export interface PlaceResult {
  id: string;
  name: string;
  displayName: string;
  country: string;
  adminArea?: string;
  lat: number;
  lng: number;
  timezone: string;
  utcOffsetMinutes: number;
  utcOffsetLabel: string;
}

export interface BirthProfile {
  id: string;
  name: string;
  gender: Gender;
  dob: string; // YYYY-MM-DD
  tob: string; // HH:mm (24h)
  timeUnknown: boolean;
  placeName: string;
  lat: number;
  lng: number;
  timezone: string;
  utcOffsetMinutes: number;
  utcOffsetLabel: string;
  language: Language;
  ayanamsa: AyanamsaSystem;
  createdAt: string;
}

export interface PlanetPosition {
  id: PlanetId;
  sanskritName: string;
  tamilName: string;
  shortCode: string;
  tamilShort: string;
  tropicalLongitude: number;
  siderealLongitude: number;
  rasiIndex: number; // 0 = Mesham ... 11 = Meenam
  rasiName: string;
  rasiTamil: string;
  degreeInRasi: number;
  dms: string;
  nakshatraIndex: number; // 0..26
  nakshatraName: string;
  nakshatraTamil: string;
  pada: number; // 1..4
  navamsaRasiIndex: number;
  navamsaRasiName: string;
  navamsaRasiTamil: string;
  house: number; // 1..12 from Lagna
  isRetrograde: boolean;
  isCombust: boolean;
  dignity: Dignity;
  dignityTamil: string;
  aspectsHouses: number[]; // House numbers (1..12) aspected
  aspectsRasis: number[]; // Rasi indices (0..11) aspected
  speedDegPerDay: number;
  lordOfHouses: number[];
}

export interface HouseInfo {
  houseNumber: number; // 1..12
  sanskritName: string;
  tamilName: string;
  signification: string;
  rasiIndex: number;
  rasiName: string;
  rasiTamil: string;
  lord: PlanetId;
  lordHouse: number;
  lordDignity: Dignity;
  occupants: PlanetId[];
  aspectedBy: PlanetId[];
}

export interface DasaPeriod {
  lord: PlanetId;
  tamilLord: string;
  startDate: string; // ISO YYYY-MM-DD
  endDate: string;
  durationYears: number;
  isCurrent: boolean;
  subPeriods?: DasaPeriod[]; // Bhuktis or Antaras
}

export interface TransitPosition {
  id: PlanetId;
  sanskritName: string;
  tamilName: string;
  siderealLongitude: number;
  rasiIndex: number;
  rasiName: string;
  rasiTamil: string;
  dms: string;
  nakshatraName: string;
  nakshatraTamil: string;
  pada: number;
  houseFromMoon: number;
  houseFromLagna: number;
  isRetrograde: boolean;
  status: 'Favorable' | 'Neutral' | 'Challenging';
  tamilLabel: string;
  summary: string;
}

export type VargaType = 'D1' | 'D9' | 'D10' | 'D4' | 'D7' | 'D2';

export interface VargaChartData {
  type: VargaType;
  label: string;
  tamilLabel: string;
  focus: string;
  lagnaRasiIndex: number;
  planetRasis: Record<PlanetId, number>;
}

export interface AshtakavargaData {
  /** Bindus by Rasi index (0=Mesham..11=Meenam) */
  sarvaByRasi: number[];
  /** Bindus by House number (1..12 from Lagna) */
  sarvaByHouse: number[];
  totalBindus: number;
  bhinnaByPlanet: Partial<Record<PlanetId, number[]>>;
}

export interface ShadbalaEntry {
  planet: PlanetId;
  tamilName: string;
  scorePercent: number; // 0..100 normalized
  rupas: number; // classical Shadbala rupas estimate (e.g., 4.2 - 9.1)
  tier: 'Very Strong' | 'Strong' | 'Moderate' | 'Weak';
  sthana: number;
  dig: number;
  kala: number;
  cheshta: number;
  naisargika: number;
  drik: number;
}

export interface YogaScanItem {
  id: string;
  name: string;
  tamilName: string;
  type: 'Yoga' | 'Dosha';
  status: 'Active' | 'Latent' | 'Cancelled';
  strengthPct: number;
  activationPeriods: string[];
  detail: string;
}

export interface DailyPanchangam {
  dateLabel: string;
  weekday: string;
  weekdayTamil: string;
  tithiName: string;
  paksha: string;
  currentMoonRasiIndex: number;
  currentMoonRasiName: string;
  currentMoonRasiTamil: string;
  currentMoonNakName: string;
  currentMoonNakTamil: string;
  tarabalam: {
    taraNumber: number; // 1..9
    name: string;
    tamilName: string;
    quality: 'Favorable' | 'Neutral' | 'Caution';
    note: string;
  };
  chandrashtama: {
    isActive: boolean;
    rasiName: string;
    rasiTamil: string;
    endTimeLabel?: string;
    hoursRemaining?: number;
    note: string;
  };
  gowriPanchangam: {
    currentName: string;
    tamilName: string;
    quality: 'Auspicious' | 'Neutral' | 'Inauspicious';
    windowLabel: string;
  };
  rahuKalam: string;
  yamagandam: string;
  kuligai: string;
  bestSubhaHora: {
    planet: PlanetId;
    tamilPlanet: string;
    windowLabel: string;
    purpose: string;
  };
}

export interface JamakkolData {
  timestampIso: string;
  placeName: string;
  questionTimeLabel: string;
  prashnaLagna: {
    rasiIndex: number;
    rasiName: string;
    rasiTamil: string;
    dms: string;
    nakshatraName: string;
  };
  udayam: {
    rasiIndex: number;
    rasiName: string;
    rasiTamil: string;
    degreeInRasi: string;
  };
  aaroodam: {
    rasiIndex: number;
    rasiName: string;
    rasiTamil: string;
  };
  kavippu: {
    rasiIndex: number;
    rasiName: string;
    rasiTamil: string;
    meaning: string;
  };
  jamakkolHouseMap: {
    udayamHouseFromLagna: number;
    aaroodamFromUdayam: number;
    kavippuBlocksUdayam: boolean;
    kavippuBlocksAaroodam: boolean;
  };
  livePlanets: {
    id: PlanetId;
    sanskritName: string;
    tamilName: string;
    rasiIndex: number;
    rasiName: string;
    rasiTamil: string;
    dms: string;
  }[];
  preliminaryBias: 'Yes' | 'Delayed' | 'No';
  biasReason: string;
}

export interface PrashnaVerdict {
  verdict: 'YES' | 'DELAYED' | 'NO';
  verdictTamil: string;
  confidencePct: number;
  timeframe: string;
  headline: string;
  reasoning: string;
  jamakkolFactors: string[];
  pariharam: string;
}

export interface PastVerificationItem {
  period: string;
  yearRange: string;
  lifeArea: string;
  dasaContext: string;
  predictedEvent: string;
  astrologicalReason: string;
}

export interface PastVerificationReport {
  headline: string;
  events: PastVerificationItem[];
  rectificationHint: string;
  generatedAt: string;
}

export interface JathagamChart {
  profileId: string;
  calculatedAtUtc: string;
  ayanamsaName: string;
  ayanamsaDegrees: number;
  vakkiyamNote?: string;
  isPrashnaFallback: boolean;
  lagna: {
    siderealLongitude: number;
    rasiIndex: number;
    rasiName: string;
    rasiTamil: string;
    degreeInRasi: number;
    dms: string;
    nakshatraName: string;
    nakshatraTamil: string;
    pada: number;
    navamsaRasiIndex: number;
    navamsaRasiName: string;
    navamsaRasiTamil: string;
    lord: PlanetId;
  };
  moonRasi: {
    index: number;
    name: string;
    tamil: string;
    nakshatraIndex: number;
    nakshatraName: string;
    nakshatraTamil: string;
    pada: number;
  };
  sunRasi: {
    index: number;
    name: string;
    tamil: string;
  };
  planets: PlanetPosition[];
  houses: HouseInfo[];
  dashas: DasaPeriod[];
  currentDasa: {
    maha: DasaPeriod;
    bhukti: DasaPeriod;
    antara: DasaPeriod;
  };
  gochara: TransitPosition[];
  keyYogas: { name: string; tamilName: string; type: 'Yoga' | 'Dosha'; detail: string }[];
  yogaScan: YogaScanItem[];
  ashtakavarga: AshtakavargaData;
  shadbala: ShadbalaEntry[];
  vargas: Record<VargaType, VargaChartData>;
  manglikStatus: {
    hasSevvaaiDosham: boolean;
    severity: 'None' | 'Mild' | 'Moderate' | 'High';
    isCancelled: boolean;
    reasons: string[];
    marsHouseFromLagna: number;
    marsHouseFromMoon: number;
    marsHouseFromVenus: number;
  };
  papasamyamScore: number;
  sarpaDosham: {
    hasDosham: boolean;
    detail: string;
  };
}

export interface PoruthamItem {
  key: string;
  name: string;
  tamilName: string;
  score: number; // 0..10 (normalized) or exact point
  maxScore: number;
  status: 'Uttamam' | 'Madhyamam' | 'Porutham Illai';
  passed: boolean;
  isCritical?: boolean;
  detail: string;
  rajjuType?: string;
}

export interface TharaPalanDirection {
  direction: 'Bride to Groom' | 'Groom to Bride';
  fromStar: string;
  fromStarTamil: string;
  toStar: string;
  toStarTamil: string;
  count: number;
  taraNumber: number; // 1..9
  taraName:
    | 'Janma'
    | 'Sampat'
    | 'Vipat'
    | 'Kshema'
    | 'Pratyak'
    | 'Sadhana'
    | 'Naidhana'
    | 'Mitra'
    | 'Parama Mitra';
  taraTamil: string;
  meaningEn: string;
  quality: 'Favorable' | 'Not Compatible';
  plainNote: string;
}

export interface TharaPalanResult {
  brideToGroom: TharaPalanDirection;
  groomToBride: TharaPalanDirection;
  overallStatus: 'Strong' | 'Not Compatible';
  scorePct: number;
  summary: string;
  plainLifeOutlook: {
    emotionalPeace: string;
    financialGrowth: string;
    familyHarmony: string;
    trustAndBond: string;
    keyFinding: string;
  };
}

export interface MarriagePillarItem {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  score: number;
  rating: 'Strong' | 'Balanced' | 'Caution';
  positive: string;
  negative: string;
  insight: string;
}

export interface D1D9HarmonySummary {
  d1Score: number;
  d9Score: number;
  overallHarmony: number;
  label: string;
  d1Summary: string;
  d9Summary: string;
  weddingWindow: string;
}

export interface GranularScoreBreakdown {
  kattaTotal: number; // 0..60
  h7HarmonyPts: number; // 0..15
  h8LongevityPts: number; // 0..12
  h2h12Pts: number; // 0..12
  doshaSamyamPts: number; // 0..13
  dasaSyncPts: number; // 0..8
  poruthamTotal: number; // 0..25
  poruthamWeights: {
    key: string;
    name: string;
    earned: number;
    max: number;
    passed: boolean;
    note: string;
  }[];
  tharaTotal: number; // 0..15
  tharaBrideToGroomPts: number; // 0..7.5
  tharaGroomToBridePts: number; // 0..7.5
  brideMaleficIndex: number;
  groomMaleficIndex: number;
  doshaDeltaPct: number;
  finalRawSum: number;
  severeDealbreakerReason: string | null;
}

export interface DualLagnaOverlayPlanet {
  planet: PlanetId;
  fromPartner: 'Bride' | 'Groom';
  targetHouse: number; // 1..12 in partner's Lagna chart
  theme: 'bhagya_rise' | 'harmony_support' | 'growth_drive' | 'karmic_lesson' | 'drain_friction';
  note: string;
}

export interface IndividualMarriageCapacityAudit {
  lagnaSign: string;
  lagnaLord: PlanetId;
  lagnaLordD1Dignity: Dignity;
  lagnaLordD9Rasi: string;
  lagnaLordD9Score: number;
  auditedHouses: {
    house: 1 | 2 | 4 | 5 | 7 | 8 | 12;
    label: string;
    d1Score: number;
    d9Score: number;
  }[];
  closenessVsFreedom: 'closeness_seeking' | 'balanced' | 'independence_driven';
  stubbornnessScore: number; // 0..100
  financialDisciplineScore: number; // 0..100
  loyaltyScore: number; // 0..100
  longevityResilienceScore: number; // 0..100
  summaryTraits: string[];
}

export interface DualLagnaKattamSynastry {
  lagnaAxis: string; // e.g. '1/7', '5/9', '6/8', '2/12'
  lagnaAxisDistance: number; // 1..12 from bride Lagna to groom Lagna
  lagnaAxisQuality: 'Magnetic' | 'Harmonious' | 'Neutral' | 'Friction' | 'Heavy Clash';
  lagnaAxisNote: string;
  brideLagnaLord: PlanetId;
  groomLagnaLord: PlanetId;
  mutualFriendship: 'Best Friends' | 'Friends' | 'Neutral' | 'Enemies';
  naturalRelation: 'Best Friends' | 'Friends' | 'Neutral' | 'Enemies';
  temporalRelation: 'Temporal Friend' | 'Temporal Enemy';
  brideToGroomInD1: number; // house distance
  brideLordD1Dignity: Dignity;
  groomLordD1Dignity: Dignity;
  brideLordD9Dignity: Dignity;
  groomLordD9Dignity: Dignity;
  crossKattamGroomInBride: DualLagnaOverlayPlanet[];
  crossKattamBrideInGroom: DualLagnaOverlayPlanet[];
  bhagyaRiseCount: number;
  frictionDrainCount: number;
  netKattamOverlayScore: number; // 0..100
  dualLagnaScore: number; // 0..100
  capacityHarmonyScore: number; // 0..100
  kattaAdjustmentPts: number; // -7.5..+7.5 integrated into 60-pt Katta weight
  brideCapacity: IndividualMarriageCapacityAudit;
  groomCapacity: IndividualMarriageCapacityAudit;
  dailyCollisionNote: string;
  postMarriageShiftBride: string;
  postMarriageShiftGroom: string;
}

export interface CompatibilityResult {
  overallScore: number; // 0..100
  verdict: 'YES' | 'NO';
  verdictLabel: string;
  verdictTamil: string;
  lifetimeCheck: {
    isLongLasting: boolean;
    label: string;
    labelTamil: string;
    detail: string;
  };
  evolutionTimeline: {
    year2: string;
    year5: string;
    year10Plus: string;
  };
  d1d9Harmony: D1D9HarmonySummary;
  aToZReport: MarriagePillarItem[];
  granularBreakdown: GranularScoreBreakdown;
  dualLagnaSynastry?: DualLagnaKattamSynastry;
  coupleFingerprint?: Record<string, unknown>;
  realLifePositives: string[];
  realLifeNegatives: string[];
  realLifeReasons: string[];
  finalTakeaway: string;
  hiddenMasterBreakdown: {
    kattaScore: number; // 60% weight
    poruthamScorePct: number; // 25% weight
    tharaScorePct: number; // 15% weight
    doshaBalancePctDiff: number;
    sevvaaiCancelledBride: boolean;
    sevvaaiCancelledGroom: boolean;
  };
  tenPoruthamScore: number;
  tenPoruthamCount: number;
  poruthams: PoruthamItem[];
  tharaPalan: TharaPalanResult;
  kattaPorutham: {
    sevvaaiMatch: {
      brideHas: boolean;
      groomHas: boolean;
      brideSeverity: string;
      groomSeverity: string;
      balanced: boolean;
      note: string;
    };
    sarpaDosham: {
      brideHas: boolean;
      groomHas: boolean;
      balanced: boolean;
      note: string;
    };
    papasamyam: {
      brideScore: number;
      groomScore: number;
      diff: number;
      balanced: boolean;
      note: string;
    };
    dasaSandhi: {
      hasOverlap: boolean;
      riskLevel: 'Low' | 'Moderate' | 'High';
      note: string;
    };
    houseCheck: {
      house: string;
      brideStatus: string;
      groomStatus: string;
      aligned: boolean;
    }[];
    d9VenusJupiter: {
      brideScore: number;
      groomScore: number;
      summary: string;
    };
  };
  redFlags: string[];
  strengths: string[];
  brideChart: JathagamChart;
  groomChart: JathagamChart;
}

export interface MarriageCallContext {
  brideName: string;
  groomName: string;
  verdict: 'YES' | 'NO';
  verdictLabel: string;
  verdictTamil: string;
  overallScore: number;
  lifetimeCheck: CompatibilityResult['lifetimeCheck'];
  evolutionTimeline: CompatibilityResult['evolutionTimeline'];
  d1d9Harmony: D1D9HarmonySummary;
  aToZReport: MarriagePillarItem[];
  realLifePositives: string[];
  realLifeNegatives: string[];
  realLifeReasons: string[];
  finalTakeaway: string;
  coupleFingerprint?: Record<string, unknown>;
  hiddenAuditSummary: {
    kattaScorePct: number;
    tenPoruthamCount: number;
    tharaBrideToGroom: string;
    tharaGroomToBride: string;
    doshaBalanceNote: string;
    dasaSandhiRisk: string;
  };
  brideChartSummary: Record<string, unknown>;
  groomChartSummary: Record<string, unknown>;
}

export interface LifePillarPrediction {
  id: string;
  pillar: string;
  tamilPillar: string;
  rating: 'Strong' | 'Balanced' | 'Caution';
  timeline: string;
  positiveOutcomes: string[];
  negativeChallenges: string[];
  problemCauseSolution: {
    problem: string;
    rootCause: string;
    pariharam: string;
    actionableAdvice: string;
  };
}

export interface MultiDimensionalReport {
  headline: string;
  overallOutlook: string;
  fiveDimensionSummary: {
    navagrahaStrength: string;
    bhavaDeepDive: string;
    paarvaiPalan: string;
    dasaBhuktiPalan: string;
    gocharaPalan: string;
  };
  activeTimelineHighlights: {
    period: string;
    nature: 'Positive' | 'Mixed' | 'Warning';
    summary: string;
  }[];
  pillars: LifePillarPrediction[];
  generatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export type AppTab =
  | 'jathagam'
  | 'predictions'
  | 'dasa'
  | 'prashna'
  | 'marriage'
  | 'manifestation'
  | 'scanner'
  | 'muhurtham'
  | 'chat'
  | 'voice';

// Phase 3: Multimodal Vision Lab
export interface DigitizedChartResult {
  detectedChartStyle: 'South Indian' | 'North Indian' | 'Unclear';
  lagnaRasiIndex: number; // 0..11, or -1 if uncertain
  lagnaConfidence: 'High' | 'Medium' | 'Low';
  planetPlacements: {
    planet: PlanetId;
    rasiIndex: number; // 0..11
    rawLabel: string;
    isRetrograde?: boolean;
  }[];
  summary: string;
  keyObservations: string[];
  dasaNote: string;
  remedies: string[];
  warnings?: string[];
}

export interface PalmAnalysisResult {
  dominantHandDetected: string;
  palmShape: string;
  majorLines: {
    name: 'Life Line' | 'Head Line' | 'Heart Line' | 'Fate Line';
    strength: 'Strong' | 'Balanced' | 'Delicate';
    reading: string;
    chartCorrelation: string;
  }[];
  mounts: {
    mount: string;
    prominence: 'Elevated' | 'Balanced' | 'Flat';
    linkedPlanet: PlanetId;
    insight: string;
  }[];
  dualConfirmationScore: number;
  headline: string;
  dualConfirmationSummary: string;
  timingInsights: string[];
  guidance: string[];
}

export interface VastuAnalysisResult {
  facingDirection: 'North' | 'South' | 'East' | 'West';
  overallAlignmentScore: number;
  headline: string;
  roomSummary: string;
  zoneFindings: {
    zone: string;
    linkedPlanet: PlanetId;
    status: 'Aligned' | 'Neutral' | 'Needs Correction';
    observation: string;
    remedy: string;
  }[];
  zeroDemolitionRemedies: string[];
  colorAndElementTips: string[];
  weakPlanetSupport: string;
}

// Phase 3: Personal Subha Muhurtham Finder
export type MuhurthamEventType =
  | 'business'
  | 'property'
  | 'job'
  | 'marriage'
  | 'travel';

export interface MuhurthamWindow {
  rank: number;
  isoDate: string;
  displayDate: string;
  weekday: string;
  weekdayTamil: string;
  timeWindow: string;
  score: number; // 0..100
  tithi: string;
  paksha: string;
  nakshatra: string;
  nakshatraTamil: string;
  yoga: string;
  karana: string;
  tarabalamName: string;
  tarabalamTamil: string;
  chandrabalamHouse: number;
  avoidedRahuKalam: string;
  avoidedYamagandam: string;
  highlightReason: string;
}

// Phase 3: Multi-Relationship Synastry
export interface BusinessSynastryResult {
  overallScore: number;
  verdict: 'GO' | 'CAUTION' | 'NO-GO';
  verdictLabel: string;
  verdictTamil: string;
  seventhHouseScore: number;
  tenthHouseScore: number;
  eleventhHouseScore: number;
  financialTrustScore: number;
  dasaAlignment: {
    score: number;
    status: 'Aligned' | 'Mixed' | 'Conflicting';
    note: string;
    partnerADasa: string;
    partnerBDasa: string;
  };
  roleSplit: {
    partnerAName: string;
    partnerARole: string;
    partnerAStrengths: string[];
    partnerBName: string;
    partnerBRole: string;
    partnerBStrengths: string[];
  };
  synergyHighlights: string[];
  watchOuts: string[];
  partnerAChart: JathagamChart;
  partnerBChart: JathagamChart;
}

export interface ChildBlueprintResult {
  overallPotentialScore: number;
  archetype: string;
  archetypeTamil: string;
  naturalStrengths: { area: string; score: number; planetNote: string }[];
  idealStudyStreams: string[];
  careerThemes: string[];
  healthAttentionAreas: string[];
  parentingGuidance: string[];
  emotionalSupportNote: string;
  childChart: JathagamChart;
}

// Personal Life Biography: Past, Present, Future & Personality Evolution
export type LifeWindowCategory = 'trauma' | 'failure' | 'success' | 'turning_point' | 'mixed';

export interface LifeTimelineEntry {
  id: string;
  mahaLord: PlanetId;
  bhuktiLord: PlanetId;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
  ageRangeLabel: string;
  yearRangeLabel: string;
  category: LifeWindowCategory;
  intensityScore: number; // 0..100 (higher = stronger impact)
  favorabilityScore: number; // -100..+100
  domainFocus: string;
  internalReason: string;
  isCurrent: boolean;
}

export interface ParentHiddenProfile {
  houseNumber: 4 | 9;
  houseRasi: string;
  houseLord: PlanetId;
  houseLordHouse: number;
  houseLordDignity: Dignity;
  houseOccupants: PlanetId[];
  houseAspectedBy: PlanetId[];
  savBindus: number;
  karaka: 'Moon' | 'Sun';
  karakaHouse: number;
  karakaRasi: string;
  karakaDignity: Dignity;
  karakaShadbalaPct: number;
  karakaAfflictedBy: PlanetId[];
  karakaSupportedBy: PlanetId[];
  warmthScore: number; // 0..100
  strictnessScore: number; // 0..100
  sacrificeOrStruggleScore: number; // 0..100
  bondStyle: 'close_nurturing' | 'warm_but_protective' | 'strict_respectful' | 'complex_distant' | 'proud_demanding';
  keyTraitTags: string[];
}

export interface HomeEnvironmentProfile {
  h2Lord: PlanetId;
  h2Dignity: Dignity;
  h2SavBindus: number;
  h4SavBindus: number;
  childhoodStabilityScore: number; // 0..100
  financialSwingScore: number; // 0..100 (higher = bigger ups & downs)
  emotionalWarmthScore: number; // 0..100
  unspokenPressureScore: number; // 0..100
  atmosphereTag: string;
}

export interface EducationHiddenProfile {
  h4Status: string;
  h5Status: string;
  h9Status: string;
  mercuryDignity: Dignity;
  mercuryHouse: number;
  mercuryShadbalaPct: number;
  jupiterDignity: Dignity;
  jupiterHouse: number;
  jupiterShadbalaPct: number;
  learningStyle: 'practical_street_smart' | 'deep_academic' | 'hybrid_versatile';
  skillVsDegreeEdge: 'self_learned_skill' | 'formal_degree' | 'balanced_both';
  studyYearsAge12To23: {
    ageRangeLabel: string;
    yearRangeLabel: string;
    mahaLord: PlanetId;
    bhuktiLord: PlanetId;
    focusLevel: 'high_focus' | 'steady' | 'distracted' | 'break_or_shift';
    internalNote: string;
  }[];
  distractionRiskAges: string[];
  peakFocusAges: string[];
}

export interface PersonalityEvolutionHidden {
  past: {
    moonRasi: string;
    moonNakshatra: string;
    moonHouse: number;
    moonDignity: Dignity;
    earlyDashas: string[];
    coreMarkers: string[];
  };
  present: {
    lagnaRasi: string;
    lagnaLord: PlanetId;
    lagnaLordHouse: number;
    lagnaLordDignity: Dignity;
    activeMaha: PlanetId;
    activeBhukti: PlanetId;
    activeAntara: PlanetId;
    transitPressureCount: number;
    transitSupportCount: number;
    coreMarkers: string[];
  };
  future: {
    upcomingMahas: string[];
    d9LagnaRasi: string;
    d9MoonRasi: string;
    d9SunRasi: string;
    d9JupiterRasi: string;
    d9SaturnRasi: string;
    d9VenusRasi: string;
    d9LagnaLord: PlanetId;
    maturationMarkers: string[];
  };
}

export interface ConcreteBehaviorSignals {
  coreStrengths: string[];
  uncomfortableBlindSpots: string[];
  childhoodRealities: {
    economicTone: string;
    parentalDynamic: string;
    siblingOrRelativeFriction: string;
    schoolCollegeTruth: string;
  };
  sharpPastEventThemes: {
    ageRange: string;
    yearRange: string;
    theme: 'money_loss_or_betrayal' | 'heartbreak_or_trust_break' | 'study_or_career_detour' | 'sudden_isolation' | 'proud_breakthrough';
    note: string;
  }[];
  presentStuckReality: {
    primaryPainPoint: string;
    hiddenLeakOrTrap: string;
    whyItFeelsHeavyNow: string;
    exactShiftTrigger: string;
  };
}

export interface PersonalLifeFingerprint {
  computedAtIso: string;
  birthYear: number;
  currentYear: number;
  currentAge: number;
  ageMappedHistory: LifeTimelineEntry[];
  spotlightPastWindows: LifeTimelineEntry[];
  upcomingWindows: LifeTimelineEntry[];
  motherProfile: ParentHiddenProfile;
  fatherProfile: ParentHiddenProfile;
  homeEnvironment: HomeEnvironmentProfile;
  educationProfile: EducationHiddenProfile;
  personalityEvolution: PersonalityEvolutionHidden;
  concreteBehaviorSignals?: ConcreteBehaviorSignals;
  presentSnapshot: {
    todayLabel: string;
    currentMahaRange: string;
    currentBhuktiRange: string;
    currentAntaraRange: string;
    currentChapterTone: 'growth' | 'pressure' | 'transition' | 'building';
    closingPhaseDate: string;
    nextPhaseStartDate: string;
    nextPhaseTone: 'growth' | 'pressure' | 'transition' | 'building';
  };
}

export interface BiographyPastChapter {
  id: string;
  periodLabel: string;
  ageLabel: string;
  category: 'trauma' | 'failure' | 'success';
  title: string;
  story: string;
  lesson: string;
}

export interface BiographyFutureMilestone {
  periodLabel: string;
  ageLabel: string;
  type: 'breakthrough' | 'caution';
  title: string;
  detail: string;
  precaution: string;
}

export interface BiographyPersonalityStage {
  archetype: string;
  summary: string;
  traits: string[];
}

export interface PersonalLifeBiographyReport {
  heroHeadline: string;
  heroSubtitle: string;
  section1Childhood: {
    motherPersonality: string;
    motherBond: string;
    fatherPersonality: string;
    fatherBond: string;
    homeVibe: string;
    studiesJourney: string;
    academicTurningPoints: string[];
  };
  section2PastChapters: BiographyPastChapter[];
  section3Present: {
    headline: string;
    silentWeight: string;
    moneyStatus: string;
    careerStatus: string;
    relationshipStatus: string;
    mentalPeace: string;
    closingPhase: string;
    startingPhase: string;
  };
  section4Future: {
    headline: string;
    overallRise: string;
    upcomingMilestones: BiographyFutureMilestone[];
  };
  section5Evolution: {
    pastSelf: BiographyPersonalityStage;
    presentSelf: BiographyPersonalityStage;
    futureSelf: BiographyPersonalityStage;
  };
  generatedAt: string;
}

// Manifestation Studio: Hidden 12-Technique Chart Compatibility Matrix
export type ManifestationTechniqueId =
  | 'self_talk'
  | 'visualization'
  | 'scripting'
  | 'gratitude_journaling'
  | 'water_manifestation'
  | 'pillow_method'
  | 'mirror_work'
  | 'vision_board'
  | 'act_as_if'
  | 'detachment_release'
  | 'walking_intention'
  | 'brahma_muhurtham_quiet'
  // legacy aliases preserved for compatibility
  | 'night_visualization'
  | 'clarity_scripting'
  | 'spoken_conviction'
  | 'action_anchoring'
  | 'brahma_muhurtham_release';

export type ManifestationTier = 'set_aagum' | 'support' | 'set_aagadhu';

export interface ManifestationMatrixItem {
  id: ManifestationTechniqueId;
  name: string;
  tamilName: string;
  score: number; // 0..100
  rank: number; // 1..12
  tier: ManifestationTier;
  badge: string;
  whyForYou: string;
  supportNote: string;
  steps: string[]; // 3 concrete daily steps (no mantras/angel numbers/audio)
  bestTime: string;
  debugFactors: string; // hidden calculation proof (admin debug only)
}

export interface ManifestationWiringScores {
  eleventhHouseScore: number; // 0..100 desire fulfilment speed
  fifthHouseScore: number; // 0..100 creative intention focus
  moonAndTwelfthScore: number; // 0..100 subconscious absorption
  overthinkingRiskScore: number; // 0..100 desperation / anxiety risk
  secondHouseSpeechScore: number; // 0..100 spoken conviction (Vaak)
  thirdHouseMercuryScore: number; // 0..100 scripting / hand-to-mind clarity
  identityActionScore: number; // 0..100 1st/9th/10th discipline & execution
  currentTimingScore: number; // 0..100 active Dasa + Gochara speed
  notes: string[];
}

export interface ManifestationProfile {
  primaryTechniqueId: ManifestationTechniqueId;
  primaryTechniqueTitle: string;
  masterFormulaHeadline: string;
  masterFormulaSub: string;
  hiddenMainBlock: string;
  whyItWorksForYou: string;
  dailyDuration: string;
  bestTimeOfDay: string;
  doDailySteps: string[];
  stopDoingList: string[];
  timeWastingTechniques: {
    title: string;
    whyItBackfires: string;
  }[];
  techniquesMatrix: ManifestationMatrixItem[];
  setAagumTop3: ManifestationMatrixItem[];
  supportMiddle: ManifestationMatrixItem[];
  setAagadhuAvoid: ManifestationMatrixItem[];
  phaseMode: 'fast_track' | 'steady' | 'foundation';
  phaseLabel: string;
  phaseSummary: string;
  goldenMonths: string[];
  brahmaMuhurthamAnchor: {
    deity: string;
    timeWindow: string;
    message: string;
  };
  debugWiring: ManifestationWiringScores & {
    dominantElement: string;
    elementCounts: { Fire: number; Earth: number; Air: number; Water: number };
    eleventhDetail: string;
    fifthDetail: string;
    twelfthDetail: string;
    secondDetail: string;
    thirdDetail: string;
    timingDetail: string;
    d9MaturityDetail: string;
  };
}

export interface ManifestationGoalPlan {
  wish: string;
  speedVerdict: 'Fast-Track Window' | 'Steady Step-by-Step' | 'Foundation Phase';
  timelineNote: string;
  innerBlock: string;
  avoidWarning?: string;
  dailyPracticeSteps: string[];
  personalScript: string;
  realWorldActions: string[];
  bestTimeReminder: string;
  generatedAt: string;
}

export interface SavedManifestationWish {
  id: string;
  wish: string;
  personalScript: string;
  techniqueTitle: string;
  speedVerdict: string;
  timelineNote: string;
  realWorldActions: string[];
  streakDays: number;
  lastCheckedDate: string | null; // YYYY-MM-DD
  manifested: boolean;
  manifestedAt?: string;
  createdAt: string;
}

export interface ManifestationCallContext {
  profile: ManifestationProfile;
  activeWish?: string;
  activeScript?: string;
  activeWishesCount: number;
}


