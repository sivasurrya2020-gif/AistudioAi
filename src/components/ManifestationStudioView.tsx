import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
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
  ManifestationMatrixItem,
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

type MatrixFilter = 'all' | 'set_aagum' | 'support' | 'set_aagadhu';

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
      eyebrow: 'நினைத்தது நடக்க · 12-முறை தனிப்பட்ட பொருத்த அட்டவணை',
      title: 'நினைத்தது நடக்க (Manifestation Studio)',
      subtitle:
        'உங்களுக்கு எது செட் ஆகும், எது செட் ஆகாது என்பதற்கான 12-முறை துல்லியக் கணிப்பு. மந்திரம், 369 எண்கள், பின்னணி இசை எதுவும் இல்லை.',
      refreshBtn: 'புதுப்பி',
      formulaLabel: 'உங்கள் வாழ்க்கையில் நினைத்தது நடக்க சரியான ஃபார்முலா',
      durationLabel: 'தினசரி நேரம்',
      windowLabel: 'சிறந்த நேரம்',
      blockLabel: 'உங்களின் #1 மறைந்த உள்தடை',
      goldenLabel: 'சிறப்பான வாய்ப்பு மாதங்கள்',
      anchorTag: 'அமைதியான அதிகாலை ஆன்மீகத் துணை',
      matrixTitle: '12 முறைகள் — செட் ஆகும் vs. செட் ஆகாது',
      matrixSub: 'உங்கள் மன அமைப்பிற்கு ஏற்றபடி 12 முறைகளும் 0–100% மதிப்பிடப்பட்டுள்ளன.',
      filters: {
        all: 'அனைத்து 12',
        set_aagum: 'செட் ஆகும் (Top 3)',
        support: 'துணை மட்டும்',
        set_aagadhu: 'செட் ஆகாது (தவிர்க்க)',
      },
      whyWorks: 'ஏன் இது உங்களுக்கு வேலை செய்யும்',
      whyFails: 'ஏன் இது உங்களுக்கு செட் ஆகாது',
      howToDo: 'தினமும் செய்யும் எளிய 3 படிகள்',
      secBTitle: 'நீங்கள் எதை அடைய விரும்புகிறீர்கள்?',
      secBSub:
        'உங்கள் Top "செட் ஆகும்" முறைகளை மட்டுமே கொண்டு தனிப்பட்ட திட்டமும் தவிர்க்க வேண்டிய எச்சரிக்கையும் உடனே உருவாகும்.',
      inputPlaceholder: 'எ.கா., அடுத்த 6 மாதங்களில் நல்ல சம்பள வேலை / கடன் விடுதலை / சொந்த தொழில்...',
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
      avoidWarningLabel: 'இதை மட்டும் முயற்சிக்காதீர்கள்',
      stepsLabel: 'உங்கள் Top முறைகளைக் கொண்ட தினசரிப் பயிற்சி',
      scriptLabel: 'தனிப்பட்ட மன உறுதி வாக்கியம் (3–4 வரிகள்)',
      actionsLabel: 'கட்டாய நிஜ வாழ்க்கை நடவடிக்கைகள்',
      copyBtn: 'நகலெடு',
      copiedBtn: 'நகலெடுக்கப்பட்டது',
      saveBtn: 'பெட்டகத்தில் சேமி',
      savedBtn: 'சேமிக்கப்பட்டது',
      vaultFullMsg: 'அதிகபட்சம் 3 செயலில் உள்ள ஆசைகளையே வைக்க முடியும் — ஒன்றை நிறைவேறியதாகக் குறிக்கவும் அல்லது நீக்கவும்.',
      secCTitle: 'என் ஆசைப் பெட்டகம் & 21-நாள் பதிவு',
      secCSub: 'ஒரே நேரத்தில் அதிகபட்சம் 3 ஆசைகளில் மட்டும் முழுக் கவனம் செலுத்துங்கள்.',
      vaultEmpty: 'இன்னும் எந்த ஆசையும் சேமிக்கப்படவில்லை. மேலே உருவாக்கி சேமிக்கவும்.',
      doneToday: 'இன்று செய்தேன்',
      checkedToday: 'இன்று முடிந்தது',
      markManifested: 'நிறைவேறியது!',
      manifestedBadge: 'நிறைவேறியது',
      dayStreak: (n: number) => `நாள் ${n} / 21`,
      showScript: 'வாக்கியம் & செயல்கள்',
      hideScript: 'சுருக்கு',
      liveCallBtn: 'நேரடி அழைப்பில் Manifestation கேளுங்கள்',
      deleteAria: 'நீக்கு',
    };
  }
  if (lang === 'tanglish') {
    return {
      eyebrow: 'Manifesting · 12-Technique Chart Compatibility Matrix',
      title: 'Manifesting Studio (நினைத்தது நடக்க)',
      subtitle:
        'Unga mind-ku edhu SET AAGUM, edhu SET AAGADHU nu 12 techniques-oda exact percentage check. Zero 369/numerology, zero mantras, zero background audio.',
      refreshBtn: 'Refresh',
      formulaLabel: 'Unga Life-la Nenaichadhu Nadakka Exact Formula',
      durationLabel: 'Daily Time',
      windowLabel: 'Best Window',
      blockLabel: 'Your #1 Hidden Manifestation Block',
      goldenLabel: 'Upcoming Golden Months',
      anchorTag: 'Optional Early-Morning Calm Anchor',
      matrixTitle: '12-Technique Compatibility Matrix',
      matrixSub: 'Every method scored 0–100% strictly for your unique mind wiring — zero generic trends.',
      filters: {
        all: 'All 12',
        set_aagum: 'Set Aagum (Best)',
        support: 'Support Only',
        set_aagadhu: 'Set Aagadhu (Avoid)',
      },
      whyWorks: 'Why It Works For Your Mind',
      whyFails: 'Exact Reason Why It Fails For You',
      howToDo: 'Exact 3-Step Daily How-To',
      secBTitle: 'What Do You Want To Manifest?',
      secBSub:
        'Streams a custom plan built STRICTLY from your Top Set Aagum techniques — plus warns which Set Aagadhu method to skip.',
      inputPlaceholder: 'Ex: 2x salary job switch / clear all loans / start my business / loving partner...',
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
      avoidWarningLabel: 'Skip This Method For This Goal',
      stepsLabel: 'Your Daily Practice (Top Methods)',
      scriptLabel: 'Ready-to-Use Personal Intention Script',
      actionsLabel: 'Mandatory Real-World Action Partner',
      copyBtn: 'Copy Script',
      copiedBtn: 'Copied',
      saveBtn: 'Save to Vault',
      savedBtn: 'Saved in Vault',
      vaultFullMsg: 'Focus rule: max 3 active wishes at once. Mark one Manifested or remove one first.',
      secCTitle: 'Personal Intention Vault & 21-Day Tracker',
      secCSub: 'Lock onto max 3 active wishes for sharp daily momentum.',
      vaultEmpty: 'No wishes saved yet. Create a blueprint above and tap Save to Vault.',
      doneToday: 'Done Today',
      checkedToday: 'Done for Today',
      markManifested: 'Manifested!',
      manifestedBadge: 'Manifested',
      dayStreak: (n: number) => `Day ${n} / 21`,
      showScript: 'View Script & Actions',
      hideScript: 'Hide',
      liveCallBtn: 'Ask About My Matrix on Live Call',
      deleteAria: 'Remove wish',
    };
  }
  return {
    eyebrow: '12-Technique Personal Compatibility Matrix',
    title: 'Manifestation Studio',
    subtitle:
      'Discover exactly which manifestation methods work for your mind versus which popular trends waste your time. Zero 369/numerology, zero mantras, zero background audio.',
    refreshBtn: 'Refresh',
    formulaLabel: 'Your Exact Manifestation Formula',
    durationLabel: 'Daily Time',
    windowLabel: 'Best Window',
    blockLabel: 'Your #1 Hidden Manifestation Block',
    goldenLabel: 'Upcoming Golden Months',
    anchorTag: 'Optional Early-Morning Calm Anchor',
    matrixTitle: '12-Technique Compatibility Matrix',
    matrixSub: 'Every method scored 0–100% deterministically for your mind wiring — stop forcing trends that clash with you.',
    filters: {
      all: 'All 12',
      set_aagum: 'Set Aagum (Best For You)',
      support: 'Support Only',
      set_aagadhu: 'Set Aagadhu (Avoid)',
    },
    whyWorks: 'Why It Works For Your Mind',
    whyFails: 'Why It Fails For You',
    howToDo: 'Exact 3-Step Daily Routine',
    secBTitle: 'What Do You Want To Manifest?',
    secBSub:
      'Generates a tailored blueprint built STRICTLY using your Top Set Aagum techniques — and warns which Set Aagadhu method to skip.',
    inputPlaceholder: 'e.g., Senior role with higher income / clear debt / launch a profitable business...',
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
    avoidWarningLabel: 'Do Not Force This Method',
    stepsLabel: 'Daily Routine (Your Top Winning Methods)',
    scriptLabel: 'Ready-to-Use Personal Intention Script',
    actionsLabel: 'Mandatory Real-World Action Partner',
    copyBtn: 'Copy Script',
    copiedBtn: 'Copied',
    saveBtn: 'Save to Vault',
    savedBtn: 'Saved in Vault',
    vaultFullMsg: 'Maximum 3 active wishes at a time. Mark one Manifested or remove one first.',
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
    liveCallBtn: 'Ask About My Matrix on Live Call',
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

const TechniqueCard = memo(function TechniqueCard({
  item,
  language,
  copy,
}: {
  item: ManifestationMatrixItem;
  language: Language;
  copy: ReturnType<typeof getCopy>;
}) {
  const isTa = language === 'ta';
  const title = isTa ? item.tamilName : item.name;
  const subTitle = isTa ? item.name : item.tamilName;

  if (item.tier === 'set_aagum') {
    return (
      <article className="glass-panel flex flex-col justify-between rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-emerald-500/[0.09] via-[#0B1224]/90 to-[#E5C158]/[0.06] p-5 space-y-4">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                <span>{item.badge}</span>
              </span>
              <h3 className="mt-2 font-serif text-xl sm:text-2xl font-semibold text-white">
                #{item.rank} · {title}
              </h3>
              <p className="text-[11px] text-emerald-200/80">{subTitle}</p>
            </div>
            <div className="shrink-0 text-right">
              <span className="font-mono text-2xl font-bold tabular-nums text-[#F9E8B0]">
                {item.score}%
              </span>
              <p className="text-[10px] text-slate-400">Match</p>
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${item.score}%` }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#E5C158]"
            />
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              {copy.whyWorks}
            </p>
            <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-200">
              {item.whyForYou}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F0D788]">
              {copy.howToDo}
            </p>
            <ul className="space-y-1.5">
              {item.steps.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-slate-200">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#E5C158]/20 text-[10px] font-bold text-[#F9E8B0]">
                    {idx + 1}
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="flex items-center gap-1.5 border-t border-white/[0.08] pt-2.5 text-[11px] text-slate-300">
          <Clock className="h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
          <span>{item.bestTime}</span>
        </p>
      </article>
    );
  }

  if (item.tier === 'set_aagadhu') {
    return (
      <article className="glass-panel flex flex-col justify-between rounded-2xl border border-rose-400/35 bg-gradient-to-br from-rose-500/[0.09] via-[#0B0E1D]/90 to-[#05060F]/95 p-5 space-y-3.5">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-200">
                <Ban className="h-3 w-3 shrink-0" />
                <span>{item.badge}</span>
              </span>
              <h3 className="mt-2 font-serif text-lg sm:text-xl font-semibold text-white">
                #{item.rank} · {title}
              </h3>
              <p className="text-[11px] text-rose-200/75">{subTitle}</p>
            </div>
            <div className="shrink-0 text-right">
              <span className="font-mono text-xl font-bold tabular-nums text-rose-300">
                {item.score}%
              </span>
              <p className="text-[10px] text-slate-400">Match</p>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${item.score}%` }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="h-full rounded-full bg-rose-400/80"
            />
          </div>

          <div className="rounded-xl border border-rose-400/20 bg-rose-950/30 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">
              {copy.whyFails}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              {item.whyForYou}
            </p>
          </div>
        </div>
      </article>
    );
  }

  // Support Only (Middle Tier) — sleek compact card
  return (
    <article className="glass-panel rounded-xl border border-amber-300/20 bg-white/[0.025] p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/85">
            {item.badge} · #{item.rank}
          </p>
          <h3 className="mt-0.5 text-sm sm:text-base font-semibold text-white truncate">
            {title}
          </h3>
        </div>
        <span className="font-mono text-base font-bold tabular-nums text-amber-200 shrink-0">
          {item.score}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className="h-full rounded-full bg-amber-300/75"
          style={{ width: `${item.score}%` }}
        />
      </div>
      <p className="text-xs leading-relaxed text-slate-300">{item.supportNote}</p>
    </article>
  );
});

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
    if (cached && Array.isArray(cached.techniquesMatrix) && cached.techniquesMatrix.length === 12) {
      return cached;
    }
    const computed = buildManifestationProfile(chart, profile.language);
    writePersistentCache(cacheKey, computed);
    return computed;
  });

  useEffect(() => {
    const cached = readPersistentCache<ManifestationProfile>(cacheKey);
    if (cached && Array.isArray(cached.techniquesMatrix) && cached.techniquesMatrix.length === 12) {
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

  const [matrixFilter, setMatrixFilter] = useState<MatrixFilter>('all');
  const filteredMatrix = useMemo(() => {
    if (matrixFilter === 'all') return manifestProfile.techniquesMatrix;
    return manifestProfile.techniquesMatrix.filter((t) => t.tier === matrixFilter);
  }, [manifestProfile.techniquesMatrix, matrixFilter]);

  // Part 3 — Live Goal Blueprint Analyzer state
  const [wishInput, setWishInput] = useState('');
  const [goalPlan, setGoalPlan] = useState<ManifestationGoalPlan | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progressChars, setProgressChars] = useState(0);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [goalIsQuota, setGoalIsQuota] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);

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
        setGoalIsQuota(isQuotaCooldownError(err));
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

  const activeWishesCount = useMemo(() => vault.filter((w) => !w.manifested).length, [vault]);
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
      techniqueTitle: manifestProfile.masterFormulaHeadline,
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
        return {
          ...item,
          streakDays: continued ? Math.min(21, item.streakDays + 1) : 1,
          lastCheckedDate: today,
        };
      });
      persistVault(next);
    },
    [vault, persistVault]
  );

  const handleToggleManifested = useCallback(
    (id: string) => {
      persistVault(
        vault.map((item) =>
          item.id !== id
            ? item
            : {
                ...item,
                manifested: !item.manifested,
                manifestedAt: !item.manifested ? new Date().toISOString() : undefined,
              }
        )
      );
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
      const primaryActive = wishOverride || vault.find((w) => !w.manifested);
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
      {/* PART 1: HEADER & EXACT MASTER FORMULA HERO */}
      <section className="glass-panel rounded-2xl border border-[#E5C158]/30 bg-gradient-to-br from-[#E5C158]/[0.10] via-[#0B1024]/90 to-[#060916]/95 p-5 sm:p-7 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
              <Wand2 className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.eyebrow}</span>
            </p>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-white">
              {copy.title}
            </h1>
            <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-slate-300">
              {copy.subtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`inline-flex items-center rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                manifestProfile.phaseMode === 'fast_track'
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                  : manifestProfile.phaseMode === 'foundation'
                    ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                    : 'border-sky-400/35 bg-sky-500/12 text-sky-200'
              }`}
            >
              {manifestProfile.phaseLabel}
            </span>
            <button
              type="button"
              onClick={handleRefreshProfile}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.09] whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.refreshBtn}</span>
            </button>
          </div>
        </div>

        {/* Formula Callout */}
        <div className="rounded-2xl border border-[#E5C158]/35 bg-black/30 p-4 sm:p-5 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F0D788]">
            {copy.formulaLabel}
          </p>
          <p className="font-serif text-xl sm:text-3xl font-semibold text-[#FFF8E6]">
            {manifestProfile.masterFormulaHeadline}
          </p>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-200 max-w-4xl">
            {manifestProfile.masterFormulaSub}
          </p>

          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                <Clock className="h-3 w-3 text-[#E5C158]" />
                <span>{copy.durationLabel}</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-white">{manifestProfile.dailyDuration}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:col-span-2">
              <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                <Sun className="h-3 w-3 text-[#E5C158]" />
                <span>{copy.windowLabel}</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-white">{manifestProfile.bestTimeOfDay}</p>
            </div>
          </div>
        </div>

        {/* #1 Hidden Block + Golden Months + Brahma Muhurtham */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="rounded-xl border border-rose-400/25 bg-rose-500/[0.07] p-4 lg:col-span-5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-200">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.blockLabel}</span>
            </p>
            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-100">
              {manifestProfile.hiddenMainBlock}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 lg:col-span-4 space-y-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F0D788]">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.goldenLabel}</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {manifestProfile.goldenMonths.map((m) => (
                <span
                  key={m}
                  className="rounded-lg border border-[#E5C158]/30 bg-[#E5C158]/10 px-2.5 py-1 text-[11px] font-semibold text-[#F9E8B0]"
                >
                  {m}
                </span>
              ))}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-300">
              {manifestProfile.phaseSummary}
            </p>
          </div>

          <div className="rounded-xl border border-[#E5C158]/25 bg-[#E5C158]/[0.05] p-4 lg:col-span-3 space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F0D788]">
              {copy.anchorTag}
            </p>
            <p className="font-serif text-lg font-semibold text-white">
              {manifestProfile.brahmaMuhurthamAnchor.deity}
            </p>
            <p className="text-[11px] font-medium text-[#F9E8B0]/90">
              {manifestProfile.brahmaMuhurthamAnchor.timeWindow}
            </p>
          </div>
        </div>
      </section>

      {/* PART 2: INTERACTIVE 12-TECHNIQUE COMPATIBILITY MATRIX */}
      <section className="space-y-4">
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
                {copy.matrixTitle}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-400">{copy.matrixSub}</p>
            </div>
            <button
              type="button"
              onClick={() => handleOpenCall()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#E5C158]/40 bg-[#E5C158]/15 px-4 py-2 text-xs font-semibold text-[#F9E8B0] transition hover:bg-[#E5C158]/25 whitespace-nowrap self-start"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{copy.liveCallBtn}</span>
            </button>
          </div>

          {/* Filter Pills */}
          <div className="cosmic-scroll flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: copy.filters.all, count: manifestProfile.techniquesMatrix.length },
                { id: 'set_aagum', label: copy.filters.set_aagum, count: manifestProfile.setAagumTop3.length },
                { id: 'support', label: copy.filters.support, count: manifestProfile.supportMiddle.length },
                { id: 'set_aagadhu', label: copy.filters.set_aagadhu, count: manifestProfile.setAagadhuAvoid.length },
              ] as const
            ).map((tab) => {
              const active = matrixFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMatrixFilter(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                    active
                      ? tab.id === 'set_aagum'
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                        : tab.id === 'set_aagadhu'
                          ? 'border-rose-400/50 bg-rose-500/20 text-rose-100'
                          : 'border-[#E5C158]/50 bg-[#E5C158]/20 text-[#F9E8B0]'
                      : 'border-white/12 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px]">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped Grid when viewing All, or single tier grid */}
        {matrixFilter === 'all' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {manifestProfile.setAagumTop3.map((item) => (
                <TechniqueCard key={item.id} item={item} language={profile.language} copy={copy} />
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {manifestProfile.supportMiddle.map((item) => (
                <TechniqueCard key={item.id} item={item} language={profile.language} copy={copy} />
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {manifestProfile.setAagadhuAvoid.map((item) => (
                <TechniqueCard key={item.id} item={item} language={profile.language} copy={copy} />
              ))}
            </div>
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-4 ${
              matrixFilter === 'support' ? 'sm:grid-cols-2 lg:grid-cols-3' : 'lg:grid-cols-3'
            }`}
          >
            {filteredMatrix.map((item) => (
              <TechniqueCard key={item.id} item={item} language={profile.language} copy={copy} />
            ))}
          </div>
        )}
      </section>

      {/* PART 3: LIVE GOAL BLUEPRINT ANALYZER + 21-DAY VAULT */}
      <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
            {copy.secBTitle}
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-300 max-w-3xl">
            {copy.secBSub}
          </p>
        </div>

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
                ? `உங்கள் Top Set Aagum முறைகளைக் கொண்டு திட்டம் உருவாகிறது... (${Math.min(99, Math.max(15, Math.round(progressChars / 14)))}%)`
                : `Building your custom routine from your Top Set Aagum methods... (${Math.min(99, Math.max(15, Math.round(progressChars / 14)))}%)`}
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
            className="rounded-2xl border border-[#E5C158]/30 bg-black/30 p-5 space-y-4"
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
                    <span className="text-[11px] text-slate-400">{goalPlan.bestTimeReminder}</span>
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

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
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

              {goalPlan.avoidWarning && (
                <div className="rounded-xl border border-rose-400/25 bg-rose-500/[0.08] p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-200">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{copy.avoidWarningLabel}</span>
                  </p>
                  <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-200">
                    {goalPlan.avoidWarning}
                  </p>
                </div>
              )}
            </div>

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

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-[#E5C158]" />
                  <span>{copy.stepsLabel}</span>
                </p>
                <ul className="space-y-1.5">
                  {goalPlan.dailyPracticeSteps.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed text-slate-200">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5C158]" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.05] p-4 space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                  <Footprints className="h-4 w-4 text-emerald-400" />
                  <span>{copy.actionsLabel}</span>
                </p>
                <ul className="space-y-1.5">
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

      {/* 21-DAY INTENTION VAULT */}
      <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.08] pb-4">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
              {copy.secCTitle}
            </h2>
            <p className="text-xs text-slate-400">{copy.secCSub}</p>
          </div>
          <span className="self-start rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 tabular-nums whitespace-nowrap">
            {activeWishesCount} / {MAX_ACTIVE_WISHES}
          </span>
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
                  className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition ${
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
                        <ul className="space-y-1">
                          {item.realWorldActions.map((act, i) => (
                            <li key={i} className="flex items-start gap-2 text-xs text-slate-200">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                              <span>{act}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* HIDDEN ADMIN DEBUG AUDIT — ALL 12 TECHNIQUES RAW SCORES & ELEMENTS */}
      {adminDebugUnlocked && (
        <section className="glass-panel rounded-2xl border border-[#E5C158]/35 p-5 space-y-4 font-mono text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5 text-[#F0D788]">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Bug className="h-4 w-4" />
              ADMIN DEBUG AUDIT · All 12 Technique Scores & Hidden Chart Weights
            </span>
            <span className="text-[11px] text-slate-300">
              Dominant: {manifestProfile.debugWiring.dominantElement} (Fire {manifestProfile.debugWiring.elementCounts.Fire} · Earth {manifestProfile.debugWiring.elementCounts.Earth} · Air {manifestProfile.debugWiring.elementCounts.Air} · Water {manifestProfile.debugWiring.elementCounts.Water})
            </span>
          </div>

          <div className="cosmic-scroll overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[11px]">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-1.5 pr-2">Rank</th>
                  <th className="py-1.5 pr-2">Technique</th>
                  <th className="py-1.5 pr-2">Score</th>
                  <th className="py-1.5 pr-2">Tier</th>
                  <th className="py-1.5">Hidden Chart Weights</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-slate-200">
                {manifestProfile.techniquesMatrix.map((t) => (
                  <tr
                    key={t.id}
                    className={
                      t.tier === 'set_aagum'
                        ? 'bg-emerald-500/[0.07]'
                        : t.tier === 'set_aagadhu'
                          ? 'bg-rose-500/[0.07]'
                          : ''
                    }
                  >
                    <td className="py-1.5 pr-2 tabular-nums">#{t.rank}</td>
                    <td className="py-1.5 pr-2 font-semibold">{t.name}</td>
                    <td className="py-1.5 pr-2 tabular-nums font-bold text-[#F9E8B0]">{t.score}%</td>
                    <td className="py-1.5 pr-2 uppercase">{t.tier}</td>
                    <td className="py-1.5 text-slate-300">{t.debugFactors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-2 text-[11px] text-slate-300 border-t border-white/[0.08] pt-3">
            <p>• {manifestProfile.debugWiring.eleventhDetail}</p>
            <p>• {manifestProfile.debugWiring.fifthDetail}</p>
            <p>• {manifestProfile.debugWiring.twelfthDetail}</p>
            <p>• {manifestProfile.debugWiring.secondDetail}</p>
            <p>• {manifestProfile.debugWiring.thirdDetail}</p>
            <p>• {manifestProfile.debugWiring.timingDetail}</p>
          </div>
        </section>
      )}
    </motion.div>
  );
});
