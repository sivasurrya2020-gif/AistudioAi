import { Dignity, PlanetId } from '../types/astro';

export const COSMIC_BACKDROP_IMG =
  '/src/assets/images/cosmic_astrolabe_backdrop_1798203961823.jpg';
export const GURU_MEDALLION_IMG =
  '/src/assets/images/guru_celestial_medallion_1798203962629.jpg';

export const RASIS: {
  name: string;
  tamil: string;
  sanskrit: string;
  lord: PlanetId;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  southGridPos: { row: number; col: number };
}[] = [
  { name: 'Mesham (Aries)', tamil: 'மேஷம்', sanskrit: 'Mesha', lord: 'Mars', element: 'Fire', southGridPos: { row: 0, col: 1 } },
  { name: 'Rishabam (Taurus)', tamil: 'ரிஷபம்', sanskrit: 'Vrishabha', lord: 'Venus', element: 'Earth', southGridPos: { row: 0, col: 2 } },
  { name: 'Mithunam (Gemini)', tamil: 'மிதுனம்', sanskrit: 'Mithuna', lord: 'Mercury', element: 'Air', southGridPos: { row: 0, col: 3 } },
  { name: 'Katakam (Cancer)', tamil: 'கடகம்', sanskrit: 'Karka', lord: 'Moon', element: 'Water', southGridPos: { row: 1, col: 3 } },
  { name: 'Simmam (Leo)', tamil: 'சிம்மம்', sanskrit: 'Simha', lord: 'Sun', element: 'Fire', southGridPos: { row: 2, col: 3 } },
  { name: 'Kanni (Virgo)', tamil: 'கன்னி', sanskrit: 'Kanya', lord: 'Mercury', element: 'Earth', southGridPos: { row: 3, col: 3 } },
  { name: 'Thulam (Libra)', tamil: 'துலாம்', sanskrit: 'Tula', lord: 'Venus', element: 'Air', southGridPos: { row: 3, col: 2 } },
  { name: 'Viruchigam (Scorpio)', tamil: 'விருச்சிகம்', sanskrit: 'Vrishchika', lord: 'Mars', element: 'Water', southGridPos: { row: 3, col: 1 } },
  { name: 'Dhanusu (Sagittarius)', tamil: 'தனுசு', sanskrit: 'Dhanu', lord: 'Jupiter', element: 'Fire', southGridPos: { row: 3, col: 0 } },
  { name: 'Makaram (Capricorn)', tamil: 'மகரம்', sanskrit: 'Makara', lord: 'Saturn', element: 'Earth', southGridPos: { row: 2, col: 0 } },
  { name: 'Kumbam (Aquarius)', tamil: 'கும்பம்', sanskrit: 'Kumbha', lord: 'Saturn', element: 'Air', southGridPos: { row: 1, col: 0 } },
  { name: 'Meenam (Pisces)', tamil: 'மீனம்', sanskrit: 'Meena', lord: 'Jupiter', element: 'Water', southGridPos: { row: 0, col: 0 } },
];

export const NAKSHATRAS: {
  name: string;
  tamil: string;
  lord: PlanetId;
  gana: 'Deva' | 'Manushya' | 'Rakshasa';
  yoni: string;
  yoniGender: 'M' | 'F';
  rajju: 'Head' | 'Neck' | 'Stomach' | 'Thigh' | 'Foot';
  rajjuTamil: string;
}[] = [
  { name: 'Ashwini', tamil: 'அஸ்வினி', lord: 'Ketu', gana: 'Deva', yoni: 'Horse', yoniGender: 'M', rajju: 'Foot', rajjuTamil: 'பாதம் (கால்)' },
  { name: 'Bharani', tamil: 'பரணி', lord: 'Venus', gana: 'Manushya', yoni: 'Elephant', yoniGender: 'M', rajju: 'Thigh', rajjuTamil: 'தொடை' },
  { name: 'Krittika', tamil: 'கார்த்திகை', lord: 'Sun', gana: 'Rakshasa', yoni: 'Sheep', yoniGender: 'F', rajju: 'Stomach', rajjuTamil: 'உதரம் (வயிறு)' },
  { name: 'Rohini', tamil: 'ரோகிணி', lord: 'Moon', gana: 'Manushya', yoni: 'Serpent', yoniGender: 'M', rajju: 'Neck', rajjuTamil: 'கண்டம் (கழுத்து)' },
  { name: 'Mrigashira', tamil: 'மிருகசீரிஷம்', lord: 'Mars', gana: 'Deva', yoni: 'Serpent', yoniGender: 'F', rajju: 'Head', rajjuTamil: 'சிரசு (தலை)' },
  { name: 'Ardra', tamil: 'திருவாதிரை', lord: 'Rahu', gana: 'Manushya', yoni: 'Dog', yoniGender: 'F', rajju: 'Neck', rajjuTamil: 'கண்டம் (கழுத்து)' },
  { name: 'Punarvasu', tamil: 'புனர்பூசம்', lord: 'Jupiter', gana: 'Deva', yoni: 'Cat', yoniGender: 'F', rajju: 'Stomach', rajjuTamil: 'உதரம் (வயிறு)' },
  { name: 'Pushya', tamil: 'பூசம்', lord: 'Saturn', gana: 'Deva', yoni: 'Sheep', yoniGender: 'M', rajju: 'Thigh', rajjuTamil: 'தொடை' },
  { name: 'Ashlesha', tamil: 'ஆயில்யம்', lord: 'Mercury', gana: 'Rakshasa', yoni: 'Cat', yoniGender: 'M', rajju: 'Foot', rajjuTamil: 'பாதம் (கால்)' },
  { name: 'Magha', tamil: 'மகம்', lord: 'Ketu', gana: 'Rakshasa', yoni: 'Rat', yoniGender: 'M', rajju: 'Foot', rajjuTamil: 'பாதம் (கால்)' },
  { name: 'Purva Phalguni', tamil: 'பூரம்', lord: 'Venus', gana: 'Manushya', yoni: 'Rat', yoniGender: 'F', rajju: 'Thigh', rajjuTamil: 'தொடை' },
  { name: 'Uttara Phalguni', tamil: 'உத்திரம்', lord: 'Sun', gana: 'Manushya', yoni: 'Cow', yoniGender: 'M', rajju: 'Stomach', rajjuTamil: 'உதரம் (வயிறு)' },
  { name: 'Hasta', tamil: 'ஹஸ்தம்', lord: 'Moon', gana: 'Deva', yoni: 'Buffalo', yoniGender: 'F', rajju: 'Neck', rajjuTamil: 'கண்டம் (கழுத்து)' },
  { name: 'Chitra', tamil: 'சித்திரை', lord: 'Mars', gana: 'Rakshasa', yoni: 'Tiger', yoniGender: 'F', rajju: 'Head', rajjuTamil: 'சிரசு (தலை)' },
  { name: 'Swati', tamil: 'சுவாதி', lord: 'Rahu', gana: 'Deva', yoni: 'Buffalo', yoniGender: 'M', rajju: 'Neck', rajjuTamil: 'கண்டம் (கழுத்து)' },
  { name: 'Vishakha', tamil: 'விசாகம்', lord: 'Jupiter', gana: 'Rakshasa', yoni: 'Tiger', yoniGender: 'M', rajju: 'Stomach', rajjuTamil: 'உதரம் (வயிறு)' },
  { name: 'Anuradha', tamil: 'அனுஷம்', lord: 'Saturn', gana: 'Deva', yoni: 'Deer', yoniGender: 'F', rajju: 'Thigh', rajjuTamil: 'தொடை' },
  { name: 'Jyeshtha', tamil: 'கேட்டை', lord: 'Mercury', gana: 'Rakshasa', yoni: 'Deer', yoniGender: 'M', rajju: 'Foot', rajjuTamil: 'பாதம் (கால்)' },
  { name: 'Mula', tamil: 'மூலம்', lord: 'Ketu', gana: 'Rakshasa', yoni: 'Dog', yoniGender: 'M', rajju: 'Foot', rajjuTamil: 'பாதம் (கால்)' },
  { name: 'Purva Ashadha', tamil: 'பூராடம்', lord: 'Venus', gana: 'Manushya', yoni: 'Monkey', yoniGender: 'M', rajju: 'Thigh', rajjuTamil: 'தொடை' },
  { name: 'Uttara Ashadha', tamil: 'உத்திராடம்', lord: 'Sun', gana: 'Manushya', yoni: 'Mongoose', yoniGender: 'M', rajju: 'Stomach', rajjuTamil: 'உதரம் (வயிறு)' },
  { name: 'Shravana', tamil: 'திருவோணம்', lord: 'Moon', gana: 'Deva', yoni: 'Monkey', yoniGender: 'F', rajju: 'Neck', rajjuTamil: 'கண்டம் (கழுத்து)' },
  { name: 'Dhanishta', tamil: 'அவிட்டம்', lord: 'Mars', gana: 'Rakshasa', yoni: 'Lion', yoniGender: 'F', rajju: 'Head', rajjuTamil: 'சிரசு (தலை)' },
  { name: 'Shatabhisha', tamil: 'சதயம்', lord: 'Rahu', gana: 'Rakshasa', yoni: 'Horse', yoniGender: 'F', rajju: 'Neck', rajjuTamil: 'கண்டம் (கழுத்து)' },
  { name: 'Purva Bhadrapada', tamil: 'பூரட்டாதி', lord: 'Jupiter', gana: 'Manushya', yoni: 'Lion', yoniGender: 'M', rajju: 'Stomach', rajjuTamil: 'உதரம் (வயிறு)' },
  { name: 'Uttara Bhadrapada', tamil: 'உத்திரட்டாதி', lord: 'Saturn', gana: 'Manushya', yoni: 'Cow', yoniGender: 'F', rajju: 'Thigh', rajjuTamil: 'தொடை' },
  { name: 'Revati', tamil: 'ரேவதி', lord: 'Mercury', gana: 'Deva', yoni: 'Elephant', yoniGender: 'F', rajju: 'Foot', rajjuTamil: 'பாதம் (கால்)' },
];

export const PLANET_META: Record<
  PlanetId,
  {
    sanskrit: string;
    tamil: string;
    short: string;
    tamilShort: string;
    color: string;
  }
> = {
  Sun: { sanskrit: 'Surya', tamil: 'சூரியன்', short: 'Su', tamilShort: 'சூ', color: '#F59E0B' },
  Moon: { sanskrit: 'Chandra', tamil: 'சந்திரன்', short: 'Mo', tamilShort: 'சந்', color: '#E2E8F0' },
  Mars: { sanskrit: 'Chevvai / Kuja', tamil: 'செவ்வாய்', short: 'Ma', tamilShort: 'செ', color: '#F87171' },
  Mercury: { sanskrit: 'Budha', tamil: 'புதன்', short: 'Me', tamilShort: 'பு', color: '#34D399' },
  Jupiter: { sanskrit: 'Guru', tamil: 'குரு', short: 'Ju', tamilShort: 'கு', color: '#E5C158' },
  Venus: { sanskrit: 'Sukra', tamil: 'சுக்கிரன்', short: 'Ve', tamilShort: 'சு', color: '#F9A8D4' },
  Saturn: { sanskrit: 'Sani', tamil: 'சனி', short: 'Sa', tamilShort: 'ச', color: '#93C5FD' },
  Rahu: { sanskrit: 'Rahu', tamil: 'ராகு', short: 'Ra', tamilShort: 'ரா', color: '#A78BFA' },
  Ketu: { sanskrit: 'Ketu', tamil: 'கேது', short: 'Ke', tamilShort: 'கே', color: '#C4B5FD' },
};

export const VIMSHOTTARI_ORDER: { lord: PlanetId; years: number }[] = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
];

export const HOUSE_META: {
  number: number;
  sanskrit: string;
  tamil: string;
  signification: string;
}[] = [
  { number: 1, sanskrit: 'Thanu Bhava (Lagna)', tamil: 'லக்ன பாவம்', signification: 'Self, vitality, personality, life direction' },
  { number: 2, sanskrit: 'Dhana Bhava', tamil: 'தன / குடும்ப பாவம்', signification: 'Wealth, family, speech, early values' },
  { number: 3, sanskrit: 'Sahaja Bhava', tamil: 'சகோதர / தைரிய பாவம்', signification: 'Courage, siblings, communication, effort' },
  { number: 4, sanskrit: 'Sukha Bhava', tamil: 'சுக / மாத்ரு பாவம்', signification: 'Home, mother, property, vehicles, peace' },
  { number: 5, sanskrit: 'Putra Bhava', tamil: 'புத்திர / பூர்வ புண்ணிய பாவம்', signification: 'Children, intellect, creativity, merit' },
  { number: 6, sanskrit: 'Ripu Bhava', tamil: 'ருண / ரோக / சத்ரு பாவம்', signification: 'Health hurdles, debts, service, competition' },
  { number: 7, sanskrit: 'Kalathra Bhava', tamil: 'களத்திர பாவம்', signification: 'Spouse, marriage, business partnerships' },
  { number: 8, sanskrit: 'Ayul Bhava', tamil: 'ஆயுள் / மாங்கல்ய பாவம்', signification: 'Longevity, transformation, occult, inheritance' },
  { number: 9, sanskrit: 'Bhagya Bhava', tamil: 'பாக்கிய / பித்ரு பாவம்', signification: 'Fortune, dharma, father, higher wisdom, travel' },
  { number: 10, sanskrit: 'Karma Bhava', tamil: 'கர்ம / தொழில் பாவம்', signification: 'Career, status, authority, public action' },
  { number: 11, sanskrit: 'Labha Bhava', tamil: 'லாப பாவம்', signification: 'Gains, income, aspirations, elder siblings' },
  { number: 12, sanskrit: 'Viraya Bhava', tamil: 'விரய / மோட்ச பாவம்', signification: 'Expenses, foreign lands, sleep, liberation' },
];

export const DIGNITY_TAMIL: Record<Dignity, string> = {
  Exalted: 'உச்சம்',
  Own: 'ஆட்சி',
  Friendly: 'நட்பு',
  Neutral: 'சமம்',
  Enemy: 'பகை',
  Debilitated: 'நீசம்',
};

// North Indian Diamond layout fixed house positions (polygon centers in 0..100 SVG space)
export const NORTH_INDIAN_HOUSE_CENTERS: Record<number, { x: number; y: number }> = {
  1: { x: 50, y: 24 },
  2: { x: 25, y: 12 },
  3: { x: 11, y: 25 },
  4: { x: 25, y: 50 },
  5: { x: 11, y: 75 },
  6: { x: 25, y: 88 },
  7: { x: 50, y: 76 },
  8: { x: 75, y: 88 },
  9: { x: 89, y: 75 },
  10: { x: 75, y: 50 },
  11: { x: 89, y: 25 },
  12: { x: 75, y: 12 },
};

export const UI_LABELS = {
  en: {
    jathagam: 'My Jathagam',
    predictions: 'My Life Story',
    dasa: 'Dasa & Kochara',
    prashna: 'Prashna / Jamakkol',
    marriage: 'Synastry & Match',
    manifestation: 'Manifestation',
    scanner: 'Cosmic Scanner',
    muhurtham: 'Muhurtham Finder',
    chat: 'Live Chat',
    voice: 'Live Voice Call',
  },
  ta: {
    jathagam: 'என் ஜாதகம்',
    predictions: 'வாழ்க்கைக் கதை',
    dasa: 'தசா & கோச்சாரம்',
    prashna: 'ஜாமக்கோள் பிரசன்னம்',
    marriage: 'திருமணப் பொருத்தம்',
    manifestation: 'நினைத்தது நடக்க',
    scanner: 'காஸ்மிக் ஸ்கேனர்',
    muhurtham: 'சுப முகூர்த்தம்',
    chat: 'நேரடி உரையாடல்',
    voice: 'நேரடி குரல் அழைப்பு',
  },
  tanglish: {
    jathagam: 'En Jathagam',
    predictions: 'En Life Story',
    dasa: 'Dasa & Kochara',
    prashna: 'Prashna Oracle',
    marriage: 'Porutham & Match',
    manifestation: 'Manifesting',
    scanner: 'Cosmic Scanner',
    muhurtham: 'Subha Muhurtham',
    chat: 'Live Chat',
    voice: 'Live Call Guru',
  },
};

