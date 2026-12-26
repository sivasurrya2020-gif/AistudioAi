import { JathagamChart, Language, PlanetId } from '../types/astro';
import { buildPlainLifeTimeline } from './plainLifeTimeline';

export type CareerVerdictKey = 'job' | 'business' | 'hybrid';

export interface CareerDnaResult {
  verdictKey: CareerVerdictKey;
  verdictLabel: string;
  verdictSummary: string;
  jobFitPct: number;
  businessFitPct: number;
  bestFields: string[];
  fieldsToAvoid: string[];
  timing: {
    bestLeapWindow: string;
    bestSwitchWindow: string;
    cautionWindow: string;
  };
}

export interface CautionPlaybookResult {
  hasElevatedRisk: boolean;
  isActiveNow: boolean;
  dateRange: string;
  reliefDate: string;
  headline: string;
  summary: string;
  moneyRules: string[];
  careerRules: string[];
  relationshipRules: string[];
  healthRules: string[];
}

export interface GrowthRoadmapResult {
  superpowerTitle: string;
  superpowerDetail: string;
  locationAdvice: string;
  blindSpots: { trap: string; fix: string }[];
  actionPlan: { phase: string; title: string; move: string }[];
}

export interface AllRealLifeModules {
  careerDna: CareerDnaResult;
  cautionPlaybook: CautionPlaybookResult;
  growthRoadmap: GrowthRoadmapResult;
}

const INDUSTRY_CATALOG: Record<
  string,
  { planets: PlanetId[]; en: string; ta: string; tg: string }
> = {
  tech: {
    planets: ['Mercury', 'Rahu', 'Saturn'],
    en: 'Software, Tech & AI',
    ta: 'மென்பொருள் & தொழில்நுட்பம்',
    tg: 'Software, Tech & AI',
  },
  finance: {
    planets: ['Jupiter', 'Mercury', 'Venus'],
    en: 'Finance, Banking & Investments',
    ta: 'நிதி, வங்கி & முதலீடு',
    tg: 'Finance, Banking & Investments',
  },
  realestate: {
    planets: ['Mars', 'Saturn', 'Venus'],
    en: 'Real Estate & Construction',
    ta: 'ரியல் எஸ்டேட் & கட்டுமானம்',
    tg: 'Real Estate & Construction',
  },
  textiles: {
    planets: ['Venus', 'Moon', 'Mercury'],
    en: 'Textiles, Fashion & Lifestyle',
    ta: 'ஆடை, ஃபேஷன் & லைஃப்ஸ்டைல்',
    tg: 'Textiles, Fashion & Lifestyle',
  },
  hospitality: {
    planets: ['Moon', 'Venus', 'Jupiter'],
    en: 'Food, Hospitality & Wellness',
    ta: 'உணவு, ஹோட்டல் & நல்வாழ்வு',
    tg: 'Food, Hospitality & Wellness',
  },
  healthcare: {
    planets: ['Sun', 'Moon', 'Ketu'],
    en: 'Healthcare, Pharma & Diagnostics',
    ta: 'மருத்துவம் & மருந்தகம்',
    tg: 'Healthcare & Pharma',
  },
  sales: {
    planets: ['Mercury', 'Mars', 'Sun'],
    en: 'Sales, Marketing & Business Dev',
    ta: 'விற்பனை & சந்தைப்படுத்தல்',
    tg: 'Sales & Marketing',
  },
  media: {
    planets: ['Venus', 'Mercury', 'Rahu'],
    en: 'Media, Content & Branding',
    ta: 'மீடியா, கன்டென்ட் & பிராண்டிங்',
    tg: 'Media, Content & Branding',
  },
  education: {
    planets: ['Jupiter', 'Mercury', 'Sun'],
    en: 'Education, Coaching & Consulting',
    ta: 'கல்வி, பயிற்சி & ஆலோசனை',
    tg: 'Education, Coaching & Consulting',
  },
  logistics: {
    planets: ['Rahu', 'Saturn', 'Moon'],
    en: 'Logistics, Supply Chain & Import-Export',
    ta: 'லாஜிஸ்டிக்ஸ் & ஏற்றுமதி-இறக்குமதி',
    tg: 'Logistics & Import-Export',
  },
  manufacturing: {
    planets: ['Mars', 'Saturn', 'Sun'],
    en: 'Manufacturing, Engineering & Hardware',
    ta: 'உற்பத்தி & பொறியியல் துறை',
    tg: 'Manufacturing & Engineering',
  },
  gov: {
    planets: ['Sun', 'Jupiter', 'Saturn'],
    en: 'Government, Policy & Senior Admin',
    ta: 'அரசுப் பணி & உயர் நிர்வாகம்',
    tg: 'Government & Senior Admin',
  },
};

function houseStrengthScore(chart: JathagamChart, houseNum: number): number {
  const h = chart.houses.find((x) => x.houseNumber === houseNum)!;
  const lordShad = chart.shadbala.find((s) => s.planet === h.lord)?.scorePercent ?? 55;
  const sav = chart.ashtakavarga.sarvaByHouse[houseNum - 1] ?? 26;
  const digBonus =
    h.lordDignity === 'Exalted'
      ? 14
      : h.lordDignity === 'Own'
        ? 11
        : h.lordDignity === 'Friendly'
          ? 6
          : h.lordDignity === 'Enemy'
            ? -5
            : h.lordDignity === 'Debilitated'
              ? -9
              : 0;
  const benOcc = h.occupants.filter((p) => ['Jupiter', 'Venus', 'Mercury', 'Moon'].includes(p)).length * 4;
  return Math.round(Math.max(25, Math.min(98, lordShad * 0.55 + sav * 1.15 + digBonus + benOcc)));
}

function getPlanetPower(chart: JathagamChart, id: PlanetId): number {
  const sb = chart.shadbala.find((s) => s.planet === id)?.scorePercent ?? 55;
  const p = chart.planets.find((x) => x.id === id);
  const dig =
    p?.dignity === 'Exalted'
      ? 14
      : p?.dignity === 'Own'
        ? 10
        : p?.dignity === 'Friendly'
          ? 5
          : p?.dignity === 'Debilitated'
            ? -10
            : 0;
  const d10Bonus = chart.vargas.D10.planetRasis[id] === chart.vargas.D10.lagnaRasiIndex ? 7 : 0;
  const h10Bonus = p && [1, 3, 7, 10, 11].includes(p.house) ? 6 : 0;
  return sb + dig + d10Bonus + h10Bonus;
}

function computeCareerDna(chart: JathagamChart, lang: Language): CareerDnaResult {
  // Hidden internal evaluation: 6th (job), 7th & 3rd (independent business/risk), 10th (peak), 11th (gains), D10
  const s6 = houseStrengthScore(chart, 6);
  const s7 = houseStrengthScore(chart, 7);
  const s3 = houseStrengthScore(chart, 3);
  const s10 = houseStrengthScore(chart, 10);
  const s11 = houseStrengthScore(chart, 11);

  const jobScore = Math.round(Math.min(96, Math.max(30, s6 * 0.45 + s10 * 0.35 + s11 * 0.2)));
  const bizScore = Math.round(Math.min(96, Math.max(30, s7 * 0.36 + s3 * 0.28 + s11 * 0.24 + s10 * 0.12)));
  const diff = bizScore - jobScore;

  let verdictKey: CareerVerdictKey = 'hybrid';
  if (diff >= 7) verdictKey = 'business';
  else if (diff <= -7) verdictKey = 'job';

  // Match dominant planet strengths (incl. D10 Dasamsa) to modern real-world industries
  const rankedIndustries = Object.entries(INDUSTRY_CATALOG)
    .map(([key, info]) => {
      const score = info.planets.reduce((sum, pid) => sum + getPlanetPower(chart, pid), 0) / info.planets.length;
      return { key, info, score };
    })
    .sort((a, b) => b.score - a.score);

  const pickLabel = (item: (typeof rankedIndustries)[number]) =>
    lang === 'ta' ? item.info.ta : lang === 'tanglish' ? item.info.tg : item.info.en;

  const bestFields = rankedIndustries.slice(0, 4).map(pickLabel);
  const fieldsToAvoid = rankedIndustries.slice(-2).map(pickLabel);

  // Pull real upcoming date ranges from our hidden combined Dasa + Gochara engine
  const tl = buildPlainLifeTimeline(chart, lang);
  const allPhases = [tl.currentChapter, ...tl.roadmap];
  const goldenPhase = allPhases.find((p) => p.mood === 'golden');
  const steadyPhase = allPhases.find((p) => p.mood === 'steady');
  const cautionPhase = allPhases.find((p) => p.mood === 'caution');

  const bestLeapWindow = goldenPhase
    ? goldenPhase.dateRange
    : steadyPhase
      ? steadyPhase.dateRange
      : tl.currentChapter.dateRange;

  const bestSwitchWindow =
    tl.currentWave.mood === 'golden'
      ? tl.currentWave.dateRange
      : steadyPhase
        ? steadyPhase.dateRange
        : bestLeapWindow;

  const cautionWindow = cautionPhase
    ? cautionPhase.dateRange
    : lang === 'ta'
      ? 'வரும் ஆண்டில் பெரிய ஆபத்தான காலம் இல்லை — இருப்பினும் அவசரக் கடன்களைத் தவிர்க்கவும்.'
      : lang === 'tanglish'
        ? 'Next phase-la big danger window illai — still sudden risky loans avoid pannunga.'
        : 'No severe high-risk window in the near term — still avoid rushed debt or verbal-only deals.';

  const verdictCopy: Record<CareerVerdictKey, { label: string; summary: string }> =
    lang === 'ta'
      ? {
          job: {
            label: 'வேலை / நிறுவனப் பாதை (Job Path)',
            summary:
              'நிலையான வருமானம், உயர் பதவி மற்றும் நிறுவனத்திற்குள் தலைமைப் பொறுப்பு உங்களுக்குச் சிறப்பாகப் பொருந்தும். பெரிய கடன் வாங்கித் தனித் தொழில் தொடங்குவதை விட, வளரும் நிறுவனத்தில் உயர்வது அதிக நிம்மதியும் செல்வமும் தரும்.',
          },
          business: {
            label: 'சுய தொழில் / வணிகப் பாதை (Independent Business)',
            summary:
              'சுயமாக முடிவு எடுக்கும் திறனும், புதிய வாய்ப்புகளை உருவாக்கும் துணிவும் உங்களிடம் அதிகம் உள்ளது. சரியான திட்டமிடலுடன் சொந்தத் தொழில் அல்லது பிராண்ட் தொடங்குவது உங்களை மிக உயர்ந்த இடத்திற்கு கொண்டு செல்லும்.',
          },
          hybrid: {
            label: 'வேலை + துணைத் தொழில் (Hybrid Path)',
            summary:
              'முதலில் நிலையான வேலையைத் தக்கவைத்துக்கொண்டு, பக்கவாட்டில் சிறிய துணைத் தொழிலை வளர்ப்பதே உங்களுக்குப் பாதுகாப்பான மற்றும் லாபகரமான வழி. நல்ல ஆதரவான காலம் வந்த பிறகு முழு நேரத் தொழிலுக்கு மாறலாம்.',
          },
        }
      : lang === 'tanglish'
        ? {
            job: {
              label: 'Job / Corporate Leadership Path',
              summary:
                'Steady salary, clear role, and rising inside a strong company suits you best. Heavy business risk edukkuradhai vida, high-growth job-la leadership edukkardhu peace-um strong wealth-um tharum.',
            },
            business: {
              label: 'Independent Business Path',
              summary:
                'Own decisions, ownership mindset, and building something from scratch ungalukku natural-a set aagum. Smart planning-oda business start pannaa romba periya scale-ku poga mudiyum.',
            },
            hybrid: {
              label: 'Job + Side Business Hybrid Path',
              summary:
                'Safe steady job vachukitte side-la chinna business build panradhu dhaan best strategy. Income proven aagi golden window varrapo full-time switch pannalaam.',
            },
          }
        : {
            job: {
              label: 'Job / Organizational Career Path',
              summary:
                'Steady pay, clear structure, and climbing into leadership inside a strong company fit you best. Building authority and investing your salary wisely will bring you greater wealth and peace than taking heavy solo business debt.',
            },
            business: {
              label: 'Independent Business Path',
              summary:
                'Ownership, bold problem-solving, and creating your own income stream come naturally to you. With disciplined cash management and clear agreements, building your own business can unlock far greater freedom and upside.',
            },
            hybrid: {
              label: 'Job + Business Hybrid Path',
              summary:
                'Your smartest winning move is keeping a steady income while building a lean side business alongside it. Prove demand first, stay low-debt, and transition full-time only during your strongest momentum window.',
            },
          };

  return {
    verdictKey,
    verdictLabel: verdictCopy[verdictKey].label,
    verdictSummary: verdictCopy[verdictKey].summary,
    jobFitPct: jobScore,
    businessFitPct: bizScore,
    bestFields,
    fieldsToAvoid,
    timing: {
      bestLeapWindow,
      bestSwitchWindow,
      cautionWindow,
    },
  };
}

function computeCautionPlaybook(chart: JathagamChart, lang: Language): CautionPlaybookResult {
  const tl = buildPlainLifeTimeline(chart, lang);
  const candidates = [tl.currentWave, tl.currentChapter, ...tl.roadmap];
  const cautionTarget = candidates.find((c) => c.mood === 'caution');
  const isActiveNow = tl.currentWave.mood === 'caution' || tl.currentChapter.mood === 'caution';
  const target = cautionTarget || tl.currentWave;

  // Tailored subtle checks from vulnerable natal areas (kept strictly hidden)
  const moneyWeak = houseStrengthScore(chart, 2) < 58 || houseStrengthScore(chart, 11) < 58;
  const relWeak = houseStrengthScore(chart, 7) < 58;
  const healthWeak = houseStrengthScore(chart, 6) < 58 || houseStrengthScore(chart, 8) < 58;

  if (lang === 'ta') {
    return {
      hasElevatedRisk: Boolean(cautionTarget),
      isActiveNow,
      dateRange: target.dateRange,
      reliefDate: target.turningPoint,
      headline: cautionTarget
        ? isActiveNow
          ? 'தற்போதைய கவனக் காலப் பாதுகாப்பு வழிகாட்டி'
          : 'வரும் கவனக் காலத்திற்கான முன்னெச்சரிக்கை வழிகாட்டி'
        : 'எப்போதும் பாதுகாப்பாக இருக்க எளிய விதிகள்',
      summary: cautionTarget
        ? 'பயப்பட வேண்டிய அவசியம் இல்லை — வேகத்தைக் குறைத்து, கீழ்க்கண்ட நடைமுறை விதிகளைப் பின்பற்றினால் இந்தக் காலத்தை எந்தப் பாதிப்பும் இன்றி எளிதாகக் கடந்துவிடலாம்.'
        : 'தற்போது மிகத் தீவிரமான அபாயக் காலம் இல்லை. இருந்தாலும் முக்கிய முடிவுகளில் இந்தப் பாதுகாப்பு விதிகள் உங்கள் அமைதியைக் காக்கும்.',
      moneyRules: [
        'நண்பர்கள் அல்லது உறவினர்களுக்குப் பெரிய தொகையைக் கடனாகக் கொடுக்க வேண்டாம்.',
        'அதிக வட்டிக் கடன் மற்றும் ஆபத்தான முதலீடுகளைத் தற்காலிகமாகத் தள்ளிவையுங்கள்.',
        moneyWeak
          ? '6 மாதச் செலவுக்குப் போதுமான அவசர சேமிப்பை எப்போதும் கையில் தயாராக வைத்திருங்கள்.'
          : 'திடீர் ஆடம்பர செலவுகளையும் பெரிய சொத்து வாங்குவதையும் அவசரப்படாமல் செய்யுங்கள்.',
      ],
      careerRules: [
        'கோபம் அல்லது மன அழுத்தத்தில் திடீரென வேலையை ராஜினாமா செய்ய வேண்டாம்.',
        'எல்லா வணிக ஒப்பந்தங்களையும் எழுத்துப்பூர்வமாக மட்டுமே முடித்துக்கொள்ளுங்கள்.',
        'புதிய கூட்டாளிகளைக் கண்மூடித்தனமாக நம்பாமல், சிறிய அளவில் முதலில் சோதித்துப் பாருங்கள்.',
      ],
      relationshipRules: [
        'வாக்குவாதம் சூடாகும் போது உடனே பதில் பேசாமல் 10 நிமிடம் அமைதியாக இருங்கள்.',
        'முக்கியமான திட்டங்கள் முடிவடையும் முன் எல்லோரிடமும் முன்கூட்டியே பகிர வேண்டாம்.',
        relWeak
          ? 'துணை அல்லது குடும்பத்தினரிடம் வெளிப்படையாகவும் மென்மையாகவும் பேசுங்கள்.'
          : 'வீட்டு அமைதிக்கு முக்கியத்துவம் கொடுத்து சிறிய விஷயங்களைப் பெரிதாக்காதீர்கள்.',
      ],
      healthRules: [
        'தினசரி தூக்கத்தையும் நேரத்திற்கு உணவு உண்பதையும் ஒருபோதும் தவறவிடாதீர்கள்.',
        healthWeak
          ? 'சிறிய உடல் சோர்வையும் புறக்கணிக்காமல் வழக்கமான மருத்துவப் பரிசோதனை செய்துகொள்ளுங்கள்.'
          : 'அதிக சோர்வு இருக்கும் நாட்களில் வாகன ஓட்டத்திலும் பயணத்திலும் கூடுதல் கவனம் தேவை.',
      ],
    };
  }

  if (lang === 'tanglish') {
    return {
      hasElevatedRisk: Boolean(cautionTarget),
      isActiveNow,
      dateRange: target.dateRange,
      reliefDate: target.turningPoint,
      headline: cautionTarget
        ? isActiveNow
          ? 'Current Caution Period Survival Guide'
          : 'Upcoming Sensitive Window — Stay Safe Guide'
        : 'Everyday Safety & Stability Rules',
      summary: cautionTarget
        ? 'Bayapada vendaam — konjam slow-a, smart-a indha rules follow pannaa periya loss illaama smooth-a kadandhu pogalaam.'
        : 'Ippo romba heavy danger period illai. Still, smart safety habits unga money & peace-a always protect pannum.',
      moneyRules: [
        'Friends/relatives-ku periya amount kadan kodukkaadheenga.',
        'High-interest loans & risky bets/trading hold pannunga.',
        moneyWeak
          ? 'Minimum 6 months emergency savings eppovum liquid-a vachukonga.'
          : 'Big sudden purchases-ku munnadi double-check pannunga.',
      ],
      careerRules: [
        'Stress or ego-la sudden job resignation edukkaadheenga.',
        'Ella business deals & promises-um written-a record pannunga.',
        'New partners-a blind-a trust pannaama small trial-oda start pannunga.',
      ],
      relationshipRules: [
        'Arguments heat aagumbodhu pause pannitu calm-a pesunga.',
        'Personal plans complete aaguradhuku munnadi ellarkittayum share pannaadheenga.',
        relWeak
          ? 'Partner & family kooda soft tone & open listening maintain pannunga.'
          : 'Small misunderstandings-a overthink pannaama immediate-a clear pannunga.',
      ],
      healthRules: [
        'Proper sleep, water, & simple food daily miss pannaadheenga.',
        healthWeak
          ? 'Minor body tiredness-a ignore pannaama regular health check-up pannunga.'
          : 'Stress days-la driving & late-night travel-la extra caution keep pannunga.',
      ],
    };
  }

  return {
    hasElevatedRisk: Boolean(cautionTarget),
    isActiveNow,
    dateRange: target.dateRange,
    reliefDate: target.turningPoint,
    headline: cautionTarget
      ? isActiveNow
        ? 'Caution Period Survival Guide (Active Now)'
        : 'Upcoming Caution Period Survival Guide'
      : 'Smart Protection & Peace Rules',
    summary: cautionTarget
      ? 'Zero need for fear — think of this as a calm safety checklist. Moving carefully during these dates protects your money, peace, and health until smoother momentum returns.'
      : 'No severe caution stretch is dominating right now. Keep these practical guardrails handy so your progress stays protected.',
    moneyRules: [
      'Do not lend money casually to friends or relatives during sensitive months.',
      'Avoid high-interest loans, speculative bets, and rushed big asset purchases.',
      moneyWeak
        ? 'Keep at least 6 months of living expenses easily accessible in cash savings.'
        : 'Track monthly cash flow closely and pause non-essential splurges.',
    ],
    careerRules: [
      'Stay patient with seniors or clients and avoid sudden emotional resignations.',
      'Put every business agreement, payment term, and promise clearly in writing.',
      'Avoid blind trust in brand-new partners — test small before committing big.',
    ],
    relationshipRules: [
      'Pause for a few minutes before replying during tense conversations.',
      'Keep major personal plans quiet until they are officially finalized.',
      relWeak
        ? 'Prioritize gentle honesty at home so small tensions never pile up.'
        : 'Protect family peace by letting minor irritations pass calmly.',
    ],
    healthRules: [
      'Guard your sleep schedule, meal timing, and daily stress release.',
      healthWeak
        ? 'Stay on top of routine health check-ups instead of brushing off fatigue.'
        : 'Drive carefully and avoid rushing during travel on tired days.',
    ],
  };
}

function computeGrowthRoadmap(chart: JathagamChart, lang: Language): GrowthRoadmapResult {
  // Hidden internal evaluation: strongest Shadbala planet + location/direction (4th hometown vs 9th/12th away/abroad)
  const sortedPlanets = [...chart.shadbala].sort((a, b) => b.scorePercent - a.scorePercent);
  const topPlanet = sortedPlanets[0]?.planet ?? 'Jupiter';
  const awayScore = (houseStrengthScore(chart, 9) + houseStrengthScore(chart, 12)) / 2;
  const homeScore = houseStrengthScore(chart, 4);
  const thrivesAway = awayScore >= homeScore + 3;

  const lowestHouse = [
    { h: 2, score: houseStrengthScore(chart, 2) },
    { h: 3, score: houseStrengthScore(chart, 3) },
    { h: 6, score: houseStrengthScore(chart, 6) },
    { h: 7, score: houseStrengthScore(chart, 7) },
    { h: 12, score: houseStrengthScore(chart, 12) },
  ].sort((a, b) => a.score - b.score)[0]?.h;

  const careerDna = computeCareerDna(chart, lang);
  const bestSkillEn: Record<PlanetId, { title: string; detail: string }> = {
    Sun: {
      title: 'Natural Leadership & Authority',
      detail: 'You grow fastest when you take ownership, lead projects visibly, and step into decision-making roles instead of staying in the background.',
    },
    Moon: {
      title: 'Emotional Intelligence & People Trust',
      detail: 'People open up to you easily. Turning that empathy into customer loyalty, branding, hospitality, or community building multiplies your reach.',
    },
    Mars: {
      title: 'Bold Execution & Turning Plans Into Action',
      detail: 'Where others hesitate, you move fast and solve hard practical problems. High-ownership, target-driven work unlocks your biggest breakthroughs.',
    },
    Mercury: {
      title: 'Communication, Sales & Sharp Strategy',
      detail: 'Your words, negotiation, and analytical thinking are pure wealth generators. Double down on speaking, tech systems, writing, or high-value deals.',
    },
    Jupiter: {
      title: 'Wisdom, Teaching & Big-Picture Scaling',
      detail: 'You shine when advising, mentoring, building credibility, and seeing opportunities long before others notice them.',
    },
    Venus: {
      title: 'Taste, Creative Branding & Relationship Magnetism',
      detail: 'You naturally elevate design, customer experience, and presentation. Packaging quality products or building a trusted personal brand scales your income.',
    },
    Saturn: {
      title: 'Unmatched Discipline & Long-Term Compounding',
      detail: 'Your superpower is outlasting everyone with steady systems, reliability, and mastery that compounds into massive respect and security.',
    },
    Rahu: {
      title: 'Unconventional Innovation & Modern Reach',
      detail: 'You thrive on emerging tech, digital scale, foreign markets, and bold fresh ideas rather than slow traditional paths.',
    },
    Ketu: {
      title: 'Deep Focus & Rare Specialist Mastery',
      detail: 'You excel when you go extraordinarily deep in one niche skill — becoming the quiet expert everyone turns to for difficult solutions.',
    },
  };

  if (lang === 'ta') {
    return {
      superpowerTitle:
        topPlanet === 'Mercury' || topPlanet === 'Jupiter'
          ? 'பேச்சுத் திறன், உத்தி & நம்பிக்கை உருவாக்கம்'
          : topPlanet === 'Mars' || topPlanet === 'Sun'
            ? 'துணிச்சலான செயல்பாடு & தலைமைப் பண்பு'
            : topPlanet === 'Venus' || topPlanet === 'Moon'
              ? 'படைப்பாற்றல், மனிதநேயம் & மக்கள் ஈர்ப்பு'
              : 'நிலைத்தன்மை, ஆழமான கவனம் & நுணுக்கமான திறமை',
      superpowerDetail:
        'உங்கள் இயல்பான இந்தப் பலத்தை மையமாகக் கொண்டு தொழிலையோ வேலையையோ வடிவமைத்தால் மற்றவர்களை விட வேகமாக முன்னேறுவீர்கள்.',
      locationAdvice: thrivesAway
        ? 'பிறந்த ஊரை விட வெளியூர் அல்லது வெளிநாட்டு வாய்ப்புகள் உங்களுக்கு அதிக வருமானமும் உயர்ந்த வளர்ச்சியும் தரும்.'
        : 'உங்கள் சொந்த ஊர் மற்றும் குடும்பச் சூழலை மையமாகக் கொண்டு வளர்வதே நிலையான நிம்மதியும் பலமும் தரும்.',
      blindSpots: [
        {
          trap: lowestHouse === 2 || lowestHouse === 12 ? 'திடீர் செலவு & சேமிப்புத் தாமதம்' : 'அதிகமாக யோசித்து வாய்ப்பை நழுவ விடுதல்',
          fix: 'வரவு வந்த உடனே தானியங்கி சேமிப்பு அமைத்துக்கொள்ளுங்கள்; 80% தயாரானதும் உடனே செயல்படுங்கள்.',
        },
        {
          trap: lowestHouse === 7 ? 'தவறான நபர்களை எளிதில் நம்பிவிடுதல்' : 'ஒரே நேரத்தில் பல விஷயங்களில் கவனம் சிதறுதல்',
          fix: 'முக்கிய கூட்டாண்மைகளில் எழுத்துப்பூர்வ ஒப்பந்தம் வைத்துக்கொண்டு, ஒரே நேரத்தில் 2 இலக்குகளில் மட்டும் கவனம் செலுத்துங்கள்.',
        },
      ],
      actionPlan: [
        {
          phase: 'ஆண்டு 1',
          title: 'அடித்தளத்தையும் திறமையையும் வலுப்படுத்துதல்',
          move: `${careerDna.bestFields[0]} துறையில் உங்கள் முக்கியத் திறமையை மேம்படுத்தி, சேமிப்புப் பழக்கத்தை உறுதியாக அமைத்துக்கொள்ளுங்கள்.`,
        },
        {
          phase: 'ஆண்டு 2',
          title: 'வருமானப் பெருக்கம் & சரியான கூட்டணி',
          move:
            careerDna.verdictKey === 'business'
              ? 'குறைந்த முதலீட்டில் ஒரு தெளிவான சேவையையோ தயாரிப்பையோ வாடிக்கையாளர்களுக்குக் கொண்டு செல்லுங்கள்.'
              : 'அதிக பொறுப்பு, சம்பள உயர்வு அல்லது நம்பகமான துணை வருமான வழியை உருவாக்குங்கள்.',
        },
        {
          phase: 'ஆண்டு 3',
          title: 'நீண்டகால உயர்வு & மன அமைதி',
          move: 'உயர்நிலைத் திறமை, உறுதியான சேமிப்பு மற்றும் நம்பிக்கையான குழுவுடன் உங்கள் நிலையை அடுத்த கட்டத்திற்கு உயர்த்துங்கள்.',
        },
      ],
    };
  }

  if (lang === 'tanglish') {
    return {
      superpowerTitle: bestSkillEn[topPlanet].title,
      superpowerDetail: `${bestSkillEn[topPlanet].detail} Indha natural strength-a double-down pannaa growth romba fast-a irukkum.`,
      locationAdvice: thrivesAway
        ? 'Hometown-a vida different city or abroad opportunities ungaluku bigger money & status tharum.'
        : 'Home base & supportive nearby network ungaluku strongest peace & steady wealth tharum.',
      blindSpots: [
        {
          trap: lowestHouse === 2 || lowestHouse === 12 ? 'Impulse spending & weak savings buffer' : 'Overthinking & missing the right window',
          fix: 'Auto-save first every month; start once your plan is 80% clear instead of waiting for perfection.',
        },
        {
          trap: lowestHouse === 7 ? 'Trusting new people too fast' : 'Scattered focus across too many ideas',
          fix: 'Keep clear written terms in deals and lock focus onto your top 2 high-payoff goals.',
        },
      ],
      actionPlan: [
        {
          phase: 'Year 1',
          title: 'Sharpen Your Core Money Skill',
          move: `Go deep in ${careerDna.bestFields[0]} and tighten your monthly savings discipline.`,
        },
        {
          phase: 'Year 2',
          title: 'Multiply Income Streams',
          move:
            careerDna.verdictKey === 'business'
              ? 'Launch lean, collect paying proof fast, and avoid heavy early debt.'
              : 'Step into higher responsibility or build one calm side income around your best strength.',
        },
        {
          phase: 'Year 3',
          title: 'Scale With Peace & Trusted People',
          move: 'Turn your proven skill into long-term wealth, reputation, and freedom of time.',
        },
      ],
    };
  }

  return {
    superpowerTitle: bestSkillEn[topPlanet].title,
    superpowerDetail: bestSkillEn[topPlanet].detail,
    locationAdvice: thrivesAway
      ? 'You tend to earn more and rise faster away from your birthplace — a larger city, relocation, or global work can unlock major breakthroughs.'
      : 'Your strongest base is close to home and trusted family roots — growing from familiar ground brings steadier wealth and peace of mind.',
    blindSpots: [
      {
        trap:
          lowestHouse === 2 || lowestHouse === 12
            ? 'Impulsive spending or putting savings second'
            : 'Overthinking good opportunities until the moment passes',
        fix:
          lowestHouse === 2 || lowestHouse === 12
            ? 'Automate savings the day money arrives so your wealth grows quietly.'
            : 'Set a clear deadline and move forward once a plan feels 80% solid.',
      },
      {
        trap:
          lowestHouse === 7
            ? 'Trusting new partners or promises too quickly'
            : 'Spreading your energy across too many half-finished plans',
        fix:
          lowestHouse === 7
            ? 'Verify track records first and put every expectation clearly in writing.'
            : 'Pick your top two highest-return goals and finish them before adding anything new.',
      },
    ],
    actionPlan: [
      {
        phase: 'Year 1',
        title: 'Build Rare Mastery & Cash Cushion',
        move: `Double down on high-value skills in ${careerDna.bestFields[0]} while strengthening a calm 6-month savings buffer.`,
      },
      {
        phase: 'Year 2',
        title: 'Expand Income & Choose Your Best Lane',
        move:
          careerDna.verdictKey === 'business'
            ? 'Launch a focused offer with low overhead, lock in loyal repeat customers, and reinvest profits wisely.'
            : careerDna.verdictKey === 'hybrid'
              ? 'Keep your stable income intact while validating one lean side venture that aligns with your natural strength.'
              : 'Aim for a higher-visibility leadership role or strategic switch during your strongest upcoming window.',
      },
      {
        phase: 'Year 3',
        title: 'Multiply Status, Freedom & Peace',
        move: 'Delegate low-value tasks, surround yourself with reliable people, and move decisively when your favorable window opens.',
      },
    ],
  };
}

export function buildAllRealLifeModules(
  chart: JathagamChart,
  lang: Language
): AllRealLifeModules {
  return {
    careerDna: computeCareerDna(chart, lang),
    cautionPlaybook: computeCautionPlaybook(chart, lang),
    growthRoadmap: computeGrowthRoadmap(chart, lang),
  };
}

/**
 * STRICTLY PRIVATE — NEVER RENDER IN UI, DASHBOARD, OR PDF!
 * Only passed quietly to AI Chat / Live Voice so if (and ONLY if) the user
 * explicitly asks for their lucky number, the AI answers cleanly with zero jargon.
 */
export function computePrivateAskOnlyLuckyNumbers(
  chart: JathagamChart,
  dob?: string
): {
  coreLuckyNumbers: number[];
  luckyCalendarDates: number[];
  strictAskOnlyRule: string;
} {
  let dayNum = 1;
  let lifeNum = 1;
  if (dob && /^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    const [, , d] = dob.split('-').map(Number);
    const digits = dob.replace(/-/g, '').split('').map(Number);
    const reduce = (n: number): number => {
      let x = n;
      while (x > 9) x = String(x).split('').reduce((a, b) => a + Number(b), 0);
      return x || 1;
    };
    dayNum = reduce(d);
    lifeNum = reduce(digits.reduce((a, b) => a + b, 0));
  }

  // Blend gently with strongest natal vibration index (without exposing planet name)
  const planetVib: Record<PlanetId, number> = {
    Sun: 1, Moon: 2, Jupiter: 3, Rahu: 4, Mercury: 5, Venus: 6, Ketu: 7, Saturn: 8, Mars: 9,
  };
  const strongest = [...chart.shadbala].sort((a, b) => b.scorePercent - a.scorePercent)[0]?.planet ?? 'Jupiter';
  const vibNum = planetVib[strongest];

  const nums = Array.from(new Set([dayNum, lifeNum, vibNum])).slice(0, 3);
  const dates: number[] = [];
  for (const n of nums) {
    for (const d of [n, n + 9, n + 18, n + 27]) {
      if (d >= 1 && d <= 31 && !dates.includes(d)) dates.push(d);
    }
  }
  dates.sort((a, b) => a - b);

  return {
    coreLuckyNumbers: nums,
    luckyCalendarDates: dates.slice(0, 8),
    strictAskOnlyRule:
      'ASK-ONLY OVERRIDE: NEVER mention, hint at, or volunteer lucky numbers on your own. ONLY if the user explicitly asks for their lucky number (e.g., "What is my lucky number?"), share coreLuckyNumbers and luckyCalendarDates simply and warmly with ZERO astrology or numerology jargon.',
  };
}
