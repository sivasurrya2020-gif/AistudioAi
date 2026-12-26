import { JathagamChart, Language, PlanetId } from '../types/astro';

export interface SingleRemedyResult {
  deityEn: string;
  deityTa: string;
  timeWindow: '3:00 AM – 5:00 AM';
  messageEn: string;
  messageTa: string;
  messageTanglish: string;
  /** INTERNAL ONLY — NEVER display or mention in UI, PDF, or AI text! */
  _internalSourceHouse: 5 | 9;
  /** INTERNAL ONLY — NEVER display or mention in UI, PDF, or AI text! */
  _internalPlanet: PlanetId;
}

export const DEITY_MAP: Record<PlanetId, { en: string; ta: string }> = {
  Sun: {
    en: 'Lord Shiva / Surya Narayanan',
    ta: 'சிவபெருமான் / சூரிய நாராயணன்',
  },
  Moon: {
    en: 'Amman / Parvati / Devi',
    ta: 'அம்மன் / பார்வதி தேவி',
  },
  Mars: {
    en: 'Lord Murugan',
    ta: 'முருகப்பெருமான்',
  },
  Mercury: {
    en: 'Lord Perumal / Maha Vishnu',
    ta: 'பெருமாள் / மகா விஷ்ணு',
  },
  Jupiter: {
    en: 'Lord Dakshinamurthy / Maha Vishnu',
    ta: 'தட்சிணாமூர்த்தி / மகா விஷ்ணு',
  },
  Venus: {
    en: 'Goddess Mahalakshmi',
    ta: 'மகாலட்சுமி தாயார்',
  },
  Saturn: {
    en: 'Lord Shiva / Hanuman / Perumal',
    ta: 'சிவபெருமான் / ஆஞ்சநேயர் / பெருமாள்',
  },
  Rahu: {
    en: 'Goddess Durga',
    ta: 'துர்க்கை அம்மன்',
  },
  Ketu: {
    en: 'Lord Vinayagar (Ganesha)',
    ta: 'விநாயகப் பெருமான்',
  },
};

const BENEFICS: PlanetId[] = ['Jupiter', 'Venus', 'Moon', 'Mercury'];
const MALEFICS: PlanetId[] = ['Saturn', 'Mars', 'Rahu', 'Ketu'];

function dignityScore(dignity: string): number {
  switch (dignity) {
    case 'Exalted':
      return 30;
    case 'Own':
      return 24;
    case 'Friendly':
      return 18;
    case 'Neutral':
      return 12;
    case 'Enemy':
      return 6;
    case 'Debilitated':
      return 2;
    default:
      return 10;
  }
}

function scoreHouseForRemedy(chart: JathagamChart, houseNum: 5 | 9): { score: number; lord: PlanetId } {
  const house = chart.houses.find((h) => h.houseNumber === houseNum)!;
  const lord = house.lord;
  const lordPlanet = chart.planets.find((p) => p.id === lord);
  const shadbala = chart.shadbala.find((s) => s.planet === lord)?.scorePercent ?? 55;
  const savBindus = chart.ashtakavarga.sarvaByHouse[houseNum - 1] ?? 26;

  // Higher Shadbala & dignity = stronger protector
  let score = shadbala * 0.45 + dignityScore(house.lordDignity) + savBindus * 0.9;

  // House cleanliness: benefics support, malefics reduce slightly
  const benOcc = house.occupants.filter((p) => BENEFICS.includes(p)).length;
  const malOcc = house.occupants.filter((p) => MALEFICS.includes(p)).length;
  score += benOcc * 8 - malOcc * 6;

  // Aspects onto the house
  const benAsp = house.aspectedBy.filter((p) => p === 'Jupiter' || p === 'Venus').length;
  const malAsp = house.aspectedBy.filter((p) => p === 'Saturn' || p === 'Mars' || p === 'Rahu' || p === 'Ketu').length;
  score += benAsp * 7 - malAsp * 3.5;

  // Lord combustion penalty & retrograde nuance
  if (lordPlanet?.isCombust) score -= 9;
  if (lordPlanet && [6, 8, 12].includes(lordPlanet.house)) score -= 8;

  // Dusthana lord check if lord sits in own/exalted gives strength
  if (lordPlanet && [1, 4, 5, 7, 9, 10, 11].includes(lordPlanet.house)) score += 6;

  return { score, lord };
}

/**
 * Quietly compares 5th House (Poorva Punya) vs 9th House (Bhagya / Dharma) internally
 * and maps the stronger, cleaner house's ruling planet to its single guiding Deity.
 * IMPORTANT: Never reveal the house number or ruling planet name to the user.
 */
export function computeSingleBrahmaMuhurthamRemedy(chart: JathagamChart): SingleRemedyResult {
  const h5 = scoreHouseForRemedy(chart, 5);
  const h9 = scoreHouseForRemedy(chart, 9);

  const chosenHouse: 5 | 9 = h9.score >= h5.score ? 9 : 5;
  const chosenPlanet: PlanetId = chosenHouse === 9 ? h9.lord : h5.lord;
  const deity = DEITY_MAP[chosenPlanet];

  return {
    deityEn: deity.en,
    deityTa: deity.ta,
    timeWindow: '3:00 AM – 5:00 AM',
    messageEn: `Sit quietly during Brahma Muhurtham (3:00 AM – 5:00 AM) and offer a calm, sincere prayer from the heart to ${deity.en}. This simple daily stillness clears confusion, protects your peace of mind, and opens doors for steady breakthroughs.`,
    messageTa: `தினமும் பிரம்ம முகூர்த்த நேரத்தில் (அதிகாலை 3:00 – 5:00) அமைதியாக அமர்ந்து, ${deity.ta} அவர்களை மனதார பிரார்த்தனை செய்யுங்கள். இந்த எளிய தினசரி வழிபாடு மனத் தெளிவு, பாதுகாப்பு, மற்றும் வாழ்க்கையில் நல்ல முன்னேற்றத்திற்கான வழிகளைத் திறக்கும்.`,
    messageTanglish: `Thinamum Brahma Muhurtham nerathula (adhikaalai 3:00 – 5:00) amaidhiyaaga okkaandhu, ${deity.en} (${deity.ta}) avargalai manadhaarap prarthanai pannunga. Indha eliya thinasari nambikkai unga manathuku thelivum, paadhugaappum, nalla munnethramum kondu varum.`,
    _internalSourceHouse: chosenHouse,
    _internalPlanet: chosenPlanet,
  };
}

export function getPublicSingleRemedy(chart: JathagamChart, language: Language) {
  const full = computeSingleBrahmaMuhurthamRemedy(chart);
  return {
    deity: language === 'ta' ? full.deityTa : full.deityEn,
    deityEn: full.deityEn,
    deityTa: full.deityTa,
    timeWindow: full.timeWindow,
    message:
      language === 'ta'
        ? full.messageTa
        : language === 'tanglish'
          ? full.messageTanglish
          : full.messageEn,
  };
}
