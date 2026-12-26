import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Compass,
  HeartHandshake,
  ShieldCheck,
  Sunrise,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { BirthProfile, JathagamChart } from '../types/astro';
import {
  buildPlainLifeTimeline,
  PhaseMood,
  PlainLifePhaseCard,
} from '../lib/plainLifeTimeline';
import { buildAllRealLifeModules } from '../lib/realLifeModules';
import { getPublicSingleRemedy } from '../lib/singleRemedy';

interface DasaGocharaViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

const MOOD_STYLES: Record<
  PhaseMood,
  { border: string; badge: string }
> = {
  golden: {
    border: 'border-emerald-400/35 bg-emerald-500/[0.05]',
    badge: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  },
  steady: {
    border: 'border-sky-400/30 bg-sky-500/[0.04]',
    badge: 'border-sky-400/35 bg-sky-500/15 text-sky-200',
  },
  caution: {
    border: 'border-amber-400/35 bg-amber-500/[0.05]',
    badge: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
};

function PhaseCard({
  card,
  lang,
}: {
  card: PlainLifePhaseCard;
  lang: BirthProfile['language'];
}) {
  const tone = MOOD_STYLES[card.mood];
  const labels =
    lang === 'ta'
      ? {
          wins: 'நல்ல விஷயங்கள் (எதிர்பார்க்கக்கூடியவை)',
          cautions: 'கவனமாக இருக்க வேண்டியவை',
          turning: 'மாற்றம் தொடங்கும் நேரம்',
          actions: 'இப்போது செய்ய வேண்டியவை',
        }
      : lang === 'tanglish'
        ? {
            wins: 'What Good Will Happen (Real-Life Wins)',
            cautions: 'What To Watch Out For',
            turning: 'Turning Point Timing',
            actions: 'What To Do Right Now',
          }
        : {
            wins: 'What Good Will Happen',
            cautions: 'What To Watch Out For',
            turning: 'Turning Point',
            actions: 'What To Do Right Now',
          };

  return (
    <article
      className={`glass-panel rounded-2xl border p-5 sm:p-6 backdrop-blur-xl ${tone.border}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
            {card.sectionLabel}
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
            {card.headline}
          </h2>
          <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-300">
            <CalendarClock className="h-3.5 w-3.5 text-[#E5C158]/80" />
            <span>{card.dateRange}</span>
          </p>
        </div>
        <span
          className={`shrink-0 rounded-lg border px-3 py-1 text-[11px] font-semibold ${tone.badge}`}
        >
          {card.moodLabel}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-slate-200">{card.overview}</p>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.04] p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{labels.wins}</span>
          </p>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-100">
            {card.wins.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.04] p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>{labels.cautions}</span>
          </p>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-200">
            {card.cautions.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F0D788]">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>{labels.turning}</span>
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{card.turningPoint}</p>
        </div>

        <div className="md:col-span-7">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
            <Compass className="h-3.5 w-3.5" />
            <span>{labels.actions}</span>
          </p>
          <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-200">
            {card.actionsNow.map((act, i) => (
              <li key={i}>• {act}</li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

export function DasaGocharaView({ profile, chart }: DasaGocharaViewProps) {
  const lang = profile.language;
  const timeline = useMemo(() => buildPlainLifeTimeline(chart, lang), [chart, lang]);
  const { cautionPlaybook } = useMemo(
    () => buildAllRealLifeModules(chart, lang),
    [chart, lang]
  );
  const singleRemedy = useMemo(() => getPublicSingleRemedy(chart, lang), [chart, lang]);

  const showPrecautionPlaybook =
    cautionPlaybook.isActiveNow ||
    cautionPlaybook.hasElevatedRisk ||
    timeline.hasCautionActive;

  const headerCopy =
    lang === 'ta'
      ? {
          eyebrow: 'எளிய வாழ்க்கை நேர வழிகாட்டி',
          title: 'இப்போதைய வாழ்க்கை கட்டம் & மாறும் நேரம்',
          subtitle:
            'உங்கள் வாழ்க்கையில் இப்போது என்ன நடக்கிறது, இந்த ஆண்டு & மாத மாற்றம் என்ன, கவனமான நேரங்களில் எவ்வாறு பாதுகாப்பாக இருப்பது என்பதை எளிய தமிழில் காணுங்கள்.',
          remedyTitle: `தினசரி பிரம்ம முகூர்த்த வழிபாடு · ${singleRemedy.timeWindow}`,
        }
      : lang === 'tanglish'
        ? {
            eyebrow: 'Simple Real-Life Timing Guide',
            title: 'Current Life Chapter & Shifting Wave',
            subtitle:
              'Confusing jargon illaama — ippo life-la enna nadakkudhu, indha year & month wave epdi irukku, sensitive time-la epdi safe-a irukkaradhu nu clear-a paakkalaam.',
            remedyTitle: `Daily Brahma Muhurtham Prayer · ${singleRemedy.timeWindow}`,
          }
        : {
            eyebrow: 'Simple Real-Life Timing Guide',
            title: 'Current Life Chapter & Shifting Wave',
            subtitle:
              'Clear, everyday guidance on what is happening right now, this year & month’s shifting wave, and how to stay protected during sensitive windows.',
            remedyTitle: `Daily Brahma Muhurtham Prayer · ${singleRemedy.timeWindow}`,
          };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Header */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#E5C158]">
          {headerCopy.eyebrow}
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-white">
          {headerCopy.title}
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-slate-300">{headerCopy.subtitle}</p>
      </section>

      {/* 1. Current Major Life Chapter */}
      <PhaseCard card={timeline.currentChapter} lang={lang} />

      {/* 2. Current Year & Month Shifting Wave */}
      <PhaseCard card={timeline.currentWave} lang={lang} />

      {/* 3. Bad Time Precaution Playbook (when a sensitive period is active or approaching) */}
      {showPrecautionPlaybook && (
        <section className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/[0.07] via-[#0B1024]/90 to-[#070B1A]/90 p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                {cautionPlaybook.isActiveNow
                  ? lang === 'ta'
                    ? 'தற்போது நடைமுறையில் உள்ள பாதுகாப்பு வழிகாட்டி'
                    : 'Bad Time Precaution Playbook · Active Now'
                  : lang === 'ta'
                    ? 'வரவிருக்கும் கவனக் கால பாதுகாப்பு வழிகாட்டி'
                    : 'Bad Time Precaution Playbook · Upcoming Window'}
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
      )}

      {/* Single Personalized Daily Remedy (Strictly Brahma Muhurtham 3:00 AM – 5:00 AM) */}
      <section className="rounded-2xl border border-[#E5C158]/35 bg-gradient-to-br from-[#E5C158]/[0.09] via-[#0B1024]/90 to-[#070B1A]/90 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/35 bg-[#E5C158]/15 text-[#F0D788]">
            <Sunrise className="h-5 w-5" />
          </div>
          <div>
            <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
              {headerCopy.remedyTitle}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-white">
              {singleRemedy.deity}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">
              {singleRemedy.message}
            </p>
          </div>
        </div>
      </section>
    </motion.div>
  );
}
