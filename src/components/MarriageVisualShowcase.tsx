import { memo, useEffect, useState } from 'react';
import { animate, AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  Baby,
  Briefcase,
  ChevronDown,
  Flame,
  Heart,
  Home,
  Infinity as InfinityIcon,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { Language, MarriagePillarItem } from '../types/astro';

const LOADER_STEPS_EN = [
  'Aligning Birth Charts...',
  'Checking Lifelong Harmony...',
  'Crafting Personal Real-Life Insights...',
];

const LOADER_STEPS_TA = [
  'ஜாதகக் கட்டங்களை ஒப்பிடுகிறோம்...',
  'ஆயுள் மற்றும் நீண்ட கால அமைதியைச் சரிபார்க்கிறோம்...',
  'தனித்துவமான நிஜ வாழ்க்கைப் பலன்களைத் தயாரிக்கிறோம்...',
];

/**
 * 60fps Dual-Orbit Cosmic Alignment Animation displayed while
 * Gemini generates the couple-specific A-to-Z Marriage Report.
 */
export function CosmicAlignmentLoader({
  brideName,
  groomName,
  language,
}: {
  brideName: string;
  groomName: string;
  language: Language;
}) {
  const steps = language === 'ta' ? LOADER_STEPS_TA : LOADER_STEPS_EN;
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % steps.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [steps.length]);

  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-amber-300/25 bg-[#060918]/85 px-6 py-7 text-center backdrop-blur-xl sm:flex-row sm:gap-7 sm:text-left">
      <div className="relative h-24 w-24 shrink-0" aria-hidden="true">
        {/* Outer subtle mandala ring */}
        <motion.svg
          viewBox="0 0 120 120"
          className="h-full w-full"
          animate={{ rotate: 360 }}
          transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
        >
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            stroke="rgba(229,193,88,0.18)"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <polygon
            points="60,16 98,60 60,104 22,60"
            fill="none"
            stroke="rgba(229,193,88,0.28)"
            strokeWidth="1"
          />
        </motion.svg>

        {/* Bride luminous orbit (rose) */}
        <motion.div
          className="absolute inset-0 flex items-center justify-center"
          animate={{ rotate: 360 }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
        >
          <svg viewBox="0 0 120 120" className="h-full w-full">
            <ellipse
              cx="60"
              cy="60"
              rx="42"
              ry="19"
              fill="none"
              stroke="rgba(249,168,212,0.72)"
              strokeWidth="1.6"
            />
            <circle cx="102" cy="60" r="3.5" fill="#F9A8D4" />
          </svg>
        </motion.div>

        {/* Groom luminous orbit (sky) */}
        <motion.div
          className="absolute inset-0 flex items-center justify-center"
          animate={{ rotate: -360 }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'linear' }}
        >
          <svg viewBox="0 0 120 120" className="h-full w-full">
            <ellipse
              cx="60"
              cy="60"
              rx="19"
              ry="42"
              fill="none"
              stroke="rgba(147,197,253,0.72)"
              strokeWidth="1.6"
            />
            <circle cx="60" cy="18" r="3.5" fill="#93C5FD" />
          </svg>
        </motion.div>

        {/* Converging golden core */}
        <motion.div
          className="absolute inset-0 m-auto h-5 w-5 rounded-full bg-[#E5C158] shadow-[0_0_24px_rgba(229,193,88,0.85)]"
          animate={{ scale: [0.85, 1.2, 0.85], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <div className="mt-4 min-w-0 sm:mt-0">
        <p className="font-serif text-lg font-semibold text-white">
          {brideName} × {groomName}
        </p>
        <div className="mt-1 h-5 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.p
              key={stepIdx}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="text-xs font-medium text-[#F0D788]"
            >
              {steps[stepIdx]}
            </motion.p>
          </AnimatePresence>
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          {language === 'ta'
            ? 'அடிப்படைக் கணக்கீடு தயார் — முழுமையான தனிப்பயன் அறிக்கை இப்போது இணைக்கப்படுகிறது.'
            : 'Exact match math is ready — weaving your personalized real-life report now.'}
        </p>
      </div>
    </div>
  );
}

/**
 * Animated 360° Luminous Score Ring with spring-counted percentage
 * and subtle floating starlight particles.
 */
export function HeroScoreRing({
  score,
  isYes,
  size = 152,
}: {
  score: number;
  isYes: boolean;
  size?: number;
}) {
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const countVal = useMotionValue(0);
  const rounded = useTransform(countVal, (v) => Math.round(v));
  const [displayNum, setDisplayNum] = useState(0);

  useEffect(() => {
    const controls = animate(countVal, clamped, {
      duration: 1.15,
      ease: [0.16, 1, 0.3, 1],
    });
    const unsub = rounded.on('change', (v) => setDisplayNum(v));
    return () => {
      controls.stop();
      unsub();
    };
  }, [clamped, countVal, rounded]);

  const dashOffset = circ - (clamped / 100) * circ;
  const ringColor = isYes ? '#10B981' : '#EF4444';
  const accentColor = isYes ? '#E5C158' : '#991B1B';
  const gradId = isYes ? 'verdict-ring-yes' : 'verdict-ring-no';

  const particles = [
    { x: -12, y: 18, d: 0 },
    { x: size + 8, y: 26, d: 0.6 },
    { x: -8, y: size - 22, d: 1.1 },
    { x: size + 10, y: size - 30, d: 1.6 },
    { x: size * 0.5, y: -8, d: 0.3 },
  ];

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      {/* Subtle floating starlight particles */}
      {particles.map((pt, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="pointer-events-none absolute h-1.5 w-1.5 rounded-full"
          style={{
            left: pt.x,
            top: pt.y,
            backgroundColor: isYes ? '#F0D788' : '#FCA5A5',
          }}
          animate={{ opacity: [0.15, 0.9, 0.15], scale: [0.7, 1.25, 0.7] }}
          transition={{ duration: 2.6 + i * 0.35, repeat: Infinity, delay: pt.d, ease: 'easeInOut' }}
        />
      ))}

      {/* Soft luminous aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-full blur-2xl"
        style={{
          background: isYes
            ? 'radial-gradient(circle, rgba(16,185,129,0.28) 0%, rgba(229,193,88,0.16) 60%, transparent 100%)'
            : 'radial-gradient(circle, rgba(239,68,68,0.32) 0%, rgba(153,27,27,0.18) 65%, transparent 100%)',
        }}
      />

      <svg width={size} height={size} className="relative -rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={ringColor} />
            <stop offset="100%" stopColor={accentColor} />
          </linearGradient>
        </defs>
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
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>

      <div className="absolute text-center">
        <div className="font-mono text-4xl font-semibold tabular-nums text-white leading-none">
          {displayNum}%
        </div>
        <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-300">
          Match Score
        </div>
      </div>
    </div>
  );
}

function getPillarIcon(id: string, num: number) {
  const k = id.toLowerCase();
  if (k.includes('personal') || num === 1) return Heart;
  if (k.includes('career') || k.includes('prof') || num === 2) return Briefcase;
  if (k.includes('intim') || k.includes('sex') || num === 3) return Flame;
  if (k.includes('finan') || k.includes('wealth') || num === 4) return Wallet;
  if (k.includes('long') || k.includes('ayul') || num === 5) return InfinityIcon;
  if (k.includes('baby') || k.includes('parent') || k.includes('child') || num === 6) return Baby;
  if (k.includes('family') || k.includes('law') || num === 7) return Home;
  if (k.includes('trust') || k.includes('peace') || num === 8) return ShieldCheck;
  if (k.includes('crisis') || k.includes('surviv') || num === 9) return Users;
  return TrendingUp;
}

function getShortLabel(pillar: MarriagePillarItem): string {
  const map: Record<number, string> = {
    1: 'Personal',
    2: 'Career',
    3: 'Intimate',
    4: 'Finance',
    5: 'Ayul Kalam',
    6: 'Baby',
    7: 'Family',
    8: 'Trust',
    9: 'Crisis',
    10: 'Evolution',
  };
  return map[pillar.number] || pillar.title.split(' ')[0];
}

function getToneClasses(rating: MarriagePillarItem['rating']) {
  if (rating === 'Strong') {
    return {
      stroke: '#34D399',
      text: 'text-emerald-300',
      border: 'border-emerald-400/25',
      bar: 'bg-emerald-400',
      iconBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    };
  }
  if (rating === 'Balanced') {
    return {
      stroke: '#E5C158',
      text: 'text-[#F0D788]',
      border: 'border-amber-300/25',
      bar: 'bg-[#E5C158]',
      iconBg: 'bg-amber-400/15 text-[#F0D788] border-amber-300/30',
    };
  }
  return {
    stroke: '#FB7185',
    text: 'text-rose-300',
    border: 'border-rose-400/30',
    bar: 'bg-rose-400',
    iconBg: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  };
}

/**
 * Compact 10-Pillar Visual Pulse Grid right beneath the charts.
 * Clicking any mini-gauge smoothly scrolls to and highlights its detailed Bento card.
 */
export function TenPillarVisualPulseGrid({
  pillars,
  onSelectPillar,
}: {
  pillars: MarriagePillarItem[];
  onSelectPillar: (id: string) => void;
}) {
  return (
    <section className="mx-auto w-full max-w-6xl space-y-3 rounded-3xl border border-white/10 bg-[#070B19]/70 p-4 backdrop-blur-xl sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <h3 className="font-serif text-lg sm:text-xl font-semibold text-white">
          10-Pillar Harmony Pulse
        </h3>
        <span className="text-[11px] text-slate-400">
          Tap any area to jump to its detailed insight
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {pillars.map((pillar, idx) => {
          const Icon = getPillarIcon(pillar.id, pillar.number);
          const tone = getToneClasses(pillar.rating);
          const r = 18;
          const circ = 2 * Math.PI * r;
          const offset = circ - (Math.max(0, Math.min(100, pillar.score)) / 100) * circ;

          return (
            <motion.button
              key={pillar.id}
              type="button"
              onClick={() => onSelectPillar(pillar.id)}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.3, delay: idx * 0.03 }}
              className={`group flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border ${tone.border} bg-[#050814]/75 p-2.5 text-center transition hover:scale-[1.03] hover:bg-white/[0.05]`}
            >
              <div className="relative flex h-11 w-11 items-center justify-center">
                <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
                  <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
                  <motion.circle
                    cx="22"
                    cy="22"
                    r={r}
                    fill="none"
                    stroke={tone.stroke}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    initial={{ strokeDashoffset: circ }}
                    whileInView={{ strokeDashoffset: offset }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.75, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>
                <Icon className={`absolute h-4 w-4 ${tone.text}`} />
              </div>
              <div className="leading-tight">
                <p className="text-[11px] font-medium text-white">{getShortLabel(pillar)}</p>
                <p className={`font-mono text-[11px] font-semibold tabular-nums ${tone.text}`}>
                  {pillar.score}%
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Luxury liquid-glass Bento card for each A-to-Z Marriage Pillar
 * with desktop spotlight glow, animated meter, positive/negative split,
 * and thumb-friendly expandable toggle on mobile.
 */
export const MarriageBentoPillarCard = memo(function MarriageBentoPillarCard({
  pillar,
  language,
  highlighted,
  index,
}: {
  pillar: MarriagePillarItem;
  language: Language;
  highlighted: boolean;
  index: number;
}) {
  const [expanded, setExpanded] = useState(true);
  const [spotPos, setSpotPos] = useState<{ x: number; y: number } | null>(null);
  const Icon = getPillarIcon(pillar.id, pillar.number);
  const tone = getToneClasses(pillar.rating);
  const isTa = language === 'ta';

  return (
    <motion.article
      id={`pillar-${pillar.id}`}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.4, delay: (index % 2) * 0.06, ease: [0.16, 1, 0.3, 1] }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpotPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseLeave={() => setSpotPos(null)}
      className={`relative overflow-hidden rounded-2xl border bg-[#060917]/80 p-4 backdrop-blur-xl transition sm:p-5 ${
        highlighted
          ? 'border-[#E5C158] shadow-[0_0_32px_rgba(229,193,88,0.28)]'
          : `${tone.border} hover:border-amber-300/45`
      }`}
    >
      {/* Desktop subtle mouse-tracking spotlight */}
      {spotPos && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden md:block"
          style={{
            background: `radial-gradient(280px circle at ${spotPos.x}px ${spotPos.y}px, rgba(229,193,88,0.12), transparent 65%)`,
          }}
        />
      )}

      <div className="relative space-y-3">
        {/* Card Header (clickable to toggle on mobile) */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex w-full items-start justify-between gap-3 text-left md:cursor-default"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${tone.iconBg}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-400">
                {String(pillar.number).padStart(2, '0')} · {pillar.subtitle}
              </p>
              <h4 className="mt-0.5 font-serif text-lg font-semibold leading-snug text-white sm:text-xl">
                {pillar.title}
              </h4>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className={`font-mono text-base font-semibold tabular-nums ${tone.text}`}>
              {pillar.score}%
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform md:hidden ${
                expanded ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {/* Animated Strength Meter Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <motion.div
            className={`h-full rounded-full ${tone.bar}`}
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: Math.max(0.05, Math.min(1, pillar.score / 100)) }}
            viewport={{ once: true, amount: 0.15 }}
            style={{ transformOrigin: 'left' }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>

        {/* Distinct Positive & Honest Reality Callout Split */}
        <div className={`${expanded ? 'block' : 'hidden'} md:block space-y-2.5 pt-0.5`}>
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-emerald-50">
            <span className="font-semibold text-emerald-300">
              {isTa ? 'நேர்மறை பலன்: ' : 'Positive Highlight: '}
            </span>
            {pillar.positive}
          </div>

          <div className="rounded-xl border border-rose-400/20 bg-rose-500/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-rose-50">
            <span className="font-semibold text-amber-300">
              {isTa ? 'கவனிக்க வேண்டிய உண்மை: ' : 'Honest Challenge: '}
            </span>
            {pillar.negative}
          </div>

          <p className="border-t border-white/[0.06] pt-2 text-[11px] font-medium text-[#F0D788]/90">
            {pillar.insight}
          </p>
        </div>
      </div>
    </motion.article>
  );
});

/**
 * Animated Marriage Journey Milestone Track for Pillar #10
 * (Horizontal stepping-stone timeline on Laptop, vertical on Phone).
 */
export function MarriageEvolutionTimeline({
  evolution,
  weddingWindow,
  language,
  highlighted,
}: {
  evolution: { year2: string; year5: string; year10Plus: string };
  weddingWindow: string;
  language: Language;
  highlighted: boolean;
}) {
  const isTa = language === 'ta';
  const nodes = [
    {
      step: '01',
      title: isTa ? 'ஆண்டு 1–3 · அடித்தளம்' : 'Year 1–3 · Foundation',
      text: evolution.year2,
      color: 'from-[#F9A8D4] to-[#E5C158]',
    },
    {
      step: '02',
      title: isTa ? 'ஆண்டு 4–10 · வளர்ச்சி' : 'Year 4–10 · Growth & Peak',
      text: evolution.year5,
      color: 'from-[#E5C158] to-[#34D399]',
    },
    {
      step: '03',
      title: isTa ? 'ஆயுள் காலம் · நிலைத்தன்மை' : 'Lifelong Phase · Stability',
      text: evolution.year10Plus,
      color: 'from-[#34D399] to-[#93C5FD]',
    },
  ];

  return (
    <motion.section
      id="pillar-evolution"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className={`rounded-3xl border bg-[#060917]/80 p-5 backdrop-blur-xl sm:p-6 space-y-5 ${
        highlighted
          ? 'border-[#E5C158] shadow-[0_0_32px_rgba(229,193,88,0.28)]'
          : 'border-amber-300/25'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#E5C158]">
            10 · {isTa ? 'ஆண்டுதோறும் திருமணப் பயணம்' : 'Year-by-Year Marriage Journey'}
          </p>
          <h3 className="mt-0.5 font-serif text-xl sm:text-2xl font-semibold text-white">
            {isTa ? 'வாழ்க்கை மைல்கற்கள் & முன்னேற்றம்' : 'Animated Marriage Evolution Timeline'}
          </h3>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-amber-300/35 bg-amber-300/10 px-3.5 py-2 text-xs text-[#F9E8B0] shrink-0">
          <Sparkles className="h-3.5 w-3.5 text-[#E5C158]" />
          <span>
            <strong>{isTa ? 'சிறந்த காலம்: ' : 'Best Window: '}</strong>
            {weddingWindow}
          </span>
        </div>
      </div>

      {/* Horizontal Stepping-Stone Track on Desktop, Vertical on Phone */}
      <div className="relative grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
        {/* Connecting glowing line (desktop) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[12%] right-[12%] top-6 hidden h-px bg-gradient-to-r from-[#F9A8D4]/50 via-[#E5C158]/70 to-[#93C5FD]/50 md:block"
        />

        {nodes.map((node, i) => (
          <motion.div
            key={node.step}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, delay: i * 0.1 }}
            className="relative flex flex-row gap-3.5 md:flex-col md:items-center md:text-center"
          >
            {/* Illuminated Milestone Node */}
            <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-amber-300/45 bg-[#080C1D] shadow-[0_0_24px_rgba(229,193,88,0.28)]">
              <span className={`font-mono text-sm font-semibold bg-gradient-to-br ${node.color} bg-clip-text text-transparent`}>
                {node.step}
              </span>
            </div>

            <div className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-[#050814]/65 p-4 text-left">
              <h4 className="font-serif text-base font-semibold text-[#F9E8B0]">{node.title}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{node.text}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}
