import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Ban,
  BookmarkCheck,
  BookmarkPlus,
  Bug,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Flame,
  Footprints,
  Loader2,
  Mic,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Wand2,
} from 'lucide-react';
import {
  BirthProfile,
  JathagamChart,
  Language,
  ManifestationCallContext,
  ManifestationGoalPlan,
  ManifestationProfile,
  SavedManifestationWish,
} from '../types/astro';
import {
  buildCompactManifestationForAI,
  buildManifestationProfile,
} from '../lib/manifestationEngine';
import {
  acquireScopedAbort,
  buildManifestationCacheKey,
  buildProfileHash,
  cancelScopedRequest,
  isQuotaCooldownError,
  readPersistentCache,
  streamManifestationGoalPlan,
  writePersistentCache,
} from '../services/geminiService';
import { QuotaErrorBanner } from './QuotaErrorBanner';

interface ManifestationStudioViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
  adminDebugUnlocked?: boolean;
  onOpenManifestationCall: (ctx: ManifestationCallContext) => void;
}

const GOAL_SCOPE = 'manifestation-goal-stream';
const MAX_ACTIVE_WISHES = 3;

function getVaultKey(profileId: string): string {
  return `astromind_manifest_vault_v1_${profileId}`;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayIso(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCopy(lang: Language) {
  if (lang === 'ta') {
    return {
      eyebrow: 'நினைத்தது நடக்க · தனிப்பட்ட ஆழ்மன & செயல் வழிகாட்டி',
      title: 'நினைத்தது நடக்க (Manifestation Studio)',
      subtitle:
        'மந்திரம், எண் ஜோதிடம், பின்னணி இசை எதுவும் இல்லாமல் — உங்கள் மன அமைப்புக்குப் பொருந்தும் ஒரே எளிய தினசரி பயிற்சியும் நிஜ வாழ்க்கைச் செயல்களும்.',
      refreshBtn: 'புதுப்பி',
      bestMethodTag: 'உங்களுக்குப் பொருந்தும் #1 முறை',
      durationLabel: 'தினசரி நேரம்',
      windowLabel: 'சிறந்த நேரம்',
      doTitle: 'தினமும் செய்ய வேண்டியவை',
      stopTitle: 'உடனே நிறுத்த வேண்டியவை',
      wasteTitle: 'உங்களுக்கு நேரத்தை வீணடிக்கும் 2 முறைகள்',
      wasteSub: 'பொதுவான இணைய வழிகள் அனைவருக்கும் பொருந்தாது — இவற்றை நீக்கி ஆற்றலைச் சேமியுங்கள்.',
      goldenLabel: 'சிறப்பான வாய்ப்பு மாதங்கள்',
      anchorTag: 'அமைதியான அதிகாலை ஆன்மீகத் துணை',
      secBTitle: 'நீங்கள் எதை அடைய விரும்புகிறீர்கள்?',
      secBSub:
        'உங்கள் குறிப்பிட்ட ஆசையை எழுதுங்கள். உங்கள் நேரத்திற்கு ஏற்ற நேர்மையான வேகக் கணிப்பு, தனிப்பட்ட வாக்கியம் மற்றும் நிஜ நடவடிக்கைகளை உடனே உருவாக்கித் தருகிறோம்.',
      inputPlaceholder: 'எ.கா., அடுத்த 6 மாதங்களில் சொந்த தொழில் தொடங்க விரும்புகிறேன் / கடன் அடைந்து நிம்மதி வேண்டும்...',
      analyzeBtn: 'எனக்கான திட்டம் உருவாக்கு',
      analyzing: 'உருவாக்குகிறது...',
      chips: [
        'நல்ல வேலை & உயர்ந்த சம்பளம்',
        'சொந்த தொழில் வளர்ச்சி',
        'கடனில் இருந்து விடுதலை',
        'மன அமைதி & நல்ல திருமணம்',
        'சொந்த வீடு வாங்குதல்',
        'படிப்பு / வெளிநாட்டு வாய்ப்பு',
      ],
      innerBlockLabel: 'கவனிக்க வேண்டிய உள்தடை',
      stepsLabel: 'உங்கள் தினசரி பயிற்சி',
      scriptLabel: 'தனிப்பட்ட மன உறுதி வாக்கியம் (3–4 வரிகள்)',
      actionsLabel: 'கட்டாய நிஜ வாழ்க்கை நடவடிக்கைகள்',
      copyBtn: 'நகலெடு',
      copiedBtn: 'நகலெடுக்கப்பட்டது',
      saveBtn: 'என் பெட்டகத்தில் சேமி',
      savedBtn: 'சேமிக்கப்பட்டது',
      vaultFullMsg: 'ஒரே நேரத்தில் அதிகபட்சம் 3 செயலில் உள்ள ஆசைகளையே வைக்க முடியும் — ஒன்றை நிறைவேற்றப்பட்டதாகக் குறிக்கவும் அல்லது நீக்கவும்.',
      secCTitle: 'என் ஆசைப் பெட்டகம் & தினசரிப் பதிவு',
      secCSub: 'ஒரே நேரத்தில் அதிகபட்சம் 3 ஆசைகளில் மட்டும் முழுக் கவனம் செலுத்துங்கள் (21-நாள் பழக்கம்).',
      vaultEmpty: 'இன்னும் எந்த ஆசையும் சேமிக்கப்படவில்லை. மேலே உள்ள பகுதியிலிருந்து உங்கள் முதல் ஆசையைச் சேமிக்கவும்.',
      doneToday: 'இன்று செய்தேன்',
      checkedToday: 'இன்று முடிந்தது',
      markManifested: 'நிறைவேறியது!',
      manifestedBadge: 'நிறைவேறியது 🎉',
      dayStreak: (n: number) => `நாள் ${n} / 21`,
      showScript: 'வாக்கியம் & செயல்கள் காட்டு',
      hideScript: 'சுருக்கு',
      liveCallBtn: 'என் நினைத்தது நடக்க குறித்து நேரடி அழைப்பில் பேசுங்கள்',
      deleteAria: 'நீக்கு',
    };
  }
  if (lang === 'tanglish') {
    return {
      eyebrow: 'Manifesting · Personal Subconscious & Action Guide',
      title: 'Manifesting Studio (நினைத்தது நடக்க)',
      subtitle:
        'Zero angel numbers, zero mantras, zero background audio — only the single practical daily method wired for your mind, paired with real-world moves.',
      refreshBtn: 'Refresh',
      bestMethodTag: 'Your #1 Matched Method',
      durationLabel: 'Daily Time',
      windowLabel: 'Best Window',
      doTitle: 'Do Daily',
      stopTitle: 'Stop Doing',
      wasteTitle: '2 Methods That Waste Your Time',
      wasteSub: 'Generic viral trends backfire for your wiring — skip these and protect your focus.',
      goldenLabel: 'Upcoming Golden Months',
      anchorTag: 'Optional Early-Morning Calm Anchor',
      secBTitle: 'What Do You Want To Manifest?',
      secBSub:
        'Share one real goal below. Get an honest speed verdict, your exact inner block, a calm 3–4 line script, and mandatory real-world actions.',
      inputPlaceholder: 'Ex: Switch to a 2x salary job by next year / clear my family debts / start my own business...',
      analyzeBtn: 'Build My Blueprint',
      analyzing: 'Crafting plan...',
      chips: [
        'Better job & higher salary',
        'Grow my own business',
        'Clear all loans & debts',
        'Peaceful marriage partner',
        'Buy my own home',
        'Abroad / higher studies move',
      ],
      innerBlockLabel: 'Hidden Inner Block to Watch',
      stepsLabel: 'Your Daily Practice',
      scriptLabel: 'Ready-to-Use Personal Intention Script',
      actionsLabel: 'Mandatory Real-World Action Partner',
      copyBtn: 'Copy Script',
      copiedBtn: 'Copied',
      saveBtn: 'Save to Vault',
      savedBtn: 'Saved in Vault',
      vaultFullMsg: 'Focus rule: max 3 active wishes at once. Mark one Manifested or remove one first.',
      secCTitle: 'Personal Intention Vault & 21-Day Tracker',
      secCSub: 'Lock onto max 3 active wishes so your mind builds real daily momentum.',
      vaultEmpty: 'No wishes saved yet. Generate a blueprint above and tap Save to Vault to track your daily streak.',
      doneToday: 'Done Today',
      checkedToday: 'Done for Today',
      markManifested: 'Manifested!',
      manifestedBadge: 'Manifested 🎉',
      dayStreak: (n: number) => `Day ${n} / 21`,
      showScript: 'View Script & Actions',
      hideScript: 'Hide',
      liveCallBtn: 'Discuss My Manifestation on Live Call',
      deleteAria: 'Remove wish',
    };
  }
  return {
    eyebrow: 'Personal Subconscious & Wish-Fulfilment Blueprint',
    title: 'Manifestation Studio',
    subtitle:
      'No angel numbers, no mantras, no background audio — only the single grounded daily method wired for your mind, paired with real-world action.',
    refreshBtn: 'Refresh',
    bestMethodTag: 'Your #1 Matched Technique',
    durationLabel: 'Daily Time',
    windowLabel: 'Best Window',
    doTitle: 'Do Daily',
    stopTitle: 'Stop Doing',
    wasteTitle: '2 Popular Methods That Waste Your Time',
    wasteSub: 'Generic viral tips backfire on your personal wiring — skip these to save energy.',
    goldenLabel: 'Upcoming Golden Months',
    anchorTag: 'Optional Early-Morning Calm Anchor',
    secBTitle: 'What Do You Want To Manifest?',
    secBSub:
      'Enter one concrete goal. Receive an honest speed verdict, the inner habit slowing it down, a calm 3–4 line script, and real-world actions to pair with it.',
    inputPlaceholder: 'e.g., Land a senior role with stronger income / clear my debt / build a profitable business...',
    analyzeBtn: 'Build My Blueprint',
    analyzing: 'Crafting plan...',
    chips: [
      'Better job & higher pay',
      'Launch my own business',
      'Become debt-free',
      'Loving marriage partner',
      'Buy my own home',
      'Move abroad / study',
    ],
    innerBlockLabel: 'Inner Block to Watch',
    stepsLabel: 'Daily Practice Steps',
    scriptLabel: 'Ready-to-Use Personal Intention Script',
    actionsLabel: 'Mandatory Real-World Action Partner',
    copyBtn: 'Copy Script',
    copiedBtn: 'Copied',
    saveBtn: 'Save to Vault',
    savedBtn: 'Saved in Vault',
    vaultFullMsg: 'Keep focus sharp: maximum 3 active wishes at a time. Mark one Manifested or remove one first.',
    secCTitle: 'Personal Intention Vault & 21-Day Tracker',
    secCSub: 'Track up to 3 active intentions with one calm daily check-in.',
    vaultEmpty: 'Your vault is empty. Create a personalized blueprint above and save it to start your 21-day streak.',
    doneToday: 'Done Today',
    checkedToday: 'Done for Today',
    markManifested: 'Manifested!',
    manifestedBadge: 'Manifested',
    dayStreak: (n: number) => `Day ${n} / 21`,
    showScript: 'View Script & Actions',
    hideScript: 'Hide',
    liveCallBtn: 'Discuss My Manifestation on Live Call',
    deleteAria: 'Remove wish',
  };
}

function getSpeedBadgeStyle(verdict: string) {
  if (verdict === 'Fast-Track Window') {
    return 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200';
  }
  if (verdict === 'Foundation Phase') {
    return 'border-amber-400/35 bg-amber-500/12 text-amber-200';
  }
  return 'border-sky-400/35 bg-sky-500/12 text-sky-200';
}

export const ManifestationStudioView = memo(function ManifestationStudioView({
  profile,
  chart,
  adminDebugUnlocked = false,
  onOpenManifestationCall,
}: ManifestationStudioViewProps) {
  const copy = useMemo(() => getCopy(profile.language), [profile.language]);
  const profileHash = useMemo(() => buildProfileHash(profile), [profile]);
  const cacheKey = useMemo(
    () => buildManifestationCacheKey(profileHash, profile.language),
    [profileHash, profile.language]
  );

  const [manifestProfile, setManifestProfile] = useState<ManifestationProfile>(() => {
    const cached = readPersistentCache<ManifestationProfile>(cacheKey);
    if (cached) return cached;
    const computed = buildManifestationProfile(chart, profile.language);
    writePersistentCache(cacheKey, computed);
    return computed;
  });

  useEffect(() => {
    const cached = readPersistentCache<ManifestationProfile>(cacheKey);
    if (cached) {
      setManifestProfile(cached);
      return;
    }
    const computed = buildManifestationProfile(chart, profile.language);
    writePersistentCache(cacheKey, computed);
    setManifestProfile(computed);
  }, [cacheKey, chart, profile.language]);

  const handleRefreshProfile = useCallback(() => {
    const computed = buildManifestationProfile(chart, profile.language);
    writePersistentCache(cacheKey, computed);
    setManifestProfile(computed);
  }, [cacheKey, chart, profile.language]);

  // Section B — Live Goal Blueprint Analyzer state
  const [wishInput, setWishInput] = useState('');
  const [goalPlan, setGoalPlan] = useState<ManifestationGoalPlan | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progressChars, setProgressChars] = useState(0);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [goalIsQuota, setGoalIsQuota] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);

  // Section C — Personal Intention Vault (localStorage per profile)
  const vaultStorageKey = useMemo(() => getVaultKey(profile.id), [profile.id]);
  const [vault, setVault] = useState<SavedManifestationWish[]>(() => {
    try {
      const raw = localStorage.getItem(getVaultKey(profile.id));
      return raw ? (JSON.parse(raw) as SavedManifestationWish[]) : [];
    } catch {
      return [];
    }
  });
  const [expandedWishId, setExpandedWishId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(vaultStorageKey);
      setVault(raw ? (JSON.parse(raw) as SavedManifestationWish[]) : []);
    } catch {
      setVault([]);
    }
  }, [vaultStorageKey]);

  const persistVault = useCallback(
    (next: SavedManifestationWish[]) => {
      setVault(next);
      try {
        localStorage.setItem(vaultStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    },
    [vaultStorageKey]
  );

  useEffect(() => {
    return () => cancelScopedRequest(GOAL_SCOPE);
  }, []);

  const flashNotice = useCallback((msg: string) => {
    setVaultNotice(msg);
    window.setTimeout(() => setVaultNotice((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  const handleAnalyzeGoal = useCallback(
    async (overrideWish?: string) => {
      const text = (overrideWish ?? wishInput).trim();
      if (!text) return;
      if (overrideWish !== undefined) setWishInput(text);

      const controller = acquireScopedAbort(GOAL_SCOPE);
      setAnalyzing(true);
      setGoalError(null);
      setGoalIsQuota(false);
      setProgressChars(0);
      setGoalPlan(null);

      try {
        const plan = await streamManifestationGoalPlan({
          wish: text,
          profile: {
            name: profile.name,
            gender: profile.gender,
            dob: profile.dob,
            placeName: profile.placeName,
          },
          manifestationContext: buildCompactManifestationForAI(manifestProfile),
          language: profile.language,
          onProgress: (chars) => setProgressChars(chars),
          signal: controller.signal,
        });
        setGoalPlan(plan);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const quota = isQuotaCooldownError(err);
        setGoalIsQuota(quota);
        setGoalError(
          err instanceof Error ? err.message : 'Could not prepare your blueprint. Please retry.'
        );
      } finally {
        setAnalyzing(false);
      }
    },
    [wishInput, profile, manifestProfile]
  );

  const handleCopyScript = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }, []);

  const activeWishesCount = useMemo(
    () => vault.filter((w) => !w.manifested).length,
    [vault]
  );

  const isCurrentPlanSaved = useMemo(() => {
    if (!goalPlan) return false;
    return vault.some((w) => w.wish.toLowerCase() === goalPlan.wish.toLowerCase() && !w.manifested);
  }, [vault, goalPlan]);

  const handleSaveToVault = useCallback(() => {
    if (!goalPlan || isCurrentPlanSaved) return;
    if (activeWishesCount >= MAX_ACTIVE_WISHES) {
      flashNotice(copy.vaultFullMsg);
      return;
    }
    const newItem: SavedManifestationWish = {
      id: `wish_${Date.now()}`,
      wish: goalPlan.wish,
      personalScript: goalPlan.personalScript,
      techniqueTitle: manifestProfile.primaryTechniqueTitle,
      speedVerdict: goalPlan.speedVerdict,
      timelineNote: goalPlan.timelineNote,
      realWorldActions: goalPlan.realWorldActions,
      streakDays: 0,
      lastCheckedDate: null,
      manifested: false,
      createdAt: new Date().toISOString(),
    };
    persistVault([newItem, ...vault]);
    setExpandedWishId(newItem.id);
    flashNotice(copy.savedBtn);
  }, [goalPlan, isCurrentPlanSaved, activeWishesCount, vault, manifestProfile, persistVault, copy, flashNotice]);

  const handleCheckIn = useCallback(
    (id: string) => {
      const today = getTodayIso();
      const yesterday = getYesterdayIso();
      const next = vault.map((item) => {
        if (item.id !== id || item.manifested || item.lastCheckedDate === today) return item;
        const continued = item.lastCheckedDate === yesterday || item.streakDays === 0;
        const nextStreak = continued ? Math.min(21, item.streakDays + 1) : 1;
        return {
          ...item,
          streakDays: nextStreak,
          lastCheckedDate: today,
        };
      });
      persistVault(next);
    },
    [vault, persistVault]
  );

  const handleToggleManifested = useCallback(
    (id: string) => {
      const next = vault.map((item) => {
        if (item.id !== id) return item;
        const nowManifested = !item.manifested;
        return {
          ...item,
          manifested: nowManifested,
          manifestedAt: nowManifested ? new Date().toISOString() : undefined,
        };
      });
      persistVault(next);
    },
    [vault, persistVault]
  );

  const handleDeleteWish = useCallback(
    (id: string) => {
      persistVault(vault.filter((item) => item.id !== id));
    },
    [vault, persistVault]
  );

  const handleOpenCall = useCallback(
    (wishOverride?: SavedManifestationWish) => {
      const primaryActive =
        wishOverride || vault.find((w) => !w.manifested);
      onOpenManifestationCall({
        profile: manifestProfile,
        activeWish: primaryActive?.wish || goalPlan?.wish,
        activeScript: primaryActive?.personalScript || goalPlan?.personalScript,
        activeWishesCount,
      });
    },
    [vault, manifestProfile, goalPlan, activeWishesCount, onOpenManifestationCall]
  );

  const todayIso = getTodayIso();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="w-full max-w-full overflow-x-hidden space-y-6"
    >
      {/* Header Banner */}
      <header className="glass-panel rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
              <Wand2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{copy.eyebrow}</span>
            </p>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-white">
              {copy.title}
            </h1>
            <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-slate-300">
              {copy.subtitle}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefreshProfile}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.09] whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{copy.refreshBtn}</span>
            </button>
          </div>
        </div>
      </header>

      {/* ================================================================ */}
      {/* SECTION A: PERSONAL MANIFESTATION DNA                            */}
      {/* ================================================================ */}
      <section className="space-y-5">
        {/* Hero #1 Matched Technique Card */}
        <article className="glass-panel rounded-2xl border border-[#E5C158]/30 bg-gradient-to-br from-[#E5C158]/[0.09] via-[#0B1024]/85 to-[#060916]/90 p-5 sm:p-7 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F0D788]">
                {copy.bestMethodTag}
              </p>
              <h2 className="font-serif text-xl sm:text-3xl font-semibold text-white">
                {manifestProfile.primaryTechniqueTitle}
              </h2>
            </div>
            <span
              className={`inline-flex shrink-0 self-start items-center rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                manifestProfile.phaseMode === 'fast_track'
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                  : manifestProfile.phaseMode === 'foundation'
                    ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                    : 'border-sky-400/35 bg-sky-500/12 text-sky-200'
              }`}
            >
              {manifestProfile.phaseLabel}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-slate-200 max-w-4xl">
            {manifestProfile.whyItWorksForYou}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-black/25 p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Clock className="h-3.5 w-3.5 text-[#E5C158]" />
                <span>{copy.durationLabel}</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {manifestProfile.dailyDuration}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/25 p-3.5 sm:col-span-2">
              <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Sun className="h-3.5 w-3.5 text-[#E5C158]" />
                <span>{copy.windowLabel}</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {manifestProfile.bestTimeOfDay}
              </p>
            </div>
          </div>

          {/* Upcoming Golden Months + Phase Summary */}
          <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs sm:text-sm leading-relaxed text-slate-200 max-w-2xl">
              {manifestProfile.phaseSummary}
            </p>
            <div className="shrink-0 space-y-1.5">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                <CalendarDays className="h-3 w-3 text-[#E5C158]" />
                <span>{copy.goldenLabel}</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {manifestProfile.goldenMonths.map((m) => (
                  <span
                    key={m}
                    className="rounded-lg border border-[#E5C158]/30 bg-[#E5C158]/10 px-2.5 py-1 text-[11px] font-semibold text-[#F9E8B0] whitespace-nowrap"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </article>

        {/* 2-Column Reality Split: Do Daily vs. Stop Doing */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="glass-panel rounded-2xl border border-emerald-400/20 p-5 space-y-3.5">
            <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-emerald-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              <span>{copy.doTitle}</span>
            </h3>
            <ul className="space-y-2.5">
              {manifestProfile.doDailySteps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-200">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-[11px] font-semibold text-emerald-300">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="glass-panel rounded-2xl border border-rose-400/20 p-5 space-y-3.5">
            <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-rose-200">
              <Ban className="h-5 w-5 shrink-0 text-rose-400" />
              <span>{copy.stopTitle}</span>
            </h3>
            <ul className="space-y-2.5">
              {manifestProfile.stopDoingList.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-200">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 2 Time-Wasting Techniques + Brahma Muhurtham Spiritual Anchor */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="glass-panel rounded-2xl p-5 lg:col-span-7 space-y-3.5">
            <div>
              <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-amber-100">
                <ShieldAlert className="h-5 w-5 shrink-0 text-amber-400" />
                <span>{copy.wasteTitle}</span>
              </h3>
              <p className="mt-1 text-xs text-slate-400">{copy.wasteSub}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {manifestProfile.timeWastingTechniques.map((w, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-amber-400/20 bg-amber-500/[0.05] p-3.5 space-y-1.5"
                >
                  <p className="text-sm font-semibold text-amber-100">{w.title}</p>
                  <p className="text-xs leading-relaxed text-slate-300">{w.whyItBackfires}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-2xl border border-[#E5C158]/25 bg-[#E5C158]/[0.05] p-5 lg:col-span-5 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F0D788]">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.anchorTag}</span>
              </p>
              <p className="font-serif text-xl font-semibold text-white">
                {manifestProfile.brahmaMuhurthamAnchor.deity}
              </p>
              <p className="text-xs font-medium text-[#F9E8B0]/90">
                {manifestProfile.brahmaMuhurthamAnchor.timeWindow}
              </p>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              {manifestProfile.brahmaMuhurthamAnchor.message}
            </p>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SECTION B: LIVE GOAL BLUEPRINT ANALYZER                          */}
      {/* ================================================================ */}
      <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
            {copy.secBTitle}
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-300 max-w-3xl">
            {copy.secBSub}
          </p>
        </div>

        {/* Quick-Tap Real-Life Goal Chips */}
        <div className="flex flex-wrap gap-2">
          {copy.chips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={analyzing}
              onClick={() => handleAnalyzeGoal(chip)}
              className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-[#E5C158]/40 hover:bg-[#E5C158]/10 hover:text-[#F9E8B0] disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAnalyzeGoal();
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={wishInput}
            onChange={(e) => setWishInput(e.target.value)}
            placeholder={copy.inputPlaceholder}
            disabled={analyzing}
            maxLength={240}
            className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#080C1D]/90 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#E5C158]/60"
          />
          <button
            type="submit"
            disabled={analyzing || !wishInput.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#E5C158] px-5 py-3 text-sm font-semibold text-[#05060F] transition hover:bg-[#F0D788] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{copy.analyzing}</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>{copy.analyzeBtn}</span>
              </>
            )}
          </button>
        </form>

        {analyzing && (
          <div className="rounded-xl border border-[#E5C158]/20 bg-[#E5C158]/[0.05] px-4 py-3 flex items-center gap-3 text-xs text-[#F9E8B0]">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            <span>
              {profile.language === 'ta'
                ? `உங்கள் தனிப்பட்ட திட்டம் உருவாகிறது... (${Math.min(99, Math.max(12, Math.round(progressChars / 14)))}%)`
                : `Personalizing your practice & real-world action steps... (${Math.min(99, Math.max(12, Math.round(progressChars / 14)))}%)`}
            </span>
          </div>
        )}

        {goalError && (
          <QuotaErrorBanner
            error={goalError}
            language={profile.language}
            isQuotaError={goalIsQuota}
            onRetry={() => handleAnalyzeGoal()}
          />
        )}

        {goalPlan && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-[#E5C158]/30 bg-black/30 p-5 space-y-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-white/[0.08] pb-4">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${getSpeedBadgeStyle(
                      goalPlan.speedVerdict
                    )}`}
                  >
                    {goalPlan.speedVerdict}
                  </span>
                  {goalPlan.bestTimeReminder && (
                    <span className="text-[11px] text-slate-400">
                      {goalPlan.bestTimeReminder}
                    </span>
                  )}
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold text-white">
                  {goalPlan.wish}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                  {goalPlan.timelineNote}
                </p>
              </div>

              <button
                type="button"
                disabled={isCurrentPlanSaved}
                onClick={handleSaveToVault}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                  isCurrentPlanSaved
                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 cursor-default'
                    : 'border-[#E5C158]/40 bg-[#E5C158]/15 text-[#F9E8B0] hover:bg-[#E5C158]/25'
                }`}
              >
                {isCurrentPlanSaved ? (
                  <>
                    <BookmarkCheck className="h-4 w-4" />
                    <span>{copy.savedBtn}</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="h-4 w-4" />
                    <span>{copy.saveBtn}</span>
                  </>
                )}
              </button>
            </div>

            {goalPlan.innerBlock && (
              <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                  {copy.innerBlockLabel}
                </p>
                <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-200">
                  {goalPlan.innerBlock}
                </p>
              </div>
            )}

            {/* Ready-to-Use 3-4 line Script */}
            <div className="rounded-xl border border-[#E5C158]/30 bg-gradient-to-br from-[#E5C158]/[0.09] to-transparent p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F0D788]">
                  {copy.scriptLabel}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyScript('plan', goalPlan.personalScript)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-100 hover:bg-white/10"
                >
                  {copiedId === 'plan' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-300" />
                      <span>{copy.copiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>{copy.copyBtn}</span>
                    </>
                  )}
                </button>
              </div>
              <p className="whitespace-pre-line font-serif text-base sm:text-lg leading-relaxed text-[#FFF9E8]">
                {goalPlan.personalScript}
              </p>
            </div>

            {/* Daily Practice + Mandatory Real-World Action Partner */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-[#E5C158]" />
                  <span>{copy.stepsLabel}</span>
                </p>
                <ul className="space-y-2">
                  {goalPlan.dailyPracticeSteps.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed text-slate-200">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5C158]" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.05] p-4 space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                  <Footprints className="h-4 w-4 text-emerald-400" />
                  <span>{copy.actionsLabel}</span>
                </p>
                <ul className="space-y-2">
                  {goalPlan.realWorldActions.map((a, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed text-slate-200">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}

        {vaultNotice && (
          <div className="rounded-xl border border-[#E5C158]/35 bg-[#E5C158]/10 px-4 py-2.5 text-xs font-medium text-[#F9E8B0]">
            {vaultNotice}
          </div>
        )}
      </section>

      {/* ================================================================ */}
      {/* SECTION C: PERSONAL INTENTION VAULT & 21-DAY STREAK TRACKER      */}
      {/* ================================================================ */}
      <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.08] pb-4">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
              {copy.secCTitle}
            </h2>
            <p className="text-xs text-slate-400">{copy.secCSub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 tabular-nums whitespace-nowrap">
              {activeWishesCount} / {MAX_ACTIVE_WISHES}
            </span>
            <button
              type="button"
              onClick={() => handleOpenCall()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5C158]/40 bg-[#E5C158]/15 px-4 py-2 text-xs font-semibold text-[#F9E8B0] transition hover:bg-[#E5C158]/25 whitespace-nowrap"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{copy.liveCallBtn}</span>
            </button>
          </div>
        </div>

        {vault.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center text-xs sm:text-sm text-slate-400">
            {copy.vaultEmpty}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {vault.map((item) => {
              const checkedToday = item.lastCheckedDate === todayIso;
              const isExpanded = expandedWishId === item.id;
              const progressPct = Math.min(100, Math.round((item.streakDays / 21) * 100));

              return (
                <article
                  key={item.id}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 transition ${
                    item.manifested
                      ? 'border-emerald-400/35 bg-emerald-500/[0.07]'
                      : 'border-white/12 bg-black/25'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.manifested ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                            <Trophy className="h-3 w-3" />
                            <span>{copy.manifestedBadge}</span>
                          </span>
                        ) : (
                          <span
                            className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${getSpeedBadgeStyle(
                              item.speedVerdict
                            )}`}
                          >
                            {item.speedVerdict}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F0D788] tabular-nums">
                          <Flame className="h-3.5 w-3.5" />
                          <span>{copy.dayStreak(item.streakDays)}</span>
                        </span>
                      </div>
                      <h3 className="font-serif text-lg sm:text-xl font-semibold text-white">
                        {item.wish}
                      </h3>
                      <p className="text-[11px] text-slate-400">{item.techniqueTitle}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!item.manifested && (
                        <button
                          type="button"
                          disabled={checkedToday}
                          onClick={() => handleCheckIn(item.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                            checkedToday
                              ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 cursor-default'
                              : 'border-[#E5C158]/40 bg-[#E5C158] text-[#05060F] hover:bg-[#F0D788]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{checkedToday ? copy.checkedToday : copy.doneToday}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleManifested(item.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20 whitespace-nowrap"
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        <span>{item.manifested ? copy.manifestedBadge : copy.markManifested}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWish(item.id)}
                        className="rounded-xl border border-white/10 bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-rose-400/30 hover:text-rose-300"
                        aria-label={copy.deleteAria}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* 21-Day Progress Bar */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.manifested
                          ? 'bg-emerald-400'
                          : 'bg-gradient-to-r from-[#E5C158] to-emerald-400'
                      }`}
                      style={{ width: `${item.manifested ? 100 : progressPct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedWishId(isExpanded ? null : item.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-[#F0D788]"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      <span>{isExpanded ? copy.hideScript : copy.showScript}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenCall(item)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#E5C158] hover:underline"
                    >
                      <Mic className="h-3 w-3" />
                      <span>Coach on Call</span>
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="space-y-3 border-t border-white/[0.08] pt-3">
                      <div className="rounded-xl border border-[#E5C158]/20 bg-[#E5C158]/[0.05] p-3.5 flex items-start justify-between gap-3">
                        <p className="whitespace-pre-line font-serif text-sm sm:text-base leading-relaxed text-[#FFF9E8]">
                          {item.personalScript}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCopyScript(item.id, item.personalScript)}
                          className="shrink-0 rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/10"
                          aria-label={copy.copyBtn}
                        >
                          {copiedId === item.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      {item.realWorldActions.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                            {copy.actionsLabel}
                          </p>
                          <ul className="space-y-1">
                            {item.realWorldActions.map((act, i) => (
                              <li key={i} className="flex items-start gap-2 text-xs text-slate-200">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                                <span>{act}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ================================================================ */}
      {/* HIDDEN ADMIN DEBUG PANEL (Exact Internal Wiring Scores)          */}
      {/* ================================================================ */}
      {adminDebugUnlocked && (
        <section className="glass-panel rounded-2xl border border-[#E5C158]/35 p-5 space-y-4 font-mono text-xs">
          <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2.5 text-[#F0D788]">
            <Bug className="h-4 w-4" />
            <span className="font-semibold">
              ADMIN DEBUG PROOF · Manifestation Wiring Engine (Hidden From Users)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: '11th House (Wish)', val: manifestProfile.debugWiring.eleventhHouseScore },
              { label: '5th House (Focus)', val: manifestProfile.debugWiring.fifthHouseScore },
              { label: 'Moon + 12th (Subc)', val: manifestProfile.debugWiring.moonAndTwelfthScore },
              { label: 'Overthinking Risk', val: manifestProfile.debugWiring.overthinkingRiskScore },
              { label: '2nd House (Vaak)', val: manifestProfile.debugWiring.secondHouseSpeechScore },
              { label: '3rd + Mercury', val: manifestProfile.debugWiring.thirdHouseMercuryScore },
              { label: '1st/9th/10th Exec', val: manifestProfile.debugWiring.identityActionScore },
              { label: 'Dasa/Gochara Speed', val: manifestProfile.debugWiring.currentTimingScore },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                <p className="text-[10px] text-slate-400">{s.label}</p>
                <p className="mt-0.5 text-base font-bold text-[#F9E8B0] tabular-nums">{s.val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 text-[11px] text-slate-300">
            <p>• {manifestProfile.debugWiring.eleventhDetail}</p>
            <p>• {manifestProfile.debugWiring.fifthDetail}</p>
            <p>• {manifestProfile.debugWiring.twelfthDetail}</p>
            <p>• {manifestProfile.debugWiring.secondDetail}</p>
            <p>• {manifestProfile.debugWiring.thirdDetail}</p>
            <p>• {manifestProfile.debugWiring.timingDetail}</p>
            <p>• {manifestProfile.debugWiring.d9MaturityDetail}</p>
            <p>• Selected: {manifestProfile.primaryTechniqueId}</p>
          </div>
          <div className="space-y-1 border-t border-white/[0.08] pt-2 text-[11px] text-slate-400">
            {manifestProfile.debugWiring.notes.map((n, i) => (
              <p key={i}>{n}</p>
            ))}
          </div>
        </section>
      )}
    </motion.div>
  );
});
