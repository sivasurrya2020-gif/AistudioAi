import {
  D1D9HarmonySummary,
  JathagamChart,
  Language,
  MarriagePillarItem,
  PlanetId,
} from '../types/astro';

interface AToZInput {
  brideChart: JathagamChart;
  groomChart: JathagamChart;
  isYes: boolean;
  overallScore: number;
  kattaScore: number;
  doshaBalanced: boolean;
  sevvaaiBalanced: boolean;
  dasaSandhiRisk: 'Low' | 'Moderate' | 'High';
  tenPoruthamCount: number;
  yoniPassed: boolean;
  vasyaPassed: boolean;
  ganaPassed: boolean;
  mahendraPassed: boolean;
  streePassed: boolean;
  rasiPassed: boolean;
  rasiLordPassed: boolean;
  rajjuPassed: boolean;
  vedhaiPassed: boolean;
  d9Pct: number;
  tharaScorePct: number;
  language: Language;
}

function clamp(v: number, min = 26, max = 96): number {
  return Math.round(Math.max(min, Math.min(max, v)));
}

function ratingFromScore(score: number): 'Strong' | 'Balanced' | 'Caution' {
  if (score >= 70) return 'Strong';
  if (score >= 52) return 'Balanced';
  return 'Caution';
}

function dignityScore(d: string): number {
  if (d === 'Exalted') return 94;
  if (d === 'Own') return 88;
  if (d === 'Friendly') return 78;
  if (d === 'Neutral') return 66;
  if (d === 'Enemy') return 50;
  return 38;
}

function houseStrength(chart: JathagamChart, houseNum: number): number {
  const h = chart.houses.find((x) => x.houseNumber === houseNum);
  if (!h) return 60;
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Moon', 'Mercury'];
  const malefics: PlanetId[] = ['Saturn', 'Mars', 'Rahu', 'Ketu'];
  const benOcc = h.occupants.filter((p) => benefics.includes(p)).length;
  const malOcc = h.occupants.filter((p) => malefics.includes(p)).length;
  const jupAspect = h.aspectedBy.includes('Jupiter') ? 10 : 0;
  return clamp(dignityScore(h.lordDignity) + jupAspect + benOcc * 6 - malOcc * 5);
}

function d9HouseAlignment(chart: JathagamChart, targetHouseFromD9Lagna: number): number {
  const d9Lagna = chart.lagna.navamsaRasiIndex;
  const targetRasi = (d9Lagna + targetHouseFromD9Lagna - 1) % 12;
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Moon', 'Mercury'];
  const malefics: PlanetId[] = ['Saturn', 'Mars', 'Rahu', 'Ketu'];
  let s = 66;
  for (const p of chart.planets) {
    if (p.navamsaRasiIndex === targetRasi) {
      if (benefics.includes(p.id)) s += 9;
      else if (malefics.includes(p.id)) s -= 6;
    }
  }
  return clamp(s);
}

function computeWeddingWindow(isYes: boolean, dasaSandhiRisk: 'Low' | 'Moderate' | 'High', lang: Language): string {
  const now = new Date();
  const baseYear = now.getFullYear();
  const startMonthIdx = (now.getMonth() + (dasaSandhiRisk === 'High' ? 6 : 3)) % 12;
  const startYear = baseYear + Math.floor((now.getMonth() + (dasaSandhiRisk === 'High' ? 6 : 3)) / 12);
  const endYear = startYear + (startMonthIdx >= 7 ? 1 : 0);
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsTa = ['ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்'];
  const endMonthIdx = (startMonthIdx + 5) % 12;

  if (!isYes) {
    return lang === 'ta'
      ? 'இந்த இணைப்பைத் தவிர்த்து, மன அமைதி தரும் வேறு நல்ல வரனுக்காக காத்திருப்பது சிறந்தது'
      : lang === 'tanglish'
        ? 'Indha match-ku wedding date fix panna vendam — peaceful-a set aagura vera match wait pannunga'
        : 'Pause wedding plans for this match and wait for a calmer, stronger alignment';
  }
  return lang === 'ta'
    ? `${monthsTa[startMonthIdx]} ${startYear} – ${monthsTa[endMonthIdx]} ${endYear} (மிகச் சிறந்த காலம்)`
    : lang === 'tanglish'
      ? `${monthsEn[startMonthIdx]} ${startYear} – ${monthsEn[endMonthIdx]} ${endYear} (Best Wedding Window)`
      : `${monthsEn[startMonthIdx]} ${startYear} – ${monthsEn[endMonthIdx]} ${endYear}`;
}

/**
 * Generates the complete A-to-Z 10-pillar real-life marriage report
 * internally evaluating BOTH D1 (foundation) and D9 (deep destiny, intimacy, fortune).
 * STRICTLY ZERO Navagraha / planet / house / Dosha / Rajju / Dasa jargon in any output string.
 */
export function buildMarriageAToZAnalysis(input: AToZInput): {
  d1d9Harmony: D1D9HarmonySummary;
  aToZReport: MarriagePillarItem[];
} {
  const {
    brideChart,
    groomChart,
    isYes,
    overallScore,
    kattaScore,
    doshaBalanced,
    sevvaaiBalanced,
    dasaSandhiRisk,
    tenPoruthamCount,
    yoniPassed,
    vasyaPassed,
    ganaPassed,
    mahendraPassed,
    streePassed,
    rasiPassed,
    rasiLordPassed,
    rajjuPassed,
    vedhaiPassed,
    d9Pct,
    tharaScorePct,
    language,
  } = input;

  const isTa = language === 'ta';
  const isTg = language === 'tanglish';
  const t = (en: string, ta: string, tg: string) => (isTa ? ta : isTg ? tg : en);

  // Internal D1 + D9 harmonic checks (never surfaced as jargon)
  const bH2 = houseStrength(brideChart, 2);
  const gH2 = houseStrength(groomChart, 2);
  const bH4 = houseStrength(brideChart, 4);
  const gH4 = houseStrength(groomChart, 4);
  const bH5 = houseStrength(brideChart, 5);
  const gH5 = houseStrength(groomChart, 5);
  const bH7 = houseStrength(brideChart, 7);
  const gH7 = houseStrength(groomChart, 7);
  const bH8 = houseStrength(brideChart, 8);
  const gH8 = houseStrength(groomChart, 8);
  const bH9 = houseStrength(brideChart, 9);
  const gH9 = houseStrength(groomChart, 9);
  const bH10 = houseStrength(brideChart, 10);
  const gH10 = houseStrength(groomChart, 10);
  const bH11 = houseStrength(brideChart, 11);
  const gH11 = houseStrength(groomChart, 11);
  const bH12 = houseStrength(brideChart, 12);
  const gH12 = houseStrength(groomChart, 12);

  const d9BondB = d9HouseAlignment(brideChart, 7);
  const d9BondG = d9HouseAlignment(groomChart, 7);
  const d9PeaceB = d9HouseAlignment(brideChart, 12);
  const d9PeaceG = d9HouseAlignment(groomChart, 12);
  const d9WealthB = d9HouseAlignment(brideChart, 11);
  const d9WealthG = d9HouseAlignment(groomChart, 11);
  const d9Longevity = (d9HouseAlignment(brideChart, 8) + d9HouseAlignment(groomChart, 8)) / 2;

  const d1Avg = clamp((bH2 + gH2 + bH7 + gH7 + bH8 + gH8 + bH12 + gH12) / 8);
  const d9Avg = clamp((d9Pct * 0.55) + ((d9BondB + d9BondG + d9PeaceB + d9PeaceG) / 4) * 0.45);
  const overallHarmony = clamp(d1Avg * 0.48 + d9Avg * 0.52);

  const d1d9Harmony: D1D9HarmonySummary = {
    d1Score: d1Avg,
    d9Score: d9Avg,
    overallHarmony,
    label: isYes
      ? t('Deep Inner Alignment Confirmed', 'இரு அடுக்குகளிலும் வலுவான ஒத்திசைவு', 'Strong Surface + Deep Bond Alignment')
      : t('Inner Alignment Falls Short', 'ஆழமான ஒத்திசைவு குறைவாக உள்ளது', 'Inner Long-Term Alignment Weak'),
    d1Summary: isYes
      ? t(
          'Everyday lifestyle, practical routines, and family stability align warmly between both partners.',
          'தினசரி வாழ்க்கை முறை, நடைமுறை பழக்கங்கள் மற்றும் குடும்ப அடித்தளம் நன்றாகப் பொருந்துகின்றன.',
          'Daily lifestyle, family habits & practical routine renduperukkum nalla match aagudhu.'
        )
      : t(
          'Everyday expectations and comfort rhythms show sharp friction early on.',
          'அன்றாட எதிர்பார்ப்புகள் மற்றும் மன நிம்மதியில் ஆரம்பத்திலேயே மோதல்கள் தெரியும்.',
          'Daily expectations & comfort habits-la early friction adhigama theriyudhu.'
        ),
    d9Summary: isYes
      ? t(
          'Long-term destiny, emotional loyalty, intimacy, and post-marriage fortune reinforce each other strongly.',
          'திருமணத்திற்குப் பிந்தைய நீண்ட கால அதிர்ஷ்டம், நெருக்கம் மற்றும் அன்பு மிகவும் வலுவாகத் துணை நிற்கின்றன.',
          'Marriage-ku appuram long-term luck, closeness & emotional warmth romba strong-a support pannudhu.'
        )
      : t(
          'Deep long-term emotional closeness and lasting marital peace remain strained across the years.',
          'நீண்ட கால நெருக்கம், அன்பு மற்றும் மன அமைதியைக் காத்துக்கொள்வது கடினமாக இருக்கும்.',
          'Deep long-term closeness & peace maintain panradhu years poga poga kashtama irukkum.'
        ),
    weddingWindow: computeWeddingWindow(isYes, dasaSandhiRisk, language),
  };

  // 1. Personal Life & Emotional Compatibility
  const s1 = clamp((rasiLordPassed ? 12 : 0) + (ganaPassed ? 10 : -4) + (rasiPassed ? 8 : -2) + (d9BondB + d9BondG) * 0.38 + (isYes ? 10 : -14));
  // 2. Professional & Career Life After Marriage
  const s2 = clamp(((bH10 + gH10 + bH9 + gH9) / 4) * 0.65 + (tharaScorePct * 0.25) + (isYes ? 10 : -4));
  // 3. Intimate & Sexual Life (Physical Harmony)
  const s3 = clamp((yoniPassed ? 16 : -6) + (vasyaPassed ? 10 : 0) + ((bH12 + gH12 + d9PeaceB + d9PeaceG) / 4) * 0.72 + (sevvaaiBalanced ? 6 : -8));
  // 4. Finance, Wealth & Asset Growth
  const s4 = clamp(((bH2 + gH2 + bH11 + gH11 + bH4 + gH4) / 6) * 0.65 + ((d9WealthB + d9WealthG) / 2) * 0.32 + (streePassed ? 5 : 0));
  // 5. Ayul Kalam (Longevity & Lifelong Bond Strength)
  const s5 = clamp(((bH8 + gH8) / 2) * 0.42 + d9Longevity * 0.34 + (rajjuPassed ? 14 : -10) + (doshaBalanced ? 8 : -10) + (isYes ? 6 : -14));
  // 6. Baby & Parenthood (Puthrabhagyam)
  const s6 = clamp(((bH5 + gH5) / 2) * 0.68 + (mahendraPassed ? 14 : 0) + (streePassed ? 8 : 0) + (isYes ? 6 : -6));
  // 7. Family, In-Laws & Social Respect
  const s7 = clamp(((bH2 + gH2 + bH4 + gH4) / 4) * 0.58 + (ganaPassed ? 10 : -4) + (rasiLordPassed ? 10 : 0) + (isYes ? 6 : -12));
  // 8. Trust, Loyalty & Mental Peace
  const s8 = clamp(((d9BondB + d9BondG) / 2) * 0.42 + (vedhaiPassed ? 14 : -10) + (sevvaaiBalanced ? 10 : -8) + (isYes ? 12 : -16));
  // 9. Crisis Survival & Tough-Time Support
  const s9 = clamp(kattaScore * 0.62 + (dasaSandhiRisk === 'Low' ? 18 : dasaSandhiRisk === 'Moderate' ? 10 : -6) + (doshaBalanced ? 12 : -8));
  // 10. Year-by-Year Marriage Evolution & Best Timing
  const s10 = clamp(overallScore * 0.65 + overallHarmony * 0.35);

  const foreignBoost = (bH9 + gH9 + bH12 + gH12) / 4 >= 66;

  const aToZReport: MarriagePillarItem[] = [
    {
      id: 'personal',
      number: 1,
      title: t('Personal Life & Emotional Compatibility', 'தனிப்பட்ட வாழ்க்கை & மனப் பொருத்தம்', 'Personal Life & Emotional Match'),
      subtitle: t('Daily love, care, tone & home peace', 'அன்பு, பேச்சு, அக்கறை & வீட்டு அமைதி', 'Love, care, ego balance & daily peace'),
      score: s1,
      rating: ratingFromScore(s1),
      positive: isYes
        ? t(
            'Warm everyday affection, natural care for each other’s feelings, and a comforting emotional rhythm inside the home.',
            'தினமும் அன்பும் அக்கறையும் நிறைந்த சூழல் இருக்கும்; ஒருவரின் மனநிலையை மற்றவர் எளிதாகப் புரிந்துகொள்வார்கள்.',
            'Daily care, warmth & emotional understanding romba nalla irukkum; veedu peaceful-a feel aagum.'
          )
        : t(
            'Both partners possess strong individuality and sincere care when calm and unpressured.',
            'அமைதியான நேரங்களில் இருவரும் நேர்மையாகவும் அக்கறையுடனும் நடந்துகொள்ளும் குணம் கொண்டவர்கள்.',
            'Calm times-la renduperukkum genuine honesty & individual warmth irukku.'
          ),
      negative: isYes
        ? t(
            ganaPassed
              ? 'Occasional stubbornness when tired or stressed — brief pauses before replying keep conversations gentle.'
              : 'Different speaking styles during heated moments can trigger brief ego clashes if not softened quickly.',
            ganaPassed
              ? 'சோர்வாக இருக்கும்போது சில சமயம் சின்ன பிடிவாதம் வரலாம்; அமைதியாகப் பேசினால் உடனே தீர்ந்துவிடும்.'
              : 'கோபத்தில் பேசும் தொனி வேறுபடுவதால் ஆரம்பத்தில் சின்ன ஈகோ மோதல்கள் வரலாம்.',
            ganaPassed
              ? 'Tired or stressed time-la chinna stubbornness varalam; soft tone vecha udane resolve aagum.'
              : 'Speaking tone difference naala early ego sparks varalam — calm pause help pannum.'
          )
        : t(
            'Repeated communication misunderstandings and emotional impatience drain peace at home over time.',
            'அடிக்கடி வரும் கருத்து மோதல்களும் பொறுமையின்மையும் வீட்டின் மன அமைதியைத் தொடர்ந்து குறைக்கும்.',
            'Repeated communication clashes & low patience veetla peace-a slowly drain pannidum.'
          ),
      insight: isYes
        ? t('Emotional warmth grows richer with shared routines.', 'இணைந்த தினசரி பழக்கங்களால் அன்பு இன்னும் ஆழமாகும்.', 'Shared daily habits make the bond warmer every year.')
        : t('Emotional compatibility feels stressful day to day.', 'தினசரி மனப் பொருத்தம் மிகக் குறைவாக உள்ளது.', 'Everyday emotional comfort is strained.'),
    },
    {
      id: 'career',
      number: 2,
      title: t('Professional & Career Life After Marriage', 'திருமணத்திற்குப் பின் தொழில் & வேலை வளர்ச்சி', 'Career & Business After Marriage'),
      subtitle: t('Growth, ambition support & relocation luck', 'பதவி உயர்வு, தொழில் & வெளிநாட்டு வாய்ப்பு', 'Promotion, business luck & relocation'),
      score: s2,
      rating: ratingFromScore(s2),
      positive: t(
        foreignBoost
          ? 'Strong career lift after marriage with clear openings for leadership growth, city change, or overseas opportunities.'
          : 'Steady professional progress and mutual encouragement help both partners achieve stronger roles and respect at work.',
        foreignBoost
          ? 'திருமணத்திற்குப் பிறகு வேலை அல்லது தொழிலில் பெரிய உயர்வும், இடம் மாற்றம் அல்லது வெளிநாட்டு வாய்ப்புகளும் கூடிவரும்.'
          : 'ஒருவருக்கொருவர் தரும் ஊக்கம் காரணமாக வேலை மற்றும் தொழிலில் நிலையான வளர்ச்சியும் மரியாதையும் கிடைக்கும்.',
        foreignBoost
          ? 'Marriage-ku appuram career jump, relocation or abroad settlement chances romba bright-a irukku.'
          : 'Mutual encouragement naala job/business-la steady growth & good recognition kidaikkum.'
      ),
      negative: t(
        'Busy deadlines and work travel can occasionally squeeze relaxed family time if schedules aren’t planned.',
        'வேலைப் பளு மற்றும் வெளியூர் பயணங்களால் சில மாதங்களில் குடும்பத்திற்கு ஒதுக்கும் நேரம் குறையலாம்.',
        'Heavy work deadlines or travel sila months-la family quality time-a cut pannalam.'
      ),
      insight: foreignBoost
        ? t('Relocation or global career moves favor you together.', 'இடம் மாற்றம் அல்லது வெளிநாட்டு வளர்ச்சி சாதகமாக உள்ளது.', 'Relocation / foreign growth looks supportive.')
        : t('Local stability and steady promotions reward teamwork.', 'ஒற்றுமையான உழைப்பால் நிலையான பதவி உயர்வு கிடைக்கும்.', 'Steady promotions grow faster with teamwork.'),
    },
    {
      id: 'intimacy',
      number: 3,
      title: t('Intimate & Sexual Life (Physical Harmony)', 'தாம்பத்திய சுகம் & உடல்ரீதியான நெருக்கம்', 'Intimacy & Physical Harmony'),
      subtitle: t('Attraction, passion & long-term closeness', 'ஈர்ப்பு, நெருக்கம் & நீண்ட கால மகிழ்ச்சி', 'Attraction, passion & lasting closeness'),
      score: s3,
      rating: ratingFromScore(s3),
      positive: isYes || yoniPassed
        ? t(
            'Healthy mutual physical attraction, natural tenderness, and respectful emotional closeness support a fulfilling intimate life.',
            'இருவருக்கும் இடையே ஆரோக்கியமான ஈர்ப்பும், பரஸ்பர மரியாதையுடன் கூடிய மகிழ்ச்சியான தாம்பத்திய நெருக்கமும் அமையும்.',
            'Healthy physical attraction, warmth & respectful intimacy life-long closeness-a strong-a vechurukkum.'
          )
        : t(
            'Moments of genuine affection appear when both partners feel emotionally safe and unhurried.',
            'இருவரும் மனதளவில் நிம்மதியாக இருக்கும் காலங்களில் நல்ல நெருக்கம் உருவாகும்.',
            'Emotionally relaxed phases-la genuine warmth & closeness varum.'
          ),
      negative: s3 >= 65
        ? t(
            'During work stress or fatigue, desire levels can temporarily differ — gentle honesty keeps closeness effortless.',
            'வேலை அழுத்தம் அல்லது உடல் சோர்வு நேரங்களில் ஆர்வம் மாறுபடலாம்; அன்பான பேச்சு நெருக்கத்தைப் பாதுகாக்கும்.',
            'Work stress or tiredness phases-la mood difference varalam — warm honesty keeps spark alive.'
          )
        : t(
            'Differences in emotional warmth and personal pace can create distance in intimate life unless nurtured deliberately.',
            'உணர்ச்சி வேகமும் விருப்பங்களும் வேறுபடுவதால் தாம்பத்தியத்தில் சில சமயம் இடைவெளி ஏற்பட வாய்ப்புள்ளது.',
            'Different emotional pace & energy levels naala intimacy-la disconnect vara chance irukku.'
          ),
      insight: isYes
        ? t('Affection matures into deep, trusting lifelong intimacy.', 'நெருக்கம் காலப்போக்கில் இன்னும் ஆழமான நம்பிக்கையாக மாறும்.', 'Closeness deepens naturally over time.')
        : t('Mismatch in warmth lowers long-term physical harmony.', 'நீண்ட காலத் தாம்பத்திய ஒத்திசைவு குறைவாக இருக்கும்.', 'Physical and emotional spark weakens under stress.'),
    },
    {
      id: 'finance',
      number: 4,
      title: t('Finance, Wealth & Asset Growth', 'பண வரவு, செல்வம் & சொத்து சேர்க்கை', 'Finance, Wealth & Assets'),
      subtitle: t('Income stability, savings & property luck', 'வருமானம், சேமிப்பு & வீடு / வாகன யோகம்', 'Income, savings & home/vehicle growth'),
      score: s4,
      rating: ratingFromScore(s4),
      positive: s4 >= 62
        ? t(
            'Noticeable financial uplift after marriage — combined planning steadily builds savings, home ownership, and vehicle comfort.',
            'திருமணத்திற்குப் பிறகு வருமானமும் சேமிப்பும் வளரும்; சொந்த வீடு, நிலம் அல்லது வாகனம் வாங்கும் வாய்ப்புகள் வலுவாக உள்ளன.',
            'Marriage-ku appuram combined luck nalla work aagum — savings, own home & vehicle growth strong-a irukkum.'
          )
        : t(
            'Both partners work sincerely to maintain basic financial security and meet essential family responsibilities.',
            'அடிப்படைக் குடும்பத் தேவைகளையும் செலவுகளையும் நேர்மையாகச் சமாளிக்கும் உழைப்பு இருவரிடமும் உள்ளது.',
            'Basic responsibilities & monthly stability handle panna sincere effort renduperukkum irukku.'
          ),
      negative: t(
        'Spending vs. saving habits differ at times — keeping clear joint budgets avoids sudden money friction.',
        'செலவு செய்யும் முறையிலும் சேமிப்புத் திட்டங்களிலும் சில நேரங்களில் வேறுபாடுகள் எழலாம்; தெளிவான கணக்கு உதவும்.',
        'Spending vs saving styles konjam differ aagalam — simple monthly budget plan vechukkonga.'
      ),
      insight: t(
        s4 >= 68 ? 'Long-term wealth and assets build steadily together.' : 'Financial comfort improves best with disciplined savings.',
        s4 >= 68 ? 'சொத்துக்களும் சேமிப்பும் நீண்ட காலத்தில் நன்றாக உயரும்.' : 'திட்டமிட்ட சேமிப்பால் பண நிலை சீராக இருக்கும்.',
        s4 >= 68 ? 'Assets & wealth multiply steadily post-marriage.' : 'Disciplined budgeting unlocks steady money peace.'
      ),
    },
    {
      id: 'ayul',
      number: 5,
      title: t('Ayul Kalam (Longevity & Lifelong Bond)', 'ஆயுள் காலம் & நீண்ட கால பந்த வலிமை', 'Ayul Kalam (Longevity & Bond)'),
      subtitle: t('Lifelong togetherness, health & protection', 'ஆரோக்கியம், பாதுகாப்பு & முதுமை வரை துணை', 'Health resilience & lifelong togetherness'),
      score: s5,
      rating: ratingFromScore(s5),
      positive: isYes
        ? t(
            'Strong lifelong protective foundation supporting steady health resilience and rock-solid togetherness into old age.',
            'நீண்ட ஆயுள், ஆரோக்கியப் பாதுகாப்பு மற்றும் முதுமை வரை பிரியாத வலுவான துணை கிடைக்கும் அறிகுறி சிறப்பாக உள்ளது.',
            'Strong lifelong protection & resilience — old age varaikkum solid companionship sustain aagum.'
          )
        : t(
            'Each partner retains strong individual willpower to bounce back from personal health or life challenges.',
            'தனிப்பட்ட வாழ்க்கையில் சவால்களை மீண்டு வரும் மன உறுதி இருவருக்கும் தனித்தனியாக உள்ளது.',
            'Individually renduperukkum tough phases-la bounce back pannura strength irukku.'
          ),
      negative: isYes
        ? t(
            'Lifestyle stress, irregular sleep, and skipped check-ups should be managed early to protect long-term vitality.',
            'உணவு முறை, தூக்கக் குறைவு மற்றும் மன அழுத்தத்தை ஆரம்பத்திலேயே கவனிப்பது நீண்ட கால ஆரோக்கியத்திற்கு நல்லது.',
            'Sleep, diet & stress neglect pannaama regular checkups follow pannradhu long-term health-ku best.'
          )
        : t(
            'Sustaining long-term harmony and mutual protective strength carries elevated strain across major life decades.',
            'நீண்ட காலப் பாதுகாப்பு மற்றும் ஒற்றுமையான வாழ்க்கை அடித்தளம் மிகவும் பலவீனமாக உள்ளது.',
            'Lifelong togetherness & protective strength clearly weak — high strain over the decades.'
          ),
      insight: isYes
        ? t('Built to stay united through every decade.', 'ஒவ்வொரு தசாப்தத்திலும் இணைந்து நிலைக்கும் பந்தம்.', 'Strong foundation to stay rock-solid lifelong.')
        : t('Long-term protective foundation is insufficient.', 'நீண்ட காலப் பாதுகாப்பு பலவீனமாக உள்ளது.', 'Protective lifelong foundation falls short.'),
    },
    {
      id: 'parenthood',
      number: 6,
      title: t('Baby & Parenthood (Puthrabhagyam)', 'குழந்தைப் பேறு & பெற்றோர் மகிழ்ச்சி', 'Baby & Parenthood Luck'),
      subtitle: t('Conception ease, timing & parenting teamwork', 'புத்திர பாக்கியம், நேரம் & குழந்தைகளின் வளர்ச்சி', 'Fertility timing & parenting teamwork'),
      score: s6,
      rating: ratingFromScore(s6),
      positive: s6 >= 60
        ? t(
            'Blessed parenthood prospects with joyful children and strong emotional bonding between parents and kids.',
            'நல்ல புத்திர பாக்கியமும், குழந்தைகளால் வீட்டில் மிகுந்த சந்தோஷமும் பெருமையும் கிடைக்கும்.',
            'Good parenthood blessings — kids bring joy, pride & strong family bonding.'
          )
        : t(
            'Caring parenting instincts appear strongly once stress and routine timing are relaxed.',
            'மன அழுத்தம் குறையும்போது குழந்தைகளின் வளர்ச்சியில் மிகுந்த அக்கறை காட்டுவீர்கள்.',
            'Calm, stress-free routine set aana caring parenting teamwork nalla varum.'
          ),
      negative: s6 >= 62
        ? t(
            'Mild delay is possible if work pressure runs high; calm health preparation supports smooth timing.',
            'வேலை அழுத்தம் அதிகமாக இருந்தால் சிறிய தாமதம் வரலாம்; ஆரோக்கியமான திட்டமிடல் நல்ல பலன் தரும்.',
            'High work stress naala minor delay varalam; relaxed health prep smooth timing tharum.'
          )
        : t(
            'Parenthood timing may require patience, calm medical readiness, and unified support from both partners.',
            'குழந்தைப் பேறுக்கான நேரத்தில் பொறுமையும், மருத்துவ ஆலோசனையும், இருவரின் மன ஒற்றுமையும் அவசியம்.',
            'Parenthood timing konjam patience & steady emotional teamwork thevaipadalam.'
          ),
      insight: t(
        s6 >= 65 ? 'Children bring lasting pride and family warmth.' : 'Patience and calm health care support parenthood.',
        s6 >= 65 ? 'குழந்தைகள் குடும்பத்திற்குப் பெருமையும் மகிழ்ச்சியும் சேர்ப்பார்கள்.' : 'பொறுமையும் ஆரோக்கியமும் நல்ல நேரத்தை உருவாக்கும்.',
        s6 >= 65 ? 'Strong joy and harmony through children.' : 'Calm planning & patience help smooth timing.'
      ),
    },
    {
      id: 'family',
      number: 7,
      title: t('Family, In-Laws & Social Respect', 'குடும்பம், மாமனார்-மாமியார் & சமூக மரியாதை', 'Family, In-Laws & Respect'),
      subtitle: t('Elders harmony, living setup & reputation', 'பெரியவர்கள் ஆதரவு, தனி/கூட்டுக் குடும்பம் & புகழ்', 'In-laws bond, living setup & dignity'),
      score: s7,
      rating: ratingFromScore(s7),
      positive: isYes
        ? t(
            'Mutual respect with both extended families strengthens social standing and creates joyful gatherings at home.',
            'இரு குடும்பப் பெரியவர்களின் ஆதரவும் சமூகத்தில் நல்ல மரியாதையும் திருமணத்திற்குப் பிறகு அதிகரிக்கும்.',
            'Both families support & social respect marriage-ku appuram nalla improve aagum.'
          )
        : t(
            'Both families care deeply about dignity, traditions, and their child’s wellbeing.',
            'இரு குடும்பத்தாரும் தங்கள் மரியாதையையும் பிள்ளைகளின் நலனையும் மிகவும் மதிக்கிறார்கள்.',
            'Both families genuinely value dignity and their children’s safety.'
          ),
      negative: t(
        isYes
          ? 'Occasional differences over family customs or expectations — independent living with warm visits keeps harmony highest.'
          : 'Clashing family expectations and outside interference quickly turn small disagreements into major tension.',
        isYes
          ? 'சில சமயங்களில் குடும்ப எதிர்பார்ப்புகளில் கருத்து வேறுபாடு வரலாம்; தனி வீடு + அன்பான உறவு சிறப்பாகப் பொருந்தும்.'
          : 'இரு குடும்பங்களின் எதிர்பார்ப்பு மோதல்களும் மூன்றாம் நபர் தலையீடும் அமைதியைப் பாதிக்கும்.',
        isYes
          ? 'Minor expectation gaps with elders varalam — independent setup with warm visits works best.'
          : 'Family clashes & outside interference chinna issues-a perusa aakidum.'
      ),
      insight: isYes
        ? t('Balanced boundaries keep both families close.', 'அன்பான எல்லைகள் இரு குடும்பங்களையும் நெருக்கமாக வைத்திருக்கும்.', 'Healthy boundaries protect warmth with both families.')
        : t('Extended family friction adds heavy pressure.', 'குடும்ப மோதல்கள் மன அழுத்தத்தை அதிகரிக்கும்.', 'Family expectations pull in opposite directions.'),
    },
    {
      id: 'trust',
      number: 8,
      title: t('Trust, Loyalty & Mental Peace', 'நம்பிக்கை, விசுவாசம் & மன அமைதி', 'Trust, Loyalty & Peace'),
      subtitle: t('Transparency, faithfulness & security', 'நேர்மை, பாதுகாப்பு & சந்தேகமற்ற வாழ்க்கை', 'Loyalty, honesty & zero hidden doubts'),
      score: s8,
      rating: ratingFromScore(s8),
      positive: isYes
        ? t(
            'Deep faithfulness, transparent intent, and steady emotional safety protect the relationship from unnecessary doubts.',
            'உண்மையான விசுவாசம், வெளிப்படைத்தன்மை மற்றும் மன நிம்மதி இந்தத் திருமணத்தைப் பாதுகாக்கும்.',
            'Genuine loyalty, transparency & emotional safety protect the marriage from doubts.'
          )
        : t(
            'Open honesty works best whenever both partners communicate expectations plainly.',
            'வெளிப்படையாகப் பேசும்போது மட்டுமே தெளிவு கிடைக்கும்.',
            'Clarity improves only when expectations stay transparent.'
          ),
      negative: isYes
        ? t(
            'Withholding small frustrations silently can feel distant — clearing doubts early keeps trust effortless.',
            'சிறிய வருத்தங்களை உள்ளேயே மறைத்து வைப்பதைத் தவிர்த்தால் நம்பிக்கை என்றும் வலுவாக இருக்கும்.',
            'Chinna doubts-a inside hold pannaama udane open-a pesina trust 100% solid-a irukkum.'
          )
        : t(
            'Recurring emotional friction creates distrust, hidden doubts, and vulnerability to outside distractions.',
            'தொடர் மோதல்களால் நம்பிக்கை குறைந்து மனதில் சந்தேகமும் பாதுகாப்பின்மையும் உருவாகலாம்.',
            'Recurring friction damages trust & opens space for doubts or third-party stress.'
          ),
      insight: isYes
        ? t('High emotional security across every phase.', 'எல்லா காலத்திலும் வலுவான மனப் பாதுகாப்பு இருக்கும்.', 'Strong faithfulness & peace of mind.')
        : t('Trust feels fragile under prolonged conflict.', 'தொடர் மோதல்களில் நம்பிக்கை எளிதில் பாதிக்கப்படும்.', 'Emotional safety is vulnerable over time.'),
    },
    {
      id: 'crisis',
      number: 9,
      title: t('Crisis Survival & Tough-Time Support', 'கஷ்ட காலங்களைக் கடக்கும் ஒற்றுமை', 'Crisis Survival & Teamwork'),
      subtitle: t('Standing united during sudden storms', 'பணம், வேலை & குடும்பப் பிரச்சினைகளில் துணை', 'Resilience under pressure & storms'),
      score: s9,
      rating: ratingFromScore(s9),
      positive: isYes
        ? t(
            'When sudden career, health, or family storms arrive, both partners instinctively rally together and recover stronger.',
            'வேலை, பணம் அல்லது குடும்பத்தில் திடீர் சவால்கள் வந்தாலும் இருவரும் தோளோடு தோள் நின்று மீண்டு வருவார்கள்.',
            'Sudden work, money or family storms vandhaalum renduperum serndhu ninnu overcome pannuvaanga.'
          )
        : t(
            'Individual courage remains high when facing isolated personal hurdles.',
            'தனிப்பட்ட சவால்களைத் தாங்கும் துணிவு இருவருக்கும் உள்ளது.',
            'Each partner has personal grit during solo hurdles.'
          ),
      negative: isYes
        ? t(
            'During peak financial or family stress, impatience can flare briefly before teamwork restores calm.',
            'அதிக அழுத்தம் உள்ள மாதங்களில் சில நாட்கள் பொறுமை குறையலாம்; பின்னர் ஒற்றுமையே வெல்லும்.',
            'Peak stress weeks-la brief impatience varalam — teamwork pulls things back fast.'
          )
        : t(
            'Under heavy pressure, partners tend to pull away or blame each other instead of uniting for solutions.',
            'கடுமையான அழுத்தம் வரும்போது ஒருவருக்கு ஒருவர் குற்றம் சாட்டி விலகிச் செல்லும் அபாயம் அதிகம்.',
            'Heavy storms-la unite aaguradhukku badhila distance & blame increase aagum.'
          ),
      insight: isYes
        ? t('Storms make this partnership wiser and closer.', 'சவால்கள் இந்த உறவை இன்னும் வலுவாக்கும்.', 'Tough phases strengthen the partnership.')
        : t('Drifts apart quickly under sustained pressure.', 'தொடர் அழுத்தத்தில் விலகல் ஏற்படலாம்.', 'High risk of drifting apart under pressure.'),
    },
    {
      id: 'evolution',
      number: 10,
      title: t('Year-by-Year Evolution & Best Timing', 'ஆண்டு வாரியான வளர்ச்சி & சிறந்த நேரம்', 'Evolution & Wedding Timing'),
      subtitle: t('Year 1–3, Year 4–10 & long-term outlook', '1–3, 4–10 & நீண்ட காலப் பயணம் + முகூர்த்தம்', 'Phases of life together + wedding window'),
      score: s10,
      rating: ratingFromScore(s10),
      positive: isYes
        ? t(
            `Years 1–3 build warm habits; Years 4–10 unlock major career, home, and family milestones; Long-term life feels peaceful and deeply rewarding. Best wedding window: ${d1d9Harmony.weddingWindow}.`,
            `1–3 ஆண்டுகள்: அன்பும் புரிதலும் வளரும். 4–10 ஆண்டுகள்: வேலை, வீடு, குழந்தைகள் எனப் பெரிய முன்னேற்றம். நீண்ட காலம்: மன அமைதியான மகிழ்ச்சி. சிறந்த திருமண காலம்: ${d1d9Harmony.weddingWindow}.`,
            `Years 1–3: warm adjustments & love builds. Years 4–10: big career, home & family milestones. Long-term: calm, proud life together. Best window: ${d1d9Harmony.weddingWindow}.`
          )
        : t(
            'Stepping back calmly now protects both lives and preserves time for a far more peaceful future match.',
            'இப்போதே அமைதியாக விலகிச் செல்வது இருவரின் எதிர்காலத்திற்கும் நிம்மதியான நல்ல வாழ்க்கையைப் பாதுகாக்கும்.',
            'Stepping back calmly now protects both futures for a much happier match ahead.'
          ),
      negative: isYes
        ? t(
            'Avoid rushing ceremonies during high personal stress; pick a relaxed window with both families aligned.',
            'அவசரமாகவும் மன அழுத்தத்திலும் திருமண ஏற்பாடுகளைச் செய்யாமல், இரு குடும்பமும் நிம்மதியாக இருக்கும் நேரத்தைத் தேர்ந்தெடுங்கள்.',
            'High-stress months-la rush pannaama calm aligned wedding date choose pannunga.'
          )
        : t(
            'Years 1–3 carry frequent clashes, Years 4–10 risk emotional fatigue, and long-term happiness stays deeply strained.',
            '1–3 ஆண்டுகளில் தொடர் மோதல்களும், 4–10 ஆண்டுகளில் மனச் சோர்வும், நீண்ட காலத்தில் நிம்மதிக் குறைவும் ஏற்படும் அபாயம் உள்ளது.',
            'Years 1–3 bring sharp clashes, Years 4–10 emotional exhaustion & weak long-term happiness.'
          ),
      insight: isYes
        ? t(`Ideal timing: ${d1d9Harmony.weddingWindow}`, `சிறந்த காலம்: ${d1d9Harmony.weddingWindow}`, `Best window: ${d1d9Harmony.weddingWindow}`)
        : t('Wait for a healthier lifelong match.', 'நல்ல மன அமைதியான வரனுக்காகக் காத்திருங்கள்.', 'Skip and wait for a calmer lifelong match.'),
    },
  ];

  return { d1d9Harmony, aToZReport };
}
