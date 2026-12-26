import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, Globe2, X } from 'lucide-react';
import { AyanamsaSystem, BirthProfile, Gender, Language, PlaceResult } from '../types/astro';
import { COSMIC_BACKDROP_IMG } from '../lib/constants';
import { PlaceAutocomplete } from './PlaceAutocomplete';
import { TimePicker12Hour } from './TimePicker12Hour';

interface OnboardingGateProps {
  onComplete: (profile: BirthProfile) => void;
  isModal?: boolean;
  onCancel?: () => void;
  initialProfile?: BirthProfile | null;
}

export function OnboardingGate({
  onComplete,
  isModal = false,
  onCancel,
  initialProfile,
}: OnboardingGateProps) {
  const [name, setName] = useState(initialProfile?.name || '');
  const [gender, setGender] = useState<Gender>(initialProfile?.gender || 'male');
  const [dob, setDob] = useState(initialProfile?.dob || '1995-08-15');
  const [timeUnknown, setTimeUnknown] = useState(initialProfile?.timeUnknown || false);
  const [tob, setTob] = useState(initialProfile?.tob || '09:30');

  const [place, setPlace] = useState<PlaceResult | null>(
    initialProfile
      ? {
          id: 'init',
          name: initialProfile.placeName.split(',')[0],
          displayName: initialProfile.placeName,
          country: '',
          lat: initialProfile.lat,
          lng: initialProfile.lng,
          timezone: initialProfile.timezone,
          utcOffsetMinutes: initialProfile.utcOffsetMinutes,
          utcOffsetLabel: initialProfile.utcOffsetLabel,
        }
      : null
  );
  const [language, setLanguage] = useState<Language>(initialProfile?.language || 'en');
  const [ayanamsa, setAyanamsa] = useState<AyanamsaSystem>(initialProfile?.ayanamsa || 'lahiri');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!dob) {
      setFormError('Please select your exact date of birth.');
      return;
    }
    if (!place) {
      setFormError('Please search and select your exact place of birth from the list.');
      return;
    }
    setFormError(null);
    const profile: BirthProfile = {
      id: initialProfile?.id || `prof-${Date.now()}`,
      name: name.trim(),
      gender,
      dob,
      tob,
      timeUnknown,
      placeName: place.displayName,
      lat: place.lat,
      lng: place.lng,
      timezone: place.timezone,
      utcOffsetMinutes: place.utcOffsetMinutes,
      utcOffsetLabel: place.utcOffsetLabel,
      language,
      ayanamsa,
      createdAt: initialProfile?.createdAt || new Date().toISOString(),
    };
    onComplete(profile);
  };

  const formContent = (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="glass-panel relative w-full max-w-xl rounded-2xl p-6 sm:p-8 shadow-2xl"
    >
      {isModal && onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="absolute right-5 top-5 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      <div className="mb-6">
        <p className="font-mono text-xs tracking-wide text-[#E5C158]/90">
          {isModal ? 'Family Profile Setup' : 'Sidereal Birth Chart Calibration'}
        </p>
        <h2 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-white">
          {isModal ? 'Add Birth Details' : 'Enter Your Birth Details'}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
          AstroMind computes exact Lahiri sidereal longitudes, Lagna, D9 Navamsa, and Vimshottari Dasa from your birth moment.
        </p>
      </div>

      <div className="space-y-4">
        {/* Name & Gender */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-medium tracking-wide text-slate-300">
              Full Name <span className="text-[#E5C158]">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Arjun Sundaram"
              className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#E5C158]/60 focus:ring-2 focus:ring-[#E5C158]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium tracking-wide text-slate-300">
              Gender <span className="text-[#E5C158]">*</span>
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as Gender)}
              className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3 py-2.5 text-sm text-white outline-none transition focus:border-[#E5C158]/60 focus:ring-2 focus:ring-[#E5C158]/20"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        {/* Date & Time of Birth */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium tracking-wide text-slate-300">
              Date of Birth <span className="text-[#E5C158]">*</span>
            </label>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              max="2030-12-31"
              className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3.5 py-2.5 font-mono text-sm tabular-nums text-white outline-none transition focus:border-[#E5C158]/60 focus:ring-2 focus:ring-[#E5C158]/20 [color-scheme:dark]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium tracking-wide text-slate-300">
                Time of Birth
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-200">
                <input
                  type="checkbox"
                  checked={timeUnknown}
                  onChange={(e) => setTimeUnknown(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-white/20 bg-[#080C1D] accent-[#E5C158]"
                />
                Unknown time
              </label>
            </div>
            {timeUnknown ? (
              <div className="flex h-[42px] items-center rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 text-xs text-amber-200/90">
                Prashna fallback enabled (solar noon reference)
              </div>
            ) : (
              <TimePicker12Hour
                idPrefix="onboarding-time"
                value={tob}
                onChange={setTob}
              />
            )}
          </div>
        </div>

        {/* Worldwide Place of Birth Autocomplete */}
        <PlaceAutocomplete
          value={place}
          dob={dob}
          onSelect={setPlace}
        />

        {/* Language & Ayanamsa */}
        <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-slate-300">
              <Globe2 className="h-3.5 w-3.5 text-[#E5C158]" />
              Preferred Language
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#080C1D]/80 p-1">
              {(
                [
                  { id: 'ta', label: 'தமிழ்' },
                  { id: 'en', label: 'English' },
                  { id: 'tanglish', label: 'Tanglish' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`rounded-lg py-1.5 text-xs font-medium transition whitespace-nowrap ${
                    language === opt.id
                      ? 'bg-[#E5C158] text-[#05060F] shadow-sm'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-slate-300">
              <Compass className="h-3.5 w-3.5 text-[#E5C158]" />
              Ayanamsa System
            </label>
            <select
              value={ayanamsa}
              onChange={(e) => setAyanamsa(e.target.value as AyanamsaSystem)}
              className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3 py-2 text-xs text-white outline-none transition focus:border-[#E5C158]/60"
            >
              <option value="lahiri">Lahiri (Thirukanitham) — Default</option>
              <option value="vakkiyam">Lahiri + Vakkiyam reference notes</option>
            </select>
          </div>
        </div>

        {formError && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
            {formError}
          </p>
        )}

        <button
          type="submit"
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 py-3 text-sm font-semibold text-[#05060F] shadow-lg shadow-[#E5C158]/15 transition hover:brightness-110 active:scale-[0.99]"
        >
          <span>{isModal ? 'Save Profile & Calculate Chart' : 'Calculate My Jathagam'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </motion.form>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#05060F]/80 p-4 backdrop-blur-md">
        {formContent}
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-10 lg:px-10">
      {/* Generated luxury astrolabe artwork with measured scrim */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src={COSMIC_BACKDROP_IMG}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-45"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(5,6,15,0.94) 0%, rgba(5,6,15,0.72) 50%, rgba(5,6,15,0.90) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-12">
        {/* Left editorial hero */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6 lg:col-span-5"
        >
          <p className="font-mono text-xs tracking-[0.2em] text-[#E5C158]">
            Vedic Astronomy & Tamil Jathagam
          </p>
          <h1
            className="font-serif text-5xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl"
            style={{ textWrap: 'balance' }}
          >
            <span className="gold-gradient-text">AstroMind</span>
          </h1>
          <p className="max-w-md text-base leading-relaxed text-slate-300">
            Exact sidereal planetary calculations meet fifty years of classical Parashara and Tamil Jathagam consultation wisdom — in Tamil, English, and Tanglish.
          </p>

          <div className="space-y-3 border-t border-white/10 pt-5 text-sm text-slate-300">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-[#E5C158]">01.</span>
              <span>Real Lahiri sidereal ephemeris for Lagna, D1 Rasi, D9 Navamsa, and 12 Bhavas</span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-[#E5C158]">02.</span>
              <span>Interactive Paarvai aspect lines, Vimshottari Dasa-Bhukti-Antara & live Gochara</span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-[#E5C158]">03.</span>
              <span>Thirumana Porutham engine, live chat, and real-time voice consultation</span>
            </div>
          </div>
        </motion.div>

        {/* Right mandatory onboarding gate */}
        <div className="flex justify-center lg:col-span-7 lg:justify-end">
          {formContent}
        </div>
      </div>
    </div>
  );
}
