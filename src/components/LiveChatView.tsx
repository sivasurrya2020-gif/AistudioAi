import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { RotateCcw, Send, Trash2 } from 'lucide-react';
import { BirthProfile, ChatMessage, JathagamChart } from '../types/astro';
import { buildChartSummaryForAI } from '../lib/vedicEngine';
import { GURU_MEDALLION_IMG } from '../lib/constants';
import {
  acquireScopedAbort,
  cancelScopedRequest,
  streamAstroChat,
} from '../services/geminiService';

interface LiveChatViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

const CHAT_ABORT_SCOPE = 'live-chat';

const QUICK_PROMPTS = {
  en: [
    'When will my career move forward?',
    'What should I expect in love & marriage?',
    'How do finances look in the next 12 months?',
    'Simple guidance for peace & protection?',
  ],
  ta: [
    'என் வேலை வாழ்க்கை எப்போது நல்ல முன்னேற்றம் காணும்?',
    'காதல் மற்றும் திருமண வாழ்க்கை எப்படி அமையும்?',
    'அடுத்த 12 மாதங்களில் பண நிலை எப்படி இருக்கும்?',
    'மன அமைதிக்கும் பாதுகாப்பிற்கும் எளிய வழிகாட்டுதல்?',
  ],
  tanglish: [
    'En career eppo nalla move aagum?',
    'Love & marriage eppadi amaiyum?',
    'Next 12 months-la money eppadi irukkum?',
    'Peace & protection-ku simple guidance sollunga?',
  ],
};

/**
 * Purges any previously corrupted/empty assistant placeholder bubbles
 * so stale `content: ""` entries in localStorage can never break chat turns.
 */
function loadCleanMessages(storageKey: string): ChatMessage[] {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        typeof m.id === 'string' &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    );
  } catch {
    return [];
  }
}

export function LiveChatView({ profile, chart }: LiveChatViewProps) {
  const storageKey = `astromind_chat_${profile.id}`;
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadCleanMessages(storageKey));
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  // Pre-compute and cache lightweight chart summary ONCE per profile/chart/language load
  const cachedChartSummary = useMemo(
    () => buildChartSummaryForAI(chart, profile.dob, profile.language),
    [chart, profile.dob, profile.language]
  );

  const cachedProfilePayload = useMemo(
    () => ({
      name: profile.name,
      gender: profile.gender,
      dob: profile.dob,
      tob: profile.timeUnknown ? 'Unknown (Prashna fallback)' : profile.tob,
      placeName: profile.placeName,
    }),
    [profile.name, profile.gender, profile.dob, profile.tob, profile.timeUnknown, profile.placeName]
  );

  // Load clean messages when switching profiles & cancel any stale stream
  useEffect(() => {
    cancelScopedRequest(CHAT_ABORT_SCOPE);
    setStreaming(false);
    setError(null);
    setLastFailedPrompt(null);
    setMessages(loadCleanMessages(storageKey));
  }, [storageKey]);

  // Persist ONLY non-empty finalized messages to localStorage (never save empty streaming placeholders)
  useEffect(() => {
    try {
      const cleanToSave = messages.filter(
        (m) => typeof m.content === 'string' && m.content.trim().length > 0
      );
      localStorage.setItem(storageKey, JSON.stringify(cleanToSave));
    } catch {
      // ignore storage quota errors
    }
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, storageKey]);

  // Abort any in-flight stream cleanly on unmount
  useEffect(() => {
    return () => {
      cancelScopedRequest(CHAT_ABORT_SCOPE);
    };
  }, []);

  const sendMessage = useCallback(
    async (textOverride?: string, isRetry = false) => {
      const content = (textOverride ?? input).trim();
      if (!content || streaming) return;

      const controller = acquireScopedAbort(CHAT_ABORT_SCOPE);
      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      // 1. Snapshot FINALIZED prior history BEFORE appending any empty UI bubble
      const cleanPrior = messages.filter(
        (m) => typeof m.content === 'string' && m.content.trim().length > 0
      );

      // Avoid duplicating the user message on 1-click Retry
      const alreadyEndsWithSameUser =
        isRetry &&
        cleanPrior.length > 0 &&
        cleanPrior[cleanPrior.length - 1].role === 'user' &&
        cleanPrior[cleanPrior.length - 1].content.trim() === content;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content,
        timestamp: nowLabel,
      };

      const finalizedHistoryForApi = alreadyEndsWithSameUser
        ? cleanPrior
        : [...cleanPrior, userMsg];

      const assistantId = `a-${Date.now() + 1}`;
      const placeholderMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: nowLabel,
      };

      // Update UI state with the visual placeholder ONLY (never sent to Gemini)
      setMessages([...finalizedHistoryForApi, placeholderMsg]);
      if (!isRetry) setInput('');
      setStreaming(true);
      setError(null);
      setLastFailedPrompt(null);

      let accumulated = '';

      try {
        await streamAstroChat({
          profile: cachedProfilePayload,
          chartSummary: cachedChartSummary,
          history: finalizedHistoryForApi.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          language: profile.language,
          signal: controller.signal,
          onChunk: (delta) => {
            if (!delta) return;
            accumulated += delta;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m))
            );
          },
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // Silently clean up empty placeholder on intentional cancellation
          setMessages((prev) =>
            prev.filter((m) => m.id !== assistantId || m.content.trim().length > 0)
          );
          return;
        }
        const msg = err instanceof Error ? err.message : 'Unable to stream response right now.';
        setError(msg);
        setLastFailedPrompt(content);
        // Remove incomplete empty AI bubble cleanly so corrupted turns never stay in state
        setMessages((prev) =>
          prev.filter((m) => m.id !== assistantId || m.content.trim().length > 0)
        );
      } finally {
        setStreaming(false);
      }
    },
    [input, streaming, messages, cachedProfilePayload, cachedChartSummary, profile.language]
  );

  const handleClear = () => {
    cancelScopedRequest(CHAT_ABORT_SCOPE);
    setStreaming(false);
    setError(null);
    setLastFailedPrompt(null);
    setMessages([]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const quickChips = QUICK_PROMPTS[profile.language] || QUICK_PROMPTS.en;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="glass-panel flex h-[calc(100vh-140px)] min-h-[580px] flex-col overflow-hidden rounded-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={GURU_MEDALLION_IMG}
            alt="AstroMind Master"
            referrerPolicy="no-referrer"
            className="h-10 w-10 shrink-0 rounded-full border border-[#E5C158]/35 object-cover"
          />
          <div className="min-w-0">
            <h1 className="truncate font-serif text-xl font-semibold text-white">
              AstroMind Consultation
            </h1>
            <p className="truncate text-[11px] text-slate-400">
              Clear, honest real-life guidance tailored for {profile.name}
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-rose-400/40 hover:text-rose-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="cosmic-scroll flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {messages.length === 0 && (
          <div className="mx-auto max-w-2xl py-8 text-center">
            <h2 className="font-serif text-2xl font-semibold text-[#F0D788]">
              Vanakkam, {profile.name}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Ask freely about your career, finances, marriage, family, or upcoming life shifts. You&apos;ll get warm, direct answers about what will actually happen in your real life — with no confusing jargon.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendMessage(chip)}
                  className="rounded-xl border border-[#E5C158]/25 bg-[#E5C158]/[0.06] px-3.5 py-2 text-xs text-[#F0D788] transition hover:border-[#E5C158]/55 hover:bg-[#E5C158]/15"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => {
          const isActiveStream = streaming && m.role === 'assistant' && idx === messages.length - 1;
          return (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#E5C158]/18 text-white border border-[#E5C158]/30'
                    : 'bg-white/[0.04] text-slate-100 border border-white/[0.08]'
                }`}
              >
                {m.role === 'assistant' ? (
                  m.content ? (
                    <div className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 prose-headings:text-[#F0D788]">
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                      {isActiveStream && (
                        <span
                          aria-hidden="true"
                          className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[#E5C158] align-middle shadow-[0_0_10px_#E5C158]"
                        />
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs text-slate-300">
                      <span className="inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-[#E5C158] shadow-[0_0_10px_#E5C158]" />
                      {profile.language === 'ta' ? 'பதில் வருகிறது...' : 'Responding live...'}
                    </span>
                  )
                ) : (
                  <p>{m.content}</p>
                )}
                <p className="mt-1.5 text-right font-mono text-[10px] text-slate-500">
                  {m.timestamp}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={scrollEndRef} />
      </div>

      {/* Friendly error + 1-click Retry */}
      {error && (
        <div className="mx-5 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          <span>{error}</span>
          {lastFailedPrompt && (
            <button
              type="button"
              onClick={() => void sendMessage(lastFailedPrompt, true)}
              disabled={streaming}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-300/40 bg-rose-500/20 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-500/30 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Quick chips bar when active */}
      {messages.length > 0 && (
        <div className="cosmic-scroll flex items-center gap-2 overflow-x-auto border-t border-white/[0.05] px-5 pt-2.5">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={streaming}
              onClick={() => void sendMessage(chip)}
              className="shrink-0 rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-[#E5C158]/40 hover:text-[#F0D788] disabled:opacity-50 whitespace-nowrap"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex items-center gap-2.5 p-4"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            profile.language === 'ta'
              ? 'உங்கள் வாழ்க்கை கேள்வியை எளிமையாக தமிழில் கேளுங்கள்...'
              : 'Ask about career, money, love, family, or timing...'
          }
          className="flex-1 rounded-xl border border-white/10 bg-[#080C1D]/90 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#E5C158]/60"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F0D788] to-[#C99D31] text-[#05060F] transition hover:brightness-110 disabled:opacity-45"
          aria-label="Send question"
        >
          <Send className={`h-4 w-4 ${streaming ? 'animate-pulse' : ''}`} />
        </button>
      </form>
    </motion.div>
  );
}
