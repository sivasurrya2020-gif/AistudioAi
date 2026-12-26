import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Pause, Phone, Play, RotateCcw, Volume2 } from 'lucide-react';
import { Language, MarriageCallContext } from '../types/astro';

interface MarriageVoiceNarratorProps {
  language: Language;
  context: MarriageCallContext;
  onAskOnLiveCall: () => void;
  compact?: boolean;
}

const AUTO_SPEAK_KEY = 'astromind_marriage_autospeak_v1';

function base64ToFloat32PCM(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(new ArrayBuffer(len));
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(new ArrayBuffer(Math.floor(len / 2) * 4));
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return samples;
}

export function MarriageVoiceNarrator({
  language,
  context,
  onAskOnLiveCall,
  compact = false,
}: MarriageVoiceNarratorProps) {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'speaking' | 'paused' | 'error'>('idle');
  const [transcript, setTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_SPEAK_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const wsRef = useRef<WebSocket | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const turnCompletedRef = useRef(false);
  const autoTriggeredKeyRef = useRef<string>('');

  const cleanupAudio = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    });
    activeSourcesRef.current.clear();

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => undefined);
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'end' }));
        }
        wsRef.current.close();
      } catch {
        // ignore close errors
      }
      wsRef.current = null;
    }
    turnCompletedRef.current = false;
  }, []);

  useEffect(() => {
    return () => cleanupAudio();
  }, [cleanupAudio]);

  useEffect(() => {
    if (status !== 'speaking') return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const stopNarration = useCallback(() => {
    cleanupAudio();
    setStatus('idle');
    setElapsedSec(0);
  }, [cleanupAudio]);

  const togglePauseResume = useCallback(() => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;
    if (status === 'speaking') {
      outCtx.suspend().catch(() => undefined);
      setStatus('paused');
    } else if (status === 'paused') {
      outCtx.resume().catch(() => undefined);
      setStatus('speaking');
    }
  }, [status]);

  const playAudioChunk = (base64: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;

    const pcm = base64ToFloat32PCM(base64);
    if (pcm.length === 0) return;

    const audioBuffer = outCtx.createBuffer(1, pcm.length, 24000);
    audioBuffer.copyToChannel(pcm, 0);

    const src = outCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(outCtx.destination);

    const startAt = Math.max(outCtx.currentTime, nextStartTimeRef.current);
    src.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(src);
    src.onended = () => {
      activeSourcesRef.current.delete(src);
      if (activeSourcesRef.current.size === 0 && turnCompletedRef.current) {
        cleanupAudio();
        setStatus('idle');
      }
    };
  };

  const startNarration = useCallback(() => {
    cleanupAudio();
    setErrorMsg(null);
    setTranscript('');
    setElapsedSec(0);
    setStatus('connecting');
    turnCompletedRef.current = false;

    try {
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;
      outputCtx.resume().catch(() => undefined);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'init',
            mode: 'marriage-verdict',
            language,
            profile: { name: context.brideName || 'Bride' },
            marriageContext: context,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            data?: string;
            text?: string;
            message?: string;
          };

          if (msg.type === 'ready') {
            setStatus((prev) => (prev === 'paused' ? 'paused' : 'speaking'));
          } else if (msg.type === 'audio' && msg.data) {
            setStatus((prev) => (prev === 'paused' ? 'paused' : 'speaking'));
            playAudioChunk(msg.data);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            setTranscript((prev) => `${prev} ${msg.text}`.replace(/\s+/g, ' ').trim());
          } else if (msg.type === 'turnComplete') {
            turnCompletedRef.current = true;
            if (activeSourcesRef.current.size === 0) {
              cleanupAudio();
              setStatus('idle');
            }
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Voice explanation could not start. Please try again.');
            cleanupAudio();
            setStatus('error');
          } else if (msg.type === 'closed') {
            if (activeSourcesRef.current.size === 0) {
              cleanupAudio();
              setStatus('idle');
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        setErrorMsg('Could not connect to the voice narrator. Please try again.');
        cleanupAudio();
        setStatus('error');
      };
    } catch {
      setErrorMsg('Audio playback could not start on this browser.');
      cleanupAudio();
      setStatus('error');
    }
  }, [cleanupAudio, context, language]);

  const matchSignature = `${context.brideName}|${context.groomName}|${context.verdict}|${context.overallScore}|${language}`;
  useEffect(() => {
    cleanupAudio();
    setStatus('idle');
    setTranscript('');
    setElapsedSec(0);
    setErrorMsg(null);

    if (autoSpeak && autoTriggeredKeyRef.current !== matchSignature) {
      autoTriggeredKeyRef.current = matchSignature;
      const timer = window.setTimeout(() => {
        startNarration();
      }, 250);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [matchSignature, autoSpeak, cleanupAudio, startNarration]);

  const toggleAutoSpeak = () => {
    const next = !autoSpeak;
    setAutoSpeak(next);
    try {
      localStorage.setItem(AUTO_SPEAK_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const isYes = context.verdict === 'YES';
  const formatSec = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const progressPct = status === 'idle' ? 0 : Math.min(96, (elapsedSec / 65) * 100);

  return (
    <div
      className={`rounded-2xl border backdrop-blur-xl ${
        isYes
          ? 'border-emerald-400/30 bg-[#071413]/75'
          : 'border-rose-500/35 bg-[#18090E]/80'
      } ${compact ? 'p-4' : 'p-5'} space-y-3.5`}
    >
      {/* Side-by-side Voice Action Dock on Desktop, Stacked 48px Touch Buttons on Mobile */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Audio Explanation Controls + Equalizer */}
        <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2">
            {status === 'connecting' ? (
              <button
                type="button"
                onClick={stopNarration}
                className="inline-flex min-h-[48px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-xs font-semibold text-white transition hover:bg-white/20 whitespace-nowrap"
              >
                <Loader2 className="h-4 w-4 animate-spin text-[#E5C158]" />
                <span>Connecting Voice...</span>
              </button>
            ) : status === 'speaking' || status === 'paused' ? (
              <>
                <button
                  type="button"
                  onClick={togglePauseResume}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 text-xs font-semibold text-[#05060F] shadow-[0_0_24px_rgba(229,193,88,0.28)] transition hover:brightness-110 whitespace-nowrap"
                >
                  {status === 'paused' ? (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4 fill-current" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={startNarration}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.07] px-4 text-xs font-semibold text-white transition hover:bg-white/15 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Replay</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={startNarration}
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 text-xs font-semibold text-[#05060F] shadow-[0_0_24px_rgba(229,193,88,0.26)] transition hover:brightness-110 whitespace-nowrap"
              >
                <Volume2 className="h-4 w-4" />
                <span>Play Full Audio Explanation</span>
              </button>
            )}
          </div>

          {/* Animated Waveform + Progress Bar */}
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/[0.07] bg-[#05060F]/55 px-3.5 py-2.5">
            <div className="flex h-5 items-center gap-1 shrink-0" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <motion.span
                  key={idx}
                  className={`w-[3px] rounded-full ${isYes ? 'bg-emerald-300' : 'bg-rose-300'}`}
                  animate={
                    status === 'speaking'
                      ? { scaleY: [0.35, 1.35 + (idx % 2) * 0.45, 0.45] }
                      : status === 'paused'
                        ? { scaleY: 0.45 }
                        : { scaleY: 0.28 + (idx % 3) * 0.14 }
                  }
                  style={{ height: 14, transformOrigin: 'center' }}
                  transition={
                    status === 'speaking'
                      ? {
                          duration: 0.65 + (idx % 3) * 0.14,
                          repeat: Infinity,
                          ease: 'easeInOut',
                          delay: idx * 0.08,
                        }
                      : { duration: 0.2 }
                  }
                />
              ))}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isYes ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                <span className="truncate">
                  {status === 'speaking'
                    ? 'Speaking direct explanation...'
                    : status === 'paused'
                      ? 'Paused'
                      : 'Voice ready · Auto-play toggle'}
                </span>
                <span className="font-mono tabular-nums text-slate-400">{formatSec(elapsedSec)}</span>
              </div>
            </div>
            <label className="hidden sm:inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] text-slate-300 select-none">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={toggleAutoSpeak}
                className="h-3.5 w-3.5 accent-[#E5C158]"
              />
              <span>Auto</span>
            </label>
          </div>
        </div>

        {/* Glowing Live Call CTA */}
        <button
          type="button"
          onClick={() => {
            stopNarration();
            onAskOnLiveCall();
          }}
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#E5C158]/55 bg-[#E5C158]/16 px-5 text-xs font-semibold text-[#F9E8B0] shadow-[0_0_26px_rgba(229,193,88,0.18)] transition hover:border-[#E5C158] hover:bg-[#E5C158]/24 whitespace-nowrap"
        >
          <Phone className="h-4 w-4 text-[#E5C158]" />
          <span>Start Live Call About This Match</span>
        </button>
      </div>

      {errorMsg && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
          {errorMsg}
        </p>
      )}

      {transcript && (
        <div className="rounded-xl border border-white/10 bg-[#05060F]/60 px-4 py-3 text-xs leading-relaxed text-slate-200">
          <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-[#E5C158]/80">
            Spoken Transcript
          </p>
          <p>{transcript}</p>
        </div>
      )}
    </div>
  );
}
