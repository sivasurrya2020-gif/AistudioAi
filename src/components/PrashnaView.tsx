import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Compass, Mic, MicOff, Zap } from 'lucide-react';
import { BirthProfile, JamakkolData } from '../types/astro';
import { calculateJamakkolPrashna } from '../lib/panchangamAndPrashna';
import { PLANET_META, RASIS } from '../lib/constants';

interface PrashnaViewProps {
  profile: BirthProfile;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const SAMPLE_QUESTIONS = {
  en: [
    'Will this job / deal work out?',
    'Should I take this decision today?',
    'Will my stuck money return soon?',
    'Will my marriage proposal move forward?',
  ],
  ta: [
    'இந்த வேலை / ஒப்பந்தம் வெற்றியாகுமா?',
    'இன்று இந்த முடிவை எடுக்கலாமா?',
    'மாட்டிக்கொண்ட பணம் விரைவில் திரும்புமா?',
    'என் திருமண பேச்சுவார்த்தை நல்லபடி முடியுமா?',
  ],
  tanglish: [
    'Indha job / deal workout aaguma?',
    'Indha decision innikku edukkalaama?',
    'Stuck aana money return aaguma?',
    'En marriage proposal smooth-a mudiyuma?',
  ],
};

function parseStreamedVerdict(raw: string): {
  verdict: 'YES' | 'NO' | 'DELAYED' | null;
  timeframe: string;
  body: string;
} {
  let verdict: 'YES' | 'NO' | 'DELAYED' | null = null;
  let timeframe = '';
  const lines = raw.split('\n');
  const bodyLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!verdict) {
      const m = trimmed.match(/^VERDICT\s*:\s*(YES|NO|DELAYED)\b/i);
      if (m) {
        verdict = m[1].toUpperCase() as 'YES' | 'NO' | 'DELAYED';
        continue;
      }
    }
    if (!timeframe) {
      const tm = trimmed.match(/^TIMEFRAME\s*:\s*(.+)/i);
      if (tm) {
        timeframe = tm[1].trim();
        continue;
      }
    }
    bodyLines.push(line);
  }

  return { verdict, timeframe, body: bodyLines.join('\n').trim() };
}

export function PrashnaView({ profile }: PrashnaViewProps) {
  const [question, setQuestion] = useState('');
  // Live ticking client-side Jamakkol state in memory (0ms lag on submit)
  const [liveJamakkol, setLiveJamakkol] = useState<JamakkolData>(() =>
    calculateJamakkolPrashna(profile.lat, profile.lng, profile.placeName)
  );
  const [lockedJamakkol, setLockedJamakkol] = useState<JamakkolData | null>(null);
  const [liveClock, setLiveClock] = useState(() => new Date());

  const [streaming, setStreaming] = useState(false);
  const [rawStream, setRawStream] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isTa = profile.language === 'ta';

  // Continuously tick the cosmic clock & update Jamakkol state every second
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      setLiveClock(now);
      // Recompute Jamakkol every second in memory so submitting locks in 0ms
      setLiveJamakkol(calculateJamakkolPrashna(profile.lat, profile.lng, profile.placeName));
    }, 1000);
    return () => window.clearInterval(id);
  }, [profile.lat, profile.lng, profile.placeName]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice input is not supported in this browser. Please type your question.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = profile.language === 'ta' ? 'ta-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          setQuestion(transcript.trim());
          setError(null);
        }
      };
      rec.onerror = () => {
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setError('Could not start voice microphone. Please check permissions.');
    }
  };

  const askOracleInstant = async (qOverride?: string) => {
    const q = (qOverride ?? question).trim();
    if (!q || streaming) {
      if (!q) setError('Please enter or speak your urgent question first.');
      return;
    }

    // Lock the exact pre-computed current-second Jamakkol board with ZERO recalculation lag
    const snapshot = liveJamakkol;
    setLockedJamakkol(snapshot);
    setQuestion(q);
    setStreaming(true);
    setError(null);
    setRawStream('');

    try {
      const res = await fetch('/api/astro/prashna-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          jamakkol: snapshot,
          language: profile.language,
          userName: profile.name,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Could not reach Jamakkol live oracle.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const ev of events) {
          const line = ev.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;
          try {
            const parsed = JSON.parse(payload) as { text?: string; error?: string };
            if (parsed.error) {
              setError(parsed.error);
            } else if (parsed.text) {
              accumulated += parsed.text;
              setRawStream(accumulated);
            }
          } catch {
            // ignore partial frame
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error while consulting the live oracle.');
    } finally {
      setStreaming(false);
    }
  };

  const activeBoard = lockedJamakkol && streaming ? lockedJamakkol : liveJamakkol;
  const parsed = parseStreamedVerdict(rawStream);
  const verdictTone =
    parsed.verdict === 'YES'
      ? 'border-emerald-400/55 bg-emerald-500/[0.10]'
      : parsed.verdict === 'NO'
        ? 'border-rose-400/55 bg-rose-500/[0.10]'
        : 'border-amber-400/55 bg-amber-500/[0.10]';

  const pillTone =
    parsed.verdict === 'YES'
      ? 'bg-emerald-400 text-[#05060F]'
      : parsed.verdict === 'NO'
        ? 'bg-rose-400 text-[#05060F]'
        : 'bg-amber-300 text-[#05060F]';

  const chips = SAMPLE_QUESTIONS[profile.language] || SAMPLE_QUESTIONS.en;
  const clockStr = liveClock.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-8"
    >
      <section className="glass-panel rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-emerald-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_8px_#6EE7B7]" />
                LIVE
              </span>
              <span className="font-mono text-[11px] tabular-nums tracking-wide text-[#E5C158]">
                {clockStr} · {activeBoard.placeName.split(',')[0]}
              </span>
            </div>
            <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-white">
              Jamakkol Prashna (ஜாமக்கோள் பிரசன்னம்)
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs text-slate-400">
              Real-time ticking horary board locked the exact millisecond you ask — streams an instant YES / NO / DELAYED answer with clear timing.
            </p>
          </div>
          {lockedJamakkol && (
            <button
              type="button"
              onClick={() => setLockedJamakkol(null)}
              className="shrink-0 rounded-xl border border-white/12 px-3.5 py-2 text-xs text-slate-200 hover:border-[#E5C158]/40 hover:text-[#E5C158]"
            >
              Unlock Live Board
            </button>
          )}
        </div>

        {/* Question Composer + Mic Voice Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askOracleInstant();
          }}
          className="mt-6 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex flex-1 items-center">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                isTa
                  ? 'உங்கள் அவசர கேள்வியை டைப் செய்யுங்கள் அல்லது மைக்கில் பேசுங்கள்...'
                  : 'Type or speak your urgent question...'
              }
              className="w-full rounded-xl border border-white/12 bg-[#080C1D]/90 py-3 pl-4 pr-12 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#E5C158]/60"
            />
            <button
              type="button"
              onClick={toggleVoiceInput}
              aria-label={listening ? 'Stop voice input' : 'Speak question'}
              className={`absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                listening
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200 animate-pulse'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-[#E5C158]/40 hover:text-[#E5C158]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          </div>
          <button
            type="submit"
            disabled={streaming}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-6 py-3 text-sm font-semibold text-[#05060F] hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
          >
            {streaming ? <Zap className="h-4 w-4 animate-pulse" /> : <Compass className="h-4 w-4" />}
            <span>{streaming ? 'Streaming Answer...' : 'Get Instant Answer'}</span>
          </button>
        </form>

        {/* 1-Tap Instant Question Chips */}
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              disabled={streaming}
              onClick={() => askOracleInstant(c)}
              className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-1.5 text-[11px] text-slate-300 transition hover:border-[#E5C158]/45 hover:bg-[#E5C158]/10 hover:text-[#F0D788] disabled:opacity-50"
            >
              {c}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </p>
        )}
      </section>

      {/* Instant Streaming Oracle Verdict Card */}
      {(streaming || rawStream) && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-2xl border p-6 sm:p-7 backdrop-blur-xl ${
            parsed.verdict ? verdictTone : 'border-[#E5C158]/35 bg-[#E5C158]/[0.06]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            {parsed.verdict ? (
              <span
                className={`inline-flex items-center rounded-lg px-4 py-1.5 font-mono text-sm font-bold tracking-widest ${pillTone}`}
              >
                {parsed.verdict}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-lg border border-[#E5C158]/40 bg-[#E5C158]/15 px-3 py-1 font-mono text-xs text-[#F0D788]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#E5C158]" />
                Locking Live Verdict...
              </span>
            )}
            {parsed.timeframe && (
              <span className="rounded-lg border border-white/15 bg-[#05060F]/55 px-3 py-1 font-mono text-xs text-[#F0D788]">
                {parsed.timeframe}
              </span>
            )}
          </div>

          <div className="mt-4 prose prose-invert prose-sm max-w-none leading-relaxed text-slate-100">
            {parsed.body ? (
              <>
                <ReactMarkdown>{parsed.body}</ReactMarkdown>
                {streaming && (
                  <span
                    aria-hidden="true"
                    className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[#E5C158] align-middle shadow-[0_0_10px_#E5C158]"
                  />
                )}
              </>
            ) : (
              <span className="inline-flex items-center gap-2 text-xs text-slate-300">
                <span className="inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-[#E5C158]" />
                {isTa ? 'இக்கண நேரடி பலன் வருகிறது...' : 'Streaming exact real-life answer...'}
              </span>
            )}
          </div>
        </motion.section>
      )}

      {/* Mathematical Jamakkol Readout & Live South Indian Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <h3 className="font-serif text-2xl font-semibold text-white">
            Live Jamakkol Pillars
          </h3>
          <div className="mt-4 space-y-3 text-xs">
            {[
              {
                label: 'Prashna Lagna',
                val: `${isTa ? activeBoard.prashnaLagna.rasiTamil : activeBoard.prashnaLagna.rasiName.split(' ')[0]} · ${activeBoard.prashnaLagna.dms}`,
                sub: `Nakshatra: ${activeBoard.prashnaLagna.nakshatraName}`,
              },
              {
                label: 'Udayam (உதயம் — Rising Jamam)',
                val: `${isTa ? activeBoard.udayam.rasiTamil : activeBoard.udayam.rasiName.split(' ')[0]} (${activeBoard.udayam.degreeInRasi})`,
                sub: `House ${activeBoard.jamakkolHouseMap.udayamHouseFromLagna} from Prashna Lagna`,
              },
              {
                label: 'Aaroodam (ஆரூடம் — Query Focus)',
                val: `${isTa ? activeBoard.aaroodam.rasiTamil : activeBoard.aaroodam.rasiName.split(' ')[0]}`,
                sub: `House ${activeBoard.jamakkolHouseMap.aaroodamFromUdayam} from Udayam`,
              },
              {
                label: 'Kavippu (கவிப்பு — Obstruction Veil)',
                val: `${isTa ? activeBoard.kavippu.rasiTamil : activeBoard.kavippu.rasiName.split(' ')[0]}`,
                sub: activeBoard.kavippu.meaning,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5"
              >
                <p className="text-[11px] text-slate-400">{row.label}</p>
                <p className="mt-0.5 font-serif text-xl font-semibold text-white">{row.val}</p>
                <p className="mt-0.5 text-[11px] text-slate-300">{row.sub}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-white/[0.08] pt-3 text-xs text-slate-300">
            <span className="font-semibold text-[#E5C158]">Moment Bias: </span>
            {activeBoard.preliminaryBias} — {activeBoard.biasReason}
          </div>
        </div>

        {/* Live Jamakkol South Indian Square Chart */}
        <div className="glass-panel rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <h3 className="font-serif text-2xl font-semibold text-white">
            Live Prashna Chart (Udayam · Aaroodam · Kavippu)
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Gold = Udayam (U) · Emerald = Aaroodam (A) · Rose = Kavippu (K) · White = Live Navagrahas
          </p>

          <div className="mx-auto mt-5 aspect-square w-full max-w-[430px] border border-[#E5C158]/35 bg-[#070B1A]/90 grid grid-cols-4 grid-rows-4">
            {Array.from({ length: 16 }).map((_, cellIdx) => {
              const row = Math.floor(cellIdx / 4);
              const col = cellIdx % 4;
              if ((row === 1 || row === 2) && (col === 1 || col === 2)) {
                if (row === 1 && col === 1) {
                  return (
                    <div
                      key={cellIdx}
                      className="col-span-2 row-span-2 flex flex-col items-center justify-center border border-[#E5C158]/20 bg-[#050814]/85 p-3 text-center"
                    >
                      <span className="font-mono text-[10px] tracking-[0.2em] text-[#E5C158]/80">
                        {lockedJamakkol ? 'LOCKED' : 'JAMAKKOL'}
                      </span>
                      <span className="mt-1 font-serif text-2xl font-semibold text-white">
                        {activeBoard.preliminaryBias}
                      </span>
                      <span className="mt-1 font-mono text-[10px] tabular-nums text-slate-400">
                        {activeBoard.questionTimeLabel}
                      </span>
                    </div>
                  );
                }
                return null;
              }
              const rIdx = RASIS.findIndex((r) => r.southGridPos.row === row && r.southGridPos.col === col);
              const r = RASIS[rIdx];
              const isU = rIdx === activeBoard.udayam.rasiIndex;
              const isA = rIdx === activeBoard.aaroodam.rasiIndex;
              const isK = rIdx === activeBoard.kavippu.rasiIndex;
              const planets = activeBoard.livePlanets.filter((p) => p.rasiIndex === rIdx);

              return (
                <div
                  key={cellIdx}
                  className={`flex flex-col justify-between border border-[#E5C158]/20 p-1.5 sm:p-2 ${
                    isK ? 'bg-rose-500/12' : isU ? 'bg-[#E5C158]/14' : isA ? 'bg-emerald-500/12' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-[9px]">
                    <div className="flex gap-1 font-mono font-bold">
                      {isU && <span className="text-[#E5C158]">U</span>}
                      {isA && <span className="text-emerald-300">A</span>}
                      {isK && <span className="text-rose-300">K</span>}
                    </div>
                    <span className="text-slate-500">{isTa ? r.tamil : r.sanskrit.slice(0, 4)}</span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-1">
                    {planets.map((p) => (
                      <span
                        key={p.id}
                        className="text-[11px] font-semibold"
                        style={{ color: PLANET_META[p.id].color }}
                      >
                        {isTa ? PLANET_META[p.id].tamilShort : PLANET_META[p.id].short}
                      </span>
                    ))}
                  </div>
                  <div className="h-1" />
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </motion.div>
  );
}
