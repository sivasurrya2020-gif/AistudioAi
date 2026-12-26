import { useMemo } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Layers,
  MapPin,
  Rocket,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { BirthProfile, JathagamChart } from '../types/astro';
import { buildAllRealLifeModules } from '../lib/realLifeModules';

interface RealLifeModulesPanelProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

export function RealLifeModulesPanel({ profile, chart }: RealLifeModulesPanelProps) {
  const lang = profile.language;
  const { careerDna, cautionPlaybook, growthRoadmap } = useMemo(
    () => buildAllRealLifeModules(chart, lang),
    [chart, lang]
  );

  const VerdictIcon =
    careerDna.verdictKey === 'business'
      ? Rocket
      : careerDna.verdictKey === 'job'
        ? Building2
        : Layers;

  return (
    <div className="space-y-8">
      {/* 1. CAREER DNA: JOB VS BUSINESS VS HYBRID */}
      <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
              {lang === 'ta'
                ? 'தொழில் வழிகாட்டி · வேலை vs சுய தொழில்'
                : 'Career DNA · Job vs. Business Blueprint'}
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
              {careerDna.verdictLabel}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">
              {careerDna.verdictSummary}
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/35 bg-[#E5C158]/12 text-[#F0D788]">
            <VerdictIcon className="h-6 w-6" />
          </div>
        </div>

        {/* Fit Bars (Job vs Business) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-white">
                {lang === 'ta' ? 'வேலைப் பாதை பொருத்தம்' : 'Job / Career Fit'}
              </span>
              <span className="font-mono font-semibold text-sky-300">{careerDna.jobFitPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-sky-400"
                style={{ width: `${careerDna.jobFitPct}%` }}
              />
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-white">
                {lang === 'ta' ? 'சுய தொழில் பொருத்தம்' : 'Business / Ownership Fit'}
              </span>
              <span className="font-mono font-semibold text-[#E5C158]">{careerDna.businessFitPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-[#E5C158]"
                style={{ width: `${careerDna.businessFitPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Best-Fit Industries vs Avoid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.04] p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{lang === 'ta' ? 'மிகவும் பொருத்தமான துறைகள்' : 'Top Best-Fit Fields / Industries'}</span>
            </p>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-100">
              {careerDna.bestFields.map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.04] p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>{lang === 'ta' ? 'தவிர்க்க வேண்டிய துறைகள்' : 'Fields With Lower Natural Fit'}</span>
            </p>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-200">
              {careerDna.fieldsToAvoid.map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Exact Timing: When to Start / Switch / Hold */}
        <div className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-5 md:grid-cols-3">
          <div className="rounded-xl border border-emerald-400/20 bg-white/[0.02] p-4">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
              <CalendarClock className="h-3.5 w-3.5" />
              <span>{lang === 'ta' ? 'தொழில் தொடங்க / பெரிய தாவல்' : 'Best Time to Launch / Leap'}</span>
            </p>
            <p className="mt-1.5 font-mono text-xs text-white">{careerDna.timing.bestLeapWindow}</p>
          </div>
          <div className="rounded-xl border border-sky-400/20 bg-white/[0.02] p-4">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>{lang === 'ta' ? 'வேலை மாற்றம் / பதவி உயர்வு' : 'Best Time to Switch / Grow'}</span>
            </p>
            <p className="mt-1.5 font-mono text-xs text-white">{careerDna.timing.bestSwitchWindow}</p>
          </div>
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.04] p-4">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
              <Briefcase className="h-3.5 w-3.5" />
              <span>{lang === 'ta' ? 'கவனக் காலம் (அவசரம் வேண்டாம்)' : 'Caution Window (Hold Risks)'}</span>
            </p>
            <p className="mt-1.5 font-mono text-xs text-slate-100">{careerDna.timing.cautionWindow}</p>
          </div>
        </div>
      </section>

      {/* 2. CAUTION PERIOD SURVIVAL GUIDE */}
      <section className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/[0.07] via-[#0B1024]/90 to-[#070B1A]/90 p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
              {cautionPlaybook.isActiveNow
                ? lang === 'ta'
                  ? 'தற்போது நடைமுறையில் உள்ளது'
                  : 'Active Protection Checklist'
                : lang === 'ta'
                  ? 'முன்னெச்சரிக்கை வழிகாட்டி'
                  : 'Upcoming Protection Checklist'}
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
              {cautionPlaybook.headline}
            </h2>
            <p className="mt-1 font-mono text-xs text-[#F0D788]">{cautionPlaybook.dateRange}</p>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">
              {cautionPlaybook.summary}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
        </div>

        <p className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs text-emerald-200">
          <strong>{lang === 'ta' ? 'நிம்மதி தொடங்கும் நேரம்: ' : 'When Relief Begins: '}</strong>
          {cautionPlaybook.reliefDate}
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            {
              icon: Wallet,
              title: lang === 'ta' ? 'பணப் பாதுகாப்பு விதிகள்' : 'Money Rules',
              items: cautionPlaybook.moneyRules,
              tone: 'text-emerald-300',
            },
            {
              icon: Briefcase,
              title: lang === 'ta' ? 'வேலை / தொழில் விதிகள்' : 'Career & Business Rules',
              items: cautionPlaybook.careerRules,
              tone: 'text-sky-300',
            },
            {
              icon: HeartHandshake,
              title: lang === 'ta' ? 'உறவுகள் & மன அமைதி' : 'Relationship & Peace Rules',
              items: cautionPlaybook.relationshipRules,
              tone: 'text-pink-300',
            },
            {
              icon: Compass,
              title: lang === 'ta' ? 'ஆரோக்கியம் & தினசரி பழக்கம்' : 'Health & Routine Rules',
              items: cautionPlaybook.healthRules,
              tone: 'text-[#F0D788]',
            },
          ].map((block) => {
            const Icon = block.icon;
            return (
              <div key={block.title} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className={`flex items-center gap-1.5 text-xs font-semibold ${block.tone}`}>
                  <Icon className="h-3.5 w-3.5" />
                  <span>{block.title}</span>
                </p>
                <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-200">
                  {block.items.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. NEXT-LEVEL LIFE GROWTH ROADMAP */}
      <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
              {lang === 'ta'
                ? 'வாழ்க்கையை அடுத்த கட்டத்திற்கு கொண்டு செல்ல'
                : 'Next-Level Life Growth Roadmap'}
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
              {growthRoadmap.superpowerTitle}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">
              {growthRoadmap.superpowerDetail}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/35 bg-[#E5C158]/15 text-[#F0D788]">
            <Sparkles className="h-5 w-5" />
          </div>
        </div>

        <p className="flex items-start gap-2 rounded-xl border border-sky-400/20 bg-sky-500/[0.05] px-4 py-3 text-xs leading-relaxed text-sky-100">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
          <span>{growthRoadmap.locationAdvice}</span>
        </p>

        {/* Secretly Holding You Back */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {growthRoadmap.blindSpots.map((b, i) => (
            <div key={i} className="rounded-xl border border-rose-400/20 bg-rose-500/[0.04] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-300">
                {lang === 'ta' ? 'கவனிக்க வேண்டிய பழக்கம்' : 'What May Hold You Back'}
              </p>
              <p className="mt-1 text-sm font-semibold text-white">{b.trap}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                <span className="font-semibold text-emerald-300">
                  {lang === 'ta' ? 'தீர்வு: ' : 'How to fix: '}
                </span>
                {b.fix}
              </p>
            </div>
          ))}
        </div>

        {/* 1-3 Year Concrete Action Plan */}
        <div className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-5 md:grid-cols-3">
          {growthRoadmap.actionPlan.map((step) => (
            <div key={step.phase} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <p className="font-mono text-[11px] text-[#E5C158]">{step.phase}</p>
              <h3 className="mt-1 text-sm font-semibold text-white">{step.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{step.move}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
