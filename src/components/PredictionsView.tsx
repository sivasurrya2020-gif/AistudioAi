import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, BookOpen, CheckCircle2, Loader2, RefreshCw, Sparkles, Sunrise } from 'lucide-react';
import { BirthProfile, JathagamChart, MultiDimensionalReport } from '../types/astro';
import { buildChartSummaryForAI } from '../lib/vedicEngine';
import { getPublicSingleRemedy } from '../lib/singleRemedy';
import { RealLifeModulesPanel } from './RealLifeModulesPanel';
import { PersonalLifeBiographyPanel } from './PersonalLifeBiographyPanel';
import { ObjectionSolverPanel } from './ObjectionSolverPanel';
import {
  acquireScopedAbort,
  buildAstroCacheKey,
  buildProfileHash,
  cancelScopedRequest,
  fetchPredictionsReport,
  isQuotaCooldownError,
  readPersistentCache,
  streamPredictionsSections,
} from '../services/geminiService';
import { QuotaErrorBanner } from './QuotaErrorBanner';

const STREAM_SECTION_META: Array<{ key: string; title: string; taTitle: string }> = [
  { key: 'CAREER', title: 'Career & Business', taTitle: 'தொழில் & வியாபாரம்' },
  { key: 'FINANCE', title: 'Finance & Wealth', taTitle: 'செல்வம் & பொருளாதாரம்' },
  { key: 'MARRIAGE', title: 'Love & Marriage', taTitle: 'காதல் & திருமணம்' },
  { key: 'HEALTH', title: 'Health & Energy', taTitle: 'ஆரோக்கியம் & ஆயுள்' },
  { key: 'EDUCATION', title: 'Education & Skills', taTitle: 'கல்வி & ஞானம்' },
  { key: 'PROPERTY', title: 'Property & Vehicles', taTitle: 'சொத்து & வாகனம்' },
  { key: 'TRAVEL', title: 'Travel & Relocation', taTitle: 'பயணம் & இடமாற்றம்' },
  { key: 'FAMILY', title: 'Family & Children', taTitle: 'குடும்பம் & சந்ததி' },
  { key: 'SPIRITUALITY', title: 'Inner Peace', taTitle: 'ஆன்மீக அமைதி' },
];

interface PredictionsViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
  adminDebugUnlocked?: boolean;
}

export function PredictionsView({ profile, chart, adminDebugUnlocked = false }: PredictionsViewProps) {
  const [viewMode, setViewMode] = useState<'biography' | 'forecast'>('biography');
  const cacheKey = buildAstroCacheKey(buildProfileHash(profile), profile.language, 'predictions');
  const [report, setReport] = useState<MultiDimensionalReport | null>(() =>
    readPersistentCache<MultiDimensionalReport>(cacheKey)
  );
  const [streamSections, setStreamSections] = useState<Record<string, string>>(() =>
    readPersistentCache<Record<string, string>>(`${cacheKey}_sections`) || {}
  );
  const [activeStreamKey, setActiveStreamKey] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isQuotaError, setIsQuotaError] = useState(false);
  const [selectedPillarId, setSelectedPillarId] = useState<string>('all');

  useEffect(() => {
    cancelScopedRequest('predictions-report');
    setReport(readPersistentCache<MultiDimensionalReport>(cacheKey));
    setStreamSections(readPersistentCache<Record<string, string>>(`${cacheKey}_sections`) || {});
    setActiveStreamKey('');
    setError(null);
    setIsQuotaError(false);
  }, [cacheKey]);

  useEffect(() => {
    return () => cancelScopedRequest('predictions-report');
  }, []);

  const generateReport = async (forceRefresh = false) => {
    const controller = acquireScopedAbort('predictions-report');
    setLoading(true);
    setError(null);
    setIsQuotaError(false);
    if (forceRefresh) {
      setStreamSections({});
      setReport(null);
    }
    try {
      const chartSummary = buildChartSummaryForAI(chart, profile.dob, profile.language);
      // Fast progressive section-delimiter stream (first words in <1s!)
      const finalSections = await streamPredictionsSections({
        cacheKey,
        profile: {
          name: profile.name,
          gender: profile.gender,
          dob: profile.dob,
          tob: profile.timeUnknown ? 'Unknown (Prashna fallback)' : profile.tob,
          placeName: profile.placeName,
        },
        chartSummary,
        language: profile.language,
        onUpdate: ({ activeSection, sections }) => {
          setActiveStreamKey(activeSection);
          setStreamSections({ ...sections });
        },
        signal: controller.signal,
      });
      setActiveStreamKey('');
      // Fallback to structured JSON only if section stream returned nothing
      if (Object.keys(finalSections).length === 0) {
        const nextReport = await fetchPredictionsReport({
          cacheKey,
          forceRefresh,
          profile: {
            name: profile.name,
            gender: profile.gender,
            dob: profile.dob,
            tob: profile.timeUnknown ? 'Unknown (Prashna fallback)' : profile.tob,
            placeName: profile.placeName,
          },
          chartSummary,
          language: profile.language,
          signal: controller.signal,
        });
        setReport(nextReport);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setIsQuotaError(isQuotaCooldownError(err));
      setError(err instanceof Error ? err.message : 'Failed to generate predictions.');
    } finally {
      setActiveStreamKey('');
      setLoading(false);
    }
  };

  const visiblePillars =
    report?.pillars.filter((p) => selectedPillarId === 'all' || p.id === selectedPillarId) || [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-8"
    >
      {/* Clean Mode Switcher: Personal Life Biography vs 9-Pillar Forecast */}
      <div className="inline-flex w-full flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#080C1D]/85 p-1.5 sm:w-auto">
        <button
          type="button"
          onClick={() => setViewMode('biography')}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition sm:flex-initial whitespace-nowrap ${
            viewMode === 'biography'
              ? 'bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] text-[#05060F] font-semibold'
              : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          <span>
            {profile.language === 'ta'
              ? 'என் வாழ்க்கைக் கதை'
              : 'My Life Story (Biography)'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('forecast')}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition sm:flex-initial whitespace-nowrap ${
            viewMode === 'forecast'
              ? 'bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] text-[#05060F] font-semibold'
              : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>
            {profile.language === 'ta'
              ? '9 துறைகள் & தொழில் வழிகாட்டி'
              : '9-Pillar Forecast & Career'}
          </span>
        </button>
      </div>

      {viewMode === 'biography' && (
        <PersonalLifeBiographyPanel
          profile={profile}
          chart={chart}
          adminDebugUnlocked={adminDebugUnlocked}
        />
      )}

      {viewMode === 'forecast' && (
      <div className="space-y-8">
      <section className="glass-panel rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
              Personal Life Forecast · {profile.language === 'ta' ? 'தமிழ்' : profile.language === 'tanglish' ? 'Tanglish' : 'English'}
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-white">
              Your Real-Life Predictions
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
              Clear, plain-language insights into what is ahead across career, money, love, family, health, and timing — powered by deep calculations behind the scenes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void generateReport(Boolean(report))}
            disabled={loading}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition disabled:opacity-60 whitespace-nowrap ${
              report
                ? 'border border-white/15 bg-white/[0.04] text-slate-200 hover:border-[#E5C158]/40 hover:text-[#F9E8B0]'
                : 'bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 py-2.5 text-[#05060F] hover:brightness-110'
            }`}
            title={report ? 'Regenerate Fresh' : 'Generate Deep Analysis'}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing Chart...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {report
                    ? profile.language === 'ta'
                      ? 'புதிதாக உருவாக்கு'
                      : 'Regenerate Fresh'
                    : 'Generate Deep Analysis'}
                </span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="mt-4">
            <QuotaErrorBanner
              error={error}
              language={profile.language}
              isQuotaError={isQuotaError}
              retryDisabled={loading}
              onRetry={() => void generateReport(true)}
            />
          </div>
        )}

        {!report && Object.keys(streamSections).length === 0 && !loading && (
          <div className="mt-6 border-t border-white/[0.08] pt-6 text-sm text-slate-300">
            Click <strong className="text-[#E5C158]">Generate Deep Analysis</strong> for a simple, honest real-life guide covering Career, Wealth, Marriage, Health, Education, Property, Travel, Family, and Peace of Mind — streaming live in under a second.
          </div>
        )}

        {loading && !report && Object.keys(streamSections).length === 0 && (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.03]"
              />
            ))}
          </div>
        )}

        {!report && Object.keys(streamSections).length > 0 && (
          <div className="mt-6 space-y-6 border-t border-white/[0.08] pt-6">
            {(streamSections.HEADLINE || streamSections.OUTLOOK) && (
              <div>
                {streamSections.HEADLINE && (
                  <h2 className="font-serif text-2xl font-semibold text-[#F0D788]">
                    {streamSections.HEADLINE}
                  </h2>
                )}
                {streamSections.OUTLOOK && (
                  <p className="mt-2 max-w-4xl whitespace-pre-line text-sm leading-relaxed text-slate-200">
                    {streamSections.OUTLOOK}
                  </p>
                )}
              </div>
            )}

            {streamSections.TIMELINES && (
              <div className="rounded-xl border border-[#E5C158]/25 bg-[#E5C158]/[0.05] p-4">
                <p className="font-mono text-[11px] font-medium text-[#E5C158]">
                  {profile.language === 'ta' ? 'முக்கிய காலக்கட்டங்கள்' : 'Active & Upcoming Timing Windows'}
                </p>
                <div className="mt-2 space-y-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-200">
                  {streamSections.TIMELINES}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {STREAM_SECTION_META.filter((m) => Boolean(streamSections[m.key])).map((m) => {
                const isStreamingThis = loading && activeStreamKey === m.key;
                return (
                  <article
                    key={m.key}
                    className={`rounded-2xl border p-4 sm:p-5 transition ${
                      isStreamingThis
                        ? 'border-[#E5C158]/45 bg-[#E5C158]/[0.06]'
                        : 'border-white/[0.08] bg-white/[0.025]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2">
                      <h3 className="font-serif text-lg sm:text-xl font-semibold text-white">
                        {profile.language === 'ta' ? m.taTitle : m.title}
                      </h3>
                      {isStreamingThis && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E5C158]" />
                      )}
                    </div>
                    <p className="mt-2.5 whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-200">
                      {streamSections[m.key]}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {report && (
          <div className="mt-6 space-y-6 border-t border-white/[0.08] pt-6">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#F0D788]">
                {report.headline}
              </h2>
              <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-200">
                {report.overallOutlook}
              </p>
            </div>

            {/* 5 Simple Real-Life Snapshots */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
              {[
                { label: '01. Mindset & Energy', text: report.fiveDimensionSummary.navagrahaStrength },
                { label: '02. Home & Stability', text: report.fiveDimensionSummary.bhavaDeepDive },
                { label: '03. Support & Friction', text: report.fiveDimensionSummary.paarvaiPalan },
                { label: '04. Current Chapter', text: report.fiveDimensionSummary.dasaBhuktiPalan },
                { label: '05. Next 12 Months', text: report.fiveDimensionSummary.gocharaPalan },
              ].map((d) => (
                <div
                  key={d.label}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5"
                >
                  <p className="font-mono text-[11px] font-medium text-[#E5C158]">{d.label}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{d.text}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Single Personalized Remedy Card (Brahma Muhurtham) */}
      {(() => {
        const single = getPublicSingleRemedy(chart, profile.language);
        return (
          <section className="rounded-2xl border border-[#E5C158]/35 bg-gradient-to-br from-[#E5C158]/[0.09] via-[#0B1024]/90 to-[#070B1A]/90 p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/35 bg-[#E5C158]/15 text-[#F0D788]">
                <Sunrise className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
                  {profile.language === 'ta'
                    ? `தினசரி அமைதியான வழிபாடு · ${single.timeWindow}`
                    : `Daily Brahma Muhurtham Prayer · ${single.timeWindow}`}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-white">
                  {single.deity}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">
                  {single.message}
                </p>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Career DNA (Job vs. Business), Caution Survival Guide, & Next-Level Growth Roadmap */}
      <RealLifeModulesPanel profile={profile} chart={chart} />

      {report && (
        <>
          {/* Timeline Highlights */}
          <section className="glass-panel rounded-2xl p-5 sm:p-6">
            <h2 className="font-serif text-2xl font-semibold text-white">
              Active & Upcoming Timing Windows
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {report.activeTimelineHighlights.map((hl, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-[#E5C158]">
                      {hl.period}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        hl.nature === 'Positive'
                          ? 'text-emerald-300'
                          : hl.nature === 'Warning'
                            ? 'text-rose-300'
                            : 'text-amber-300'
                      }`}
                    >
                      {hl.nature}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-200">{hl.summary}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Filter Strip for 9 Life Pillars */}
          <div className="cosmic-scroll flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedPillarId('all')}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                selectedPillarId === 'all'
                  ? 'bg-[#E5C158] text-[#05060F]'
                  : 'border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              All 9 Pillars
            </button>
            {report.pillars.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPillarId(p.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  selectedPillarId === p.id
                    ? 'bg-[#E5C158] text-[#05060F]'
                    : 'border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {profile.language === 'ta' ? p.tamilPillar : p.pillar}
              </button>
            ))}
          </div>

          {/* 9 Life Pillar Cards */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {visiblePillars.map((p) => (
              <article key={p.id} className="glass-panel flex flex-col rounded-2xl p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
                  <div>
                    <h3 className="font-serif text-2xl font-semibold text-white">
                      {p.pillar}
                    </h3>
                    <p className="text-xs text-[#E5C158]/85">
                      {p.tamilPillar} · {p.timeline}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-medium ${
                      p.rating === 'Strong'
                        ? 'text-emerald-300'
                        : p.rating === 'Caution'
                          ? 'text-rose-300'
                          : 'text-amber-300'
                    }`}
                  >
                    {p.rating}
                  </span>
                </div>

                {/* Positive vs Challenges */}
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Positive Outcomes (நன்மைகள்)
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-200">
                      {p.positiveOutcomes.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Challenges & Warnings (சவால்கள்)
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
                      {p.negativeChallenges.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Focus -> Why This Happens -> Practical Step */}
                <div className="mt-5 space-y-2 border-t border-white/[0.08] pt-4 text-xs">
                  <p className="text-slate-300">
                    <span className="font-semibold text-white">Key Focus:</span>{' '}
                    {p.problemCauseSolution.problem}
                  </p>
                  <p className="text-slate-300">
                    <span className="font-semibold text-[#E5C158]">Why This Phase Happens:</span>{' '}
                    {p.problemCauseSolution.rootCause}
                  </p>
                  <p className="text-slate-200">
                    <span className="font-semibold text-emerald-300">Practical Next Step:</span>{' '}
                    {p.problemCauseSolution.actionableAdvice}
                  </p>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
      </div>
      )}

      {/* Real Client Objection -> Real Solution Engine */}
      <ObjectionSolverPanel profile={profile} chart={chart} />
    </motion.div>
  );
}
