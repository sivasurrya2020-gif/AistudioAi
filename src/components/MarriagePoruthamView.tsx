import { useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Baby, Briefcase, CheckCircle2, HeartHandshake, Loader2, Share2, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import {
  BirthProfile,
  BusinessSynastryResult,
  ChildBlueprintResult,
  CompatibilityResult,
  MarriageCallContext,
  PlaceResult,
} from '../types/astro';
import { buildChartSummaryForAI, calculateJathagam } from '../lib/vedicEngine';
import { calculateCompatibility } from '../lib/compatibilityEngine';
import { calculateBusinessSynastry, calculateChildBlueprint } from '../lib/synastryEngines';
import { downloadCoupleStoryCard } from '../lib/cosmicCard';
import { PlaceAutocomplete } from './PlaceAutocomplete';
import { MarriageVoiceNarrator } from './MarriageVoiceNarrator';
import { MarriageChartCompareBoard } from './MarriageChartCompareBoard';
import { TimePicker12Hour } from './TimePicker12Hour';
import { formatTime12Hour } from '../lib/timeFormat';

type SynastryMode = 'marriage' | 'business' | 'child';

interface MarriagePoruthamViewProps {
  activeProfile: BirthProfile;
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

  const [childForm, setChildForm] = useState<PersonFormState>({
    name: '',
    dob: '2016-05-14',
    tob: '09:30',
    timeUnknown: false,
    place: profilePlace,
  });

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bride.name.trim() || !bride.place || !groom.name.trim() || !groom.place) {
      setFormError('Please enter name, birth date, and select exact birth locations for both Bride and Groom.');
      return;
    }
    setFormError(null);
    setNarrative(null);

    const brideProfile: BirthProfile = {
      id: 'bride',
      name: bride.name.trim(),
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
      id: 'groom',
      name: groom.name.trim(),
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
      setBizResult(calculateBusinessSynastry(bride.name.trim(), brideChart, groom.name.trim(), groomChart));
      setResult(null);
      setChildResult(null);
    } else {
      setResult(calculateCompatibility(brideChart, groomChart, activeProfile.language));
      setBizResult(null);
      setChildResult(null);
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
    setNarrativeLoading(true);
    try {
      const res = await fetch('/api/astro/business-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        }),
      });
      const data = await res.json();
      if (res.ok) setNarrative(data.narrative);
      else setFormError(data.error || 'Could not generate business guidance.');
    } catch {
      setFormError('Network error while generating business guidance.');
    } finally {
      setNarrativeLoading(false);
    }
  };

  const fetchChildNarrative = async () => {
    if (!childResult) return;
    setNarrativeLoading(true);
    try {
      const res = await fetch('/api/astro/child-blueprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        }),
      });
      const data = await res.json();
      if (res.ok) setNarrative(data.narrative);
      else setFormError(data.error || 'Could not generate child blueprint.');
    } catch {
      setFormError('Network error while generating child blueprint.');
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
    setNarrativeLoading(true);
    try {
      const res = await fetch('/api/astro/compatibility-narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        }),
      });
      const data = await res.json();
      if (res.ok) setNarrative(data.narrative);
      else setFormError(data.error || 'Could not generate consultation narrative.');
    } catch {
      setFormError('Network error while generating narrative.');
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
        brideChartSummary: buildChartSummaryForAI(result.brideChart, bride.dob, activeProfile.language),
        groomChartSummary: buildChartSummaryForAI(result.groomChart, groom.dob, activeProfile.language),
      }
    : null;

  const isMarriageYes = result?.verdict === 'YES';
  const verdictStyle = isMarriageYes
    ? {
        border: 'border-emerald-400/55',
        bg: 'bg-gradient-to-br from-emerald-500/[0.14] via-[#0B1F1B]/80 to-[#E5C158]/[0.08]',
        shadow: 'shadow-[0_0_60px_rgba(52,211,153,0.16)]',
        text: 'text-emerald-300',
        icon: CheckCircle2,
      }
    : {
        border: 'border-rose-500/55',
        bg: 'bg-gradient-to-br from-rose-600/[0.16] via-[#220B13]/85 to-rose-950/60',
        shadow: 'shadow-[0_0_60px_rgba(244,63,94,0.18)]',
        text: 'text-rose-300',
        icon: ShieldAlert,
      };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-8"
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Bride */}
          <div className="space-y-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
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
                className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E5C158]/60"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[148px_1fr]">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">Date of Birth</label>
                <input
                  type="date"
                  value={bride.dob}
                  onChange={(e) => setBride({ ...bride, dob: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3 py-2 font-mono text-xs tabular-nums text-white outline-none focus:border-[#E5C158]/60 [color-scheme:dark]"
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
          </div>

          {/* Groom */}
          <div className="space-y-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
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
                className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E5C158]/60"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[148px_1fr]">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">Date of Birth</label>
                <input
                  type="date"
                  value={groom.dob}
                  onChange={(e) => setGroom({ ...groom, dob: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 px-3 py-2 font-mono text-xs tabular-nums text-white outline-none focus:border-[#E5C158]/60 [color-scheme:dark]"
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
              {mode === 'business' ? 'Analyze Business Synergy' : 'Analyze Marriage Compatibility'}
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
          {/* 1. Unmistakable Verdict Banner */}
          <section
            className={`rounded-2xl border p-6 sm:p-8 backdrop-blur-xl ${verdictStyle.border} ${verdictStyle.bg} ${verdictStyle.shadow}`}
          >
            <div className="flex flex-col items-center gap-6 md:flex-row md:justify-between">
              <div className="flex flex-col items-center gap-5 sm:flex-row">
                <ScoreRing score={result.overallScore} isYes={isMarriageYes} />
                <div className="text-center sm:text-left">
                  <div className={`inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest ${verdictStyle.text}`}>
                    <verdictStyle.icon className="h-4 w-4" />
                    <span>Final Marriage Decision</span>
                  </div>
                  <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-white">
                    {result.verdictLabel}
                  </h2>
                  <p className="mt-1.5 text-base font-medium text-[#F0D788]">{result.verdictTamil}</p>
                  <p className="mt-2 font-mono text-xs text-slate-300">
                    {marriageCallContext.brideName} ({bride.dob}, {formatTime12Hour(bride.tob, bride.timeUnknown)}) ×{' '}
                    {marriageCallContext.groomName} ({groom.dob}, {formatTime12Hour(groom.tob, groom.timeUnknown)})
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => downloadCoupleStoryCard(marriageCallContext.brideName, marriageCallContext.groomName, result)}
                  className="shrink-0 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-slate-100 transition hover:border-[#E5C158]/45 hover:text-[#F0D788] whitespace-nowrap"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#E5C158]" />
                  <span>Share Cosmic Card</span>
                </button>
                <button
                  type="button"
                  onClick={fetchNarrative}
                  disabled={narrativeLoading}
                  className="shrink-0 inline-flex items-center gap-2 rounded-xl border border-[#E5C158]/40 bg-[#05060F]/60 px-4 py-2.5 text-xs font-semibold text-[#F0D788] transition hover:bg-[#E5C158]/15 disabled:opacity-60 whitespace-nowrap"
                >
                  {narrativeLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>{narrativeLoading ? 'Preparing Summary...' : 'Read Written Summary'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* 1B. Side-by-Side D1 (Rasi) & D9 (Navamsa) Visual Chart Comparison Board */}
          <MarriageChartCompareBoard
            brideName={marriageCallContext.brideName}
            groomName={marriageCallContext.groomName}
            brideChart={result.brideChart}
            groomChart={result.groomChart}
            harmony={result.d1d9Harmony}
            language={activeProfile.language}
          />

          {/* 2. Long-Lasting Lifetime Stability + 2 / 5 / 10+ Year Evolution */}
          <section
            className={`rounded-2xl border p-5 sm:p-6 backdrop-blur-xl space-y-5 ${
              result.lifetimeCheck.isLongLasting
                ? 'border-emerald-400/35 bg-emerald-500/[0.06]'
                : 'border-rose-500/35 bg-rose-500/[0.06]'
            }`}
          >
            <div className="flex items-start gap-4">
              <div
                className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                  result.lifetimeCheck.isLongLasting
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                }`}
              >
                {result.lifetimeCheck.isLongLasting ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <ShieldX className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Long-Lasting Lifetime Stability
                </p>
                <h3
                  className={`mt-1 font-serif text-2xl font-semibold ${
                    result.lifetimeCheck.isLongLasting ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {result.lifetimeCheck.label}
                </h3>
                <p className="mt-0.5 text-sm text-[#F0D788]/90">{result.lifetimeCheck.labelTamil}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                  {result.lifetimeCheck.detail}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 border-t border-white/10 pt-4">
              {[
                {
                  stage: activeProfile.language === 'ta' ? '2 ஆண்டுகள்' : activeProfile.language === 'tanglish' ? 'Year 2 Phase' : '2-Year Outlook',
                  text: result.evolutionTimeline.year2,
                },
                {
                  stage: activeProfile.language === 'ta' ? '5 ஆண்டுகள்' : activeProfile.language === 'tanglish' ? 'Year 5 Phase' : '5-Year Outlook',
                  text: result.evolutionTimeline.year5,
                },
                {
                  stage: activeProfile.language === 'ta' ? '10+ ஆண்டுகள்' : activeProfile.language === 'tanglish' ? '10+ Years' : '10+ Year Bond',
                  text: result.evolutionTimeline.year10Plus,
                },
              ].map((step) => (
                <div
                  key={step.stage}
                  className="rounded-xl border border-white/10 bg-[#05060F]/45 p-3.5"
                >
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
                    {step.stage}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{step.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Honest Real-Life Breakdown: ALWAYS Show BOTH Positives & Negatives */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Real-Life Positives */}
            <section className="glass-panel rounded-2xl border border-emerald-400/25 p-5 sm:p-6">
              <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                {activeProfile.language === 'ta'
                  ? 'நல்லது என்ன நடக்கும்'
                  : activeProfile.language === 'tanglish'
                    ? 'Nalladhu Enna Nadakkum'
                    : 'Real-Life Positives'}
              </p>
              <h3 className="mt-1 font-serif text-2xl font-semibold text-white">
                {activeProfile.language === 'ta'
                  ? 'உறவின் பலங்கள்'
                  : activeProfile.language === 'tanglish'
                    ? 'Indha Match-oda Strengths'
                    : 'What Works Well Together'}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {result.realLifePositives.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] px-4 py-3 text-sm leading-relaxed text-emerald-50"
                  >
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Real-Life Negatives / Honest Challenges */}
            <section
              className={`glass-panel rounded-2xl border p-5 sm:p-6 ${
                isMarriageYes ? 'border-amber-400/25' : 'border-rose-400/30'
              }`}
            >
              <p
                className={`font-mono text-[11px] uppercase tracking-wider ${
                  isMarriageYes ? 'text-amber-300' : 'text-rose-300'
                }`}
              >
                {activeProfile.language === 'ta'
                  ? 'என்ன பிரச்சினை வரலாம்'
                  : activeProfile.language === 'tanglish'
                    ? 'Enna Prachinai Varalam'
                    : isMarriageYes
                      ? 'Honest Everyday Challenges'
                      : 'Serious Real-Life Risks'}
              </p>
              <h3 className="mt-1 font-serif text-2xl font-semibold text-white">
                {activeProfile.language === 'ta'
                  ? isMarriageYes
                    ? 'கவனிக்க வேண்டிய சின்ன விஷயங்கள்'
                    : 'தவிர்ப்பதற்கான முக்கிய காரணங்கள்'
                  : activeProfile.language === 'tanglish'
                    ? isMarriageYes
                      ? 'Manageable Daily Friction'
                      : 'Major Problems to Watch Out'
                    : isMarriageYes
                      ? 'Minor Friction to Handle Calmly'
                      : 'Core Breakdown Risks'}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {result.realLifeNegatives.map((item, idx) => (
                  <li
                    key={idx}
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${
                      isMarriageYes
                        ? 'border-amber-400/20 bg-amber-500/[0.06] text-amber-50'
                        : 'border-rose-400/20 bg-rose-500/[0.06] text-rose-50'
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        isMarriageYes ? 'bg-amber-400' : 'bg-rose-400'
                      }`}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* 3B. Complete A-to-Z 50-Year Master Marriage Report (10 Real-Life Pillars) */}
          <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
                  {activeProfile.language === 'ta'
                    ? 'A முதல் Z முழு திருமண அறிக்கை'
                    : 'Complete A-to-Z 50-Year Master Marriage Report'}
                </p>
                <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
                  {activeProfile.language === 'ta'
                    ? '10 முக்கிய வாழ்க்கைப் பிரிவுகள் (நேர்மறை & எதிர்மறை)'
                    : 'All 10 Real-Life Pillars · Honest Positives & Challenges'}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {activeProfile.language === 'ta'
                    ? 'எளிய நிஜ வாழ்க்கை மொழியில் தனிப்பட்ட, தொழில், தாம்பத்திய, பணம், ஆயுள், குழந்தை மற்றும் குடும்பப் பலன்கள்.'
                    : 'Plain everyday guidance across personal, career, intimacy, finance, longevity, parenthood, family, trust, crisis survival & timing.'}
                </p>
              </div>
              <div className="shrink-0 rounded-xl border border-[#E5C158]/30 bg-[#E5C158]/10 px-3.5 py-2 text-right">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#F0D788]/80">
                  {activeProfile.language === 'ta' ? 'சிறந்த திருமண காலம்' : 'Best Timing'}
                </p>
                <p className="text-xs font-semibold text-[#F9E8B0]">{result.d1d9Harmony.weddingWindow}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {result.aToZReport.map((pillar) => {
                const tone =
                  pillar.rating === 'Strong'
                    ? {
                        border: 'border-emerald-400/25',
                        badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
                        bar: 'bg-emerald-400',
                      }
                    : pillar.rating === 'Balanced'
                      ? {
                          border: 'border-[#E5C158]/25',
                          badge: 'bg-[#E5C158]/15 text-[#F0D788] border-[#E5C158]/30',
                          bar: 'bg-[#E5C158]',
                        }
                      : {
                          border: 'border-rose-400/30',
                          badge: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
                          bar: 'bg-rose-400',
                        };

                return (
                  <article
                    key={pillar.id}
                    className={`rounded-2xl border ${tone.border} bg-[#060917]/65 p-4 sm:p-5 space-y-3`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#E5C158]/80">
                          {String(pillar.number).padStart(2, '0')} · {pillar.subtitle}
                        </p>
                        <h4 className="mt-0.5 font-serif text-lg sm:text-xl font-semibold text-white leading-snug">
                          {pillar.title}
                        </h4>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${tone.badge}`}
                      >
                        {pillar.score}%
                      </span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
                        style={{ width: `${pillar.score}%` }}
                      />
                    </div>

                    <div className="space-y-2 text-xs leading-relaxed">
                      <div className="rounded-xl border border-emerald-400/15 bg-emerald-500/[0.05] px-3 py-2 text-emerald-50">
                        <span className="font-semibold text-emerald-300">
                          {activeProfile.language === 'ta' ? 'நல்லது: ' : 'Positive: '}
                        </span>
                        {pillar.positive}
                      </div>
                      <div className="rounded-xl border border-amber-400/15 bg-amber-500/[0.05] px-3 py-2 text-amber-50">
                        <span className="font-semibold text-amber-300">
                          {activeProfile.language === 'ta' ? 'கவனிக்க: ' : 'Watch Out: '}
                        </span>
                        {pillar.negative}
                      </div>
                    </div>

                    <p className="border-t border-white/[0.06] pt-2 text-[11px] font-medium text-[#F0D788]/90">
                      {pillar.insight}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          {/* 4. Clear Final Takeaway + AI Voice Verdict Narrator + Live Call Handoff */}
          <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
                Clear Final Takeaway
              </p>
              <p
                className={`mt-2 text-lg font-medium leading-relaxed ${
                  isMarriageYes ? 'text-emerald-200' : 'text-rose-200'
                }`}
              >
                {result.finalTakeaway}
              </p>
            </div>

            <MarriageVoiceNarrator
              language={activeProfile.language}
              context={marriageCallContext}
              onAskOnLiveCall={() => onOpenMarriageCall?.(marriageCallContext)}
            />

            {narrative && (
              <div className="prose prose-invert prose-sm max-w-none border-t border-white/10 pt-5 text-slate-200">
                <ReactMarkdown>{narrative}</ReactMarkdown>
              </div>
            )}
          </section>
        </motion.div>
      )}
    </motion.div>
  );
}
