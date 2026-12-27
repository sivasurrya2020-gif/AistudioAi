import * as Astronomy from 'astronomy-engine';
import {
  JathagamChart,
  Language,
  PlanetId,
} from '../types/astro';

export type PhaseMood = 'golden' | 'steady' | 'caution';

export interface PlainLifePhaseCard {
  id: string;
  sectionLabel: string;
  headline: string;
  mood: PhaseMood;
  moodLabel: string;
  dateRange: string;
  startDate: string;
  endDate: string;
  score: number; // 0..100 internal composite
  overview: string;
  wins: string[];
  cautions: string[];
  turningPoint: string;
  actionsNow: string[];
}

export interface PlainLifeTimelineData {
  currentChapter: PlainLifePhaseCard;
  currentWave: PlainLifePhaseCard;
  roadmap: PlainLifePhaseCard[];
  hasCautionActive: boolean;
}

const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
const norm360 = (deg: number) => ((deg % 360) + 360) % 360;

function getLahiriAyanamsa(date: Date): number {
  const days = (date.getTime() - J2000) / 86400000;
  const years = days / 365.2425;
  return 23.85709 + years * (50.290966 / 3600);
}

function getSiderealRasi(body: Astronomy.Body, date: Date): number {
  const vec = Astronomy.GeoVector(body, date, true);
  const ecl = Astronomy.Ecliptic(vec);
  return Math.floor(norm360(ecl.elon - getLahiriAyanamsa(date)) / 30);
}

function getRahuRasi(date: Date): number {
  const d = (date.getTime() - J2000) / 86400000;
  const meanNodeTrop = norm360(125.04452 - 0.0529537648 * d);
  return Math.floor(norm360(meanNodeTrop - getLahiriAyanamsa(date)) / 30);
}

function formatMonthYear(isoDate: string, lang: Language): string {
  const [y, m] = isoDate.split('-').map(Number);
  if (!y || !m) return isoDate;
  const d = new Date(Date.UTC(y, m - 1, 15));
  if (lang === 'ta') {
    const taMonths = [
      'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்',
      'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்',
    ];
    return `${taMonths[m - 1]} ${y}`;
  }
  return d.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function formatFullDate(isoDate: string, lang: Language): string {
  const [y, m, day] = isoDate.split('-').map(Number);
  if (!y || !m || !day) return isoDate;
  const d = new Date(Date.UTC(y, m - 1, day));
  if (lang === 'ta') {
    const taMonths = [
      'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்',
      'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்',
    ];
    return `${day} ${taMonths[m - 1]} ${y}`;
  }
  return d.toLocaleString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

// Compute internal combined strength (0..100) from BOTH Dasa-Bhukti AND Gochara + SAV bindus
function computeInternalScore(
  chart: JathagamChart,
  mahaLord: PlanetId,
  bhuktiLord: PlanetId,
  sampleDate: Date
): {
  score: number;
  careerBias: number;
  moneyBias: number;
  relBias: number;
  healthBias: number;
  domTheme: 'career' | 'wealth' | 'relationships' | 'stability' | 'growth' | 'rest';
} {
  const moonRasi = chart.moonRasi.index;
  const shadbala = Object.fromEntries(chart.shadbala.map((s) => [s.planet, s.scorePercent])) as Partial<
    Record<PlanetId, number>
  >;

  const jupRasi = getSiderealRasi(Astronomy.Body.Jupiter, sampleDate);
  const satRasi = getSiderealRasi(Astronomy.Body.Saturn, sampleDate);
  const rahuRasi = getRahuRasi(sampleDate);

  const jupFromMoon = ((jupRasi - moonRasi + 12) % 12) + 1;
  const satFromMoon = ((satRasi - moonRasi + 12) % 12) + 1;
  const rahuFromMoon = ((rahuRasi - moonRasi + 12) % 12) + 1;

  const jupSav = chart.ashtakavarga.sarvaByRasi[jupRasi] ?? 26;
  const satSav = chart.ashtakavarga.sarvaByRasi[satRasi] ?? 26;
  const savBonus =
    (jupSav >= 30 ? 9 : jupSav >= 28 ? 5 : jupSav < 25 ? -7 : 0) +
    (satSav >= 30 ? 5 : satSav < 25 ? -5 : 0);

  const mStr = shadbala[mahaLord] ?? 58;
  const bStr = shadbala[bhuktiLord] ?? 58;
  const mPlanet = chart.planets.find((p) => p.id === mahaLord);
  const bPlanet = chart.planets.find((p) => p.id === bhuktiLord);

  const dignityAdj = (d?: string) =>
    d === 'Exalted' ? 10 : d === 'Own' ? 8 : d === 'Friendly' ? 4 : d === 'Enemy' ? -5 : d === 'Debilitated' ? -9 : 0;

  const jupGood = [2, 5, 7, 9, 11].includes(jupFromMoon);
  const satHard = [12, 1, 2, 4, 8].includes(satFromMoon);
  const satGood = [3, 6, 11].includes(satFromMoon);

  const base =
    50 +
    (mStr - 52) * 0.3 +
    (bStr - 52) * 0.22 +
    dignityAdj(mPlanet?.dignity) * 0.65 +
    dignityAdj(bPlanet?.dignity) * 0.5 +
    savBonus;

  const careerBias =
    (jupGood ? 12 : -4) +
    (satGood ? 11 : satHard ? -9 : 2) +
    ([1, 9, 10, 11].includes(mPlanet?.house ?? 0) || ['Sun', 'Saturn', 'Mercury'].includes(bhuktiLord) ? 8 : 0);
  const moneyBias =
    (jupGood ? 13 : -5) +
    ([2, 11].includes(jupFromMoon) ? 8 : 0) +
    (rahuFromMoon === 11 || rahuFromMoon === 3 ? 7 : rahuFromMoon === 2 ? -6 : 0) +
    (satFromMoon === 2 ? -7 : 0) +
    (['Jupiter', 'Venus', 'Mercury'].includes(bhuktiLord) ? 6 : 0);
  const relBias =
    ([5, 7, 11].includes(jupFromMoon) ? 12 : jupFromMoon === 12 ? -5 : 0) +
    ([1, 8].includes(satFromMoon) ? -10 : 4) +
    (['Venus', 'Moon', 'Jupiter'].includes(bhuktiLord) ? 9 : ['Ketu', 'Saturn'].includes(bhuktiLord) ? -6 : 0);
  const healthBias =
    ([1, 8].includes(satFromMoon) ? -13 : 6) +
    ([6, 8].includes(jupFromMoon) ? -6 : 6) +
    savBonus * 0.4;

  const score = Math.round(Math.max(24, Math.min(96, base + (careerBias + moneyBias + relBias + healthBias) * 0.22)));

  let domTheme: 'career' | 'wealth' | 'relationships' | 'stability' | 'growth' | 'rest' = 'stability';
  if (score >= 71) {
    if (moneyBias >= careerBias && moneyBias >= relBias) domTheme = 'wealth';
    else if (relBias > careerBias && relBias > moneyBias) domTheme = 'relationships';
    else domTheme = 'career';
  } else if (score >= 54) {
    domTheme = relBias >= careerBias ? 'growth' : 'stability';
  } else {
    domTheme = 'rest';
  }

  return { score, careerBias, moneyBias, relBias, healthBias, domTheme };
}

function moodFromScore(score: number): PhaseMood {
  if (score >= 70) return 'golden';
  if (score >= 53) return 'steady';
  return 'caution';
}

function getMoodLabel(mood: PhaseMood, lang: Language): string {
  if (lang === 'ta') {
    if (mood === 'golden') return 'பொற்காலம் — முன்னேற்றக் காலம்';
    if (mood === 'steady') return 'சீரான வளர்ச்சி — நிலைத்தன்மைக் காலம்';
    return 'பொறுமை & பாதுகாப்புக் காலம்';
  }
  if (lang === 'tanglish') {
    if (mood === 'golden') return 'Golden Phase — Nalla Munnethram';
    if (mood === 'steady') return 'Steady Phase — Slow & Solid Growth';
    return 'Caution Phase — Porumai & Paadhugaappu';
  }
  if (mood === 'golden') return 'Golden Phase';
  if (mood === 'steady') return 'Steady Phase';
  return 'Caution Phase';
}

function findNextReliefDate(chart: JathagamChart, fromIso: string, lang: Language): string {
  const fromDate = new Date(`${fromIso}T12:00:00Z`);
  for (let monthOffset = 2; monthOffset <= 36; monthOffset += 2) {
    const probe = new Date(Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth() + monthOffset, 15, 12, 0, 0));
    const probeIso = probe.toISOString().slice(0, 10);
    const maha = chart.dashas.find((d) => probeIso >= d.startDate && probeIso <= d.endDate) || chart.currentDasa.maha;
    const bhukti = maha.subPeriods?.find((b) => probeIso >= b.startDate && probeIso <= b.endDate) || chart.currentDasa.bhukti;
    const res = computeInternalScore(chart, maha.lord, bhukti.lord, probe);
    if (res.score >= 66) {
      const my = formatMonthYear(probeIso, lang);
      if (lang === 'ta') return `${my} முதல் தெளிவும் புதிய வாய்ப்புகளும் வேகமெடுக்கும்.`;
      if (lang === 'tanglish') return `${my} lerndhu nalla relief-um pudhu vaaippugalum arambikkum.`;
      return `Clear relief and stronger momentum open up around ${my}.`;
    }
  }
  const fallback = formatMonthYear(chart.currentDasa.bhukti.endDate, lang);
  if (lang === 'ta') return `${fallback} வாக்கில் ஒரு முக்கியமான நல்ல மாற்றம் தொடங்கும்.`;
  if (lang === 'tanglish') return `${fallback} pakkam oru mukkiyamaana nalla maattram varum.`;
  return `A meaningful upward shift begins around ${fallback}.`;
}

function buildCopyForPhase(
  theme: 'career' | 'wealth' | 'relationships' | 'stability' | 'growth' | 'rest',
  mood: PhaseMood,
  lang: Language,
  startIso: string,
  endIso: string,
  turningPointText: string
): { headline: string; overview: string; wins: string[]; cautions: string[]; actionsNow: string[]; turningPoint: string } {
  const endLabel = formatMonthYear(endIso, lang);
  const startLabel = formatMonthYear(startIso, lang);

  if (lang === 'ta') {
    const map = {
      career: {
        headline: 'தொழில் உயர்வு & அங்கீகாரக் காலம்',
        overview: 'தாமதமான பதவி, சம்பள உயர்வு மற்றும் பொறுப்பு மாற்றங்கள் நேரடியாகக் கைகூடும் காலகட்டம் இது.',
        wins: [
          'வேலை அல்லது வியாபாரத்தில் புதிய பொறுப்புகள், பதவி உயர்வு அல்லது நல்ல மாற்றம் கிடைக்கும்.',
          'வருமானம் சீராக உயர்ந்து, சேமிப்பும் நம்பிக்கையும் அதிகரிக்கும்.',
          'முக்கியமான நபர்கள் மற்றும் குடும்பத்தினரின் முழு ஆதரவு கிடைக்கும்.',
        ],
        cautions: [
          'அதிக பணிச்சூழலால் தூக்கக் குறைவு அல்லது அலைச்சல் ஏற்படலாம்.',
          'வெற்றி நேரத்தில் அவசரப்பட்டு பெரிய வாக்குறுதிகளைத் தவிர்க்கவும்.',
        ],
        actionsNow: [
          'புதிய வேலைக்கு முயற்சிக்கவோ, பெரிய திட்டத்தைத் தொடங்கவோ இது சிறந்த நேரம்.',
          'வருமானத்தின் ஒரு பகுதியை இப்போதே பாதுகாப்பாகச் சேமித்து வையுங்கள்.',
          'குடும்பத்துடன் நேரம் செலவிட்டு மன அமைதியைப் பாதுகாத்துக்கொள்ளுங்கள்.',
        ],
      },
      wealth: {
        headline: 'பண வரவு & பொருளாதார முன்னேற்றம்',
        overview: 'தடைபட்ட பண விஷயங்கள் சீராகி, வாழ்க்கைத் தரம் உயரத் தொடங்கும் நன்மை தரும் காலம்.',
        wins: [
          'எதிர்பார்த்த பண வரவு, நிலுவைத் தொகை அல்லது புதிய வருமான வழி திறக்கும்.',
          'சொத்து, வாகனம் அல்லது வீடு தொடர்பான நல்ல முன்னேற்றம் காணலாம்.',
          'குடும்பத்தில் மகிழ்ச்சியும் நிம்மதியான சூழலும் நிலவும்.',
        ],
        cautions: [
          'நண்பர்கள் அல்லது தெரிந்தவர்கள் கேட்டால் பெரிய தொகையைக் கடனாகக் கொடுக்க வேண்டாம்.',
          'தேவையற்ற ஆடம்பர செலவுகளைக் கட்டுப்படுத்துவது நல்லது.',
        ],
        actionsNow: [
          'பழைய கடன்களை அடைக்கவும் நீண்டகால சேமிப்பைத் தொடங்கவும் முன்னுரிமை கொடுங்கள்.',
          'எல்லா பண ஒப்பந்தங்களையும் எழுத்துப்பூர்வமாகவும் தெளிவாகவும் வைத்துக்கொள்ளுங்கள்.',
        ],
      },
      relationships: {
        headline: 'குடும்ப அமைதி & அன்பான உறவுகள்',
        overview: 'வீட்டிலும் உறவுகளிலும் புரிதலும் நெருக்கமும் அதிகரிக்கும் இனிமையான காலகட்டம்.',
        wins: [
          'திருமணப் பேச்சு, குடும்பச் சுப காரியங்கள் அல்லது உறவுகளில் நல்ல முன்னேற்றம் ஏற்படும்.',
          'பழைய மனக்கசப்புகள் நீங்கி, மன அமைதியும் மகிழ்ச்சியும் திரும்பும்.',
          'பயணம் மற்றும் புதிய நண்பர்கள் மூலம் நல்ல அனுபவங்கள் கிடைக்கும்.',
        ],
        cautions: [
          'சிறிய வார்த்தைகளால் வீண் மன வருத்தம் வராமல் நிதானமாகப் பேசுங்கள்.',
          'மற்றவர்களின் உணர்ச்சிக்கு மதிப்பளித்து முடிவுகளை எடுங்கள்.',
        ],
        actionsNow: [
          'குடும்ப விஷயங்களில் திறந்த மனதுடன் உரையாடுங்கள்.',
          'வேலைக்கும் குடும்பத்திற்கும் சமமான நேரத்தை ஒதுக்குங்கள்.',
        ],
      },
      growth: {
        headline: 'படிப்படியான வளர்ச்சி & புதிய தெளிவு',
        overview: 'பெரிய ஆரவாரம் இல்லாவிட்டாலும், உறுதியான அடித்தளத்தை உருவாக்கும் நல்ல காலம் இது.',
        wins: [
          'எந்தத் துறையிலும் மெதுவாக ஆனால் நிலையான முன்னேற்றம் கிடைக்கும்.',
          'புதிய திறன்களைக் கற்றுக்கொள்ளவும் நல்ல வாய்ப்புகளைத் தயார் செய்யவும் முடியும்.',
          'உறவுகளில் இருந்த குழப்பங்கள் கொஞ்சம் கொஞ்சமாகக் குறையும்.',
        ],
        cautions: [
          'உடனடி முடிவு வரவில்லை என்று மனம் தளர வேண்டாம்.',
          'சோர்வு ஏற்பட்டால் போதுமான ஓய்வு எடுத்துக்கொள்ளுங்கள்.',
        ],
        actionsNow: [
          'ஒரே நேரத்தில் பல வேலைகளை எடுக்காமல் முக்கியமான இரண்டு விஷயங்களில் கவனம் செலுத்துங்கள்.',
          'ஆரோக்கியப் பழக்கவழக்கங்களையும் தினசரி நடைப்பயிற்சியையும் தொடருங்கள்.',
        ],
      },
      stability: {
        headline: 'சீரான நிலை & அடித்தளம் அமைக்கும் காலம்',
        overview: 'இருக்கும் நிலையைப் பாதுகாத்து, அடுத்த பெரிய உயர்வுக்குத் தயாராகும் அமைதியான காலம்.',
        wins: [
          'தினசரி வாழ்க்கை சீராகவும் கட்டுப்பாடாகவும் செல்லும்.',
          'பணப் பிரச்சனைகள் பெரிதாகாமல் சமாளிக்கும் திறன் கூடும்.',
          'சரியான நபர்களிடம் இருந்து நல்ல ஆலோசனை கிடைக்கும்.',
        ],
        cautions: [
          'அதிக ஆபத்து உள்ள முதலீடுகள் அல்லது திடீர் வேலை மாற்றத்தை இப்போது ஒத்திவையுங்கள்.',
          'வேலையிடத்தில் மற்றவர்களுடன் வீண் விவாதத்தைத் தவிர்க்கவும்.',
        ],
        actionsNow: [
          'மாதாந்திர செலவுக் கணக்கைத் தெளிவாகப் பராமரியுங்கள்.',
          'நடைமுறையில் உள்ள வேலைகளை நேர்த்தியாக முடித்து உங்கள் நம்பகத்தன்மையை உயர்த்துங்கள்.',
        ],
      },
      rest: {
        headline: 'பொறுமை & பாதுகாப்புக் காலம்',
        overview: 'இது பயப்பட வேண்டிய நேரம் அல்ல — வேகத்தைக் குறைத்து உங்களைப் பாதுகாப்பாக வழிநடத்தும் காலம்.',
        wins: [
          'யார் உண்மையாக உங்களுடன் இருக்கிறார்கள் என்பது தெளிவாகப் புரியும்.',
          'மன உறுதி மற்றும் வாழ்க்கை அனுபவம் முன்பை விட வலுவாகும்.',
          'முக்கியமான விஷயங்களில் பொறுமை காத்தால் பெரிய நஷ்டங்களைத் தவிர்க்கலாம்.',
        ],
        cautions: [
          'எதிர்பாராத செலவுகள் அல்லது வேலை சார்ந்த தாமதங்கள் தோன்றலாம்.',
          'சோர்வு, மன அழுத்தம் அல்லது தவறான புரிதல்கள் ஏற்பட வாய்ப்புண்டு — கவனமாக இருங்கள்.',
          `${endLabel} வரை உணர்ச்சிவசப்பட்டு அவசர முடிவுகளை எடுக்க வேண்டாம்.`,
        ],
        actionsNow: [
          'கடன் கொடுப்பதையும், திடீர் முதலீடுகளையும், கோபமான வார்த்தைகளையும் தவிருங்கள்.',
          'தூக்கம், உணவு மற்றும் உடல்நலத்திற்கு முதல் முக்கியத்துவம் கொடுங்கள்.',
          'தினமும் அமைதியாகச் சிறிது நேரம் ஒதுக்கி மனத் தெளிவுடன் செயல்படுங்கள்.',
        ],
      },
    };
    const chosen = mood === 'caution' ? map.rest : map[theme];
    return { ...chosen, turningPoint: turningPointText };
  }

  if (lang === 'tanglish') {
    const map = {
      career: {
        headline: 'Career Rise & Recognition Time',
        overview: 'Delayed promotions, pay upgrades, and sharper authority actually start landing in this window.',
        wins: [
          'Job illana business-la new responsibility, promotion, or nalla upgrade chance varum.',
          'Income steady-a increase aagi savings & confidence romba strong aagum.',
          'Senior people & family support smooth-a kidaikkum.',
        ],
        cautions: [
          'Work load jaasthi aagalaam — rest & sleep miss pannaadheenga.',
          'Success mood-la romba risky commitments avoid pannunga.',
        ],
        actionsNow: [
          'Job switch try panna or pudhu project launch panna idhu nalla time.',
          'Income varrapove oru fixed savings set pannikonga.',
          'Family kooda time spend panni balance keep pannunga.',
        ],
      },
      wealth: {
        headline: 'Financial Breakthrough & Comfort',
        overview: 'Stuck-a irundha money matters clear aagi comfort increase aagura nalla phase.',
        wins: [
          'Pending payments, bonus, or new income stream open aagum.',
          'Property, vehicle, or home comfort-la positive progress irukkum.',
          'Veetula peace of mind & happiness strong-a irukkum.',
        ],
        cautions: [
          'Friends/relatives-ku periya amount kadan kodukkaadheenga.',
          'Impulse shopping & show-off expenses control pannunga.',
        ],
        actionsNow: [
          'Old loans clear panradhu & long-term saving start panradhu best move.',
          'Ella money deals-um clear-a written record vachukonga.',
        ],
      },
      relationships: {
        headline: 'Family Peace & Warm Relationships',
        overview: 'Love, marriage, and family bond romba smooth-a & caring-a irukkira phase.',
        wins: [
          'Marriage talks, family celebrations, or partner bond-la nalla progress varum.',
          'Old misunderstandings clear aagi mental peace kidaikkum.',
          'Pleasant travel and supportive new connections varum.',
        ],
        cautions: [
          'Small arguments-la harsh words use pannaama calm-a pesunga.',
          'Overthinking avoid panni clear communication vachukonga.',
        ],
        actionsNow: [
          'Important matters-la partner/family kooda open-a pesunga.',
          'Work-life balance careful-a maintain pannunga.',
        ],
      },
      growth: {
        headline: 'Steady Progress & Fresh Clarity',
        overview: 'Big rush illaama, slow & solid-a life build panra reassuring period.',
        wins: [
          'Work & finances steady-a improve aagum.',
          'New skills learn panni next big jump-ku ready aagalaam.',
          'Mind clarity konjam konjama improve aagum.',
        ],
        cautions: [
          'Fast results varala-nu worry pannaadheenga.',
          'Health fatigue vandhaa proper rest edunga.',
        ],
        actionsNow: [
          'Too many tasks edukkaama top 2 goals-la mattum focus pannunga.',
          'Daily walking & simple healthy routine keep pannunga.',
        ],
      },
      stability: {
        headline: 'Foundation & Careful Consolidation',
        overview: 'Irukkira stability-a kaappaathi, next big move-ku plan podra calm phase.',
        wins: [
          'Daily routine smooth-a & manageable-a pogum.',
          'Unexpected stress handle panra maturity increase aagum.',
          'Right timing-la useful advice kidaikkum.',
        ],
        cautions: [
          'High-risk investments or sudden job quit ippo hold pannunga.',
          'Office politics / unwanted debates skip pannunga.',
        ],
        actionsNow: [
          'Monthly budget track panni unnecessary leaks stop pannunga.',
          'Current work-a clean-a finish panni trust build pannunga.',
        ],
      },
      rest: {
        headline: 'Patience & Protection Period',
        overview: 'Bayapada vendaam — speed konjam kurachu careful-a nadandhukka vendiya phase.',
        wins: [
          'Life-la yaar real support-nu romba clear-a theriyum.',
          'Inner patience & decision strength romba valuvagum.',
          'Calm-a irundhaa periya losses easy-a avoid pannalaam.',
        ],
        cautions: [
          'Unexpected expenses or temporary work delays varalaam.',
          'Tiredness, stress, or small misunderstandings-la kavanam thevai.',
          `${endLabel} varai emotional sudden decisions edukkaadheenga.`,
        ],
        actionsNow: [
          'Kadan kodukkiradhu, sudden risky money moves, & angry replies avoid pannunga.',
          'Sleep, simple food, & health check-ups-ku priority kodunga.',
          `Oru nalla relief ${startLabel}–${endLabel} kulla konjam konjama varum — porumaiya irunga.`,
        ],
      },
    };
    const chosen = mood === 'caution' ? map.rest : map[theme];
    return { ...chosen, turningPoint: turningPointText };
  }

  // English (Simple, Warm, Zero Jargon)
  const map = {
    career: {
      headline: 'Career Rise & Recognition Window',
      overview: 'Delayed role upgrades, stronger pay, and real decision-making authority open up cleanly here.',
      wins: [
        'Fresh job offers, promotions, or meaningful business growth open up.',
        'Income rises steadily and your long-term confidence grows stronger.',
        'Support from senior people, mentors, and family comes more easily.',
      ],
      cautions: [
        'Busy schedules can bring late nights and mental tiredness if you skip rest.',
        'Avoid rushing into overly big promises while momentum feels high.',
      ],
      actionsNow: [
        'Great window to apply for a better role, negotiate pay, or launch a planned project.',
        'Save a fixed portion of every new gain right away.',
        'Protect quiet family time so success brings peace, not burnout.',
      ],
    },
    wealth: {
      headline: 'Financial Breakthrough & Comfort',
      overview: 'Blocked money matters begin to ease and everyday comfort improves noticeably.',
      wins: [
        'Delayed payments, extra income, or better financial flow arrive.',
        'Positive progress around property, a home upgrade, or a vehicle purchase.',
        'Warmth, reassurance, and happier energy return at home.',
      ],
      cautions: [
        'Avoid lending large sums casually to friends or acquaintances.',
        'Watch impulse spending so your new savings actually stay with you.',
      ],
      actionsNow: [
        'Focus on clearing old dues and locking in steady long-term savings.',
        'Keep all financial agreements clear and written down.',
      ],
    },
    relationships: {
      headline: 'Family Peace & Warm Relationships',
      overview: 'A gentle, comforting chapter where emotional closeness and harmony deepen naturally.',
      wins: [
        'Encouraging progress in marriage talks, love life, or family celebrations.',
        'Old misunderstandings soften and daily home life feels calmer.',
        'Pleasant short trips and uplifting new friendships enter your life.',
      ],
      cautions: [
        'Small misunderstandings can sting if spoken in a hurried tone — pause before replying.',
        'Avoid overthinking other people’s moods when things are actually fine.',
      ],
      actionsNow: [
        'Have honest, calm heart-to-heart talks with loved ones.',
        'Give equal space to personal rest and family moments.',
      ],
    },
    growth: {
      headline: 'Steady Progress & Fresh Clarity',
      overview: 'Not loud overnight change, but steady, dependable wins that build real peace of mind.',
      wins: [
        'Consistent improvement in day-to-day work and personal focus.',
        'Good energy for learning practical skills that prepare you for a bigger jump.',
        'Lingering confusion starts lifting step by step.',
      ],
      cautions: [
        'Do not get discouraged if one important approval takes an extra few weeks.',
        'Listen to your body early when stress or low energy shows up.',
      ],
      actionsNow: [
        'Pick your top two priorities instead of stretching yourself across everything.',
        'Keep simple daily habits like walking, water, and regular sleep.',
      ],
    },
    stability: {
      headline: 'Foundation & Consolidation Period',
      overview: 'A calm stretch meant for protecting what you have built and preparing smartly for the next leap.',
      wins: [
        'Daily routines feel more predictable and easier to manage.',
        'You stay calm under pressure and make wiser long-term choices.',
        'Practical advice from the right people helps you avoid detours.',
      ],
      cautions: [
        'Hold off on high-risk bets or sudden unplanned career exits.',
        'Step back from workplace gossip or stubborn arguments.',
      ],
      actionsNow: [
        'Review your monthly expenses and trim small unnecessary leaks.',
        'Finish existing commitments cleanly to build lasting trust.',
      ],
    },
    rest: {
      headline: 'Patience & Protection Period',
      overview: 'A tight stretch where rushed bets, unreturned loans, and blunt arguments backfire fast — protect cash and energy first.',
      wins: [
        'Masks drop clearly — you spot exactly who shows up vs. who only talks.',
        'Cutting draining commitments now prevents a much bigger setback later.',
        'Calm documentation and patience save real money and reputation.',
      ],
      cautions: [
        'Unexpected expenses or slower paperwork/approvals may test your patience.',
        'Watch for workplace stress, health fatigue, or quick misunderstandings.',
        `Avoid sudden emotional decisions or big financial risks through ${endLabel}.`,
      ],
      actionsNow: [
        'Avoid lending money, taking big gambles, or reacting angrily during tense talks.',
        'Prioritize sleep, simple meals, and routine health check-ups.',
        'Keep your days steady and simple — relief builds step by step.',
      ],
    },
  };

  const chosen = mood === 'caution' ? map.rest : map[theme];
  return { ...chosen, turningPoint: turningPointText };
}

function makePhaseCard(
  id: string,
  sectionLabel: string,
  chart: JathagamChart,
  mahaLord: PlanetId,
  bhuktiLord: PlanetId,
  startDate: string,
  endDate: string,
  sampleDate: Date,
  lang: Language,
  fullDates = true
): PlainLifePhaseCard {
  const internal = computeInternalScore(chart, mahaLord, bhuktiLord, sampleDate);
  const mood = moodFromScore(internal.score);
  const turningPoint =
    mood === 'caution'
      ? findNextReliefDate(chart, sampleDate.toISOString().slice(0, 10), lang)
      : lang === 'ta'
        ? `${formatMonthYear(endDate, lang)} வாக்கில் அடுத்த புதிய கட்டம் தொடங்கும் — அதற்கு முன் இந்த வாய்ப்பை முழுமையாகப் பயன்படுத்துங்கள்.`
        : lang === 'tanglish'
          ? `${formatMonthYear(endDate, lang)} pakkam next phase start aagum — adharku munnadi indha momentum-a use pannikonga.`
          : `The next major shift arrives around ${formatMonthYear(endDate, lang)} — make the most of this stretch before then.`;

  const copy = buildCopyForPhase(internal.domTheme, mood, lang, startDate, endDate, turningPoint);
  const dateRange = fullDates
    ? `${formatFullDate(startDate, lang)} → ${formatFullDate(endDate, lang)}`
    : `${formatMonthYear(startDate, lang)} → ${formatMonthYear(endDate, lang)}`;

  return {
    id,
    sectionLabel,
    headline: copy.headline,
    mood,
    moodLabel: getMoodLabel(mood, lang),
    dateRange,
    startDate,
    endDate,
    score: internal.score,
    overview: copy.overview,
    wins: copy.wins,
    cautions: copy.cautions,
    turningPoint: copy.turningPoint,
    actionsNow: copy.actionsNow,
  };
}

export function buildPlainLifeTimeline(
  chart: JathagamChart,
  lang: Language
): PlainLifeTimelineData {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  // 1. Current Major Life Chapter (Active Mahadasha + Bhukti combined with live sky)
  const chapterMid = new Date(
    (new Date(`${chart.currentDasa.bhukti.startDate}T12:00:00Z`).getTime() +
      new Date(`${chart.currentDasa.bhukti.endDate}T12:00:00Z`).getTime()) /
      2
  );
  const currentChapter = makePhaseCard(
    'current-chapter',
    lang === 'ta'
      ? 'தற்போதைய முக்கிய வாழ்க்கை அத்தியாயம்'
      : lang === 'tanglish'
        ? 'Current Major Life Chapter'
        : 'Current Major Life Chapter',
    chart,
    chart.currentDasa.maha.lord,
    chart.currentDasa.bhukti.lord,
    chart.currentDasa.bhukti.startDate,
    chart.currentDasa.bhukti.endDate,
    Number.isFinite(chapterMid.getTime()) ? chapterMid : now,
    lang,
    true
  );

  // 2. This Year's & Current Month's Shifting Wave (Live Gochara + Active Antara)
  const currentWave = makePhaseCard(
    'current-wave',
    lang === 'ta'
      ? 'இந்த ஆண்டு & மாதத்தின் மாற்ற அலை'
      : lang === 'tanglish'
        ? 'This Year & Month Shifting Wave'
        : "This Year's & Current Month's Shifting Wave",
    chart,
    chart.currentDasa.bhukti.lord,
    chart.currentDasa.antara.lord,
    chart.currentDasa.antara.startDate,
    chart.currentDasa.antara.endDate,
    now,
    lang,
    true
  );

  // 3. Upcoming Timeline Roadmap (Next 5–10 years date-wise life phases)
  const roadmap: PlainLifePhaseCard[] = [];
  const horizonYear = now.getUTCFullYear() + 10;
  const horizonIso = `${horizonYear}-12-31`;

  for (const maha of chart.dashas) {
    if (!maha.subPeriods) continue;
    for (const bhukti of maha.subPeriods) {
      if (bhukti.endDate <= todayIso) continue;
      if (bhukti.startDate > horizonIso) break;
      if (bhukti.startDate === chart.currentDasa.bhukti.startDate && bhukti.endDate === chart.currentDasa.bhukti.endDate) {
        continue;
      }

      const bMid = new Date(
        (new Date(`${bhukti.startDate}T12:00:00Z`).getTime() +
          new Date(`${bhukti.endDate}T12:00:00Z`).getTime()) /
          2
      );
      roadmap.push(
        makePhaseCard(
          `phase-${roadmap.length + 1}-${bhukti.startDate}`,
          lang === 'ta'
            ? `வரும் கட்டம் ${roadmap.length + 1}`
            : lang === 'tanglish'
              ? `Upcoming Phase ${roadmap.length + 1}`
              : `Upcoming Phase ${roadmap.length + 1}`,
          chart,
          maha.lord,
          bhukti.lord,
          bhukti.startDate,
          bhukti.endDate,
          bMid,
          lang,
          false
        )
      );
      if (roadmap.length >= 6) break;
    }
    if (roadmap.length >= 6) break;
  }

  return {
    currentChapter,
    currentWave,
    roadmap,
    hasCautionActive:
      currentChapter.mood === 'caution' ||
      currentWave.mood === 'caution' ||
      roadmap.some((r) => r.mood === 'caution'),
  };
}

