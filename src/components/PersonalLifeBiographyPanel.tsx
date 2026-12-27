import { memo, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Briefcase,
  Bug,
  CheckCircle2,
  Clock,
  Compass,
  GraduationCap,
  Heart,
  HeartHandshake,
  Home,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  BirthProfile,
  JathagamChart,
  PersonalLifeBiographyReport,
} from '../types/astro';
import {
  buildCompactLifeFingerprintForAI,
  buildPersonalLifeFingerprint,
} from '../lib/personalLifeEngine';
import { buildManifestationProfile } from '../lib/manifestationEngine';
import {
  acquireScopedAbort,
  buildAstroCacheKey,
  buildProfileHash,
  cancelScopedRequest,
  isQuotaCooldownError,
  readPersistentCache,
  streamPersonalLifeBiography,
} from '../services/geminiService';
import { QuotaErrorBanner } from './QuotaErrorBanner';

interface PersonalLifeBiographyPanelProps {
  profile: BirthProfile;
  chart: JathagamChart;
  adminDebugUnlocked?: boolean;
}

type BioSectionTab = 'all' | 'childhood' | 'past' | 'present' | 'future' | 'evolution' | 'debug';
type AccuracyRating = 'spot_on' | 'close' | 'slightly_off';

const BIO_SCOPE = 'life-biography-stream';

function getCopy(lang: BirthProfile['language']) {
  if (lang === 'ta') {
    return {
      eyebrow: 'தனிப்பட்ட வாழ்க்கை வரலாறு · கடந்தகாலம், நிகழ்காலம், எதிர்காலம்',
      title: 'என் முழு வாழ்க்கைக் கதை',
      subtitle:
        'உங்கள் பெற்றோர், படிப்பு, கடந்தகால வலிகள் & வெற்றிகள், தற்போதைய மனநிலை, எதிர்கால மாற்றங்கள் மற்றும் உங்கள் ஆளுமை வளர்ச்சி — அனைத்தும் எளிய தமிழில்.',
      generateBtn: 'என் வாழ்க்கைக் கதையை உருவாக்கு',
      regenerateBtn: 'மீண்டும் புதுப்பிக்க',
      streamingLabel: 'உங்கள் வாழ்க்கைக் கதையைத் தொகுக்கிறது...',
      emptyHint:
        'உங்கள் பிறப்பு முதல் எதிர்காலம் வரையிலான முழுமையான, உண்மையான வாழ்க்கைப் பயணத்தை எளிய தமிழில் அறிய மேலே உள்ள பொத்தானைத் தட்டவும்.',
      sec1: '1. குழந்தைப் பருவம், பெற்றோர் & படிப்பு',
      sec2: '2. கடந்தகால திருப்புமுனைகள்',
      sec3: '3. நிகழ்கால நிலை ("இப்போது")',
      sec4: '4. எதிர்கால பாதை ("அடுத்து")',
      sec5: '5. ஆளுமை மாற்றம்',
      motherTitle: 'அம்மாவின் உண்மையான குணம் & பாசம்',
      motherBondLabel: 'உங்களுடனான பிணைப்பு',
      fatherTitle: 'அப்பாவின் உண்மையான குணம் & பாசம்',
      fatherBondLabel: 'உங்களுடனான பிணைப்பு',
      homeLabel: 'வளர்ந்த வீட்டுச் சூழல்',
      studiesLabel: 'படிப்பு & திறமைப் பயணம்',
      studyShiftsLabel: 'முக்கிய படிப்புத் திருப்பங்கள்',
      traumaBadge: 'மன வலி & கடினமான காலம்',
      failureBadge: 'தடை & முக்கியப் பாடம்',
      successBadge: 'வெற்றி & பிரகாசமான தருணம்',
      lessonLabel: 'இந்தக் காலம் தந்த பாடம்',
      accuracyPrompt: 'இந்தக் கடந்தகால ஆண்டுகள் உங்கள் நிஜ வாழ்க்கையுடன் பொருந்தியதா?',
      spotOn: 'மிகவும் துல்லியம்',
      close: 'ஓரளவு பொருந்தியது',
      slightlyOff: 'சற்று மாறுபாடு',
      rectifyHint:
        'கால அளவுகள் சற்று மாறுபடுவதாகத் தோன்றினால், உங்கள் பிறந்த நேரத்தை (துல்லியமான நிமிடம்) ஒருமுறை சரிபார்த்துப் புதுப்பிக்கவும்.',
      spotOnThanks: 'நன்றி! உங்கள் வாழ்க்கை நேரக் கணக்கு துல்லியமாகப் பொருந்தியுள்ளது.',
      silentWeight: 'இப்போது மனதில் உள்ள அமைதியான சுமை',
      moneyNow: 'பண நிலை',
      careerNow: 'வேலை / தொழில்',
      relationNow: 'உறவுகள் & நம்பிக்கை',
      peaceNow: 'மன அமைதி & ஆற்றல்',
      closingLabel: 'முடிவடையும் பழைய காலம்',
      startingLabel: 'அமைதியாகத் தொடங்கும் புதிய காலம்',
      breakthroughLabel: 'வரும் நல்ல முன்னேற்றம்',
      cautionLabel: 'கவனம் தேவைப்படும் காலம்',
      precautionLabel: 'நடைமுறை எச்சரிக்கை',
      pastSelfLabel: 'கடந்தகால நீங்கள்',
      presentSelfLabel: 'இன்றைய நீங்கள்',
      futureSelfLabel: 'உருவாகும் எதிர்கால நீங்கள்',
    };
  }
  if (lang === 'tanglish') {
    return {
      eyebrow: 'Personal Life Biography · Past, Present, Future',
      title: 'En Muzhu Life Story',
      subtitle:
        'Unga Appa Amma character, studies journey, past hurts & wins, ippo enna nadakkudhu, future turning points, and personality evolution — pure real-life Tanglish.',
      generateBtn: 'Generate My Life Story',
      regenerateBtn: 'Refresh Life Story',
      streamingLabel: 'Unga personal life story stream aagudhu...',
      emptyHint:
        'Unga childhood, parents, studies, past setbacks/wins, current reality, and future rise ellame simple Tanglish-la paakka button tap pannunga.',
      sec1: '1. Childhood, Parents & Studies',
      sec2: '2. Past Chapters (Exact Years)',
      sec3: '3. Present Reality (Right Now)',
      sec4: '4. Future Roadmap',
      sec5: '5. Personality Evolution',
      motherTitle: "Mother's Real Personality",
      motherBondLabel: 'Your Bond With Amma',
      fatherTitle: "Father's Real Personality",
      fatherBondLabel: 'Your Bond With Appa',
      homeLabel: 'Growing-Up Home Vibe',
      studiesLabel: 'Your Studies & Learning Journey',
      studyShiftsLabel: 'Key Academic Turning Points',
      traumaBadge: 'Emotional Hurt & Silent Pain',
      failureBadge: 'Delay & Hard Lesson',
      successBadge: 'Success & Bright Moment',
      lessonLabel: 'How This Shaped You',
      accuracyPrompt: 'Did these past years match your real life?',
      spotOn: 'Spot On',
      close: 'Close',
      slightlyOff: 'Slightly Off',
      rectifyHint:
        'If the exact year ranges felt slightly off, try double-checking your exact birth minute in your profile for sharper timing.',
      spotOnThanks: 'Thank you — your timeline alignment is strongly matched.',
      silentWeight: 'What Is Quietly Weighing on Your Mind',
      moneyNow: 'Money & Finances',
      careerNow: 'Work & Direction',
      relationNow: 'Relationships & Trust',
      peaceNow: 'Mental Peace',
      closingLabel: 'Phase Closing Now',
      startingLabel: 'Phase Quietly Starting',
      breakthroughLabel: 'Positive Breakthrough',
      cautionLabel: 'Caution Window',
      precautionLabel: 'Practical Precaution',
      pastSelfLabel: 'Who You Were (Past Self)',
      presentSelfLabel: 'Who You Are Today (Present Self)',
      futureSelfLabel: 'Who You Will Become (Future Self)',
    };
  }
  return {
    eyebrow: 'Personal Life Biography · Past, Present, Future & Evolution',
    title: 'My Personal Life Story',
    subtitle:
      'Your parents, childhood home, studies, exact past hurts & wins, what you are silently carrying today, upcoming turning points, and how your personality evolves.',
    generateBtn: 'Reveal My Life Story',
    regenerateBtn: 'Regenerate Story',
    streamingLabel: 'Weaving your personal life biography...',
    emptyHint:
      'Tap Reveal My Life Story to uncover an intimate, plain-language portrait of your childhood, parents, studies, exact past chapters, present reality, future rise, and personal transformation.',
    sec1: '1. Childhood, Parents & Studies',
    sec2: '2. Past Chapters',
    sec3: '3. Present Situation',
    sec4: '4. Future Roadmap',
    sec5: '5. Personality Evolution',
    motherTitle: "Mother's Real Personality",
    motherBondLabel: 'Your Bond',
    fatherTitle: "Father's Real Personality",
    fatherBondLabel: 'Your Bond',
    homeLabel: 'Growing-Up Home Environment',
    studiesLabel: 'Your Studies & Academic Journey',
    studyShiftsLabel: 'Key Academic Turning Points',
    traumaBadge: 'Emotional Pain & Hurt',
    failureBadge: 'Failure & Hard Lesson',
    successBadge: 'Success & Bright Moment',
    lessonLabel: 'How It Shaped You',
    accuracyPrompt: 'Did these past years match your real life?',
    spotOn: 'Spot On',
    close: 'Close',
    slightlyOff: 'Slightly Off',
    rectifyHint:
      'If these past years felt slightly off, double-checking your exact birth minute in your profile can sharpen the timing dramatically.',
    spotOnThanks: 'Thank you — your birth timing aligns closely with your real journey.',
    silentWeight: 'What Is Silently Weighing on Your Mind',
    moneyNow: 'Money & Finances',
    careerNow: 'Work & Career',
    relationNow: 'Relationships & Trust',
    peaceNow: 'Mental Peace',
    closingLabel: 'Phase Closing Now',
    startingLabel: 'Phase Quietly Starting',
    breakthroughLabel: 'Breakthrough Ahead',
    cautionLabel: 'Caution Window',
    precautionLabel: 'Practical Precaution',
    pastSelfLabel: 'Who You Were (Past Self)',
    presentSelfLabel: 'Who You Are Today (Present Self)',
    futureSelfLabel: 'Who You Will Become (Future Self)',
  };
}

export const PersonalLifeBiographyPanel = memo(function PersonalLifeBiographyPanel({
  profile,
  chart,
  adminDebugUnlocked = false,
}: PersonalLifeBiographyPanelProps) {
  const copy = getCopy(profile.language);
  const profileHash = useMemo(() => buildProfileHash(profile), [profile]);
  const cacheKey = buildAstroCacheKey(profileHash, profile.language, 'life_biography');
  const ratingKey = `astromind_bio_match_${profileHash}`;

  const lifeFingerprint = useMemo(
    () => buildPersonalLifeFingerprint(chart, profile.dob),
    [chart, profile.dob]
  );

  const compactFingerprint = useMemo(
    () => buildCompactLifeFingerprintForAI(lifeFingerprint),
    [lifeFingerprint]
  );

  const [report, setReport] = useState<PersonalLifeBiographyReport | null>(() =>
    readPersistentCache<PersonalLifeBiographyReport>(cacheKey)
  );
  const [loading, setLoading] = useState(false);
  const [streamChars, setStreamChars] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isQuotaError, setIsQuotaError] = useState(false);
  const [activeSection, setActiveSection] = useState<BioSectionTab>('all');
  const [accuracy, setAccuracy] = useState<AccuracyRating | null>(() => {
    try {
      const v = localStorage.getItem(ratingKey);
      return v === 'spot_on' || v === 'close' || v === 'slightly_off' ? v : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    cancelScopedRequest(BIO_SCOPE);
    setLoading(false);
    setStreamChars(0);
    setError(null);
    setIsQuotaError(false);
    setReport(readPersistentCache<PersonalLifeBiographyReport>(cacheKey));
    try {
      const v = localStorage.getItem(ratingKey);
      setAccuracy(v === 'spot_on' || v === 'close' || v === 'slightly_off' ? v : null);
    } catch {
      setAccuracy(null);
    }
  }, [cacheKey, ratingKey]);

  useEffect(() => {
    return () => cancelScopedRequest(BIO_SCOPE);
  }, []);

  const effectiveTab: BioSectionTab =
    activeSection === 'debug' && !adminDebugUnlocked ? 'all' : activeSection;

  const generateBio = async (forceRefresh = false) => {
    const controller = acquireScopedAbort(BIO_SCOPE);
    setLoading(true);
    setStreamChars(0);
    setError(null);
    setIsQuotaError(false);
    try {
      const result = await streamPersonalLifeBiography({
        cacheKey,
        forceRefresh,
        profile: {
          name: profile.name,
          gender: profile.gender,
          dob: profile.dob,
          tob: profile.timeUnknown ? 'Unknown' : profile.tob,
          placeName: profile.placeName,
          ageNow: lifeFingerprint.currentAge,
        },
        lifeFingerprint: compactFingerprint,
        language: profile.language,
        onProgress: (chars) => setStreamChars(chars),
        signal: controller.signal,
      });
      setReport(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setIsQuotaError(isQuotaCooldownError(err));
      setError(err instanceof Error ? err.message : 'Unable to generate your life biography.');
    } finally {
      setLoading(false);
    }
  };

  const handleAccuracy = (value: AccuracyRating) => {
    setAccuracy(value);
    try {
      localStorage.setItem(ratingKey, value);
    } catch {
      // ignore
    }
  };

  const streamPct = Math.min(96, Math.round((streamChars / 4200) * 100));
  const showSection = (id: BioSectionTab) => effectiveTab === 'all' || effectiveTab === id;

  const tabItems: { id: BioSectionTab; label: string; icon: typeof BookOpen }[] = [
    { id: 'all', label: 'Full Story', icon: BookOpen },
    { id: 'childhood', label: 'Parents & Studies', icon: Home },
    { id: 'past', label: 'Past Years', icon: Clock },
    { id: 'present', label: 'Right Now', icon: Compass },
    { id: 'future', label: 'Future Path', icon: TrendingUp },
    { id: 'evolution', label: 'Evolution', icon: Sparkles },
    ...(adminDebugUnlocked ? [{ id: 'debug' as const, label: 'Debug Proof', icon: Bug }] : []),
  ];

  return (
    <div className="space-y-6 overflow-x-hidden">
      {/* Hero Control Card */}
      <section className="glass-panel rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">{copy.eyebrow}</p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-white">
              {copy.title}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-300">
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void generateBio(Boolean(report))}
            disabled={loading}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition disabled:opacity-60 whitespace-nowrap ${
              report
                ? 'border border-white/15 bg-white/[0.04] text-slate-200 hover:border-[#E5C158]/40 hover:text-[#F9E8B0]'
                : 'bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 py-2.5 text-[#05060F] hover:brightness-110'
            }`}
            title={report ? 'Regenerate Fresh' : copy.generateBtn}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{streamPct > 0 ? `${streamPct}%` : 'Starting...'}</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{report ? (profile.language === 'ta' ? 'புதிதாக உருவாக்கு' : 'Regenerate Fresh') : copy.generateBtn}</span>
              </>
            )}
          </button>
        </div>

        {/* Live Streaming Progress Bar */}
        {loading && (
          <div className="mt-5 space-y-2 border-t border-white/[0.08] pt-5">
            <div className="flex items-center justify-between text-xs text-[#F9E8B0]">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#E5C158]" />
                {copy.streamingLabel}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-300">
                {streamPct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#C99D31] via-[#F0D788] to-[#A78BFA] transition-all duration-300"
                style={{ width: `${Math.max(8, streamPct)}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4">
            <QuotaErrorBanner
              error={error}
              language={profile.language}
              isQuotaError={isQuotaError}
              retryDisabled={loading}
              onRetry={() => void generateBio(true)}
            />
          </div>
        )}

        {!report && !loading && (
          <div className="mt-5 border-t border-white/[0.08] pt-5 text-sm leading-relaxed text-slate-300">
            {copy.emptyHint}
          </div>
        )}

        {report && (
          <div className="mt-5 border-t border-white/[0.08] pt-5">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F0D788]">
              {report.heroHeadline}
            </h2>
            <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-200">
              {report.heroSubtitle}
            </p>
          </div>
        )}
      </section>

      {/* Section Navigation Strip (always available when report exists OR Admin debug unlocked) */}
      {(report || adminDebugUnlocked) && (
        <div className="cosmic-scroll flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabItems.map((item) => {
            const Icon = item.icon;
            const active = effectiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-[#E5C158] text-[#05060F]'
                    : 'border border-white/10 bg-white/[0.02] text-slate-300 hover:border-[#E5C158]/35 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ================================================================ */}
      {/* SECTION 1: CHILDHOOD, PARENTS & STUDIES DEEP DIVE               */}
      {/* ================================================================ */}
      {report && effectiveTab !== 'debug' && showSection('childhood') && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6"
        >
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-3.5">
            <Home className="h-5 w-5 text-[#E5C158]" />
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
              {copy.sec1}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Mother Card */}
            <article className="rounded-2xl border border-pink-400/20 bg-gradient-to-br from-pink-500/[0.06] to-white/[0.02] p-5 space-y-3">
              <div className="flex items-center gap-2 text-pink-200">
                <Heart className="h-4 w-4 shrink-0" />
                <h3 className="font-serif text-xl font-semibold text-white">{copy.motherTitle}</h3>
              </div>
              <p className="text-sm leading-relaxed text-slate-200">
                {report.section1Childhood.motherPersonality}
              </p>
              <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-pink-200/80">
                  {copy.motherBondLabel}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {report.section1Childhood.motherBond}
                </p>
              </div>
            </article>

            {/* Father Card */}
            <article className="rounded-2xl border border-sky-400/20 bg-gradient-to-br from-sky-500/[0.06] to-white/[0.02] p-5 space-y-3">
              <div className="flex items-center gap-2 text-sky-200">
                <UserCheck className="h-4 w-4 shrink-0" />
                <h3 className="font-serif text-xl font-semibold text-white">{copy.fatherTitle}</h3>
              </div>
              <p className="text-sm leading-relaxed text-slate-200">
                {report.section1Childhood.fatherPersonality}
              </p>
              <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-sky-200/80">
                  {copy.fatherBondLabel}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {report.section1Childhood.fatherBond}
                </p>
              </div>
            </article>
          </div>

          {/* Growing-Up Home Vibe */}
          <div className="rounded-2xl border border-[#E5C158]/20 bg-[#E5C158]/[0.05] p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
              {copy.homeLabel}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-100">
              {report.section1Childhood.homeVibe}
            </p>
          </div>

          {/* Studies & Academic Journey */}
          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.02] p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#F0D788]">
              <GraduationCap className="h-5 w-5 shrink-0" />
              <h3 className="font-serif text-xl font-semibold text-white">{copy.studiesLabel}</h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-200">
              {report.section1Childhood.studiesJourney}
            </p>
            {report.section1Childhood.academicTurningPoints?.length > 0 && (
              <div className="space-y-2 border-t border-white/[0.07] pt-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  {copy.studyShiftsLabel}
                </p>
                <ul className="space-y-1.5 text-xs leading-relaxed text-slate-200">
                  {report.section1Childhood.academicTurningPoints.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5C158]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </motion.section>
      )}

      {/* ================================================================ */}
      {/* SECTION 2: PAST LIFE CHAPTERS (BIRTH TO NOW — VERTICAL CARDS)   */}
      {/* ================================================================ */}
      {report && effectiveTab !== 'debug' && showSection('past') && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6"
        >
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-3.5">
            <Clock className="h-5 w-5 text-[#E5C158]" />
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
              {copy.sec2}
            </h2>
          </div>

          <div className="relative space-y-4 pl-6 sm:pl-8 before:absolute before:bottom-3 before:left-2 before:top-3 before:w-[2px] before:bg-gradient-to-b before:from-[#E5C158]/60 before:via-violet-400/40 before:to-emerald-400/50 sm:before:left-3">
            {report.section2PastChapters.map((chap, idx) => {
              const isTrauma = chap.category === 'trauma';
              const isSuccess = chap.category === 'success';
              const dotClass = isTrauma
                ? 'bg-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.7)]'
                : isSuccess
                  ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.7)]'
                  : 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.7)]';
              const cardBorder = isTrauma
                ? 'border-rose-400/25 bg-rose-500/[0.05]'
                : isSuccess
                  ? 'border-emerald-400/25 bg-emerald-500/[0.05]'
                  : 'border-amber-400/25 bg-amber-500/[0.05]';
              const labelText = isTrauma
                ? copy.traumaBadge
                : isSuccess
                  ? copy.successBadge
                  : copy.failureBadge;
              const labelColor = isTrauma
                ? 'text-rose-300'
                : isSuccess
                  ? 'text-emerald-300'
                  : 'text-amber-300';

              return (
                <article
                  key={chap.id || idx}
                  className={`relative rounded-2xl border p-4 sm:p-5 ${cardBorder}`}
                >
                  <span
                    className={`absolute -left-[22px] top-6 h-3 w-3 rounded-full ring-4 ring-[#070B1A] sm:-left-[27px] ${dotClass}`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
                      <span className="font-semibold text-white">{chap.periodLabel}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-[#F0D788]">{chap.ageLabel}</span>
                    </div>
                    <span className={`text-[11px] font-semibold ${labelColor}`}>
                      {labelText}
                    </span>
                  </div>
                  <h3 className="mt-2 font-serif text-xl font-semibold text-white">{chap.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{chap.story}</p>
                  <p className="mt-3 border-t border-white/[0.08] pt-2.5 text-xs leading-relaxed text-slate-300">
                    <span className="font-semibold text-[#E5C158]">{copy.lessonLabel}: </span>
                    {chap.lesson}
                  </p>
                </article>
              );
            })}
          </div>

          {/* 1-Tap Accuracy Check */}
          <div className="rounded-2xl border border-white/[0.09] bg-[#080C1D]/70 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium text-slate-100">{copy.accuracyPrompt}</p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'spot_on', label: copy.spotOn, tone: 'emerald' },
                    { id: 'close', label: copy.close, tone: 'amber' },
                    { id: 'slightly_off', label: copy.slightlyOff, tone: 'rose' },
                  ] as const
                ).map((opt) => {
                  const selected = accuracy === opt.id;
                  const activeCls =
                    opt.tone === 'emerald'
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                      : opt.tone === 'amber'
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                        : 'border-rose-400/60 bg-rose-500/20 text-rose-100';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleAccuracy(opt.id)}
                      className={`rounded-xl border px-3.5 py-1.5 text-xs font-medium transition ${
                        selected
                          ? activeCls
                          : 'border-white/12 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
            {accuracy === 'slightly_off' && (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{copy.rectifyHint}</span>
              </p>
            )}
            {(accuracy === 'spot_on' || accuracy === 'close') && (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.spotOnThanks}</span>
              </p>
            )}
          </div>
        </motion.section>
      )}

      {/* ================================================================ */}
      {/* SECTION 3: PRESENT SITUATION ("WHAT YOU ARE GOING THROUGH NOW") */}
      {/* ================================================================ */}
      {report && effectiveTab !== 'debug' && showSection('present') && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6"
        >
          <div className="border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2.5">
              <Compass className="h-5 w-5 text-[#E5C158]" />
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
                {copy.sec3}
              </h2>
            </div>
            <p className="mt-2 text-lg font-medium text-[#F9E8B0]">
              {report.section3Present.headline}
            </p>
          </div>

          <div className="rounded-2xl border border-violet-400/25 bg-violet-500/[0.07] p-5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-violet-200">
              {copy.silentWeight}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
              {report.section3Present.silentWeight}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              { icon: Wallet, label: copy.moneyNow, text: report.section3Present.moneyStatus, color: 'text-emerald-300' },
              { icon: Briefcase, label: copy.careerNow, text: report.section3Present.careerStatus, color: 'text-sky-300' },
              { icon: HeartHandshake, label: copy.relationNow, text: report.section3Present.relationshipStatus, color: 'text-pink-300' },
              { icon: Sparkles, label: copy.peaceNow, text: report.section3Present.mentalPeace, color: 'text-[#F0D788]' },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 space-y-2"
                >
                  <p className={`flex items-center gap-2 text-xs font-semibold ${card.color}`}>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{card.label}</span>
                  </p>
                  <p className="text-sm leading-relaxed text-slate-200">{card.text}</p>
                </div>
              );
            })}
          </div>

          {/* Closing -> Quietly Starting Shift */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
            <div className="rounded-xl border border-rose-400/20 bg-rose-500/[0.05] p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-rose-300">
                {copy.closingLabel}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {report.section3Present.closingPhase}
              </p>
            </div>
            <ArrowRight className="mx-auto hidden h-5 w-5 text-[#E5C158] md:block" />
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                {copy.startingLabel}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-100">
                {report.section3Present.startingPhase}
              </p>
            </div>
          </div>
        </motion.section>
      )}

      {/* ================================================================ */}
      {/* SECTION 4: FUTURE ROADMAP ("WHAT IS COMING NEXT")               */}
      {/* ================================================================ */}
      {report && effectiveTab !== 'debug' && showSection('future') && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6"
        >
          <div className="border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="h-5 w-5 text-[#E5C158]" />
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
                {copy.sec4}
              </h2>
            </div>
            <h3 className="mt-2 font-serif text-xl font-semibold text-[#F0D788]">
              {report.section4Future.headline}
            </h3>
            <p className="mt-1.5 max-w-4xl text-sm leading-relaxed text-slate-200">
              {report.section4Future.overallRise}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {report.section4Future.upcomingMilestones.map((m, idx) => {
              const isBreakthrough = m.type === 'breakthrough';
              return (
                <article
                  key={idx}
                  className={`flex flex-col justify-between rounded-2xl border p-5 ${
                    isBreakthrough
                      ? 'border-emerald-400/25 bg-emerald-500/[0.05]'
                      : 'border-amber-400/25 bg-amber-500/[0.05]'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs tabular-nums text-[#F0D788]">
                        {m.periodLabel} · {m.ageLabel}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          isBreakthrough ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {isBreakthrough ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )}
                        {isBreakthrough ? copy.breakthroughLabel : copy.cautionLabel}
                      </span>
                    </div>
                    <h4 className="mt-2 font-serif text-xl font-semibold text-white">{m.title}</h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{m.detail}</p>
                  </div>
                  {m.precaution?.trim() && (
                    <p className="mt-3 border-t border-white/[0.08] pt-2.5 text-xs leading-relaxed text-amber-100/90">
                      <span className="font-semibold text-[#E5C158]">{copy.precautionLabel}: </span>
                      {m.precaution}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* ================================================================ */}
      {/* SECTION 5: PERSONALITY EVOLUTION (PAST -> PRESENT -> FUTURE)    */}
      {/* ================================================================ */}
      {report && effectiveTab !== 'debug' && showSection('evolution') && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6"
        >
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-3.5">
            <Sparkles className="h-5 w-5 text-[#E5C158]" />
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
              {copy.sec5}
            </h2>
          </div>

          {/* 3 columns on Laptop, swipeable snap cards on Phone */}
          <div className="cosmic-scroll flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0">
            {[
              {
                stage: copy.pastSelfLabel,
                data: report.section5Evolution.pastSelf,
                accent: 'border-slate-400/25 bg-slate-500/[0.06]',
                badge: 'text-slate-300',
              },
              {
                stage: copy.presentSelfLabel,
                data: report.section5Evolution.presentSelf,
                accent: 'border-violet-400/30 bg-violet-500/[0.08]',
                badge: 'text-violet-200',
              },
              {
                stage: copy.futureSelfLabel,
                data: report.section5Evolution.futureSelf,
                accent: 'border-[#E5C158]/40 bg-gradient-to-br from-[#E5C158]/[0.12] to-emerald-500/[0.05]',
                badge: 'text-[#F9E8B0]',
              },
            ].map((item) => (
              <article
                key={item.stage}
                className={`flex w-[86vw] max-w-[340px] shrink-0 snap-center flex-col justify-between rounded-2xl border p-5 lg:w-auto lg:max-w-none ${item.accent}`}
              >
                <div>
                  <p className={`font-mono text-[10px] uppercase tracking-wider ${item.badge}`}>
                    {item.stage}
                  </p>
                  <h3 className="mt-2 font-serif text-2xl font-semibold text-white">
                    {item.data.archetype}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                    {item.data.summary}
                  </p>
                </div>
                <div className="mt-4 space-y-1.5 border-t border-white/[0.08] pt-3">
                  {item.data.traits.map((trait, idx) => (
                    <p key={idx} className="flex items-start gap-2 text-xs text-slate-100">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5C158]" />
                      <span>{trait}</span>
                    </p>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </motion.section>
      )}

      {/* ================================================================ */}
      {/* HIDDEN ADMIN DEBUG PANEL — RAW PersonalLifeFingerprint MATH     */}
      {/* ================================================================ */}
      {effectiveTab === 'debug' && adminDebugUnlocked && (
        <section className="glass-panel rounded-2xl border border-[#E5C158]/35 p-5 sm:p-6 space-y-5 font-mono text-xs">
          <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 text-[#F0D788]">
            <Bug className="h-4 w-4" />
            <span className="font-semibold">
              ADMIN DEBUG PROOF · RAW PersonalLifeFingerprint (Hidden From Regular Users)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-1.5">
              <p className="text-[#E5C158] font-semibold">Mother (4th House & Moon)</p>
              <p>H4: {lifeFingerprint.motherProfile.houseRasi} · Lord {lifeFingerprint.motherProfile.houseLord} in H{lifeFingerprint.motherProfile.houseLordHouse} ({lifeFingerprint.motherProfile.houseLordDignity}) · SAV {lifeFingerprint.motherProfile.savBindus}</p>
              <p>Moon: {lifeFingerprint.motherProfile.karakaRasi} H{lifeFingerprint.motherProfile.karakaHouse} ({lifeFingerprint.motherProfile.karakaDignity}) · Shadbala {lifeFingerprint.motherProfile.karakaShadbalaPct}%</p>
              <p>Warmth {lifeFingerprint.motherProfile.warmthScore} · Strict {lifeFingerprint.motherProfile.strictnessScore} · Sacrifice {lifeFingerprint.motherProfile.sacrificeOrStruggleScore} · Bond: {lifeFingerprint.motherProfile.bondStyle}</p>
              <p>Afflicted: [{lifeFingerprint.motherProfile.karakaAfflictedBy.join(', ') || 'none'}] · Supported: [{lifeFingerprint.motherProfile.karakaSupportedBy.join(', ') || 'none'}]</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-1.5">
              <p className="text-[#E5C158] font-semibold">Father (9th House & Sun)</p>
              <p>H9: {lifeFingerprint.fatherProfile.houseRasi} · Lord {lifeFingerprint.fatherProfile.houseLord} in H{lifeFingerprint.fatherProfile.houseLordHouse} ({lifeFingerprint.fatherProfile.houseLordDignity}) · SAV {lifeFingerprint.fatherProfile.savBindus}</p>
              <p>Sun: {lifeFingerprint.fatherProfile.karakaRasi} H{lifeFingerprint.fatherProfile.karakaHouse} ({lifeFingerprint.fatherProfile.karakaDignity}) · Shadbala {lifeFingerprint.fatherProfile.karakaShadbalaPct}%</p>
              <p>Warmth {lifeFingerprint.fatherProfile.warmthScore} · Strict {lifeFingerprint.fatherProfile.strictnessScore} · Struggle {lifeFingerprint.fatherProfile.sacrificeOrStruggleScore} · Bond: {lifeFingerprint.fatherProfile.bondStyle}</p>
              <p>Afflicted: [{lifeFingerprint.fatherProfile.karakaAfflictedBy.join(', ') || 'none'}] · Supported: [{lifeFingerprint.fatherProfile.karakaSupportedBy.join(', ') || 'none'}]</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-1.5">
              <p className="text-[#E5C158] font-semibold">Studies (4th/5th/9th + Mercury/Jupiter + Ages 12–23)</p>
              <p>{lifeFingerprint.educationProfile.h4Status}</p>
              <p>{lifeFingerprint.educationProfile.h5Status}</p>
              <p>{lifeFingerprint.educationProfile.h9Status}</p>
              <p>Mercury: H{lifeFingerprint.educationProfile.mercuryHouse} ({lifeFingerprint.educationProfile.mercuryDignity}, {lifeFingerprint.educationProfile.mercuryShadbalaPct}%) · Jupiter: H{lifeFingerprint.educationProfile.jupiterHouse} ({lifeFingerprint.educationProfile.jupiterDignity}, {lifeFingerprint.educationProfile.jupiterShadbalaPct}%)</p>
              <p>Style: {lifeFingerprint.educationProfile.learningStyle} · Edge: {lifeFingerprint.educationProfile.skillVsDegreeEdge}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-1.5">
              <p className="text-[#E5C158] font-semibold">Personality Evolution (1st / Moon / D9)</p>
              <p>Past Moon: {lifeFingerprint.personalityEvolution.past.moonRasi} H{lifeFingerprint.personalityEvolution.past.moonHouse} ({lifeFingerprint.personalityEvolution.past.moonDignity})</p>
              <p>Present Lagna: {lifeFingerprint.personalityEvolution.present.lagnaRasi} · Lord {lifeFingerprint.personalityEvolution.present.lagnaLord} H{lifeFingerprint.personalityEvolution.present.lagnaLordHouse} ({lifeFingerprint.personalityEvolution.present.lagnaLordDignity})</p>
              <p>Active: {lifeFingerprint.personalityEvolution.present.activeMaha}-{lifeFingerprint.personalityEvolution.present.activeBhukti}-{lifeFingerprint.personalityEvolution.present.activeAntara}</p>
              <p>Future D9: Lagna {lifeFingerprint.personalityEvolution.future.d9LagnaRasi} · Moon {lifeFingerprint.personalityEvolution.future.d9MoonRasi} · Ju {lifeFingerprint.personalityEvolution.future.d9JupiterRasi} · Sa {lifeFingerprint.personalityEvolution.future.d9SaturnRasi}</p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
            <p className="mb-2 text-[#E5C158] font-semibold">
              Birth-to-Present Chronological Dasa-Age Mapping ({lifeFingerprint.ageMappedHistory.length} periods)
            </p>
            <div className="cosmic-scroll max-h-72 overflow-x-auto overflow-y-auto">
              <table className="w-full min-w-[680px] text-left text-[11px]">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-1.5 pr-2">Age</th>
                    <th className="py-1.5 pr-2">Years</th>
                    <th className="py-1.5 pr-2">Dasa / Bhukti</th>
                    <th className="py-1.5 pr-2">Tag</th>
                    <th className="py-1.5 pr-2">Fav</th>
                    <th className="py-1.5">Internal Proof</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-slate-200">
                  {lifeFingerprint.ageMappedHistory.map((row) => (
                    <tr key={row.id} className={row.isCurrent ? 'bg-[#E5C158]/10' : ''}>
                      <td className="py-1.5 pr-2 whitespace-nowrap">{row.ageRangeLabel}</td>
                      <td className="py-1.5 pr-2 whitespace-nowrap">{row.yearRangeLabel}</td>
                      <td className="py-1.5 pr-2 whitespace-nowrap">
                        {row.mahaLord}-{row.bhuktiLord}
                      </td>
                      <td className="py-1.5 pr-2 uppercase">{row.category}</td>
                      <td className="py-1.5 pr-2 tabular-nums">{row.favorabilityScore}</td>
                      <td className="py-1.5 text-slate-300">{row.internalReason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {(() => {
            const mp = buildManifestationProfile(chart, profile.language);
            return (
              <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-1.5">
                <p className="text-[#E5C158] font-semibold">
                  Manifestation Wiring ({mp.primaryTechniqueId})
                </p>
                <p>
                  H11 {mp.debugWiring.eleventhHouseScore} · H5 {mp.debugWiring.fifthHouseScore} · Moon+12th {mp.debugWiring.moonAndTwelfthScore} · Overthink {mp.debugWiring.overthinkingRiskScore} · H2 {mp.debugWiring.secondHouseSpeechScore} · H3/Me {mp.debugWiring.thirdHouseMercuryScore} · Exec {mp.debugWiring.identityActionScore} · Timing {mp.debugWiring.currentTimingScore}
                </p>
                <p className="text-slate-300">{mp.debugWiring.timingDetail}</p>
              </div>
            );
          })()}
        </section>
      )}
    </div>
  );
});
