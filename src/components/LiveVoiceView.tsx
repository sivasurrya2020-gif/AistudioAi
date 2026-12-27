import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react';
import {
  BirthProfile,
  JathagamChart,
  Language,
  ManifestationCallContext,
  MarriageCallContext,
} from '../types/astro';
import { buildChartSummaryForAI } from '../lib/vedicEngine';
import { GURU_MEDALLION_IMG } from '../lib/constants';

interface LiveVoiceViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
  onChangeLanguage: (lang: Language) => void;
  marriageCallContext?: MarriageCallContext | null;
  onClearMarriageCall?: () => void;
  manifestationCallContext?: ManifestationCallContext | null;
  onClearManifestationCall?: () => void;
}

interface CaptionLine {
  id: string;
  speaker: 'you' | 'guru';
  text: string;
}

type CallState = 'idle' | 'connecting' | 'live' | 'ended';

function floatTo16BitPCMBase64(input: Float32Array): string {
  const buffer = new ArrayBuffer(input.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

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

export function LiveVoiceView({
  profile,
  chart,
  onChangeLanguage,
  marriageCallContext,
  onClearMarriageCall,
  manifestationCallContext,
  onClearManifestationCall,
}: LiveVoiceViewProps) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captions, setCaptions] = useState<CaptionLine[]>([]);
  const [callSeconds, setCallSeconds] = useState(0);
  const [speakingSource, setSpeakingSource] = useState<'none' | 'user' | 'guru'>('none');

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const mutedRef = useRef<boolean>(false);
  const userAmpRef = useRef<number>(0);
  const guruAmpRef = useRef<number>(0);
  const orbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captionEndRef = useRef<HTMLDivElement | null>(null);
  const userEndedRef = useRef<boolean>(false);
  const reconnectAttemptsRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    captionEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [captions]);

  // Call duration timer
  useEffect(() => {
    if (callState !== 'live') return;
    const id = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [callState]);

  const stopAllPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    });
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
    guruAmpRef.current = 0;
  }, []);

  const cleanupCall = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    stopAllPlayback();
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => undefined);
      inputCtxRef.current = null;
    }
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
        // ignore
      }
      wsRef.current = null;
    }
    userAmpRef.current = 0;
    guruAmpRef.current = 0;
    setReconnecting(false);
    setSpeakingSource('none');
  }, [stopAllPlayback]);

  useEffect(() => {
    return () => cleanupCall();
  }, [cleanupCall]);

  // 3D-style pulsing Cosmic Voice Orb animation
  useEffect(() => {
    const canvas = orbCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    const size = 340;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const draw = () => {
      phase += 0.032;
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const uAmp = userAmpRef.current;
      const gAmp = guruAmpRef.current;
      const energy = Math.min(1, Math.max(uAmp * 2.5, gAmp * 2.2));
      const isGuru = gAmp >= uAmp && gAmp > 0.02;

      // Decay smoothly
      userAmpRef.current *= 0.88;
      guruAmpRef.current *= 0.9;

      // Outer harmonic aura
      const auraR = 92 + energy * 48 + Math.sin(phase) * 5;
      const aura = ctx.createRadialGradient(cx, cy, 24, cx, cy, auraR);
      if (isGuru) {
        aura.addColorStop(0, `rgba(229, 193, 88, ${0.42 + energy * 0.35})`);
        aura.addColorStop(0.55, `rgba(109, 40, 217, ${0.22 + energy * 0.25})`);
        aura.addColorStop(1, 'rgba(5, 6, 15, 0)');
      } else {
        aura.addColorStop(0, `rgba(167, 139, 250, ${0.32 + energy * 0.35})`);
        aura.addColorStop(0.55, `rgba(229, 193, 88, ${0.14 + energy * 0.2})`);
        aura.addColorStop(1, 'rgba(5, 6, 15, 0)');
      }
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Organic energy wave rings
      for (let ring = 0; ring < 3; ring++) {
        const baseR = 76 + ring * 20 + energy * (14 + ring * 7);
        ctx.beginPath();
        const points = 72;
        for (let i = 0; i <= points; i++) {
          const theta = (i / points) * Math.PI * 2;
          const wave =
            Math.sin(theta * (4 + ring) + phase * (1.2 + ring * 0.4)) * (2 + energy * 10) +
            Math.cos(theta * 3 - phase * 0.9) * (1.5 + energy * 5);
          const r = baseR + wave;
          const x = cx + Math.cos(theta) * r;
          const y = cy + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle =
          ring === 0
            ? isGuru
              ? `rgba(249, 232, 176, ${0.55 + energy * 0.4})`
              : `rgba(196, 181, 253, ${0.48 + energy * 0.4})`
            : `rgba(229, 193, 88, ${0.18 - ring * 0.04 + energy * 0.22})`;
        ctx.lineWidth = ring === 0 ? 1.8 : 1;
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, []);

  const appendTranscript = (speaker: 'you' | 'guru', chunk: string) => {
    setCaptions((prev) => {
      if (prev.length > 0 && prev[prev.length - 1].speaker === speaker) {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...updated[updated.length - 1],
          text: (updated[updated.length - 1].text + ' ' + chunk).replace(/\s+/g, ' ').trim(),
        };
        return updated;
      }
      return [...prev.slice(-24), { id: `${speaker}-${Date.now()}`, speaker, text: chunk.trim() }];
    });
  };

  const playAudioChunk = (base64: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;
    if (outCtx.state === 'suspended') {
      outCtx.resume().catch(() => undefined);
    }

    const pcm = base64ToFloat32PCM(base64);
    if (pcm.length === 0) return;

    // Estimate RMS amplitude for orb pulsing
    let sumSq = 0;
    for (let i = 0; i < pcm.length; i += 4) {
      sumSq += pcm[i] * pcm[i];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, pcm.length / 4));
    guruAmpRef.current = Math.max(guruAmpRef.current, Math.min(1, rms * 3.8));
    setSpeakingSource('guru');

    const audioBuffer = outCtx.createBuffer(1, pcm.length, 24000);
    audioBuffer.copyToChannel(pcm, 0);

    const src = outCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(outCtx.destination);

    const now = outCtx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    src.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(src);
    src.onended = () => {
      activeSourcesRef.current.delete(src);
      if (activeSourcesRef.current.size === 0) {
        setSpeakingSource((prev) => (prev === 'guru' ? 'none' : prev));
      }
    };
  };

  const connectSocket = (stream: MediaStream, inputCtx: AudioContext) => {
    if (userEndedRef.current) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
    wsRef.current = ws;

    const scheduleReconnect = () => {
      if (userEndedRef.current) return;
      try {
        processorRef.current?.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
      if (reconnectAttemptsRef.current >= 3) {
        setError('Live call connection dropped after several retries. Tap Start Live Voice Call to reconnect.');
        cleanupCall();
        setCallState('ended');
        return;
      }
      reconnectAttemptsRef.current += 1;
      setReconnecting(true);
      setCallState('connecting');
      const delay = 1000 * reconnectAttemptsRef.current;
      reconnectTimerRef.current = window.setTimeout(() => {
        reconnectTimerRef.current = null;
        if (!userEndedRef.current && micStreamRef.current && inputCtxRef.current) {
          connectSocket(micStreamRef.current, inputCtxRef.current);
        }
      }, delay);
    };

    ws.onopen = () => {
      if (marriageCallContext) {
        ws.send(
          JSON.stringify({
            type: 'init',
            mode: 'marriage-call',
            language: profile.language,
            profile: {
              name: profile.name,
              gender: profile.gender,
              dob: profile.dob,
              placeName: profile.placeName,
            },
            marriageContext: marriageCallContext,
          })
        );
      } else if (manifestationCallContext) {
        ws.send(
          JSON.stringify({
            type: 'init',
            mode: 'manifestation-call',
            language: profile.language,
            profile: {
              name: profile.name,
              gender: profile.gender,
              dob: profile.dob,
              placeName: profile.placeName,
            },
            manifestationContext: {
              primaryTechniqueTitle: manifestationCallContext.profile.primaryTechniqueTitle,
              masterFormulaHeadline: manifestationCallContext.profile.masterFormulaHeadline,
              hiddenMainBlock: manifestationCallContext.profile.hiddenMainBlock,
              whyItWorksForYou: manifestationCallContext.profile.whyItWorksForYou,
              dailyDuration: manifestationCallContext.profile.dailyDuration,
              bestTimeOfDay: manifestationCallContext.profile.bestTimeOfDay,
              phaseLabel: manifestationCallContext.profile.phaseLabel,
              phaseSummary: manifestationCallContext.profile.phaseSummary,
              goldenMonths: manifestationCallContext.profile.goldenMonths,
              doDailySteps: manifestationCallContext.profile.doDailySteps,
              stopDoingList: manifestationCallContext.profile.stopDoingList,
              setAagumTop3: manifestationCallContext.profile.setAagumTop3.map((t) => ({
                name: t.name,
                score: t.score,
                why: t.whyForYou,
              })),
              setAagadhuAvoid: manifestationCallContext.profile.setAagadhuAvoid.map((t) => ({
                name: t.name,
                score: t.score,
                why: t.whyForYou,
              })),
              fullMatrixSummary: manifestationCallContext.profile.techniquesMatrix
                .map((t) => `${t.name}:${t.score}%(${t.tier})`)
                .join('|'),
              brahmaMuhurthamAnchor: manifestationCallContext.profile.brahmaMuhurthamAnchor,
              activeWish: manifestationCallContext.activeWish,
              activeScript: manifestationCallContext.activeScript,
              activeWishesCount: manifestationCallContext.activeWishesCount,
            },
          })
        );
      } else {
        ws.send(
          JSON.stringify({
            type: 'init',
            mode: 'standard',
            language: profile.language,
            profile: {
              name: profile.name,
              gender: profile.gender,
              dob: profile.dob,
              placeName: profile.placeName,
            },
            chartSummary: buildChartSummaryForAI(chart, profile.dob, profile.language),
          })
        );
      }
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
          reconnectAttemptsRef.current = 0;
          setReconnecting(false);
          setError(null);
          setCallState('live');
          try {
            processorRef.current?.disconnect();
          } catch {
            // ignore
          }
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;
          source.connect(processor);
          processor.connect(inputCtx.destination);

          processor.onaudioprocess = (e) => {
            if (mutedRef.current || ws.readyState !== WebSocket.OPEN) return;
            const chan = e.inputBuffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < chan.length; i += 8) sum += chan[i] * chan[i];
            const rms = Math.sqrt(sum / Math.max(1, chan.length / 8));
            if (rms > 0.015) {
              userAmpRef.current = Math.max(userAmpRef.current, Math.min(1, rms * 4));
              setSpeakingSource('user');
            }
            const b64 = floatTo16BitPCMBase64(chan);
            ws.send(JSON.stringify({ type: 'audio', audio: b64 }));
          };
        } else if (msg.type === 'audio' && msg.data) {
          playAudioChunk(msg.data);
        } else if (msg.type === 'inputTranscript' && msg.text) {
          appendTranscript('you', msg.text);
        } else if (msg.type === 'outputTranscript' && msg.text) {
          appendTranscript('guru', msg.text);
        } else if (msg.type === 'interrupted') {
          stopAllPlayback();
        } else if (msg.type === 'error') {
          scheduleReconnect();
        } else if (msg.type === 'closed') {
          if (!userEndedRef.current) {
            scheduleReconnect();
          } else {
            cleanupCall();
            setCallState('ended');
          }
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onerror = () => {
      // onclose will trigger auto-reconnect if unexpected
    };

    ws.onclose = () => {
      if (!userEndedRef.current && wsRef.current === ws) {
        scheduleReconnect();
      }
    };
  };

  const startCall = async () => {
    userEndedRef.current = false;
    reconnectAttemptsRef.current = 0;
    setReconnecting(false);
    setError(null);
    setCaptions([]);
    setCallSeconds(0);
    setCallState('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      connectSocket(stream, inputCtx);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow microphone access to start the live call.'
          : 'Could not access microphone. Please check your device settings.';
      setError(msg);
      cleanupCall();
      setCallState('idle');
    }
  };

  const endCall = () => {
    userEndedRef.current = true;
    cleanupCall();
    setCallState('ended');
  };

  const formattedTime = `${String(Math.floor(callSeconds / 60)).padStart(2, '0')}:${String(callSeconds % 60).padStart(2, '0')}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      {/* Main Voice Orb Stage */}
      <section className="glass-panel flex flex-col items-center justify-between rounded-2xl p-6 sm:p-8 lg:col-span-7">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-white">Live Call Guru</h1>
            <p className="text-xs text-slate-400">
              Full-duplex real-time voice consultation · Barge-in supported
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-white/10 bg-[#080C1D]/90 p-1">
            {(
              [
                { id: 'ta', label: 'தமிழ்' },
                { id: 'en', label: 'English' },
                { id: 'tanglish', label: 'Tanglish' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={callState === 'live' || callState === 'connecting'}
                onClick={() => onChangeLanguage(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition disabled:opacity-60 whitespace-nowrap ${
                  profile.language === opt.id
                    ? 'bg-[#E5C158] text-[#05060F]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {marriageCallContext && (
          <div
            className={`mt-4 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              marriageCallContext.verdict === 'YES'
                ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-400/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <span className="font-medium">
              Discussing Marriage Match: {marriageCallContext.brideName} × {marriageCallContext.groomName} —{' '}
              <strong className="font-semibold">{marriageCallContext.verdictLabel}</strong>
            </span>
            {onClearMarriageCall && (
              <button
                type="button"
                disabled={callState === 'live' || callState === 'connecting'}
                onClick={onClearMarriageCall}
                className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-100 transition hover:bg-white/10 disabled:opacity-50 whitespace-nowrap"
              >
                Switch to Personal Call
              </button>
            )}
          </div>
        )}

        {!marriageCallContext && manifestationCallContext && (
          <div className="mt-4 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5C158]/40 bg-[#E5C158]/10 px-3.5 py-2.5 text-xs text-[#F9E8B0]">
            <span className="font-medium min-w-0 truncate">
              Manifestation Coaching:{' '}
              <strong className="font-semibold">
                {manifestationCallContext.activeWish ||
                  manifestationCallContext.profile.primaryTechniqueTitle}
              </strong>
            </span>
            {onClearManifestationCall && (
              <button
                type="button"
                disabled={callState === 'live' || callState === 'connecting'}
                onClick={onClearManifestationCall}
                className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-100 transition hover:bg-white/10 disabled:opacity-50 whitespace-nowrap"
              >
                Switch to Personal Call
              </button>
            )}
          </div>
        )}

        {/* Glowing Cosmic Voice Orb */}
        <div className="relative my-8 flex h-[340px] w-[340px] max-w-full items-center justify-center">
          <canvas
            ref={orbCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <motion.div
            animate={{
              scale:
                callState === 'live'
                  ? speakingSource === 'guru'
                    ? [1, 1.05, 1]
                    : 1
                  : 1,
            }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="relative h-36 w-36 overflow-hidden rounded-full border border-[#E5C158]/50 shadow-[0_0_60px_rgba(229,193,88,0.28)]"
          >
            <img
              src={GURU_MEDALLION_IMG}
              alt="AstroMind Voice Orb"
              referrerPolicy="no-referrer"
              className={`h-full w-full object-cover transition-transform duration-700 ${
                callState === 'live' ? 'animate-[spin_45s_linear_infinite]' : ''
              }`}
            />
          </motion.div>
        </div>

        <div className="text-center">
          <p className="font-mono text-xs tabular-nums tracking-wider text-[#E5C158]">
            {callState === 'idle'
              ? 'Ready to Connect'
              : callState === 'connecting'
                ? reconnecting
                  ? 'Reconnecting Live Call...'
                  : 'Connecting to Guru...'
                : callState === 'live'
                  ? `${formattedTime} · ${
                      speakingSource === 'guru'
                        ? 'Guru is speaking'
                        : speakingSource === 'user'
                          ? 'Listening to you'
                          : muted
                            ? 'Microphone muted'
                            : 'Live conversation active'
                    }`
                  : `Call Ended · ${formattedTime}`}
          </p>
          <p className="mt-1.5 max-w-md text-xs text-slate-400">
            {profile.language === 'ta'
              ? 'தெளிவான தமிழில் உங்கள் வேலை, பணம், திருமணம், குடும்பம் குறித்து நேரடி ஆலோசனை.'
              : profile.language === 'tanglish'
                ? 'Warm Tanglish voice guidance focused purely on your real life, timing, and peace of mind.'
                : 'Warm, clear real-life voice guidance focused on your timing, breakthroughs, and peace of mind.'}
          </p>
        </div>

        {error && (
          <p className="mt-4 w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-center text-xs text-rose-200">
            {error}
          </p>
        )}

        {/* Controls */}
        <div className="mt-7 flex items-center justify-center gap-4">
          {callState === 'live' || callState === 'connecting' ? (
            <>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                disabled={callState !== 'live'}
                className={`inline-flex h-12 w-12 items-center justify-center rounded-full border transition ${
                  muted
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]'
                }`}
                aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
              <button
                type="button"
                onClick={endCall}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-rose-600 px-6 text-sm font-semibold text-white shadow-lg shadow-rose-900/40 transition hover:bg-rose-500"
              >
                <PhoneOff className="h-4 w-4" />
                <span>End Call</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={startCall}
              className="inline-flex h-12 items-center gap-2.5 rounded-full bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-7 text-sm font-semibold text-[#05060F] shadow-lg shadow-[#E5C158]/20 transition hover:brightness-110"
            >
              <Phone className="h-4 w-4" />
              <span>Start Live Voice Call</span>
            </button>
          )}
        </div>
      </section>

      {/* Synchronized Live Captions */}
      <section className="glass-panel flex min-h-[420px] flex-col rounded-2xl p-5 sm:p-6 lg:col-span-5">
        <div className="border-b border-white/[0.08] pb-3">
          <h2 className="font-serif text-2xl font-semibold text-white">Live Transcript</h2>
          <p className="text-xs text-slate-400">
            Synchronized captions for both your speech and Guru&apos;s guidance.
          </p>
        </div>

        <div className="cosmic-scroll mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {captions.length === 0 ? (
            <div className="py-12 text-center text-xs leading-relaxed text-slate-400">
              Start the call and AstroMind Guru will greet <span className="text-white">{profile.name}</span> warmly in simple everyday language — ready to talk about career, money, relationships, family, or peace of mind.
            </div>
          ) : (
            captions.map((line) => (
              <div
                key={line.id}
                className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                  line.speaker === 'you'
                    ? 'border-[#E5C158]/25 bg-[#E5C158]/[0.07] text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-200'
                }`}
              >
                <p className="mb-1 font-mono text-[10px] tracking-wide text-[#E5C158]/80">
                  {line.speaker === 'you' ? profile.name : 'AstroMind Guru'}
                </p>
                <p>{line.text}</p>
              </div>
            ))
          )}
          <div ref={captionEndRef} />
        </div>
      </section>
    </motion.div>
  );
}
