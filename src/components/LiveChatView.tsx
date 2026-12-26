import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Send, Trash2 } from 'lucide-react';
import { BirthProfile, ChatMessage, JathagamChart } from '../types/astro';
import { buildChartSummaryForAI } from '../lib/vedicEngine';
import { GURU_MEDALLION_IMG } from '../lib/constants';

interface LiveChatViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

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

export function LiveChatView({ profile, chart }: LiveChatViewProps) {
  const storageKey = `astromind_chat_${profile.id}`;
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as ChatMessage[]) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setMessages(saved ? (JSON.parse(saved) as ChatMessage[]) : []);
    } catch {
      setMessages([]);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {
      // ignore storage quota errors
    }
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, storageKey]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || streaming) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    const assistantId = `a-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages([...nextHistory, placeholderMsg]);
    setInput('');
    setStreaming(true);
    setError(null);

    try {
      const res = await fetch('/api/astro/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: cachedProfilePayload,
          chartSummary: cachedChartSummary,
          // Keep latest 10 turns for sub-500ms low-latency streaming
          messages: nextHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          language: profile.language,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Could not reach AstroMind server.');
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
            const parsed = JSON.parse(payload) as { text?: string; error?: string; done?: boolean };
            if (parsed.error) {
              setError(parsed.error);
            } else if (parsed.text) {
              accumulated += parsed.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m))
              );
            }
          } catch {
            // ignore partial JSON frames
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Streaming failed.';
      setError(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.content.length > 0));
    } finally {
      setStreaming(false);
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
            onClick={() => setMessages([])}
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
                  onClick={() => sendMessage(chip)}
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

      {error && (
        <div className="mx-5 mb-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
          {error}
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
              onClick={() => sendMessage(chip)}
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
          sendMessage();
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
