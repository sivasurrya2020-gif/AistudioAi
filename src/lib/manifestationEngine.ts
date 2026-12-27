import {
  Dignity,
  JathagamChart,
  Language,
  ManifestationProfile,
  ManifestationTechniqueId,
  PlanetId,
} from '../types/astro';
import { getPublicSingleRemedy } from './singleRemedy';
import { RASIS } from './constants';

const DIGNITY_PTS: Record<Dignity, number> = {
  Exalted: 26,
  Own: 20,
  Friendly: 12,
  Neutral: 4,
  Enemy: -8,
  Debilitated: -16,
};

const clamp = (val: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(val)));

function getPlanet(chart: JathagamChart, id: PlanetId) {
  return chart.planets.find((p) => p.id === id) || chart.planets[0];
}

function getHouse(chart: JathagamChart, num: number) {
  return chart.houses.find((h) => h.houseNumber === num) || chart.houses[0];
}

function getShadbala(chart: JathagamChart, id: PlanetId): number {
  return chart.shadbala.find((s) => s.planet === id)?.scorePercent ?? 52;
}

function scoreHouseWiring(chart: JathagamChart, houseNum: number): number {
  const h = getHouse(chart, houseNum);
  const lordP = getPlanet(chart, h.lord);
  const lordShad = getShadbala(chart, h.lord);
  const sav = chart.ashtakavarga.sarvaByHouse[houseNum - 1] ?? 28;
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];
  const benOcc = h.occupants.filter((p) => benefics.includes(p)).length;
  const malOcc = h.occupants.filter((p) => ['Saturn', 'Mars', 'Rahu', 'Ketu'].includes(p)).length;
  const jupAsp = h.aspectedBy.includes('Jupiter') ? 10 : 0;
  const placementBonus = [1, 2, 4, 5, 9, 10, 11].includes(h.lordHouse) ? 8 : [6, 8, 12].includes(h.lordHouse) ? -9 : 0;

  return clamp(
    50 +
      DIGNITY_PTS[lordP.dignity] * 0.75 +
      (lordShad - 50) * 0.45 +
      (sav - 28) * 1.8 +
      benOcc * 7 -
      malOcc * 4 +
      jupAsp +
      placementBonus,
    18,
    98
  );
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
    const bhukti = maha.subPeriods?.find((b) => iso >= b.startDate && iso <= b.endDate) || chart.currentDasa.bhukti;
    const antara = bhukti.subPeriods?.find((a) => iso >= a.startDate && iso <= a.endDate) || chart.currentDasa.antara;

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

const manifestationCache = new Map<string, ManifestationProfile>();
const MANIFEST_CACHE_MAX = 40;

/**
 * Pure deterministic Manifestation & Subconscious Wiring Engine.
 * Evaluates 11th, 5th, Moon/12th, 2nd, 3rd/Mercury, 1st/9th/10th, D9, and live Dasa/Gochara
 * silently behind the scenes — zero astrology jargon exposed in user-facing fields.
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
  ].join('|');

  const cached = manifestationCache.get(cacheKey);
  if (cached) return cached;

  const h11 = getHouse(chart, 11);
  const h5 = getHouse(chart, 5);
  const h12 = getHouse(chart, 12);
  const h2 = getHouse(chart, 2);
  const h3 = getHouse(chart, 3);
  const moon = getPlanet(chart, 'Moon');
  const mercury = getPlanet(chart, 'Mercury');
  const saturn = getPlanet(chart, 'Saturn');
  const rahu = getPlanet(chart, 'Rahu');
  const ketu = getPlanet(chart, 'Ketu');

  // 1. Internal scores
  const eleventhHouseScore = scoreHouseWiring(chart, 11);
  const fifthHouseScore = scoreHouseWiring(chart, 5);

  const h12Score = scoreHouseWiring(chart, 12);
  const moonStrength = clamp(50 + DIGNITY_PTS[moon.dignity] * 0.7 + (getShadbala(chart, 'Moon') - 50) * 0.55, 20, 96);
  const waterBonus = [3, 7, 11].includes(moon.rasiIndex) ? 11 : 0;
  const moonAndTwelfthScore = clamp(moonStrength * 0.58 + h12Score * 0.42 + waterBonus, 20, 98);

  const overthinkingRiskScore = clamp(
    42 +
      ([6, 8, 12].includes(moon.house) ? 18 : 0) +
      (moon.house === rahu.house || moon.house === saturn.house || moon.house === ketu.house ? 19 : 0) +
      (h12.occupants.includes('Rahu') || h12.occupants.includes('Saturn') || h12.occupants.includes('Moon') ? 10 : 0) +
      (moon.dignity === 'Debilitated' || moon.dignity === 'Enemy' ? 12 : 0) -
      (moon.house === getPlanet(chart, 'Jupiter').house || getHouse(chart, moon.house).aspectedBy.includes('Jupiter') ? 12 : 0),
    18,
    96
  );

  const secondHouseSpeechScore = clamp(
    scoreHouseWiring(chart, 2) + (getHouse(chart, 2).occupants.includes('Jupiter') || getHouse(chart, 2).occupants.includes('Sun') ? 9 : 0),
    20,
    98
  );

  const h3Score = scoreHouseWiring(chart, 3);
  const mercStrength = clamp(50 + DIGNITY_PTS[mercury.dignity] * 0.75 + (getShadbala(chart, 'Mercury') - 50) * 0.55, 20, 98);
  const thirdHouseMercuryScore = clamp(h3Score * 0.48 + mercStrength * 0.52, 20, 98);

  const h1Score = scoreHouseWiring(chart, 1);
  const h9Score = scoreHouseWiring(chart, 9);
  const h10Score = scoreHouseWiring(chart, 10);
  const identityActionScore = clamp(h1Score * 0.28 + h9Score * 0.30 + h10Score * 0.42, 20, 98);

  // Active Dasa-Bhukti & Gochara momentum
  const mahaShad = getShadbala(chart, chart.currentDasa.maha.lord);
  const bhuktiShad = getShadbala(chart, chart.currentDasa.bhukti.lord);
  const favTransits = chart.gochara.filter((t) => t.status === 'Favorable').length;
  const hardTransits = chart.gochara.filter((t) => t.status === 'Challenging').length;
  const mahaP = getPlanet(chart, chart.currentDasa.maha.lord);
  const bhuktiP = getPlanet(chart, chart.currentDasa.bhukti.lord);

  const currentTimingScore = clamp(
    48 +
      (mahaShad - 50) * 0.32 +
      (bhuktiShad - 50) * 0.38 +
      DIGNITY_PTS[bhuktiP.dignity] * 0.45 +
      ([1, 2, 5, 9, 10, 11].includes(bhuktiP.house) ? 8 : [6, 8, 12].includes(bhuktiP.house) ? -11 : 0) +
      (favTransits - hardTransits) * 4,
    18,
    96
  );

  // 2. Deterministic selection of Primary #1 Technique
  const candidates: { id: ManifestationTechniqueId; score: number }[] = [
    { id: 'night_visualization', score: moonAndTwelfthScore + (overthinkingRiskScore < 72 ? 6 : -6) },
    { id: 'clarity_scripting', score: thirdHouseMercuryScore + (fifthHouseScore >= 62 ? 5 : 0) },
    { id: 'spoken_conviction', score: secondHouseSpeechScore + (h1Score >= 62 ? 4 : 0) },
    { id: 'action_anchoring', score: identityActionScore + (eleventhHouseScore >= 64 ? 4 : 0) },
    {
      id: 'brahma_muhurtham_release',
      score: overthinkingRiskScore * 0.72 + h9Score * 0.36 + (currentTimingScore < 52 ? 10 : 0),
    },
  ];
  candidates.sort((a, b) => b.score - a.score);
  const primaryId = candidates[0].id;

  const phaseMode: ManifestationProfile['phaseMode'] =
    currentTimingScore >= 68 ? 'fast_track' : currentTimingScore >= 49 ? 'steady' : 'foundation';

  const goldenMonths = computeUpcomingGoldenMonths(chart, language);
  const singleRemedy = getPublicSingleRemedy(chart, language);
  const d9Lagna = RASIS[chart.vargas.D9.lagnaRasiIndex]?.name.split(' ')[0] || '—';

  const isTa = language === 'ta';
  const isTg = language === 'tanglish';

  const techniqueCopy: Record<
    ManifestationTechniqueId,
    {
      title: string;
      why: string;
      duration: string;
      bestTime: string;
      doSteps: string[];
      stopList: string[];
      waste: { title: string; whyItBackfires: string }[];
    }
  > = {
    night_visualization: {
      title: isTa
        ? 'தூங்கும் முன் மனத்திரை காட்சி முறை (Night Mental Movie)'
        : isTg
          ? 'Night Pre-Sleep Mental Movie (Visualization)'
          : 'Pre-Sleep Mental Movie (Night Visualization)',
      why: isTa
        ? 'உங்கள் ஆழ்மனம் தூங்குவதற்கு 10 நிமிடங்கள் முன்பு மிகத் தெளிவாகவும் உணர்ச்சிபூர்வமாகவும் செய்திகளை உள்வாங்குகிறது. வார்த்தைகளைவிட உண்மையான காட்சி மற்றும் உணர்ச்சி உங்கள் இலக்கை வேகமாக உள்ளே பதிவு செய்கிறது.'
        : isTg
          ? 'Unga subconscious mind thoongurathuku 10 mins munnadi romba sharp-a emotional scenes-a absorb pannum. Dry words-a vida vivid mental scenes unga goal-a fast-a lock pannum.'
          : 'Your subconscious mind is unusually receptive in the quiet 10 minutes right before sleep. Vivid emotional scenes sink far deeper for you than repetitive words or rigid checklists.',
      duration: isTa ? '5–8 நிமிடங்கள்' : '5–8 mins',
      bestTime: isTa
        ? 'இரவு தூங்குவதற்கு முன் (விளக்கு அணைத்த அமைதி)'
        : isTg
          ? 'Night right before sleep (quiet dark room)'
          : 'Night right before falling asleep',
      doSteps: isTa
        ? [
            'தூங்கும் 10 நிமிடங்கள் முன் போனை ஒதுக்கி வைத்துவிட்டு கண்களை மூடி ஆழமாக 3 முறை மூச்சு விடுங்கள்.',
            'உங்கள் ஆசை ஏற்கனவே நடந்த பின் வரும் ஒரு 20 வினாடி உண்மையான காட்சியை மட்டும் (யாராவது வாழ்த்துவது / வங்கிச் செய்தி / நிம்மதியான புன்னகை) மனதில் ஓட்டுங்கள்.',
            'அந்த நிம்மதி மற்றும் நன்றி உணர்வுடன் அமைதியாகத் தூங்கிவிடுங்கள் — அடுத்த நாள் அதைப் பற்றி பதற்றமாக ஆராய வேண்டாம்.',
          ]
        : isTg
          ? [
              'Sleep-ku 10 mins munnadi phone-a side-la vachittu 3 slow calm breaths edunga.',
              'Wish already nadandhutta appuram varra oru short 20-second real scene-a feel panni paarunga (relief, smile, calm pride).',
              'Andha peace feeling-odave thoongidunga — next day desperate-a check pannaadheenga.',
            ]
          : [
              'Put your phone away 10 minutes before bed and take three slow, relaxing breaths.',
              'Replay one short 20-second everyday scene showing your wish already done — focus on the calm relief, not strain.',
              'Fall asleep holding that quiet gratitude and leave the outcome alone the next morning.',
            ],
      stopList: isTa
        ? [
            'ஒரே நாளில் அடிக்கடி “எப்போது நடக்கும்?” என்று பதற்றமாகச் சோதித்துக்கொள்வதை நிறுத்துங்கள்.',
            'பலவிதமான ஆசைகளை ஒரே நேரத்தில் குழப்பிக்கொள்ள வேண்டாம் — ஒரு நேரத்தில் ஒரே முக்கிய இலக்கு போதும்.',
            'நம்பிக்கை இல்லாத நபர்களிடம் உங்கள் திட்டத்தை முன்கூட்டியே விரிவாகப் பகிர வேண்டாம்.',
          ]
        : isTg
          ? [
              'Daily “eppo nadakkum?”-nu anxious-a results check panradha stop pannunga.',
              'Ore time-la 6 wishes mix pannaadheenga — pick 1 primary target at a time.',
              'Negative / skeptical friends kitta unga goal-a early-a reveal pannaadheenga.',
            ]
          : [
              'Stop anxiously checking for signs or asking “when will it happen?” every few hours.',
              'Stop splitting focus across five competing wishes at once — lock onto one clear scene.',
              'Stop telling skeptical friends or relatives your plans before momentum is visible.',
            ],
      waste: [
        {
          title: isTa ? 'கட்டாயமாக ஒரே வரியைத் திரும்பத் திரும்ப எழுதுதல்' : 'Forced Repetitive Copying',
          whyItBackfires: isTa
            ? 'இயந்திரத்தனமாக எழுதுவது உங்கள் கற்பனையை சலிப்படையச் செய்து, “இன்னும் கிடைக்கவில்லை” என்ற உணர்வைத் தூண்டும்.'
            : 'Mechanical copying drains your natural feeling and subtly reinforces the sense that the wish is still missing.',
        },
        {
          title: isTa ? 'கண்ணாடி முன் சத்தமாக வற்புறுத்திச் சொல்வது' : 'Loud Forced Affirmations',
          whyItBackfires: isTa
            ? 'உள்மனம் நம்பாத பெரிய வாக்கியங்களைச் சத்தமாகச் சொல்வது உங்களுக்குள்ளேயே எதிர்ப்பை உருவாக்கும்.'
            : 'Shouting statements your nervous system does not yet believe creates inner resistance instead of calm trust.',
        },
      ],
    },
    clarity_scripting: {
      title: isTa
        ? 'நிகழ்காலத் தெளிவு எழுத்து முறை (Clarity Scripting)'
        : isTg
          ? 'Present-Tense Clarity Scripting (Handwritten)'
          : 'Present-Tense Clarity Scripting (Handwritten)',
      why: isTa
        ? 'உங்கள் மூளை கையால் எழுதும் வார்த்தைகளையே மிகத் தெளிவாக நம்புகிறது. தெளிவற்ற ஆசைகளைவிட காகிதத்தில் தெளிவாக வடிக்கப்பட்ட திட்டத்தை உங்கள் மனம் மிக வேகமாக நடைமுறைப்படுத்தும்.'
        : isTg
          ? 'Unga brain kaiyala ezhudhara clear words-a romba fast-a plan-a maathum. Random daydreaming-a vida calm handwritten clarity unga execution-a double pannum.'
          : 'Your mind locks onto clarity when your hand writes it on paper. Putting an outcome into calm, concrete present-tense sentences turns vague wishes into practical daily focus.',
      duration: isTa ? '7–10 நிமிடங்கள்' : '7–10 mins',
      bestTime: isTa
        ? 'காலை 6:00–8:00 அல்லது இரவு அமைதியான நேரம்'
        : isTg
          ? 'Morning quiet desk time or calm evening'
          : 'Quiet morning hour before checking messages',
      doSteps: isTa
        ? [
            'தனி நோட்டுப் புத்தகத்தில் உங்கள் இலக்கை ஏற்கனவே அடைந்த மாதிரி 3–4 எளிய வரிகளைக் கையால் எழுதுங்கள்.',
            'கீழே “இன்று நான் எடுக்கும் ஒரே நேர்மையான செயல்” என்று ஒரு சிறிய நடைமுறை அடியை எழுதுங்கள்.',
            'நோட்டை மூடி வைத்துவிட்டு, நாள் முழுவதும் அந்த ஒரு செயலை அமைதியாக முடித்து விடுங்கள்.',
          ]
        : isTg
          ? [
              'Oru dedicated notebook-la goal already nadandhaa eppadi irukkumo adha 3–4 simple lines-la hand-write pannunga.',
              'Keezha “Innaiku naan edukkura 1 concrete step” nu oru tiny real action ezhudhunga.',
              'Notebook-a close pannittu, worry illaama andha 1 action-a finish pannunga.',
            ]
          : [
              'In a dedicated notebook, write 3–4 calm, plain sentences as if your outcome is already part of normal daily life.',
              'Right beneath it, write one realistic physical step you will complete today.',
              'Close the notebook without re-reading it obsessively, and go execute that single step.',
            ],
      stopList: isTa
        ? [
            'போன் நோட்ஸில் தட்டச்சு செய்வது போதாது — காகிதத்தில் எழுதுவதை அலட்சியப்படுத்த வேண்டாம்.',
            'ஒரே நாளில் பக்கம் பக்கமாக நீண்ட ஆசைப் பட்டியலை எழுதி மனதைச் சோர்வடையச் செய்யாதீர்கள்.',
            'எழுதிய பின் எந்த நடவடிக்கையும் எடுக்காமல் காத்திருக்க வேண்டாம்.',
          ]
        : isTg
          ? [
              'Phone notes-la type pannitu skip pannaadheenga — hand-writing brings real clarity.',
              'Long dramatic essays ezhudhi energy drain pannaadheenga — keep it 4 lines max.',
              'Paper-la ezhudhittu action edukkaama wait pannaadheenga.',
            ]
          : [
              'Do not replace handwriting with quick phone notes — your brain focuses deeper on paper.',
              'Avoid writing long dramatic wish lists that overwhelm you before the day starts.',
              'Never write your goal without pairing it to one real-world step the same day.',
            ],
      waste: [
        {
          title: isTa ? 'செயலின்றி வெறும் பகற்கனவு காணுதல்' : 'Passive Daydreaming Without Structure',
          whyItBackfires: isTa
            ? 'தெளிவான காகிதத் திட்டம் இல்லாத கற்பனைகள் உங்கள் நேரத்தை வீணடித்து குழப்பத்தையே வளர்க்கும்.'
            : 'Vague daydreaming scatters your sharp mental wiring and creates frustration without visible progress.',
        },
        {
          title: isTa ? 'பிறர் பாராட்ட எதிர்பார்த்து இலக்கைச் சொல்லுதல்' : 'Over-Talking Plans Before Starting',
          whyItBackfires: isTa
            ? 'பேசும்போதே உங்களுக்கு “செய்து முடித்த” திருப்தி கிடைத்துவிடுவதால், நிஜ உழைப்பு குறைந்துவிடும்.'
            : 'Talking about a goal too early tricks your mind into feeling satisfied before the work is done.',
        },
      ],
    },
    spoken_conviction: {
      title: isTa
        ? 'உறுதியான குரல் & கண்ணாடிப் பிரகடனம் (Spoken Conviction)'
        : isTg
          ? 'Spoken Conviction & Mirror Declaration'
          : 'Spoken Conviction & Mirror Declaration',
      why: isTa
        ? 'உங்கள் குரலுக்கும் வார்த்தைக்கும் இயற்கையான ஆற்றல் உண்டு. மனதில் உள்ள தயக்கத்தைத் தெளிவாக, அமைதியாக வாய்விட்டுச் சொல்லும்போது உங்கள் தன்னம்பிக்கையும் முடிவெடுக்கும் சக்தியும் நேரடியாக உயரும்.'
        : isTg
          ? 'Unga vaarthai & voice-ku natural authority power irukku. Calm-a, grounded-a vaaivittu sollumbodhu self-doubt cut aagi real confidence instantly boost aagum.'
          : 'Your spoken word carries unusual weight over your own nervous system. Hearing calm, grounded, everyday declarations in your own voice cuts doubt far faster than silent wishing.',
      duration: isTa ? '3–5 நிமிடங்கள்' : '3–5 mins',
      bestTime: isTa
        ? 'காலை குளித்து முடித்த பின் தனிமையில்'
        : isTg
          ? 'Morning right after freshening up (private room)'
          : 'Morning in private right after freshening up',
      doSteps: isTa
        ? [
            'கண்ணாடி முன் நேராக நின்று தோள்களைத் தளர்த்தி மெதுவாக 2 முறை மூச்சு விடுங்கள்.',
            'உங்கள் தனிப்பட்ட இலக்கை மிக இயல்பான தமிழ்/ஆங்கிலத்தில் (மந்திரம் அல்ல) 3 முறை அமைதியாகச் சொல்லுங்கள்.',
            'சொன்ன உடனே உங்களைப் பற்றிய ஒரு எதிர்மறை வாக்கியத்தையாவது அன்று முழுவதும் தவிர்த்து விடுங்கள்.',
          ]
        : isTg
          ? [
              'Mirror munnadi calm-a ninnu shoulders relax panni 2 deep breaths edunga.',
              'Unga custom everyday sentence-a (no mantra!) 3 times steady calm voice-la sollunga.',
              'Adhu appuram full day self-doubt / negative jokes about yourself cut pannunga.',
            ]
          : [
              'Stand calmly in front of a mirror, drop your shoulders, and take two steady breaths.',
              'Speak your grounded 3-line present-tense statement aloud three times in a calm, matter-of-fact voice (no shouting, no mantras).',
              'Catch yourself whenever you joke negatively about your own luck or money during the day.',
            ],
      stopList: isTa
        ? [
            '“எனக்கு எப்போதும் இப்படித்தான் நடக்கும்” என்ற எதிர்மறைப் பேச்சை முழுவதுமாக நிறுத்துங்கள்.',
            'பெரிய கற்பனைப் பொய்களைச் சொல்ல வேண்டாம் — உள்மனம் நம்பக்கூடிய எளிய வரிகளையே பேசுங்கள்.',
            'மற்றவர்களிடம் புகார் சொல்லி நேரத்தையும் வார்த்தை ஆற்றலையும் வீணடிக்காதீர்கள்.',
          ]
        : isTg
          ? [
              '“Enakku eppovum ipdi dhaan nadakkum” nu self-sabotage dialogue stop pannunga.',
              'Fake overly huge claims sollaadheenga — believable grounded lines mattum use pannunga.',
              'Others kitta constant complaints pesi voice energy waste pannaadheenga.',
            ]
          : [
              'Stop casual self-sabotaging phrases like “nothing ever works for me” or “I’m always unlucky.”',
              'Avoid extreme claims that feel fake — believable, grounded statements shift action faster.',
              'Stop venting repeatedly to people who enjoy watching you stay stuck.',
            ],
      waste: [
        {
          title: isTa ? 'மௌனமாக மட்டுமே கற்பனை செய்தல்' : 'Silent Passive Daydreaming',
          whyItBackfires: isTa
            ? 'வாய்விட்டுத் தெளிவு இல்லாத மௌனக் கற்பனை உங்கள் ஆற்றலை முழுமையாகத் தூண்டுவதில்லை.'
            : 'Keeping desires completely silent lets inner hesitation loop unchecked.',
        },
        {
          title: isTa ? 'அழுத்தம் தரும் நீண்ட பட்டியல் எழுதுதல்' : 'Overly Rigid Long Scripts',
          whyItBackfires: isTa
            ? 'நீண்ட வாக்கியங்களை மனப்பாடம் செய்ய முயலும்போது இயல்பான நம்பிக்கை குறைந்துவிடும்.'
            : 'Memorizing long scripts turns authentic conviction into a stressful chore.',
        },
      ],
    },
    action_anchoring: {
      title: isTa
        ? 'செயல் வழி அடையாளம் (Identity-First Action Anchoring)'
        : isTg
          ? 'Identity-First Action Anchoring ("Act As If")'
          : 'Identity-First Action Anchoring ("Act As If")',
      why: isTa
        ? 'உங்கள் மனம் வெறும் வார்த்தைகளாலோ கற்பனையாலோ திருப்தி அடையாது — சிறு நிஜச் செயல் நடக்கும்போதே “நான் தயாராக இருக்கிறேன்” என்று நம்பி வாய்ப்புகளைத் திறக்கும்.'
        : isTg
          ? 'Unga mind empty words-a nambaadhu — oru chinna real physical move nadandha udane dhaan “idhu real!” nu lock panni results fast-a open pannum.'
          : 'Your mind rejects empty daydreaming. It only believes a wish is real the moment your daily behavior shifts through one concrete, visible micro-action.',
      duration: isTa ? '10 நிமிடங்கள் (1 சிறு செயல்)' : '10 mins (1 micro-action)',
      bestTime: isTa
        ? 'காலை உங்கள் முதல் முக்கிய வேலையைத் தொடங்கும் முன்'
        : isTg
          ? 'Morning right before starting your workday'
          : 'Morning right before starting your main work block',
      doSteps: isTa
        ? [
            '“இதை ஏற்கனவே அடைந்த நபர் இன்று காலை முதலில் என்ன செய்வார்?” என்று உங்களையே கேளுங்கள்.',
            'தினமும் அந்த அடையாளத்திற்குப் பொருந்தும் ஒரு சிறிய நிஜச் செயலை (தொடர்பு / சேமிப்பு / மேசை ஒழுங்கு / விண்ணப்பம்) 10 நிமிடத்தில் முடியுங்கள்.',
            'கண்முன்னே தெரியும்படி ஒரு எளிய காட்சி நினைவூட்டலை (சிறு நோட்டு / வால்பேப்பர்) மட்டும் வைத்திருங்கள்.',
          ]
        : isTg
          ? [
              '“Indha goal already reach panna version of me innaiku enna 1 small step eduppaar?” nu kelunga.',
              '10 mins kulla andha 1 physical micro-action finish pannunga (call, save, tidy, apply, pitch).',
              'Simple visual cue mattum desk-la or wallpaper-la vachikonga.',
            ]
          : [
              'Ask once each morning: “What is the smallest concrete move my future self would make in the next 10 minutes?”',
              'Complete that single real-world step immediately (send the message, save the fixed sum, update the pitch, clean the workspace).',
              'Keep one subtle visual cue on your desk or phone screen to anchor that identity all day.',
            ],
      stopList: isTa
        ? [
            '“நல்ல நேரம் வரட்டும்” என்று செயலற்ற முறையில் காத்திருப்பதை நிறுத்துங்கள்.',
            'வெறும் ஊக்க வீடியோக்களைப் பார்த்துத் திருப்தி அடைவதை நிறுத்துங்கள்.',
            'பல திட்டங்களைத் தொடங்கி பாதியில் விடும் பழக்கத்தைத் தடுத்து ஒன்றிலேயே நில்லுங்கள்.',
          ]
        : isTg
          ? [
              '“Perfect mood / perfect time varattum” nu wait panradha stop pannunga.',
              'Motivation videos mattum paathittu action skip pannaadheenga.',
              'Ore time-la 4 plans start panni half-way quit pannaadheenga.',
            ]
          : [
              'Stop waiting to “feel motivated” or for perfect conditions before making the first small move.',
              'Stop consuming endless inspiration videos instead of doing 10 minutes of real execution.',
              'Stop abandoning active goals halfway when week-two progress looks quiet.',
            ],
      waste: [
        {
          title: isTa ? 'உழைப்பின்றி வெறும் கற்பனை மட்டும் செய்தல்' : 'Pure Visualization With Zero Action',
          whyItBackfires: isTa
            ? 'நிஜ நடவடிக்கை இல்லாத கற்பனை உங்களை எரிச்சலும் நம்பிக்கையின்மையுமே தரும்.'
            : 'Sitting still imagining results actually lowers your self-respect and momentum.',
        },
        {
          title: isTa ? 'கண்ணுக்குப் புலப்படாத நம்பிக்கைக்காகக் காத்திருத்தல்' : 'Waiting for Passive “Signs”',
          whyItBackfires: isTa
            ? 'உங்களுக்கான பாதை நகர்ந்த பின்னரே திறக்கும் — காத்திருந்தால் தாமதமாகும்.'
            : 'Your opportunities open *after* visible effort, never while waiting passively for luck.',
        },
      ],
    },
    brahma_muhurtham_release: {
      title: isTa
        ? 'பிரம்ம முகூர்த்த அமைதி & விடுவித்தல் (Quiet Clarity & Release)'
        : isTg
          ? 'Brahma Muhurtham Quiet Clarity & Detachment Release'
          : 'Brahma Muhurtham Quiet Clarity & Detachment Release',
      why: isTa
        ? 'உங்கள் மனம் மிக ஆழமாகவும் தீவிரமாகவும் சிந்திப்பதால், அதிகமாகத் துரத்துவதும் பதற்றப்படுவதுமே ஆசைகளைத் தடுக்கிறது. அதிகாலை அமைதியில் தெளிவாகக் கேட்டு விட்டுவிட்டால் வழிகள் இயல்பாகத் திறக்கும்.'
        : isTg
          ? 'Unga mind romba deep-a overthink panradhala desperate chasing dhaan wish-a block pannudhu. Early morning peace-la clear intention vachittu calm-a let go pannaa doors smooth-a open aagum.'
          : 'Because your mind runs deep and tends to overthink, anxious chasing is actually what pushes your desires away. Setting one calm intention before dawn and fully releasing worry clears that inner block.',
      duration: isTa ? '5–7 நிமிடங்கள்' : '5–7 mins',
      bestTime: isTa
        ? 'பிரம்ம முகூர்த்தம் (அதிகாலை 3:00 – 5:00 மணி)'
        : isTg
          ? 'Brahma Muhurtham (3:00 AM – 5:00 AM)'
          : 'Brahma Muhurtham (3:00 AM – 5:00 AM)',
      doSteps: isTa
        ? [
            'அதிகாலை 3:00 – 5:00 மணிக்குள்ளாக அமைதியான இடத்தில் அமர்ந்து 5 நிமிடங்கள் நிதானமாக மூச்சு விடுங்கள்.',
            'உங்கள் மனதில் உள்ள ஒரே முக்கிய ஆசையைத் தெளிவாக, சுருக்கமாக, அமைதியான மனதுடன் சமர்ப்பியுங்கள்.',
            '“சரியான வழியும் நேரமும் எனக்குத் திறக்கும்” என்று நம்பி, நாள் முழுவதும் கவலைப்படுவதை முழுமையாக விட்டுவிடுங்கள்.',
          ]
        : isTg
          ? [
              'Early morning 3:00 – 5:00 AM kulla quiet place-la okkaandhu 5 calm breaths edunga.',
              'Unga top 1 wish-a clear-a, simple-a, desperation illaama manasula sollunga.',
              '“Right timing-la sariyaana vazhi open aagum” nu full day overthinking-a release pannidunga.',
            ]
          : [
              'Sit quietly during Brahma Muhurtham (3:00 AM – 5:00 AM) and take five slow, unhurried breaths.',
              'State one crystal-clear wish sincerely without begging, rushing, or bargaining.',
              'Fully release the timeline worry afterward — spend the rest of the day handling your practical tasks calmly.',
            ],
      stopList: isTa
        ? [
            'இரவு தாமதமாகக் கவலைப்பட்டுக் கொண்டே ஆசைப்படுவதைத் தவிர்க்கவும்.',
            'அவசரப்பட்டு தகுதியில்லாத நபர்களிடம் அல்லது குறுக்கு வழிகளில் நம்பிக்கை வைக்க வேண்டாம்.',
            '“இது நடக்கவில்லை என்றால் என்ன ஆவது?” என்ற பயச் சிந்தனையைத் தொடர்ந்து ஓட விடாதீர்கள்.',
          ]
        : isTg
          ? [
              'Late-night stress mode-la desperately wish panradha avoid pannunga.',
              'Impatience naala wrong shortcuts or desperate deals edukkaadheenga.',
              '“Nadakkala-na enna aagum?” nu fear loop run pannaadheenga.',
            ]
          : [
              'Stop trying to manifest while exhausted or anxious late at night — it locks stress onto the goal.',
              'Stop taking rushed shortcuts out of impatience when results take a few extra weeks.',
              'Stop replaying “what if this fails?” scenarios in your head right after praying.',
            ],
      waste: [
        {
          title: isTa ? 'தினமும் 100 முறை கட்டாயமாக எழுதுவது' : 'Obsessive High-Repetition Rituals',
          whyItBackfires: isTa
            ? 'அதிக எண்ணிக்கையில் வற்புறுத்திச் செய்வது உங்கள் ஓவர்-திங்கிங்கை இன்னும் அதிகரித்து மன அமைதியைக் கெடுக்கும்.'
            : 'Forcing rigid repetitive quotas feeds overthinking and signals desperation rather than trust.',
        },
        {
          title: isTa ? 'ஒவ்வொரு மணிநேரமும் அறிகுறிகளைத் தேடுவது' : 'Constantly Hunting for “Signs”',
          whyItBackfires: isTa
            ? 'மனதை விடுவிப்பதற்குப் பதிலாகப் பதற்றத்தையே தொடர்ந்து வைத்திருக்கும்.'
            : 'Obsessively decoding coincidences keeps you glued to anxiety instead of calm detachment.',
        },
      ],
    },
  };

  const chosen = techniqueCopy[primaryId];

  const phaseLabel =
    phaseMode === 'fast_track'
      ? isTa
        ? 'வேகமான முன்னேற்றக் காலம் (Fast-Track Window)'
        : isTg
          ? 'Fast-Track Window — Quick Momentum'
          : 'Fast-Track Window'
      : phaseMode === 'steady'
        ? isTa
          ? 'சீரான படிப்படியான வளர்ச்சி (Steady Phase)'
          : isTg
            ? 'Steady Step-by-Step Phase'
            : 'Steady Step-by-Step'
        : isTa
          ? 'அடித்தளம் அமைக்கும் காலம் (Foundation Phase)'
          : isTg
            ? 'Foundation Phase — Build Quietly Now'
            : 'Foundation Phase';

  const phaseSummary =
    phaseMode === 'fast_track'
      ? isTa
        ? `இப்போது உங்கள் முயற்சிகளுக்கு நல்ல வேகம் கிடைக்கும் நேரம். குறிப்பாக ${goldenMonths.slice(0, 2).join(' – ')} மாதங்களில் தெளிவான முடிவுகள் தெரியும்.`
        : isTg
          ? `Ippo unga efforts-ku strong momentum irukku. Especially ${goldenMonths.slice(0, 2).join(' – ')} kulla visible breakthroughs start aagum.`
          : `Momentum is currently backing focused action. Visible traction builds sharply around ${goldenMonths.slice(0, 2).join(' – ')}.`
      : phaseMode === 'steady'
        ? isTa
          ? `அவசரம் வேண்டாம் — சீரான தினசரி முயற்சிக்குப் பலன் நிச்சயம் கிடைக்கும். ${goldenMonths[0]} வாக்கில் நல்ல மாற்றம் தெரியும்.`
          : isTg
            ? `Overnight miracle edhirpaakkaadheenga — consistent daily practice wins here. ${goldenMonths[0]} pakkam clear lift varum.`
            : `Skip overnight shortcuts — steady daily repetition compounds strongly, opening clearer results around ${goldenMonths[0]}.`
        : isTa
          ? `இப்போது பொறுமையுடன் அடித்தளம் போடும் காலம். ${goldenMonths[0]} முதல் தடைகள் விலகி வேகமான பலன் தெரியும்.`
          : isTg
            ? `Ippo foundation strong panna vendiya phase — desperation venam. ${goldenMonths[0]} lerndhu obstacles clear aagi real results varum.`
            : `This is a quiet foundation stretch, not a dead end. Protect consistency now — sharper breakthroughs open around ${goldenMonths[0]}.`;

  const notes: string[] = [
    `Selected #1: ${primaryId} (highest composite wiring score)`,
    `Runner-up: ${candidates[1].id} (${Math.round(candidates[1].score)})`,
    `Active timing: ${chart.currentDasa.maha.lord}-${chart.currentDasa.bhukti.lord}-${chart.currentDasa.antara.lord} (${favTransits} fav / ${hardTransits} hard transits)`,
  ];

  const profile: ManifestationProfile = {
    primaryTechniqueId: primaryId,
    primaryTechniqueTitle: chosen.title,
    whyItWorksForYou: chosen.why,
    dailyDuration: chosen.duration,
    bestTimeOfDay: chosen.bestTime,
    doDailySteps: chosen.doSteps,
    stopDoingList: chosen.stopList,
    timeWastingTechniques: chosen.waste,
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
      eleventhHouseScore,
      fifthHouseScore,
      moonAndTwelfthScore,
      overthinkingRiskScore,
      secondHouseSpeechScore,
      thirdHouseMercuryScore,
      identityActionScore,
      currentTimingScore,
      notes,
      eleventhDetail: `H11 lord ${h11.lord} in H${h11.lordHouse} (${h11.lordDignity}) · SAV ${chart.ashtakavarga.sarvaByHouse[10] ?? 28}`,
      fifthDetail: `H5 lord ${h5.lord} in H${h5.lordHouse} (${h5.lordDignity}) · SAV ${chart.ashtakavarga.sarvaByHouse[4] ?? 28}`,
      twelfthDetail: `Moon ${moon.rasiName.split(' ')[0]} H${moon.house} (${moon.dignity}) · H12 lord ${h12.lord} in H${h12.lordHouse} (${h12.lordDignity})`,
      secondDetail: `H2 lord ${h2.lord} in H${h2.lordHouse} (${h2.lordDignity}) · occ [${h2.occupants.join(',') || 'none'}]`,
      thirdDetail: `H3 lord ${h3.lord} in H${h3.lordHouse} (${h3.lordDignity}) · Mercury H${mercury.house} (${mercury.dignity}, ${getShadbala(chart, 'Mercury')}%)`,
      timingDetail: `${mahaP.id} MD (${mahaP.dignity}) / ${bhuktiP.id} BD (${bhuktiP.dignity}, H${bhuktiP.house}) · Gochara ${favTransits}+ / ${hardTransits}-`,
      d9MaturityDetail: `D9 Lagna: ${d9Lagna} · H1/H9/H10 avg = ${identityActionScore}`,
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
 * Compact zero-jargon payload injected into Live Chat & Live Voice Call contexts
 * so AI answers about wishing/manifesting stay 100% consistent with Manifestation Studio.
 */
export function buildCompactManifestationForAI(mp: ManifestationProfile): Record<string, unknown> {
  return {
    primaryTechnique: mp.primaryTechniqueTitle,
    whyItFits: mp.whyItWorksForYou,
    dailyDuration: mp.dailyDuration,
    bestTimeOfDay: mp.bestTimeOfDay,
    phaseMode: mp.phaseMode,
    phaseLabel: mp.phaseLabel,
    goldenMonths: mp.goldenMonths,
    doDailySteps: mp.doDailySteps,
    stopDoingList: mp.stopDoingList,
    timeWastingTechniques: mp.timeWastingTechniques.map((w) => w.title),
  };
}
