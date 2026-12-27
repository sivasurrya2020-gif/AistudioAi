import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarClock, CheckCircle2, Compass, Loader2, ShieldAlert, Sunrise } from 'lucide-react';
import { BirthProfile, JathagamChart } from '../types/astro';
import { buildChartSummaryForAI } from '../lib/vedicEngine';
import {
  acquireScopedAbort,
  cancelScopedRequest,
  ClientObjectionSolution,
  isQuotaCooldownError,
  solveClientObjection,
} from '../services/geminiService';
import { QuotaErrorBanner } from './QuotaErrorBanner';

interface ObjectionSolverPanelProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

const QUICK_OBJECTIONS = {
  en: [
    'No capital to start my business right now',
    'Parents disagree with my career or marriage choice',
    '3 years failing despite hard work — why believe now?',
    'Heavy debt or salary stuck — how do I actually escape?',
    'Scared of quitting a toxic job with responsibilities',
  ],
  ta: [
    'இப்போது தொழில் தொடங்க முதலீடு (பணம்) இல்லை',
    'என் வேலை / திருமண முடிவுக்கு பெற்றோர் ஒப்புக்கொள்ளவில்லை',
    '3 ஆண்டுகளாக முயற்சித்தும் தோல்வி — இனி எப்படி நம்புவது?',
    'கடன் அழுத்தம் & சம்பளம் தேக்கம் — உண்மையான வழி என்ன?',
    'குடும்பப் பொறுப்புகளால் தவறான வேலையை விடப் பயமாக உள்ளது',
  ],
  tanglish: [
    'Business start panna ippo capital illa',
    'Parents en career or marriage choice-ku agree pannala',
    '3 years try panni fail aagitten — ippo epdi namburadhu?',
    'Debt stress & salary stuck — real escape plan enna?',
    'Family responsibilities naala job quit panna bayama irukku',
  ],
};

export function ObjectionSolverPanel({ profile, chart }: ObjectionSolverPanelProps) {
  const [objectionText, setObjectionText] = useState('');
  const [loading, setLoading] = useState(false);
  const [solution, setSolution] = useState<ClientObjectionSolution | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isQuotaError, setIsQuotaError] = useState(false);

  useEffect(() => {
    return () => cancelScopedRequest('objection-solver');
  }, []);

  const handleSolve = async (textOverride?: string) => {
    const query = (textOverride ?? objectionText).trim();
    if (!query) return;
    if (textOverride) setObjectionText(textOverride);

    const controller = acquireScopedAbort('objection-solver');
    setLoading(true);
    setError(null);
    setIsQuotaError(false);

    try {
      const chartSummary = buildChartSummaryForAI(chart, profile.dob, profile.language);
      const result = await solveClientObjection({
        objection: query,
        profile: {
          name: profile.name,
          gender: profile.gender,
          dob: profile.dob,
          tob: profile.timeUnknown ? 'Unknown' : profile.tob,
          placeName: profile.placeName,
        },
        chartSummary,
        language: profile.language,
        signal: controller.signal,
      });
      setSolution(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setIsQuotaError(isQuotaCooldownError(err));
      setError(err instanceof Error ? err.message : 'Could not analyze this problem right now.');
    } finally {
      setLoading(false);
    }
  };

  const chips = QUICK_OBJECTIONS[profile.language] || QUICK_OBJECTIONS.en;

  return (
    <section className="glass-panel rounded-2xl border border-[#E5C158]/25 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
            {profile.language === 'ta'
              ? 'நேரடி நடைமுறைத் தீர்வு · பொய் ஆறுதல் இல்லை'
              : 'Honest Action Engine · Zero Fake Positivity'}
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
            {profile.language === 'ta'
              ? 'என் உண்மையான பிரச்சினைக்குத் தீர்வு'
              : 'Solve My Real Problem / Objection'}
          </h2>
          <p className="mt-1 max-w-2xl text-xs sm:text-sm text-slate-400">
            {profile.language === 'ta'
              ? 'பணத் தட்டுப்பாடு, குடும்ப எதிர்ப்பு, கடன், அல்லது தொடர் தோல்வி — எதை வேண்டுமானாலும் நேர்மையாகக் கேளுங்கள். சரியான காரணம், தேதி & 3 நடைமுறைப் படிகள் கிடைக்கும்.'
              : 'Share a real constraint (no capital, family pushback, debt, repeated failure, skepticism). Get an honest timing vs. strategy diagnosis, exact Month/Year dates, and concrete moves.'}
          </p>
        </div>
      </div>

      {/* Quick-Tap Objection Chips */}
      <div className="flex flex-wrap gap-2">
        {chips.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={loading}
            onClick={() => void handleSolve(chip)}
            className="rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2 text-left text-xs text-slate-200 transition hover:border-[#E5C158]/45 hover:bg-[#E5C158]/10 hover:text-[#F9E8B0] disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSolve();
        }}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <input
          type="text"
          value={objectionText}
          onChange={(e) => setObjectionText(e.target.value)}
          placeholder={
            profile.language === 'ta'
              ? 'உங்கள் உண்மையான தடையை அல்லது சந்தேகத்தை இங்கே எழுதுங்கள்...'
              : 'Describe your exact obstacle, doubt, or stuck situation...'
          }
          className="min-h-[46px] flex-1 rounded-xl border border-white/12 bg-[#060916]/90 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-[#E5C158]/60"
        />
        <button
          type="submit"
          disabled={loading || !objectionText.trim()}
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#05060F] transition hover:brightness-110 disabled:opacity-55 whitespace-nowrap"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Diagnosing...</span>
            </>
          ) : (
            <>
              <span>Get Honest Plan</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {error && (
        <QuotaErrorBanner
          error={error}
          language={profile.language}
          isQuotaError={isQuotaError}
          retryDisabled={loading}
          onRetry={() => void handleSolve()}
        />
      )}

      {solution && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#050814]/75 p-4 sm:p-5"
        >
          {/* Step 1: Honest Validation */}
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-amber-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>1. Honest Reality Check</span>
            </p>
            <p className="text-sm leading-relaxed text-slate-100">{solution.honestValidation}</p>
          </div>

          {/* Step 2: Root Cause Diagnosis (Timing vs Strategy) */}
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
                <Compass className="h-3.5 w-3.5" />
                <span>2. Root Cause: {solution.rootCauseType}</span>
              </p>
              <span className="font-mono text-[11px] text-emerald-300">{solution.exactWindow}</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-200">
              {solution.rootCauseExplanation}
            </p>
          </div>

          {/* Step 3: Concrete Action Steps + Wait/Start/Execute Dates */}
          <div className="space-y-2.5">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>3. Concrete Moves You Can Do Now</span>
            </p>
            <ul className="space-y-2">
              {solution.actionSteps.map((step, i) => (
                <li
                  key={i}
                  className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] px-3.5 py-2.5 text-xs sm:text-sm text-emerald-50"
                >
                  <strong className="mr-2 font-mono text-emerald-300">0{i + 1}.</strong>
                  {step}
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                <p className="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-amber-300">
                  <CalendarClock className="h-3 w-3" /> Wait / Hold
                </p>
                <p className="mt-1 text-xs text-slate-200">{solution.startWaitExecute.waitUntil}</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                <p className="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-sky-300">
                  <CalendarClock className="h-3 w-3" /> Prepare / Start
                </p>
                <p className="mt-1 text-xs text-slate-200">{solution.startWaitExecute.startNow}</p>
              </div>
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3">
                <p className="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-emerald-300">
                  <CalendarClock className="h-3 w-3" /> Execute Boldly
                </p>
                <p className="mt-1 text-xs text-emerald-100">{solution.startWaitExecute.executeWindow}</p>
              </div>
            </div>
          </div>

          {solution.prayerNote && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#E5C158]/25 bg-[#E5C158]/[0.07] px-3.5 py-2.5 text-xs text-amber-100">
              <Sunrise className="mt-0.5 h-4 w-4 shrink-0 text-[#E5C158]" />
              <p>{solution.prayerNote}</p>
            </div>
          )}
        </motion.div>
      )}
    </section>
  );
}
