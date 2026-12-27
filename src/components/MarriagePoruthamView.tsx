import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import {
  Baby,
  Briefcase,
  Bug,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Grid2x2,
  HeartHandshake,
  Loader2,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Sparkles,
} from 'lucide-react';
import {
  BirthProfile,
  BusinessSynastryResult,
  ChildBlueprintResult,
  CompatibilityResult,
  MarriageCallContext,
  MarriagePillarItem,
  PlaceResult,
} from '../types/astro';
import { buildChartSummaryForAI, calculateJathagam } from '../lib/vedicEngine';
import { calculateCompatibility } from '../lib/compatibilityEngine';
import { buildCoupleFingerprint } from '../lib/coupleFingerprint';
import { NAKSHATRAS } from '../lib/constants';
import { calculateBusinessSynastry, calculateChildBlueprint } from '../lib/synastryEngines';
import { downloadCoupleStoryCard } from '../lib/cosmicCard';
import { PlaceAutocomplete } from './PlaceAutocomplete';
import { MarriageVoiceNarrator } from './MarriageVoiceNarrator';
import { MarriageChartCompareBoard } from './MarriageChartCompareBoard';
import {
  CosmicAlignmentLoader,
  HeroScoreRing,
  MarriageBentoPillarCard,
  MarriageEvolutionTimeline,
  TenPillarVisualPulseGrid,
} from './MarriageVisualShowcase';
import { TimePicker12Hour } from './TimePicker12Hour';
import { formatTime12Hour } from '../lib/timeFormat';
import {
  acquireScopedAbort,
  buildAstroCacheKey,
  buildProfileHash,
  cancelScopedRequest,
  fetchBusinessMatchNarrative,
  fetchChildBlueprintNarrative,
  fetchCompatibilityNarrative,
  fetchUniqueMarriageReport,
} from '../services/geminiService';

type MarriageResultTab = 'report' | 'charts' | 'debug';

type SynastryMode = 'marriage' | 'business' | 'child';

interface MarriagePoruthamViewProps {
  activeProfile: BirthProfile;
  adminDebugUnlocked?: boolean;
  onOpenMarriageCall?: (ctx: MarriageCallContext) => void;
}

interface PersonFormState {
  name: string;
  dob: string;
  tob: string;
  timeUnknown: boolean;
  place: PlaceResult | null;
}

function ScoreRing({ score, isYes, size = 132 }: { score: number; isYes?: boolean; size?: number }) {
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (Math.max(0, Math.min(100, score)) / 100) * circ;
  const color =
    typeof isYes === 'boolean'
      ? isYes
        ? '#34D399'
        : '#FB7185'
      : score >= 72
        ? '#34D399'
        : score >= 46
          ? '#E5C158'
          : '#FB7185';

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="font-mono text-3xl font-semibold tabular-nums text-white">{score}%</div>
        <div className="text-[10px] text-slate-400">Overall Match</div>
      </div>
    </div>
  );
}

export function MarriagePoruthamView({
  activeProfile,
  adminDebugUnlocked = false,
  onOpenMarriageCall,
}: MarriagePoruthamViewProps) {
  const profilePlace: PlaceResult = {
    id: 'active-place',
    name: activeProfile.placeName.split(',')[0],
    displayName: activeProfile.placeName,
    country: '',
    lat: activeProfile.lat,
    lng: activeProfile.lng,
    timezone: activeProfile.timezone,
    utcOffsetMinutes: activeProfile.utcOffsetMinutes,
    utcOffsetLabel: activeProfile.utcOffsetLabel,
  };

  const [bride, setBride] = useState<PersonFormState>(() => ({
    name: activeProfile.gender === 'female' ? activeProfile.name : '',
    dob: activeProfile.gender === 'female' ? activeProfile.dob : '1997-04-20',
    tob: activeProfile.gender === 'female' ? activeProfile.tob : '07:45',
    timeUnknown: activeProfile.gender === 'female' ? activeProfile.timeUnknown : false,
    place: activeProfile.gender === 'female' ? profilePlace : null,
  }));

  const [groom, setGroom] = useState<PersonFormState>(() => ({
    name: activeProfile.gender !== 'female' ? activeProfile.name : '',
    dob: activeProfile.gender !== 'female' ? activeProfile.dob : '1994-11-12',
    tob: activeProfile.gender !== 'female' ? activeProfile.tob : '10:15',
    timeUnknown: activeProfile.gender !== 'female' ? activeProfile.timeUnknown : false,
    place: activeProfile.gender !== 'female' ? profilePlace : null,
  }));

  const [mode, setMode] = useState<SynastryMode>('marriage');
  const [result, setResult] = useState<CompatibilityResult | null>(null);
  const [bizResult, setBizResult] = useState<BusinessSynastryResult | null>(null);
  const [childResult, setChildResult] = useState<ChildBlueprintResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [narrativeLoading, setNarrativeLoading] = useState(false);

  // Fresh-run isolation, unique Gemini report, and 3-tab results switcher
  const [matchRunId, setMatchRunId] = useState<number>(0);
  const runIdRef = useRef<number>(0);
  const [resultTab, setResultTab] = useState<MarriageResultTab>('report');
  const [uniqueLoading, setUniqueLoading] = useState(false);
  const [uniqueError, setUniqueError] = useState<string | null>(null);
  const [coupleFingerprint, setCoupleFingerprint] = useState<Record<string, unknown> | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [mobileFormStep, setMobileFormStep] = useState<'bride' | 'groom'>('bride');
  const [highlightedPillar, setHighlightedPillar] = useState<string | null>(null);

  const handleJumpToPillar = (pillarId: string) => {
    setResultTab('report');
    setHighlightedPillar(pillarId);
    window.setTimeout(() => {
      const el = document.getElementById(`pillar-${pillarId}`) || document.getElementById('pillar-evolution');
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    window.setTimeout(() => setHighlightedPillar((prev) => (prev === pillarId ? null : prev)), 2400);
  };

  const [childForm, setChildForm] = useState<PersonFormState>({
    name: '',
    dob: '2016-05-14',
    tob: '09:30',
    timeUnknown: false,
    place: profilePlace,
  });

  const isValidDob = (dob: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(dob);
  const isValidTob = (tob: string): boolean => /^\d{2}:\d{2}$/.test(tob);
  const isValidPlace = (p: PlaceResult | null): p is PlaceResult =>
    Boolean(p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && typeof p.timezone === 'string' && p.timezone.trim().length > 0);

  useEffect(() => {
    return () => {
      cancelScopedRequest('marriage-unique-report');
      cancelScopedRequest('marriage-narrative');
    };
  }, []);

  const fetchUniqueMarriageReportData = async (
    currentRunId: number,
    bName: string,
    gName: string,
    compat: CompatibilityResult,
    fp: Record<string, unknown>
  ) => {
    const controller = acquireScopedAbort('marriage-unique-report');
    setUniqueLoading(true);
    setUniqueError(null);
    const coupleHash = buildProfileHash({
      dob: `${bride.dob}_${groom.dob}`,
      tob: `${bride.tob}_${groom.tob}`,
      lat: (bride.place?.lat ?? 0) + (groom.place?.lat ?? 0) * 10,
      lng: (bride.place?.lng ?? 0) + (groom.place?.lng ?? 0) * 10,
      ayanamsa: `${activeProfile.ayanamsa}_${compat.overallScore}`,
    });
    const cacheKey = buildAstroCacheKey(coupleHash, activeProfile.language, 'marriage_porutham');
    try {
      const r = await fetchUniqueMarriageReport({
        cacheKey,
        brideName: bName,
        groomName: gName,
        language: activeProfile.language,
        verdict: compat.verdict,
        overallScore: compat.overallScore,
        coupleFingerprint: fp,
        signal: controller.signal,
      });
      if (runIdRef.current !== currentRunId) return; // Discard stale response
      setResult((prev) => {
        if (!prev || runIdRef.current !== currentRunId) return prev;
        const nextPos = Array.isArray(r.realLifePositives) && r.realLifePositives.length >= 2
          ? r.realLifePositives
          : prev.realLifePositives;
        const nextNeg = Array.isArray(r.realLifeNegatives) && r.realLifeNegatives.length >= 2
          ? r.realLifeNegatives
          : prev.realLifeNegatives;
        return {
          ...prev,
          lifetimeCheck: {
            ...prev.lifetimeCheck,
            label: r.lifetimeLabel || prev.lifetimeCheck.label,
            detail: r.lifetimeDetail || prev.lifetimeCheck.detail,
          },
          evolutionTimeline: r.evolutionTimeline || prev.evolutionTimeline,
          d1d9Harmony: {
            ...prev.d1d9Harmony,
            d1Summary: r.d1Summary || prev.d1d9Harmony.d1Summary,
            d9Summary: r.d9Summary || prev.d1d9Harmony.d9Summary,
            weddingWindow: r.weddingWindow || prev.d1d9Harmony.weddingWindow,
          },
          realLifePositives: nextPos,
          realLifeNegatives: nextNeg,
          realLifeReasons: prev.verdict === 'YES' ? nextPos : nextNeg,
          strengths: nextPos,
          redFlags: nextNeg,
          finalTakeaway: r.finalTakeaway || prev.finalTakeaway,
          aToZReport:
            Array.isArray(r.aToZReport) && r.aToZReport.length >= 8
              ? r.aToZReport
              : prev.aToZReport,
        };
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (runIdRef.current === currentRunId) {
        setUniqueError(
          err instanceof Error
            ? err.message
            : 'Network interrupted while crafting personalized report — baseline chart math shown.'
        );
      }
    } finally {
      if (runIdRef.current === currentRunId) {
        setUniqueLoading(false);
      }
    }
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();

    // IMMEDIATELY clear any previous results, AI text, and audio state (zero stale bleed!)
    cancelScopedRequest('marriage-unique-report');
    cancelScopedRequest('marriage-narrative');
    const nextRunId = runIdRef.current + 1;
    runIdRef.current = nextRunId;
    setMatchRunId(nextRunId);
    setResult(null);
    setBizResult(null);
    setChildResult(null);
    setNarrative(null);
    setUniqueError(null);
    setUniqueLoading(false);
    setCoupleFingerprint(null);
    setCopiedJson(false);
    setResultTab('report');

    const bName = bride.name.trim();
    const gName = groom.name.trim();

    if (!bName || !gName) {
      setFormError('Please enter full names for both Bride and Groom.');
      return;
    }
    if (!isValidDob(bride.dob) || !isValidDob(groom.dob)) {
      setFormError('Please enter valid birth dates for both Bride and Groom.');
      return;
    }
    if ((!bride.timeUnknown && !isValidTob(bride.tob)) || (!groom.timeUnknown && !isValidTob(groom.tob))) {
      setFormError('Please select valid 12-hour AM/PM birth times (or mark Unknown) for both Bride and Groom.');
      return;
    }
    if (!isValidPlace(bride.place) || !isValidPlace(groom.place)) {
      setFormError('Please select BOTH Bride and Groom birth cities from the autocomplete dropdown (exact coordinates & timezone required).');
      return;
    }

    setFormError(null);

    const brideProfile: BirthProfile = {
      id: `bride-${nextRunId}`,
      name: bName,
      gender: 'female',
      dob: bride.dob,
      tob: bride.tob,
      timeUnknown: bride.timeUnknown,
      placeName: bride.place.displayName,
      lat: bride.place.lat,
      lng: bride.place.lng,
      timezone: bride.place.timezone,
      utcOffsetMinutes: bride.place.utcOffsetMinutes,
      utcOffsetLabel: bride.place.utcOffsetLabel,
      language: activeProfile.language,
      ayanamsa: activeProfile.ayanamsa,
      createdAt: new Date().toISOString(),
    };

    const groomProfile: BirthProfile = {
      id: `groom-${nextRunId}`,
      name: gName,
      gender: 'male',
      dob: groom.dob,
      tob: groom.tob,
      timeUnknown: groom.timeUnknown,
      placeName: groom.place.displayName,
      lat: groom.place.lat,
      lng: groom.place.lng,
      timezone: groom.place.timezone,
      utcOffsetMinutes: groom.place.utcOffsetMinutes,
      utcOffsetLabel: groom.place.utcOffsetLabel,
      language: activeProfile.language,
      ayanamsa: activeProfile.ayanamsa,
      createdAt: new Date().toISOString(),
    };

    const brideChart = calculateJathagam(brideProfile);
    const groomChart = calculateJathagam(groomProfile);
    if (mode === 'business') {
      setBizResult(calculateBusinessSynastry(bName, brideChart, gName, groomChart));
    } else {
      const compat = calculateCompatibility(brideChart, groomChart, activeProfile.language);
      const fp = buildCoupleFingerprint(bName, gName, brideChart, groomChart, compat);
      const enriched: CompatibilityResult = { ...compat, coupleFingerprint: fp };
      setResult(enriched);
      setCoupleFingerprint(fp);
      void fetchUniqueMarriageReportData(nextRunId, bName, gName, enriched, fp);
    }
  };

  const handleCalculateChild = (e: React.FormEvent) => {
    e.preventDefault();
    if (!childForm.name.trim() || !childForm.place) {
      setFormError('Please enter child name, birth date, and exact birth place.');
      return;
    }
    setFormError(null);
    setNarrative(null);
    const cProfile: BirthProfile = {
      id: 'child',
      name: childForm.name.trim(),
      gender: 'other',
      dob: childForm.dob,
      tob: childForm.tob,
      timeUnknown: childForm.timeUnknown,
      placeName: childForm.place.displayName,
      lat: childForm.place.lat,
      lng: childForm.place.lng,
      timezone: childForm.place.timezone,
      utcOffsetMinutes: childForm.place.utcOffsetMinutes,
      utcOffsetLabel: childForm.place.utcOffsetLabel,
      language: activeProfile.language,
      ayanamsa: activeProfile.ayanamsa,
      createdAt: new Date().toISOString(),
    };
    const chart = calculateJathagam(cProfile);
    setChildResult(calculateChildBlueprint(chart));
    setResult(null);
    setBizResult(null);
  };

  const fetchBizNarrative = async () => {
    if (!bizResult) return;
    const controller = acquireScopedAbort('marriage-narrative');
    setNarrativeLoading(true);
    try {
      const text = await fetchBusinessMatchNarrative(
        {
          partnerAName: bizResult.roleSplit.partnerAName,
          partnerBName: bizResult.roleSplit.partnerBName,
          language: activeProfile.language,
          summary: {
            overallScore: bizResult.overallScore,
            verdict: bizResult.verdict,
            seventhHouseScore: bizResult.seventhHouseScore,
            tenthHouseScore: bizResult.tenthHouseScore,
            eleventhHouseScore: bizResult.eleventhHouseScore,
            financialTrustScore: bizResult.financialTrustScore,
            dasaAlignment: bizResult.dasaAlignment,
            roleSplit: bizResult.roleSplit,
            synergyHighlights: bizResult.synergyHighlights,
            watchOuts: bizResult.watchOuts,
          },
        },
        controller.signal
      );
      setNarrative(text);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setFormError(err instanceof Error ? err.message : 'Could not generate business guidance.');
    } finally {
      setNarrativeLoading(false);
    }
  };

  const fetchChildNarrative = async () => {
    if (!childResult) return;
    const controller = acquireScopedAbort('marriage-narrative');
    setNarrativeLoading(true);
    try {
      const text = await fetchChildBlueprintNarrative(
        {
          childName: childForm.name.trim(),
          language: activeProfile.language,
          summary: {
            archetype: childResult.archetype,
            overallPotentialScore: childResult.overallPotentialScore,
            naturalStrengths: childResult.naturalStrengths,
            idealStudyStreams: childResult.idealStudyStreams,
            careerThemes: childResult.careerThemes,
            healthAttentionAreas: childResult.healthAttentionAreas,
            moonRasi: childResult.childChart.moonRasi.name,
            nakshatra: childResult.childChart.moonRasi.nakshatraName,
            lagna: childResult.childChart.lagna.rasiName,
          },
        },
        controller.signal
      );
      setNarrative(text);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setFormError(err instanceof Error ? err.message : 'Could not generate child blueprint.');
    } finally {
      setNarrativeLoading(false);
    }
  };

  const buildHiddenAuditSummary = (r: CompatibilityResult): MarriageCallContext['hiddenAuditSummary'] => ({
    kattaScorePct: r.hiddenMasterBreakdown.kattaScore,
    tenPoruthamCount: r.tenPoruthamCount,
    tharaBrideToGroom: r.tharaPalan.brideToGroom.taraName,
    tharaGroomToBride: r.tharaPalan.groomToBride.taraName,
    doshaBalanceNote: `Dosha diff ${r.hiddenMasterBreakdown.doshaBalancePctDiff}% · Sevvaai cancelled (B:${r.hiddenMasterBreakdown.sevvaaiCancelledBride}, G:${r.hiddenMasterBreakdown.sevvaaiCancelledGroom})`,
    dasaSandhiRisk: r.kattaPorutham.dasaSandhi.riskLevel,
  });

  const fetchNarrative = async () => {
    if (!result) return;
    const controller = acquireScopedAbort('marriage-narrative');
    setNarrativeLoading(true);
    try {
      const text = await fetchCompatibilityNarrative(
        {
          brideName: bride.name,
          groomName: groom.name,
          language: activeProfile.language,
          compatibilitySummary: {
            verdict: result.verdict,
            verdictLabel: result.verdictLabel,
            overallScore: result.overallScore,
            lifetimeCheck: result.lifetimeCheck,
            evolutionTimeline: result.evolutionTimeline,
            d1d9Harmony: result.d1d9Harmony,
            aToZReport: result.aToZReport,
            realLifePositives: result.realLifePositives,
            realLifeNegatives: result.realLifeNegatives,
            realLifeReasons: result.realLifeReasons,
            finalTakeaway: result.finalTakeaway,
            hiddenAuditSummary: buildHiddenAuditSummary(result),
          },
        },
        controller.signal
      );
      setNarrative(text);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setFormError(err instanceof Error ? err.message : 'Could not generate consultation narrative.');
    } finally {
      setNarrativeLoading(false);
    }
  };

  const marriageCallContext: MarriageCallContext | null = result
    ? {
        brideName: bride.name.trim() || 'Bride',
        groomName: groom.name.trim() || 'Groom',
        verdict: result.verdict,
        verdictLabel: result.verdictLabel,
        verdictTamil: result.verdictTamil,
        overallScore: result.overallScore,
        lifetimeCheck: result.lifetimeCheck,
        evolutionTimeline: result.evolutionTimeline,
        d1d9Harmony: result.d1d9Harmony,
        aToZReport: result.aToZReport,
        realLifePositives: result.realLifePositives,
        realLifeNegatives: result.realLifeNegatives,
        realLifeReasons: result.realLifeReasons,
        finalTakeaway: result.finalTakeaway,
        hiddenAuditSummary: buildHiddenAuditSummary(result),
        coupleFingerprint: coupleFingerprint || result.coupleFingerprint,
        brideChartSummary: buildChartSummaryForAI(result.brideChart, bride.dob, activeProfile.language),
        groomChartSummary: buildChartSummaryForAI(result.groomChart, groom.dob, activeProfile.language),
      }
    : null;

  const isMarriageYes = result?.verdict === 'YES';
  const effectiveResultTab: MarriageResultTab =
    resultTab === 'debug' && !adminDebugUnlocked ? 'report' : resultTab;
  const verdictStyle = isMarriageYes
    ? {
        border: 'border-emerald-400/50',
        bg: 'bg-gradient-to-br from-[#06241C]/90 via-[#081A17]/90 to-[#1E1A0C]/85',
        shadow: 'shadow-[0_0_70px_rgba(16,185,129,0.18)]',
        text: 'text-emerald-300',
        badge: 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200',
        icon: CheckCircle2,
      }
    : {
        border: 'border-rose-500/55',
        bg: 'bg-gradient-to-br from-[#2A0A10]/92 via-[#1A080C]/92 to-[#0F070A]/90',
        shadow: 'shadow-[0_0_70px_rgba(239,68,68,0.2)]',
        text: 'text-rose-300',
        badge: 'border-rose-400/45 bg-rose-500/18 text-rose-200',
        icon: ShieldAlert,
      };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="mx-auto w-full max-w-6xl space-y-6 overflow-x-hidden"
    >
      {/* Multi-Relationship Mode Switcher */}
      <div className="cosmic-scroll flex items-center gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-[#080C1D]/90 p-1.5 w-fit max-w-full">
        {(
          [
            { id: 'marriage', label: 'Marriage Porutham', icon: HeartHandshake },
            { id: 'business', label: 'Business Partner Match', icon: Briefcase },
            { id: 'child', label: 'Child Talent Blueprint', icon: Baby },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setNarrative(null);
                setFormError(null);
              }}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition whitespace-nowrap ${
                mode === m.id
                  ? 'bg-[#E5C158] text-[#05060F]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Child Blueprint Form */}
      {mode === 'child' ? (
        <form onSubmit={handleCalculateChild} className="glass-panel rounded-2xl p-5 sm:p-7 space-y-5">
          <div>
            <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
              Multi-Relationship Synastry · Parent Guide
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-white">
              Child Talent & Career Blueprint
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Parent-friendly Vedic insight into natural genius, ideal study streams, career direction, and emotional support style.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs text-slate-300">Child’s Full Name</label>
              <input
                type="text"
                value={childForm.name}
                onChange={(e) => setChildForm({ ...childForm, name: e.target.value })}
                placeholder="e.g., Aadya Krishnan"
                className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E5C158]/60"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr]">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">Date of Birth</label>
                <input
                  type="date"
                  value={childForm.dob}
                  onChange={(e) => setChildForm({ ...childForm, dob: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3 py-2 font-mono text-xs text-white outline-none [color-scheme:dark]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">Time of Birth (12-Hr AM/PM)</label>
                <TimePicker12Hour
                  idPrefix="child-time"
                  value={childForm.tob}
                  disabled={childForm.timeUnknown}
                  onChange={(tob) => setChildForm({ ...childForm, tob })}
                />
              </div>
            </div>
          </div>
          <PlaceAutocomplete
            label="Child’s Birth Place"
            value={childForm.place}
            dob={childForm.dob}
            onSelect={(place) => setChildForm({ ...childForm, place })}
          />
          {formError && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">{formError}</p>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-6 py-2.5 text-sm font-semibold text-[#05060F] transition hover:brightness-110"
            >
              <Baby className="h-4 w-4" />
              <span>Generate Child Blueprint</span>
            </button>
          </div>
        </form>
      ) : (
      /* Bride & Groom / Co-Founders Birth Details Form */
      <form onSubmit={handleCalculate} className="glass-panel rounded-2xl p-5 sm:p-7">
        <div className="mb-6">
          <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
            {mode === 'business'
              ? 'Co-Founder Synastry · 7th / 10th / 11th House Synergy'
              : 'Thirumana Porutham · 10 Porutham + Katta Porutham'}
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-white">
            {mode === 'business'
              ? 'Business Partner Match'
              : 'Marriage Compatibility (திருமண பொருத்தம்)'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {mode === 'business'
              ? 'Evaluates 7th house partnership trust, 10th house execution, 11th house revenue synergy, and optimal co-founder role split.'
              : 'Cross-verifies Dasa Porutham (including Rajju & Vedhai), Sevvaai Dosham cancellations, Sarpa Dosham, Papasamyam, Dasa Sandhi, and 2nd/7th/8th/12th houses.'}
          </p>
        </div>

        {/* Mobile 2-Step Bride → Groom Tabbed Wizard (< lg) */}
        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#050814]/85 p-1 lg:hidden">
          {(
            [
              { id: 'bride', label: mode === 'business' ? '1. Partner A' : '1. Bride Details' },
              { id: 'groom', label: mode === 'business' ? '2. Partner B' : '2. Groom Details' },
            ] as const
          ).map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={() => setMobileFormStep(step.id)}
              className={`min-h-[42px] rounded-lg px-2 text-xs font-semibold transition whitespace-nowrap ${
                mobileFormStep === step.id
                  ? 'bg-[#E5C158] text-[#05060F]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {step.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Bride */}
          <div className={`${mobileFormStep === 'bride' ? 'block' : 'hidden'} lg:block space-y-4 rounded-2xl border border-[#F9A8D4]/20 bg-[#F9A8D4]/[0.025] p-4 sm:p-5`}>
            <h2 className="font-serif text-xl font-semibold text-[#F9A8D4]">
              {mode === 'business' ? 'Partner A (Co-Founder)' : 'Bride Details (மணமகள்)'}
            </h2>
            <div className="space-y-1.5">
              <label className="text-xs text-slate-300">Full Name</label>
              <input
                type="text"
                value={bride.name}
                onChange={(e) => setBride({ ...bride, name: e.target.value })}
                placeholder="e.g., Priya Lakshmi"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E5C158]/60"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[148px_1fr]">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">Date of Birth</label>
                <input
                  type="date"
                  value={bride.dob}
                  onChange={(e) => setBride({ ...bride, dob: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3 py-2 font-mono text-xs tabular-nums text-white outline-none focus:border-[#E5C158]/60 [color-scheme:dark]"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-slate-300">Time (12-Hr AM/PM)</label>
                  <label className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                    <input
                      type="checkbox"
                      checked={bride.timeUnknown}
                      onChange={(e) => setBride({ ...bride, timeUnknown: e.target.checked })}
                      className="accent-[#E5C158]"
                    />
                    Unknown
                  </label>
                </div>
                <TimePicker12Hour
                  idPrefix="bride-time"
                  value={bride.tob}
                  disabled={bride.timeUnknown}
                  onChange={(tob) => setBride({ ...bride, tob })}
                />
              </div>
            </div>
            <PlaceAutocomplete
              label="Bride Birth Place"
              value={bride.place}
              dob={bride.dob}
              onSelect={(place) => setBride({ ...bride, place })}
            />
            <button
              type="button"
              onClick={() => setMobileFormStep('groom')}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-xl border border-amber-300/35 bg-amber-300/10 text-xs font-semibold text-[#F9E8B0] lg:hidden"
            >
              Next: {mode === 'business' ? 'Partner B Details →' : 'Groom Details →'}
            </button>
          </div>

          {/* Groom */}
          <div className={`${mobileFormStep === 'groom' ? 'block' : 'hidden'} lg:block space-y-4 rounded-2xl border border-[#93C5FD]/20 bg-[#93C5FD]/[0.025] p-4 sm:p-5`}>
            <h2 className="font-serif text-xl font-semibold text-[#93C5FD]">
              {mode === 'business' ? 'Partner B (Co-Founder)' : 'Groom Details (மணமகன்)'}
            </h2>
            <div className="space-y-1.5">
              <label className="text-xs text-slate-300">Full Name</label>
              <input
                type="text"
                value={groom.name}
                onChange={(e) => setGroom({ ...groom, name: e.target.value })}
                placeholder="e.g., Karthik Raja"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E5C158]/60"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[148px_1fr]">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">Date of Birth</label>
                <input
                  type="date"
                  value={groom.dob}
                  onChange={(e) => setGroom({ ...groom, dob: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3 py-2 font-mono text-xs tabular-nums text-white outline-none focus:border-[#E5C158]/60 [color-scheme:dark]"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-slate-300">Time (12-Hr AM/PM)</label>
                  <label className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                    <input
                      type="checkbox"
                      checked={groom.timeUnknown}
                      onChange={(e) => setGroom({ ...groom, timeUnknown: e.target.checked })}
                      className="accent-[#E5C158]"
                    />
                    Unknown
                  </label>
                </div>
                <TimePicker12Hour
                  idPrefix="groom-time"
                  value={groom.tob}
                  disabled={groom.timeUnknown}
                  onChange={(tob) => setGroom({ ...groom, tob })}
                />
              </div>
            </div>
            <PlaceAutocomplete
              label="Groom Birth Place"
              value={groom.place}
              dob={groom.dob}
              onSelect={(place) => setGroom({ ...groom, place })}
            />
            <button
              type="button"
              onClick={() => setMobileFormStep('bride')}
              className="mt-2 flex min-h-[42px] w-full items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-xs font-medium text-slate-300 lg:hidden"
            >
              ← Back to {mode === 'business' ? 'Partner A' : 'Bride Details'}
            </button>
          </div>
        </div>

        {formError && (
          <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {formError}
          </p>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-6 py-2.5 text-sm font-semibold text-[#05060F] transition hover:brightness-110"
          >
            <HeartHandshake className="h-4 w-4" />
            <span>
              {mode === 'business' ? 'Analyze Business Synergy' : 'Check Compatibility'}
            </span>
          </button>
        </div>
      </form>
      )}

      {/* Business Partner Results */}
      {mode === 'business' && bizResult && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <section className={`rounded-2xl border p-6 sm:p-7 space-y-6 backdrop-blur-xl ${
            bizResult.verdict === 'GO'
              ? 'border-emerald-400/45 bg-emerald-500/[0.06]'
              : bizResult.verdict === 'NO-GO'
                ? 'border-rose-400/45 bg-rose-500/[0.06]'
                : 'border-amber-400/45 bg-amber-500/[0.06]'
          }`}>
            <div className="flex flex-col items-center gap-6 md:flex-row md:justify-between">
              <div className="flex flex-col items-center gap-5 sm:flex-row">
                <ScoreRing score={bizResult.overallScore} />
                <div className="text-center sm:text-left">
                  <p className="font-mono text-[11px] text-[#E5C158]">CO-FOUNDER VERDICT</p>
                  <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-white">
                    {bizResult.verdictLabel}
                  </h2>
                  <p className="mt-1 text-sm text-[#F0D788]">{bizResult.verdictTamil}</p>
                  <p className="mt-1.5 font-mono text-xs text-slate-300">
                    Active Dasa: {bizResult.dasaAlignment.partnerADasa} × {bizResult.dasaAlignment.partnerBDasa} · {bizResult.dasaAlignment.status} ({bizResult.dasaAlignment.score}%)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={fetchBizNarrative}
                disabled={narrativeLoading}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5C158]/40 bg-[#05060F]/60 px-4 py-2.5 text-xs font-semibold text-[#F0D788] hover:bg-[#E5C158]/15 disabled:opacity-60"
              >
                {narrativeLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{narrativeLoading ? 'Consulting Guru...' : 'Get AI Strategy Narrative'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: '7th House Trust', score: bizResult.seventhHouseScore },
                { label: '10th House Execution', score: bizResult.tenthHouseScore },
                { label: '11th House Gains', score: bizResult.eleventhHouseScore },
                { label: 'Financial Trust', score: bizResult.financialTrustScore },
                { label: 'Dasa Alignment', score: bizResult.dasaAlignment.score },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 text-center">
                  <p className="text-[11px] text-slate-400">{s.label}</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">{s.score}%</p>
                </div>
              ))}
            </div>

            <p className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-xs text-slate-200">
              <span className="font-semibold text-[#F0D788]">Dasa Alignment Note:</span> {bizResult.dasaAlignment.note}
            </p>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="text-xs font-semibold text-[#F9A8D4]">{bizResult.roleSplit.partnerAName}</p>
                <p className="mt-1 font-serif text-lg font-semibold text-white">{bizResult.roleSplit.partnerARole}</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-300">
                  {bizResult.roleSplit.partnerAStrengths.map((t, i) => <li key={i}>• {t}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="text-xs font-semibold text-[#93C5FD]">{bizResult.roleSplit.partnerBName}</p>
                <p className="mt-1 font-serif text-lg font-semibold text-white">{bizResult.roleSplit.partnerBRole}</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-300">
                  {bizResult.roleSplit.partnerBStrengths.map((t, i) => <li key={i}>• {t}</li>)}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4">
                <p className="text-xs font-semibold text-emerald-300">Synergy Highlights</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-200">
                  {bizResult.synergyHighlights.map((h, i) => <li key={i}>• {h}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-4">
                <p className="text-xs font-semibold text-amber-300">Governance Watch-Outs</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-200">
                  {bizResult.watchOuts.map((w, i) => <li key={i}>• {w}</li>)}
                </ul>
              </div>
            </div>

            {narrative && (
              <div className="prose prose-invert prose-sm max-w-none border-t border-white/10 pt-5 text-slate-200">
                <ReactMarkdown>{narrative}</ReactMarkdown>
              </div>
            )}
          </section>
        </motion.div>
      )}

      {/* Child Blueprint Results */}
      {mode === 'child' && childResult && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <section className="glass-panel rounded-2xl p-6 sm:p-7 space-y-6">
            <div className="flex flex-col items-center gap-6 md:flex-row md:justify-between">
              <div className="flex flex-col items-center gap-5 sm:flex-row">
                <ScoreRing score={childResult.overallPotentialScore} />
                <div className="text-center sm:text-left">
                  <p className="font-mono text-[11px] text-[#E5C158]">NATURAL ARCHETYPE</p>
                  <h2 className="mt-1 font-serif text-3xl font-semibold text-white">
                    {childResult.archetype}
                  </h2>
                  <p className="mt-1 text-sm text-[#F0D788]">{childResult.archetypeTamil}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={fetchChildNarrative}
                disabled={narrativeLoading}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5C158]/40 bg-[#05060F]/60 px-4 py-2.5 text-xs font-semibold text-[#F0D788] hover:bg-[#E5C158]/15 disabled:opacity-60"
              >
                {narrativeLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{narrativeLoading ? 'Generating Guide...' : 'Get Parent Narrative'}</span>
              </button>
            </div>

            <div className="space-y-3">
              {childResult.naturalStrengths.map((s) => (
                <div key={s.area} className="space-y-1">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-medium text-white">{s.area}</span>
                    <span className="font-mono text-[11px] text-slate-300">{s.score}% · {s.planetNote}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div className="h-full rounded-full bg-[#E5C158]" style={{ width: `${s.score}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="text-xs font-semibold text-[#F0D788]">Ideal Study Streams</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-200">
                  {childResult.idealStudyStreams.map((x, i) => <li key={i}>• {x}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="text-xs font-semibold text-emerald-300">Future Career Themes</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-200">
                  {childResult.careerThemes.map((x, i) => <li key={i}>• {x}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-4">
                <p className="text-xs font-semibold text-amber-300">Health Attention Areas</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-200">
                  {childResult.healthAttentionAreas.map((x, i) => <li key={i}>• {x}</li>)}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.06] p-4 space-y-2">
              <p className="text-xs font-semibold text-sky-300">Parenting Guidance</p>
              <ul className="space-y-1.5 text-xs text-slate-200">
                {childResult.parentingGuidance.map((p, i) => <li key={i}>• {p}</li>)}
              </ul>
              <p className="pt-2 border-t border-white/10 text-xs text-slate-300">{childResult.emotionalSupportNote}</p>
            </div>

            {narrative && (
              <div className="prose prose-invert prose-sm max-w-none border-t border-white/10 pt-5 text-slate-200">
                <ReactMarkdown>{narrative}</ReactMarkdown>
              </div>
            )}
          </section>
        </motion.div>
      )}

      {/* Marriage Results — Strict Binary Decision Mode (YES / NO ONLY) */}
      {mode === 'marriage' && result && marriageCallContext && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* 1. Above-the-Fold Hero Verdict Stage + Lifelong Bond Gauge + Integrated Voice Dock */}
          <section
            className={`relative overflow-hidden rounded-3xl border p-5 sm:p-7 backdrop-blur-xl space-y-5 ${verdictStyle.border} ${verdictStyle.bg} ${verdictStyle.shadow}`}
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[auto_minmax(0,1fr)_minmax(240px,290px)] lg:items-center">
              {/* Luminous 360° Score Ring */}
              <div className="flex justify-center">
                <HeroScoreRing score={result.overallScore} isYes={isMarriageYes} size={156} />
              </div>

              {/* Embossed Verdict Identity */}
              <div className="min-w-0 text-center lg:text-left space-y-2">
                <div
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-wider ${verdictStyle.badge}`}
                >
                  <verdictStyle.icon className="h-3.5 w-3.5" />
                  <span>{isMarriageYes ? 'YES — Marriage Pannalam' : 'NO — Marriage Panna Vendam'}</span>
                </div>
                <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-white">
                  {marriageCallContext.brideName} &amp; {marriageCallContext.groomName}
                </h2>
                <p className="text-sm font-medium text-[#F0D788]">{result.verdictTamil}</p>
                <p className="text-xs text-slate-300">
                  {bride.dob}, {formatTime12Hour(bride.tob, bride.timeUnknown)} ·{' '}
                  {groom.dob}, {formatTime12Hour(groom.tob, groom.timeUnknown)}
                </p>
              </div>

              {/* Lifelong Bond Visual Gauge */}
              <div className="rounded-2xl border border-white/10 bg-[#050814]/60 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-300">Lifelong Bond Stability</span>
                  {result.lifetimeCheck.isLongLasting ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <ShieldX className="h-4 w-4 text-rose-300" />
                  )}
                </div>
                <p
                  className={`font-serif text-base font-semibold leading-snug ${
                    result.lifetimeCheck.isLongLasting ? 'text-emerald-200' : 'text-rose-200'
                  }`}
                >
                  {result.lifetimeCheck.label}
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className={`h-full rounded-full ${
                      result.lifetimeCheck.isLongLasting
                        ? 'bg-gradient-to-r from-emerald-400 to-[#E5C158]'
                        : 'bg-gradient-to-r from-rose-500 to-rose-800'
                    }`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.max(0.1, result.d1d9Harmony.d9Score / 100) }}
                    style={{ transformOrigin: 'left' }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => downloadCoupleStoryCard(marriageCallContext.brideName, marriageCallContext.groomName, result)}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-[11px] font-medium text-slate-100 transition hover:border-amber-300/45 hover:text-[#F0D788] whitespace-nowrap"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[#E5C158]" />
                    <span>Share Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={fetchNarrative}
                    disabled={narrativeLoading}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-300/10 px-3 text-[11px] font-semibold text-[#F0D788] transition hover:bg-amber-300/20 disabled:opacity-60 whitespace-nowrap"
                  >
                    {narrativeLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    <span>{narrativeLoading ? 'Writing...' : 'Summary'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Integrated Voice Action Dock inside Hero Stage */}
            <MarriageVoiceNarrator
              key={matchRunId}
              language={activeProfile.language}
              context={marriageCallContext}
              compact
              onAskOnLiveCall={() => onOpenMarriageCall?.(marriageCallContext)}
            />
          </section>

          {/* Dual-Orbit Cosmic Alignment Loader (while unique Gemini report streams) */}
          {uniqueLoading && (
            <CosmicAlignmentLoader
              brideName={marriageCallContext.brideName}
              groomName={marriageCallContext.groomName}
              language={activeProfile.language}
            />
          )}

          {uniqueError && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              {uniqueError}
            </p>
          )}

          {/* Switcher Bar (Debug Proof tab only visible when unlocked via 5x logo tap or Ctrl+Shift+D) */}
          <div className="cosmic-scroll flex items-center gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-[#080C1D]/90 p-1.5 w-fit max-w-full">
            {(
              [
                { id: 'report', label: 'Visual Report & A-to-Z', icon: FileText },
                { id: 'charts', label: 'D1 & D9 Visual Charts', icon: Grid2x2 },
                ...(adminDebugUnlocked ? [{ id: 'debug' as const, label: 'Debug Proof', icon: Bug }] : []),
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setResultTab(t.id)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition whitespace-nowrap ${
                    effectiveResultTab === t.id
                      ? 'bg-[#E5C158] text-[#05060F]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Viewport-Fit D1 & D9 Chart Stage */}
          {effectiveResultTab === 'charts' && (
            <MarriageChartCompareBoard
              brideName={marriageCallContext.brideName}
              groomName={marriageCallContext.groomName}
              brideChart={result.brideChart}
              groomChart={result.groomChart}
              harmony={result.d1d9Harmony}
              language={activeProfile.language}
            />
          )}

          {/* Secret Admin Debug Proof Panel (unlocked via 5x logo tap / Ctrl+Shift+D) */}
          {effectiveResultTab === 'debug' && adminDebugUnlocked && (
            <section className="glass-panel rounded-2xl border border-[#E5C158]/30 p-5 sm:p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
                    Admin Verification · Granular Calculation Proof
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-semibold text-white">
                    Continuous Math Breakdown (Run #{matchRunId})
                  </h3>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#05060F]/70 px-4 py-2 font-mono text-xs text-slate-200">
                  {result.granularBreakdown.kattaTotal} + {result.granularBreakdown.poruthamTotal} +{' '}
                  {result.granularBreakdown.tharaTotal} ={' '}
                  <strong className="text-[#F0D788]">{result.granularBreakdown.finalRawSum}</strong> →{' '}
                  <strong className="text-white">{result.overallScore}% ({result.verdict})</strong>
                </div>
              </div>

              {result.granularBreakdown.severeDealbreakerReason && (
                <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                  <strong>Dealbreaker Trigger:</strong> {result.granularBreakdown.severeDealbreakerReason}
                </div>
              )}

              {/* A. Jathaga Katta Sub-Scores (0-60) */}
              <div>
                <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-slate-300">
                  A. Jathaga Katta Porutham — {result.granularBreakdown.kattaTotal} / 60 pts
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    { label: '7th Harmony (D1+D9)', val: `${result.granularBreakdown.h7HarmonyPts} / 15` },
                    { label: '8th Longevity', val: `${result.granularBreakdown.h8LongevityPts} / 12` },
                    { label: '2nd & 12th Houses', val: `${result.granularBreakdown.h2h12Pts} / 12` },
                    {
                      label: `Dosha Samyam (Δ ${result.granularBreakdown.doshaDeltaPct}%)`,
                      val: `${result.granularBreakdown.doshaSamyamPts} / 13`,
                    },
                    { label: '10-Yr Dasa Sync', val: `${result.granularBreakdown.dasaSyncPts} / 8` },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-white/10 bg-[#05060F]/60 p-3">
                      <p className="text-[10px] text-slate-400">{item.label}</p>
                      <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[#F0D788]">
                        {item.val}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-2 font-mono text-[11px] text-slate-400">
                  Malefic Index: Bride = {result.granularBreakdown.brideMaleficIndex} · Groom ={' '}
                  {result.granularBreakdown.groomMaleficIndex} · Sevvaai Cancelled (B:
                  {String(result.hiddenMasterBreakdown.sevvaaiCancelledBride)}, G:
                  {String(result.hiddenMasterBreakdown.sevvaaiCancelledGroom)})
                </p>
              </div>

              {/* B. Weighted 10 Porutham Table (0-25) & C. Bidirectional Thara (0-15) */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#05060F]/60 p-4">
                  <p className="mb-2.5 font-mono text-[11px] uppercase tracking-wider text-slate-300">
                    B. Weighted 10 Porutham — {result.granularBreakdown.poruthamTotal} / 25 pts
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead>
                        <tr className="border-b border-white/10 text-slate-400">
                          <th className="py-1.5 pr-2">Porutham</th>
                          <th className="py-1.5 pr-2">Earned / Max</th>
                          <th className="py-1.5">Pass</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.granularBreakdown.poruthamWeights.map((row) => (
                          <tr key={row.name} className="border-b border-white/[0.05] text-slate-200">
                            <td className="py-1.5 pr-2">{row.name}</td>
                            <td className="py-1.5 pr-2 tabular-nums">
                              {row.earned} / {row.max}
                            </td>
                            <td className={row.passed ? 'text-emerald-300' : 'text-rose-300'}>
                              {row.passed ? 'PASS' : 'MISS'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-white/10 bg-[#05060F]/60 p-4">
                    <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-slate-300">
                      C. Bidirectional Thara Palan — {result.granularBreakdown.tharaTotal} / 15 pts
                    </p>
                    <div className="space-y-2 text-xs text-slate-200">
                      <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                        <span>
                          Bride → Groom: <strong>{result.tharaPalan.brideToGroom.taraName}</strong> (#
                          {result.tharaPalan.brideToGroom.taraNumber})
                        </span>
                        <span className="font-mono text-[#F0D788]">
                          {result.granularBreakdown.tharaBrideToGroomPts} / 7.5
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                        <span>
                          Groom → Bride: <strong>{result.tharaPalan.groomToBride.taraName}</strong> (#
                          {result.tharaPalan.groomToBride.taraNumber})
                        </span>
                        <span className="font-mono text-[#F0D788]">
                          {result.granularBreakdown.tharaGroomToBridePts} / 7.5
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Distinct Chart Proof */}
                  <div className="rounded-xl border border-white/10 bg-[#05060F]/60 p-4 space-y-2">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
                      Distinct Sidereal Chart Proof
                    </p>
                    {(
                      [
                        { label: `Bride (${marriageCallContext.brideName})`, c: result.brideChart },
                        { label: `Groom (${marriageCallContext.groomName})`, c: result.groomChart },
                      ] as const
                    ).map(({ label, c }) => {
                      const nak = NAKSHATRAS[c.moonRasi.nakshatraIndex];
                      const moonPlanet = c.planets.find((p) => p.id === 'Moon');
                      return (
                        <div
                          key={label}
                          className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 font-mono text-[11px] text-slate-200 space-y-0.5"
                        >
                          <p className="text-[#F0D788] font-semibold">{label}</p>
                          <p>
                            Lagna: {c.lagna.rasiName.split(' ')[0]} {c.lagna.degreeInRasi.toFixed(2)}° · Moon:{' '}
                            {c.moonRasi.name.split(' ')[0]} {moonPlanet ? moonPlanet.degreeInRasi.toFixed(2) : '—'}°
                          </p>
                          <p>
                            Star: {c.moonRasi.nakshatraName} P{c.moonRasi.pada} ({nak.gana}/{nak.yoni}/{nak.rajju})
                          </p>
                          <p>
                            Active Dasa: {c.currentDasa.maha.lord} → {c.currentDasa.bhukti.lord}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* D. Deep Dual Lagna & Full 12-House Cross-Kattam Synastry */}
              {result.dualLagnaSynastry && (
                <div className="space-y-3 rounded-xl border border-amber-300/25 bg-[#05060F]/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
                      D. Dual Lagna &amp; Full 12-House Cross-Kattam Synastry (Adj:{' '}
                      {result.dualLagnaSynastry.kattaAdjustmentPts >= 0 ? '+' : ''}
                      {result.dualLagnaSynastry.kattaAdjustmentPts} pts to Katta)
                    </p>
                    <span className="font-mono text-[11px] text-slate-300">
                      Axis {result.dualLagnaSynastry.lagnaAxis} ({result.dualLagnaSynastry.lagnaAxisQuality}) · Lords{' '}
                      {result.dualLagnaSynastry.brideLagnaLord} × {result.dualLagnaSynastry.groomLagnaLord} ={' '}
                      {result.dualLagnaSynastry.mutualFriendship}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                      <p className="text-[10px] text-slate-400">Dual Lagna Score</p>
                      <p className="font-mono text-sm font-semibold text-white">
                        {result.dualLagnaSynastry.dualLagnaScore}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                      <p className="text-[10px] text-slate-400">Cross-Kattam Overlay</p>
                      <p className="font-mono text-sm font-semibold text-[#F0D788]">
                        {result.dualLagnaSynastry.netKattamOverlayScore}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                      <p className="text-[10px] text-slate-400">Capacity Harmony</p>
                      <p className="font-mono text-sm font-semibold text-white">
                        {result.dualLagnaSynastry.capacityHarmonyScore}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                      <p className="text-[10px] text-slate-400">Rise vs Drain</p>
                      <p className="font-mono text-sm font-semibold text-emerald-300">
                        +{result.dualLagnaSynastry.bhagyaRiseCount} / -{result.dualLagnaSynastry.frictionDrainCount}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 font-mono text-[10px]">
                    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 space-y-1">
                      <p className="text-[#F9A8D4] font-semibold">Groom Planets → Bride 12-House Kattam</p>
                      {result.dualLagnaSynastry.crossKattamGroomInBride.map((o, i) => (
                        <p key={i} className="text-slate-300">
                          {o.planet} → H{o.targetHouse} [{o.theme}]: {o.note}
                        </p>
                      ))}
                      <p className="pt-1 text-amber-200">{result.dualLagnaSynastry.postMarriageShiftBride}</p>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 space-y-1">
                      <p className="text-[#93C5FD] font-semibold">Bride Planets → Groom 12-House Kattam</p>
                      {result.dualLagnaSynastry.crossKattamBrideInGroom.map((o, i) => (
                        <p key={i} className="text-slate-300">
                          {o.planet} → H{o.targetHouse} [{o.theme}]: {o.note}
                        </p>
                      ))}
                      <p className="pt-1 text-amber-200">{result.dualLagnaSynastry.postMarriageShiftGroom}</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    <strong className="text-[#F0D788]">Daily Collision Pattern:</strong>{' '}
                    {result.dualLagnaSynastry.dailyCollisionNote}
                  </p>
                </div>
              )}

              {/* Raw Couple Fingerprint JSON */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
                    Raw Couple Fingerprint JSON (Sent to Gemini)
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const payload = JSON.stringify(coupleFingerprint || result.coupleFingerprint || {}, null, 2);
                      navigator.clipboard?.writeText(payload).catch(() => {});
                      setCopiedJson(true);
                      window.setTimeout(() => setCopiedJson(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[11px] text-slate-200 hover:border-[#E5C158]/45 hover:text-[#F0D788]"
                  >
                    {copiedJson ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedJson ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                </div>
                <pre className="cosmic-scroll max-h-96 overflow-auto rounded-xl border border-white/10 bg-[#04060D] p-4 font-mono text-[11px] leading-relaxed text-emerald-200/90">
                  {JSON.stringify(coupleFingerprint || result.coupleFingerprint || {}, null, 2)}
                </pre>
              </div>
            </section>
          )}

          {effectiveResultTab === 'report' && (
            <div className="space-y-6">
              {/* Viewport-Fit Dual D1 & D9 Visual Charts right below Hero */}
              <MarriageChartCompareBoard
                brideName={marriageCallContext.brideName}
                groomName={marriageCallContext.groomName}
                brideChart={result.brideChart}
                groomChart={result.groomChart}
                harmony={result.d1d9Harmony}
                language={activeProfile.language}
              />

              {/* A. 10-Pillar Visual Harmony Pulse Grid */}
              <TenPillarVisualPulseGrid
                pillars={result.aToZReport}
                onSelectPillar={handleJumpToPillar}
              />

              {/* B. Dual Real-Life Overview Callouts: Positives & Honest Challenges */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <section className="rounded-3xl border border-emerald-400/25 bg-[#061311]/75 p-5 backdrop-blur-xl sm:p-6">
                  <p className="text-xs font-medium text-emerald-300">
                    {activeProfile.language === 'ta' ? 'நல்லது என்ன நடக்கும்' : 'Real-Life Strengths'}
                  </p>
                  <h3 className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-white">
                    {activeProfile.language === 'ta' ? 'உறவின் பலங்கள்' : 'What Works Well Together'}
                  </h3>
                  <ul className="mt-4 space-y-2.5">
                    {result.realLifePositives.map((item, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] px-4 py-3 text-sm leading-relaxed text-emerald-50"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>

                <section
                  className={`rounded-3xl border p-5 backdrop-blur-xl sm:p-6 ${
                    isMarriageYes
                      ? 'border-amber-400/25 bg-[#161209]/75'
                      : 'border-rose-400/30 bg-[#18090D]/80'
                  }`}
                >
                  <p className={`text-xs font-medium ${isMarriageYes ? 'text-amber-300' : 'text-rose-300'}`}>
                    {activeProfile.language === 'ta'
                      ? 'என்ன பிரச்சினை வரலாம்'
                      : isMarriageYes
                        ? 'Honest Everyday Friction'
                        : 'Core Dealbreakers'}
                  </p>
                  <h3 className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-white">
                    {activeProfile.language === 'ta'
                      ? isMarriageYes
                        ? 'கவனிக்க வேண்டிய விஷயங்கள்'
                        : 'தவிர்ப்பதற்கான முக்கிய காரணங்கள்'
                      : isMarriageYes
                        ? 'Reality Checks to Note'
                        : 'Serious Real-Life Risks'}
                  </h3>
                  <ul className="mt-4 space-y-2.5">
                    {result.realLifeNegatives.map((item, idx) => (
                      <li
                        key={idx}
                        className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${
                          isMarriageYes
                            ? 'border-amber-400/20 bg-amber-500/[0.07] text-amber-50'
                            : 'border-rose-400/20 bg-rose-500/[0.07] text-rose-50'
                        }`}
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* C. High-Animation Liquid-Glass Bento Grid (Pillars 1–9) */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                  <div>
                    <p className="text-xs font-medium text-[#E5C158]">
                      Complete A-to-Z Marriage Report
                    </p>
                    <h3 className="mt-0.5 font-serif text-2xl sm:text-3xl font-semibold text-white">
                      {activeProfile.language === 'ta'
                        ? 'முக்கிய வாழ்க்கைப் பிரிவுகள்'
                        : 'Detailed Life Pillars · Positives & Challenges'}
                    </h3>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {result.aToZReport
                    .filter((p) => p.number !== 10 && !p.id.toLowerCase().includes('evol'))
                    .map((pillar, idx) => (
                      <MarriageBentoPillarCard
                        key={pillar.id}
                        pillar={pillar}
                        language={activeProfile.language}
                        highlighted={highlightedPillar === pillar.id}
                        index={idx}
                      />
                    ))}
                </div>
              </section>

              {/* D. Animated Marriage Journey Milestone Track (Pillar #10) */}
              <MarriageEvolutionTimeline
                evolution={result.evolutionTimeline}
                weddingWindow={result.d1d9Harmony.weddingWindow}
                language={activeProfile.language}
                highlighted={Boolean(highlightedPillar?.toLowerCase().includes('evol'))}
              />

              {/* E. Clear Final Takeaway + Optional Written AI Narrative */}
              <section className="rounded-3xl border border-amber-300/20 bg-[#070B19]/80 p-5 backdrop-blur-xl sm:p-6 space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#E5C158]">Clear Final Takeaway</p>
                  <p
                    className={`mt-1.5 text-lg font-medium leading-relaxed ${
                      isMarriageYes ? 'text-emerald-200' : 'text-rose-200'
                    }`}
                  >
                    {result.finalTakeaway}
                  </p>
                </div>

                {narrative && (
                  <div className="prose prose-invert prose-sm max-w-none border-t border-white/10 pt-5 text-slate-200">
                    <ReactMarkdown>{narrative}</ReactMarkdown>
                  </div>
                )}
              </section>
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}
