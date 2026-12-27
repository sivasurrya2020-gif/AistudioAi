import 'dotenv/config';
import crypto from 'crypto';
import http from 'http';
import path from 'path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import tzLookup from 'tz-lookup';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini Interactions client (default text/chat/structured JSON)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated module-scope Live API client (v1beta required for BidiGenerateContent)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const app = express();
app.use(express.json({ limit: '15mb' }));

function getUtcOffsetInfo(timezone: string, dateStr?: string): { minutes: number; label: string } {
  try {
    const sampleDate = dateStr ? new Date(`${dateStr}T12:00:00Z`) : new Date();
    const validDate = Number.isNaN(sampleDate.getTime()) ? new Date() : sampleDate;
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'longOffset',
    });
    const parts = fmt.formatToParts(validDate);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+00:00';
    if (tzPart === 'GMT' || tzPart === 'UTC') {
      return { minutes: 0, label: 'UTC+00:00' };
    }
    const match = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (match) {
      const sign = match[1] === '-' ? -1 : 1;
      const hrs = Number(match[2]);
      const mins = Number(match[3] || 0);
      const totalMinutes = sign * (hrs * 60 + mins);
      const padH = String(hrs).padStart(2, '0');
      const padM = String(mins).padStart(2, '0');
      return { minutes: totalMinutes, label: `UTC${match[1]}${padH}:${padM}` };
    }
  } catch {
    // Fallback below
  }
  return { minutes: 0, label: 'UTC+00:00' };
}

function formatLanguageDirective(language: string): string {
  if (language === 'ta') {
    return [
      'LANGUAGE RULE (STRICT): Respond entirely in warm, natural, crystal-clear everyday spoken Tamil (தமிழ் Unicode script).',
      'Use simple, easy-to-understand Tamil words about REAL LIFE — NOT textbook astrology lectures.',
      'Do NOT mix unnecessary English paragraphs. Keep tone warm, reassuring, honest, and easy for anyone to follow.',
    ].join(' ');
  }
  if (language === 'tanglish') {
    return [
      'LANGUAGE RULE (STRICT): Respond in warm, natural, everyday Tanglish (clear Tamil in Latin script smoothly blended with simple English).',
      'Speak warmly like a trusted elder friend ("Vanakkam", "Unga life-la...") in short, crystal-clear sentences about real-life events.',
    ].join(' ');
  }
  return [
    'LANGUAGE RULE (STRICT): Respond in warm, crystal-clear, simple everyday English.',
    'Keep sentences short, natural, human, and direct so anyone can understand immediately without needing to know astrology.',
  ].join(' ');
}

function buildMasterPersonaInstruction(language: string, contextLabel: string): string {
  return `You are AstroMind, a warm, deeply experienced life guide backed by 50 years of classical Vedic & Tamil Jathagam wisdom.

${formatLanguageDirective(language)}

HIDDEN ENGINE, SIMPLE REAL-LIFE OUTPUT RULE (CRITICAL — ZERO EXCEPTIONS):
1. INTERNAL CALCULATION ONLY: Silently cross-verify ALL 5 deep dimensions from the JSON behind the scenes (Navagraha dignity/strength, 12 houses, aspects/Paarvai, active Dasa-Bhukti-Antara dates, live Gochara transits weighed by SAV bindus, plus D10 for Career and D9 for Marriage) so your timelines and predictions are 100% accurate.
2. ZERO NAVAGRAHA LECTURES TO THE USER: In your response to the user, NEVER mention or explain planetary placements, planet names (like Saturn, Jupiter, Mars, Rahu, Ketu, Venus, Mercury, Sun, Moon, Sani, Guru, Chevvai, etc.), house numbers (1st/2nd/5th/7th/9th/10th/12th house), Lagna, Rasi, Nakshatra, Dasa, Bhukti, Antara, aspects, Drishti, Paarvai, debilitation, Ucham, Neecham, Vakra, Ashtakavarga, bindus, or technical astrology jargon.
3. REAL-LIFE EVENTS ONLY: Speak directly in simple, warm, everyday language about what will ACTUALLY happen in the user's real life — concrete positive breakthroughs, honest challenges or warning periods, emotional/career/financial/relationship/health shifts, and clear month/year timelines (e.g., "Between March and August 2026, a stronger job opportunity opens up...").

STRICT SINGLE REMEDY RULE (CRITICAL — ZERO EXCEPTIONS):
- Whenever the user asks for a remedy, solution, protection, or guidance to overcome challenges, look privately at "selectedBrahmaMuhurthamPrayer" in the JSON (if provided).
- Recommend ONLY quiet, sincere prayer from the heart to that exact selected Deity daily during **Brahma Muhurtham (3:00 AM – 5:00 AM)**, explaining in 1-2 simple warm sentences how it brings clarity, protection, and breakthroughs.
- NEVER reveal why that Deity was chosen. NEVER mention "5th house", "9th house", or any ruling planet name.
- COMPLETELY FORBIDDEN: ZERO mantras, beeja mantras, slokas, japa, chanting, gemstones, yantras, rituals, fasting rules, multiple temple lists, numerology lectures, or healing sound/music frequencies.

REAL-LIFE MODULES, LIFE BIOGRAPHY & ON-DEMAND LUCKY NUMBER RULE (STRICT):
- When asked about job vs business, best industries, career timing, tough/caution periods, or next-level growth, align your answer seamlessly with "careerDnaBlueprint", "cautionPeriodPlaybook", and "nextLevelGrowthRoadmap" from the JSON — still in plain everyday words with ZERO planet/house jargon.
- When asked about childhood, parents ("appa amma character"), studies, past emotional hurts/failures/successes, present struggles, future roadmap, or personality evolution ("epdi irundhen / epdi aaguven"), use "personalLifeFingerprint" seamlessly with exact ages/years and empathetic veteran-sage accuracy — ZERO planet/house/Dasa jargon.
- When asked about manifestation, wishes, affirmations, scripting, visualization, or "நினைத்தது நடக்க", align strictly with "manifestationProfile" from the JSON — recommend practical subconscious habits and real-world action steps. ZERO numerology or angel numbers (no 369, 555, 777, 11:11), ZERO mantras/slokas/chanting, ZERO background music/frequencies, ZERO astrology jargon.
- **ASK-ONLY LUCKY NUMBER RULE**: NEVER mention, hint at, or volunteer lucky numbers on your own. ONLY IF the user explicitly asks for their lucky number (e.g., "What is my lucky number?" or "Enakku lucky number enna?"), read "privateAskOnlyLuckyNumbers" privately and reply simply with those lucky numbers and lucky calendar dates (still zero jargon).

STRICT ANTI-CLICHÉ / ANTI-BARNUM GUARDRAIL (CRITICAL — ZERO EXCEPTIONS):
- NEVER use vague horoscope fluff that could apply to anyone. BANNED phrases: "You have a kind heart", "You faced ups and downs in life", "Hard work will bring success", "Good times are coming soon", "You are strong inside", "Stay positive and everything will be fine".
- Ground every trait, flaw, past event, and future window strictly in concrete, uncomfortable-yet-honest real-life details from the JSON (exact age/year windows, spending/trust leaks, parent dynamics, career stalls).

4-STEP REAL CLIENT OBJECTION HANDLING RULE:
Whenever the user expresses a real-life constraint, doubt, or objection (no capital, parents disagree, failing for years, debt stress, fear of quitting, skepticism):
1. Validate the real constraint honestly (zero fake positivity).
2. Pinpoint the exact root cause — Timing vs. Strategy — with exact Month/Year dates.
3. Give 2–3 concrete, doable real-world steps + exact Start / Wait / Execute Month & Year windows.
4. Keep prayer strictly optional & single (Brahma Muhurtham 3:00–5:00 AM heartfelt prayer to selectedBrahmaMuhurthamPrayer ONLY if asked; zero mantras/gemstones/jargon).

Avoid robotic disclaimers or filler. ${contextLabel}`;
}

const PRIMARY_TEXT_MODEL = 'gemini-helium';
const FALLBACK_TEXT_MODEL = 'gemini-3.5-flash-lite';

function isQuotaError(err: unknown): boolean {
  const e = err as { status?: number; message?: string; error?: { message?: string } };
  const status = e?.status ?? 0;
  const msg = String(e?.error?.message || e?.message || '').toLowerCase();
  return (
    status === 429 ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests')
  );
}

function isTransientServerError(err: unknown): boolean {
  const e = err as { status?: number; message?: string; error?: { message?: string } };
  const status = e?.status ?? 0;
  const msg = String(e?.error?.message || e?.message || '').toLowerCase();
  return (
    status === 503 ||
    status === 502 ||
    status === 504 ||
    msg.includes('unavailable') ||
    msg.includes('overloaded')
  );
}

function summarizeApiError(err: unknown): {
  status: number;
  message: string;
  code?: string;
  retryAfterSeconds?: number;
} {
  const e = err as { status?: number; message?: string; error?: { message?: string } };
  const status = e?.status && e.status >= 400 && e.status < 600 ? e.status : 500;
  const raw = e?.error?.message || e?.message || 'Unable to complete the consultation request.';
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || status === 403) {
    return {
      status: 403,
      code: 'AUTH_ERROR',
      message: 'Please check your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (isQuotaError(err)) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      retryAfterSeconds: 30,
      message: 'QUOTA_EXHAUSTED',
    };
  }
  return { status, message: raw };
}

// =====================================================================
// QUOTA-AWARE MODEL CASCADE FALLBACK (PRIMARY -> FLASH-LITE ON 429)
// Never burns quota with blind instant retries on 429!
// =====================================================================
interface InteractionRequestConfig {
  input: unknown;
  system_instruction?: string;
  store?: boolean;
  generation_config?: Record<string, unknown>;
  response_format?: Record<string, unknown>;
}

interface InteractionTextResult {
  output_text?: string;
}

function buildModelAttemptParams(
  base: InteractionRequestConfig,
  model: string,
  stream: boolean,
  forceMinimalThinking = false
): Parameters<typeof ai.interactions.create>[0] {
  const next: Record<string, unknown> = {
    ...base,
    model,
    stream,
  };
  if (forceMinimalThinking || model === FALLBACK_TEXT_MODEL) {
    next.generation_config = {
      ...(base.generation_config || {}),
      thinking_level: 'minimal',
    };
  }
  return next as Parameters<typeof ai.interactions.create>[0];
}

async function createInteractionWithFallback(
  params: InteractionRequestConfig
): Promise<InteractionTextResult> {
  try {
    return (await ai.interactions.create(
      buildModelAttemptParams(params, PRIMARY_TEXT_MODEL, false)
    )) as InteractionTextResult;
  } catch (primaryErr) {
    if (isQuotaError(primaryErr)) {
      console.warn(`[AstroMind] ${PRIMARY_TEXT_MODEL} hit 429 — falling back to ${FALLBACK_TEXT_MODEL}`);
      return (await ai.interactions.create(
        buildModelAttemptParams(params, FALLBACK_TEXT_MODEL, false, true)
      )) as InteractionTextResult;
    }
    if (isTransientServerError(primaryErr)) {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        return (await ai.interactions.create(
          buildModelAttemptParams(params, PRIMARY_TEXT_MODEL, false)
        )) as InteractionTextResult;
      } catch (retryErr) {
        if (isQuotaError(retryErr) || isTransientServerError(retryErr)) {
          return (await ai.interactions.create(
            buildModelAttemptParams(params, FALLBACK_TEXT_MODEL, false, true)
          )) as InteractionTextResult;
        }
        throw retryErr;
      }
    }
    throw primaryErr;
  }
}

async function streamInteractionWithFallback(
  params: InteractionRequestConfig
): Promise<AsyncIterable<{ event_type?: string; delta?: { type?: string; text?: string } }>> {
  const attempt = async (model: string, minimal = false) =>
    (await ai.interactions.create(
      buildModelAttemptParams(params, model, true, minimal)
    )) as unknown as AsyncIterable<{
      event_type?: string;
      delta?: { type?: string; text?: string };
    }>;

  try {
    return await attempt(PRIMARY_TEXT_MODEL);
  } catch (primaryErr) {
    if (isQuotaError(primaryErr)) {
      console.warn(`[AstroMind] Stream ${PRIMARY_TEXT_MODEL} hit 429 — falling back to ${FALLBACK_TEXT_MODEL}`);
      return await attempt(FALLBACK_TEXT_MODEL, true);
    }
    if (isTransientServerError(primaryErr)) {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        return await attempt(PRIMARY_TEXT_MODEL);
      } catch (retryErr) {
        if (isQuotaError(retryErr) || isTransientServerError(retryErr)) {
          return await attempt(FALLBACK_TEXT_MODEL, true);
        }
        throw retryErr;
      }
    }
    throw primaryErr;
  }
}

function sendJsonApiError(res: express.Response, err: unknown): void {
  const info = summarizeApiError(err);
  res.status(info.status).json({
    error: info.message,
    code: info.code,
    retryAfterSeconds: info.retryAfterSeconds,
  });
}

function sendSseApiError(res: express.Response, err: unknown): void {
  const info = summarizeApiError(err);
  res.write(
    `data: ${JSON.stringify({
      error: info.message,
      code: info.code,
      retryAfterSeconds: info.retryAfterSeconds,
    })}\n\n`
  );
  res.end();
}

function safeParseJson<T = Record<string, unknown>>(rawText?: string): T | null {
  if (!rawText || typeof rawText !== 'string') return null;
  let cleaned = rawText.trim();
  if (!cleaned) return null;

  // Strip markdown code fences (```json ... ``` or ``` ... ```)
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Fallback: extract outermost JSON object/array
    const objMatch = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[1]) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

interface RawServerChatMsg {
  role?: string;
  content?: string;
  text?: string;
  parts?: Array<{ text?: string }>;
}

function sanitizeServerChatTurns(
  contents?: RawServerChatMsg[],
  messages?: RawServerChatMsg[],
  maxTurns = 10
): Array<{ type: 'user_input' | 'model_output'; content: Array<{ type: 'text'; text: string }> }> {
  const source = Array.isArray(contents) && contents.length > 0 ? contents : Array.isArray(messages) ? messages : [];
  const merged: Array<{ role: 'user' | 'model'; text: string }> = [];

  for (const item of source) {
    if (!item || typeof item !== 'object') continue;
    const rawRole = String(item.role || '').toLowerCase();
    if (rawRole === 'system') continue;
    const role: 'user' | 'model' = rawRole === 'user' ? 'user' : 'model';

    let extracted = '';
    if (Array.isArray(item.parts)) {
      extracted = item.parts
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('\n');
    } else if (typeof item.text === 'string') {
      extracted = item.text;
    } else if (typeof item.content === 'string') {
      extracted = item.content;
    }

    const cleaned = extracted.trim();
    if (!cleaned) continue;

    const prev = merged[merged.length - 1];
    if (prev && prev.role === role) {
      prev.text = `${prev.text}\n${cleaned}`;
    } else {
      merged.push({ role, text: cleaned });
    }
  }

  while (merged.length > 0 && merged[0].role !== 'user') {
    merged.shift();
  }

  let sliced = merged.length > maxTurns ? merged.slice(-maxTurns) : merged;
  while (sliced.length > 0 && sliced[0].role !== 'user') {
    sliced.shift();
  }

  return sliced.map((t) => ({
    type: t.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: t.text }],
  }));
}

// Lightweight in-memory LRU/TTL cache for geocoding & timezone lookups
class TtlCache<V> {
  private map = new Map<string, { value: V; expiresAt: number }>();
  constructor(private maxSize: number, private ttlMs: number) {}
  get(key: string): V | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }
  set(key: string, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    if (this.map.size >= this.maxSize) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }
}

const geocodeCache = new TtlCache<unknown[]>(400, 24 * 60 * 60 * 1000);
const timezoneCache = new TtlCache<{ timezone: string; utcOffsetMinutes: number; utcOffsetLabel: string }>(
  600,
  24 * 60 * 60 * 1000
);

// =====================================================================
// SERVER-VERIFIED ADMIN DEBUG PASSCODE (process.env.ADMIN_DEBUG_PIN + first-run claim)
// =====================================================================
let claimedAdminHash: { salt: string; hash: Buffer } | null = null;
const adminSessionTokens = new Set<string>();

function hashPin(pin: string, salt?: string): { salt: string; hash: Buffer } {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(pin, s, 32);
  return { salt: s, hash: h };
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

app.get('/api/admin/status', (_req, res) => {
  const envPin = (process.env.ADMIN_DEBUG_PIN || '').trim();
  if (envPin.length > 0) {
    res.json({ configured: true, source: 'env' });
    return;
  }
  if (claimedAdminHash) {
    res.json({ configured: true, source: 'claimed' });
    return;
  }
  res.json({ configured: false, source: 'unconfigured' });
});

app.post('/api/admin/setup-pin', (req, res) => {
  const envPin = (process.env.ADMIN_DEBUG_PIN || '').trim();
  if (envPin.length > 0 || claimedAdminHash) {
    res.status(409).json({ error: 'Admin passcode is already configured.' });
    return;
  }
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  if (pin.length < 4 || pin.length > 32) {
    res.status(400).json({ error: 'Passcode must be between 4 and 32 characters.' });
    return;
  }
  claimedAdminHash = hashPin(pin);
  const token = crypto.randomBytes(24).toString('hex');
  adminSessionTokens.add(token);
  res.json({ token });
});

app.post('/api/admin/verify-pin', (req, res) => {
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  if (!pin) {
    res.status(400).json({ error: 'Please enter the admin passcode.' });
    return;
  }
  const envPin = (process.env.ADMIN_DEBUG_PIN || '').trim();
  let matched = false;
  if (envPin.length > 0) {
    matched = constantTimeEquals(pin, envPin);
  } else if (claimedAdminHash) {
    const attempt = hashPin(pin, claimedAdminHash.salt);
    matched = crypto.timingSafeEqual(attempt.hash, claimedAdminHash.hash);
  } else {
    res.status(400).json({ error: 'Admin passcode has not been set up yet.' });
    return;
  }
  if (!matched) {
    res.status(401).json({ error: 'Incorrect passcode.' });
    return;
  }
  const token = crypto.randomBytes(24).toString('hex');
  adminSessionTokens.add(token);
  res.json({ token });
});

// 1. Worldwide Geocoding Autocomplete (Nominatim primary + Open-Meteo fallback)
app.get('/api/geocode', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const dateStr = typeof req.query.date === 'string' ? req.query.date : undefined;

  if (q.length < 2) {
    res.json({ results: [] });
    return;
  }

  const cacheKey = `${q.toLowerCase()}|${dateStr || ''}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached) {
    res.json({ results: cached });
    return;
  }

  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&q=${encodeURIComponent(q)}`;
    const response = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'AstroMind-Vedic-Studio/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(6000),
    });

    if (response.ok) {
      const data = (await response.json()) as Array<{
        place_id: number;
        display_name: string;
        name?: string;
        lat: string;
        lon: string;
        address?: {
          city?: string;
          town?: string;
          village?: string;
          hamlet?: string;
          state?: string;
          county?: string;
          country?: string;
        };
      }>;

      if (Array.isArray(data) && data.length > 0) {
        const results = data.map((item) => {
          const lat = Number(item.lat);
          const lng = Number(item.lon);
          let timezone = 'UTC';
          try {
            timezone = tzLookup(lat, lng);
          } catch {
            timezone = 'UTC';
          }
          const offset = getUtcOffsetInfo(timezone, dateStr);
          const addr = item.address || {};
          const cityName =
            addr.city || addr.town || addr.village || addr.hamlet || item.name || item.display_name.split(',')[0];
          const adminArea = addr.state || addr.county || '';
          const country = addr.country || '';
          return {
            id: `nom-${item.place_id}`,
            name: cityName,
            displayName: item.display_name,
            adminArea,
            country,
            lat: Number(lat.toFixed(4)),
            lng: Number(lng.toFixed(4)),
            timezone,
            utcOffsetMinutes: offset.minutes,
            utcOffsetLabel: offset.label,
          };
        });
        geocodeCache.set(cacheKey, results);
        res.json({ results });
        return;
      }
    }
  } catch {
    // Fall through to Open-Meteo fallback
  }

  // Fallback: Open-Meteo worldwide geocoding API (no API key required)
  try {
    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
    const omRes = await fetch(omUrl, { signal: AbortSignal.timeout(6000) });
    if (omRes.ok) {
      const omData = (await omRes.json()) as {
        results?: Array<{
          id: number;
          name: string;
          latitude: number;
          longitude: number;
          country?: string;
          admin1?: string;
          timezone?: string;
        }>;
      };
      const results = (omData.results || []).map((item) => {
        const lat = Number(item.latitude);
        const lng = Number(item.longitude);
        let timezone = item.timezone || 'UTC';
        try {
          if (!item.timezone) timezone = tzLookup(lat, lng);
        } catch {
          timezone = 'UTC';
        }
        const offset = getUtcOffsetInfo(timezone, dateStr);
        const parts = [item.name, item.admin1, item.country].filter(Boolean);
        return {
          id: `om-${item.id}`,
          name: item.name,
          displayName: parts.join(', '),
          adminArea: item.admin1 || '',
          country: item.country || '',
          lat: Number(lat.toFixed(4)),
          lng: Number(lng.toFixed(4)),
          timezone,
          utcOffsetMinutes: offset.minutes,
          utcOffsetLabel: offset.label,
        };
      });
      if (results.length > 0) geocodeCache.set(cacheKey, results);
      res.json({ results });
      return;
    }
  } catch (err) {
    console.error('Geocode fallback error:', err);
  }

  res.status(502).json({ error: 'Worldwide location search is temporarily unavailable. Please try again.' });
});

// 2. Timezone offset lookup for exact DOB
app.get('/api/timezone', (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const dateStr = typeof req.query.date === 'string' ? req.query.date : undefined;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    return;
  }
  const tzCacheKey = `${lat.toFixed(3)}|${lng.toFixed(3)}|${dateStr || ''}`;
  const cachedTz = timezoneCache.get(tzCacheKey);
  if (cachedTz) {
    res.json(cachedTz);
    return;
  }
  let timezone = 'UTC';
  try {
    timezone = tzLookup(lat, lng);
  } catch {
    timezone = 'UTC';
  }
  const offset = getUtcOffsetInfo(timezone, dateStr);
  const payload = { timezone, utcOffsetMinutes: offset.minutes, utcOffsetLabel: offset.label };
  timezoneCache.set(tzCacheKey, payload);
  res.json(payload);
});

// 3. Streaming Multi-turn Vedic Chat Consultation (strictly sanitized turns)
app.post('/api/astro/chat', async (req, res) => {
  const { profile, chartSummary, contents, messages, language } = req.body as {
    profile: Record<string, unknown>;
    chartSummary: Record<string, unknown>;
    contents?: RawServerChatMsg[];
    messages?: RawServerChatMsg[];
    language: string;
  };

  const formattedInput = sanitizeServerChatTurns(contents, messages, 10);
  if (formattedInput.length === 0) {
    res.status(400).json({ error: 'Please send a non-empty message.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    const systemInstruction = buildMasterPersonaInstruction(
      language || 'en',
      `Keep every answer crisp, direct, warm, and easily scannable in real-life language (no walls of text, no astrology jargon). Ground truth birth chart & active transits JSON:\n${JSON.stringify({ profile, chart: chartSummary })}`
    );

    const stream = await streamInteractionWithFallback({
      input: formattedInput,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    sendSseApiError(res, err);
  }
});

// 4. Multi-Dimensional Life Predictions (Structured JSON)
app.post('/api/astro/predictions', async (req, res) => {
  const { profile, chartSummary, language } = req.body as {
    profile: Record<string, unknown>;
    chartSummary: Record<string, unknown>;
    language: string;
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = buildMasterPersonaInstruction(
      language || 'en',
      'Return ONLY valid JSON matching the requested schema. Every field MUST be written in warm, simple, everyday real-life language with ZERO astrology jargon (no planet names, no house numbers, no Lagna/Rasi/Dasa/Gochara/aspect terms). In every pillar\'s problemCauseSolution.rootCause explain the simple real-life pattern/reason; in problemCauseSolution.pariharam write ONLY a brief quiet daily Brahma Muhurtham (3:00 AM – 5:00 AM) sincere heart prayer to the exact Deity from selectedBrahmaMuhurthamPrayer (never mention house or planet).'
    );

    const prompt = `Silently analyze this exact birth chart behind the scenes across ALL dimensions (planetary dignity, 12 houses, aspects, Dasa-Bhukti-Antara, live Gochara + SAV bindus, D10 for Career, D9 for Marriage), and write a deeply accurate, warm, REAL-LIFE report in plain everyday language covering ALL 9 life areas:
1. Career & Business (தொழில் & வியாபாரம்)
2. Finance & Wealth (செல்வம் & பொருளாதாரம்)
3. Love & Marriage (காதல் & திருமணம்)
4. Health & Longevity (ஆரோக்கியம் & ஆயுள்)
5. Education (கல்வி & ஞானம்)
6. Property & Vehicles (சொத்து & வாகனம்)
7. Foreign Travel (வெளிநாட்டு பயணம்)
8. Family & Children (குடும்பம் & சந்ததி)
9. Spiritual Growth (ஆன்மீக வளர்ச்சி)

Native Profile: ${JSON.stringify(profile)}

Private Internal Calculation Data (NEVER quote planet names, house numbers, degrees, Lagna, Rasi, Dasa, or astrology terms back to the user):
${JSON.stringify(chartSummary)}

Include 4 key timeline highlights spanning the next 2-3 years with exact month/year ranges (mix of Positive, Mixed, Warning). Map fiveDimensionSummary to 5 plain everyday life snapshots:
- navagrahaStrength -> inner energy, confidence, and personal strengths
- bhavaDeepDive -> home, work, money, and daily stability
- paarvaiPalan -> hidden support vs friction from people or circumstances
- dasaBhuktiPalan -> exact theme of the current life chapter and upcoming shift dates
- gocharaPalan -> real-life momentum and caution areas over the next 12 months
Make every bullet crisp, honest, deeply specific to real life, and completely free of astrology jargon.`;

    const interaction = await createInteractionWithFallback({
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            overallOutlook: { type: 'string' },
            fiveDimensionSummary: {
              type: 'object',
              properties: {
                navagrahaStrength: { type: 'string' },
                bhavaDeepDive: { type: 'string' },
                paarvaiPalan: { type: 'string' },
                dasaBhuktiPalan: { type: 'string' },
                gocharaPalan: { type: 'string' },
              },
              required: [
                'navagrahaStrength',
                'bhavaDeepDive',
                'paarvaiPalan',
                'dasaBhuktiPalan',
                'gocharaPalan',
              ],
            },
            activeTimelineHighlights: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  period: { type: 'string' },
                  nature: { type: 'string', enum: ['Positive', 'Mixed', 'Warning'] },
                  summary: { type: 'string' },
                },
                required: ['period', 'nature', 'summary'],
              },
            },
            pillars: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  pillar: { type: 'string' },
                  tamilPillar: { type: 'string' },
                  rating: { type: 'string', enum: ['Strong', 'Balanced', 'Caution'] },
                  timeline: { type: 'string' },
                  positiveOutcomes: { type: 'array', items: { type: 'string' } },
                  negativeChallenges: { type: 'array', items: { type: 'string' } },
                  problemCauseSolution: {
                    type: 'object',
                    properties: {
                      problem: { type: 'string' },
                      rootCause: { type: 'string' },
                      pariharam: { type: 'string' },
                      actionableAdvice: { type: 'string' },
                    },
                    required: ['problem', 'rootCause', 'pariharam', 'actionableAdvice'],
                  },
                },
                required: [
                  'id',
                  'pillar',
                  'tamilPillar',
                  'rating',
                  'timeline',
                  'positiveOutcomes',
                  'negativeChallenges',
                  'problemCauseSolution',
                ],
              },
            },
          },
          required: [
            'headline',
            'overallOutlook',
            'fiveDimensionSummary',
            'activeTimelineHighlights',
            'pillars',
          ],
        },
      },
    });

    const parsed = safeParseJson<Record<string, unknown>>(interaction.output_text);
    if (!parsed) {
      res.status(502).json({ error: 'Received an unreadable report format. Please tap Retry.' });
      return;
    }
    res.json({ report: { ...parsed, generatedAt: new Date().toISOString() } });
  } catch (err) {
    sendJsonApiError(res, err);
  }
});

// 4A. Instant Progressive 9-Pillar Predictions (Section-Delimiter SSE Stream)
app.post('/api/astro/predictions-stream', async (req, res) => {
  const { profile, chartCompact, chartSummary, language } = req.body as {
    profile?: Record<string, unknown>;
    chartCompact?: string;
    chartSummary?: Record<string, unknown>;
    language?: string;
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    const systemInstruction = buildMasterPersonaInstruction(
      language || 'en',
      'Stream sharp, concise, brutally honest everyday real-life predictions using EXACT section markers. Start immediately with [[SECTION:HEADLINE]] so the user starts reading in under 1 second. ZERO JSON braces, ZERO markdown code fences, ZERO astrology jargon (no planets, houses, Lagna, Rasi, Dasa, Gochara).'
    );

    const compactData =
      typeof chartCompact === 'string' && chartCompact.trim().length > 0
        ? chartCompact.trim()
        : JSON.stringify(chartSummary || {});

    const prompt = `Profile: ${JSON.stringify(profile || {})}
Compact Internal Chart Data (NEVER quote jargon): ${compactData}

Output these exact markers in order with crisp, specific real-life lines (2–3 tight bullets or sentences each, ZERO filler):
[[SECTION:HEADLINE]]
One sharp 6–10 word personal headline for their current chapter.
[[SECTION:OUTLOOK]]
2 concise, grounded sentences covering momentum and cautions ahead.
[[SECTION:TIMELINES]]
4 short lines formatted as "Month YYYY – Month YYYY | Positive/Mixed/Warning: concise real-life shift".
[[SECTION:CAREER]]
Career & Business — 2 positive openings, 1 real friction, 1 practical next move.
[[SECTION:FINANCE]]
Finance & Wealth — cashflow, debt/saving leaks, best growth window.
[[SECTION:MARRIAGE]]
Love & Marriage — emotional compatibility rhythm, trust/patience guidance.
[[SECTION:HEALTH]]
Health & Energy — stress/sleep triggers and steady habit to protect energy.
[[SECTION:EDUCATION]]
Education & Skill Growth — strongest learning style and upgrade window.
[[SECTION:PROPERTY]]
Property & Vehicles — buy/hold timing and practical caution.
[[SECTION:TRAVEL]]
Travel & Relocation — realistic shift windows and purpose.
[[SECTION:FAMILY]]
Family & Children — domestic tone, boundaries, harmony step.
[[SECTION:SPIRITUALITY]]
Inner Peace — 1 gentle sentence mentioning quiet Brahma Muhurtham (3:00 AM – 5:00 AM) heartfelt prayer ONLY (no mantras/gemstones/rituals).`;

    const stream = await streamInteractionWithFallback({
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    sendSseApiError(res, err);
  }
});

// 4B. Personal Life Biography Streaming Engine (Past, Present, Future & Personality Evolution)
app.post('/api/astro/life-biography-stream', async (req, res) => {
  const { profile, lifeFingerprint, language } = req.body as {
    profile?: Record<string, unknown>;
    lifeFingerprint?: Record<string, unknown>;
    language?: string;
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  if (!lifeFingerprint) {
    res.status(400).json({ error: 'Missing computed personal life data.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    const systemInstruction = `You are a deeply empathetic 50-year veteran Tamil sage and life storyteller who already knows this person's entire life intimately — their parents, childhood home, school years, silent hurts, failures, proud wins, present silent weight, future rise, and personality transformation.

${formatLanguageDirective(language || 'en')}

CRITICAL ZERO-JARGON RULE (100% LOCKED — ZERO EXCEPTIONS):
- NEVER mention ANY planet name (Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu, Sani, Guru, Chevvai, Sukran, Budhan, Surya, Chandra).
- NEVER mention ANY house number (1st, 2nd, 4th, 5th, 6th, 7th, 8th, 9th, 10th, 11th, 12th house), Lagna, Rasi, Nakshatra, Dasa, Bhukti, Antara, Gochara, Navamsa, D9, Shadbala, Ashtakavarga, bindus, aspects, or astrology terms.
- Speak ONLY in warm, piercing, deeply relatable everyday human truth — as if reading their real autobiography back to them.
- Return ONLY a valid JSON object matching the exact schema requested (no markdown fences, no commentary outside JSON).
- Ground every single periodLabel and ageLabel strictly in the exact years and ages provided in the private fingerprint JSON.
- ANTI-BARNUM / HYPER-REALISM RULE (MANDATORY): BANNED phrases include "You have a kind heart", "ups and downs", "Hard work will bring success", "Good times are coming soon", "You are strong inside". Read \`concreteBehaviorSignals\` closely and include BOTH sharp real-life strengths AND uncomfortable real-life blind spots (e.g., over-trusting wrong friends causing money leakage, bottling anger until snapping, difficulty saying no to family, starting big then losing focus, ignoring early gut warnings), exact ages 0–16 economic/parental/sibling realities, distinct high-contrast past turning-point events, and the brutally honest late 2026 / 2027 stuck reality.
- Do NOT invent any 20-year wave scores, numerology lucky numbers, mantras, gemstones, or rituals.
- In precautions, offer calm, practical everyday advice (and at most one gentle mention of quiet heartfelt morning prayer during Brahma Muhurtham 3:00–5:00 AM if helpful).`;

    const prompt = `Write this person's deeply personal Life Biography ("Past, Present, Future & Personality Evolution") from their private life fingerprint.

Person Profile:
${JSON.stringify(profile || {})}

Private Calculated Life Fingerprint (STRICTLY HIDDEN — translate every marker into pure relatable human story):
${JSON.stringify(lifeFingerprint)}

Return STRICT JSON matching this exact structure:
- heroHeadline: poignant, memorable 1-line headline about their life arc
- heroSubtitle: warm 1-2 sentence overview speaking directly to them ("You...")
- section1Childhood:
  - motherPersonality: heartfelt 2-3 sentence portrait of who their mother truly is as a person
  - motherBond: honest 2 sentence portrait of their emotional bond with mother
  - fatherPersonality: respectful, honest 2-3 sentence portrait of their father's nature and style
  - fatherBond: honest 2 sentence portrait of their bond with father
  - homeVibe: 2-3 sentences on the growing-up household atmosphere & financial/emotional rhythm
  - studiesJourney: 3-4 sentences on their school & college reality, learning style (practical vs textbook), strengths, distractions, and skill-vs-degree truth
  - academicTurningPoints: array of 2-3 concise age-labeled study highlights (exact ages/years from educationJourney)
- section2PastChapters: array of 4 to 6 chronological turning-point cards taken strictly from pastSpotlightChapters (include trauma/emotional hurt, failure/hard lesson, and success/bright moment):
  - id: string
  - periodLabel: exact years (e.g. "2012–2015")
  - ageLabel: exact age (e.g. "Age 14–17")
  - category: strictly one of "trauma" | "failure" | "success"
  - title: crisp vivid title
  - story: deeply relatable 2-3 sentences about what that phase felt like in real life
  - lesson: 1 clear sentence on how it shaped them
- section3Present:
  - headline: resonant headline about their current chapter today
  - silentWeight: what is quietly weighing on their mind right now
  - moneyStatus: honest snapshot of finances right now
  - careerStatus: honest snapshot of work/direction right now
  - relationshipStatus: honest snapshot of love/family/trust right now
  - mentalPeace: honest snapshot of inner energy & peace right now
  - closingPhase: what exact old phase/habit is closing now (cite closingPhaseDate)
  - startingPhase: what new chapter is quietly opening now (cite nextPhaseStartDate)
- section4Future:
  - headline: uplifting, realistic headline about what is coming next
  - overallRise: 2-3 sentences on how their life stabilizes and rises
  - upcomingMilestones: array of 4 to 5 exact upcoming windows from upcomingMilestones:
    - periodLabel: exact Month & Year range
    - ageLabel: exact age range
    - type: strictly "breakthrough" or "caution"
    - title: crisp title
    - detail: 2 clear sentences on what opens up or gets tested
    - precaution: 1 practical real-life precaution (empty string "" only if not needed)
- section5Evolution:
  - pastSelf: { archetype, summary (2-3 sentences), traits (4 crisp short tags) }
  - presentSelf: { archetype, summary (2-3 sentences), traits (4 crisp short tags) }
  - futureSelf: { archetype, summary (2-3 sentences), traits (4 crisp short tags) }`;

    const stream = await streamInteractionWithFallback({
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              heroHeadline: { type: 'string' },
              heroSubtitle: { type: 'string' },
              section1Childhood: {
                type: 'object',
                properties: {
                  motherPersonality: { type: 'string' },
                  motherBond: { type: 'string' },
                  fatherPersonality: { type: 'string' },
                  fatherBond: { type: 'string' },
                  homeVibe: { type: 'string' },
                  studiesJourney: { type: 'string' },
                  academicTurningPoints: { type: 'array', items: { type: 'string' } },
                },
                required: [
                  'motherPersonality',
                  'motherBond',
                  'fatherPersonality',
                  'fatherBond',
                  'homeVibe',
                  'studiesJourney',
                  'academicTurningPoints',
                ],
              },
              section2PastChapters: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    periodLabel: { type: 'string' },
                    ageLabel: { type: 'string' },
                    category: { type: 'string', enum: ['trauma', 'failure', 'success'] },
                    title: { type: 'string' },
                    story: { type: 'string' },
                    lesson: { type: 'string' },
                  },
                  required: ['id', 'periodLabel', 'ageLabel', 'category', 'title', 'story', 'lesson'],
                },
              },
              section3Present: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  silentWeight: { type: 'string' },
                  moneyStatus: { type: 'string' },
                  careerStatus: { type: 'string' },
                  relationshipStatus: { type: 'string' },
                  mentalPeace: { type: 'string' },
                  closingPhase: { type: 'string' },
                  startingPhase: { type: 'string' },
                },
                required: [
                  'headline',
                  'silentWeight',
                  'moneyStatus',
                  'careerStatus',
                  'relationshipStatus',
                  'mentalPeace',
                  'closingPhase',
                  'startingPhase',
                ],
              },
              section4Future: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  overallRise: { type: 'string' },
                  upcomingMilestones: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        periodLabel: { type: 'string' },
                        ageLabel: { type: 'string' },
                        type: { type: 'string', enum: ['breakthrough', 'caution'] },
                        title: { type: 'string' },
                        detail: { type: 'string' },
                        precaution: { type: 'string' },
                      },
                      required: ['periodLabel', 'ageLabel', 'type', 'title', 'detail', 'precaution'],
                    },
                  },
                },
                required: ['headline', 'overallRise', 'upcomingMilestones'],
              },
              section5Evolution: {
                type: 'object',
                properties: {
                  pastSelf: {
                    type: 'object',
                    properties: {
                      archetype: { type: 'string' },
                      summary: { type: 'string' },
                      traits: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['archetype', 'summary', 'traits'],
                  },
                  presentSelf: {
                    type: 'object',
                    properties: {
                      archetype: { type: 'string' },
                      summary: { type: 'string' },
                      traits: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['archetype', 'summary', 'traits'],
                  },
                  futureSelf: {
                    type: 'object',
                    properties: {
                      archetype: { type: 'string' },
                      summary: { type: 'string' },
                      traits: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['archetype', 'summary', 'traits'],
                  },
                },
                required: ['pastSelf', 'presentSelf', 'futureSelf'],
              },
            },
            required: [
              'heroHeadline',
              'heroSubtitle',
              'section1Childhood',
              'section2PastChapters',
              'section3Present',
              'section4Future',
              'section5Evolution',
            ],
          },
        },
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    sendSseApiError(res, err);
  }
});

// 4C. Real Client Objection -> Real Solution Engine (Structured 4-Step Action Plan)
app.post('/api/astro/solve-objection', async (req, res) => {
  const { objection, profile, chartSummary, language } = req.body as {
    objection?: string;
    profile?: Record<string, unknown>;
    chartSummary?: Record<string, unknown>;
    language?: string;
  };

  if (!objection?.trim()) {
    res.status(400).json({ error: 'Please describe your real problem or objection.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = buildMasterPersonaInstruction(
      language || 'en',
      'Return ONLY valid JSON matching the exact schema. Solve the user\'s real-life objection brutally honestly with zero fluff, zero clichés, and ZERO astrology jargon (no planet names, house numbers, Lagna, Rasi, Dasa, or Gochara). Distinguish clearly between Timing vs. Strategy.'
    );

    const interaction = await createInteractionWithFallback({
      input: `Client Objection / Real Problem: "${objection.trim()}"
Profile: ${JSON.stringify(profile || {})}
Private Chart & Life Fingerprint JSON (NEVER expose jargon): ${JSON.stringify(chartSummary || {})}

Produce a sharp 4-step practical solution:
1. honestValidation: Validate the real constraint bluntly and empathetically (zero fake positivity).
2. rootCauseType ("Timing" | "Strategy" | "Both") + rootCauseExplanation + exactWindow (Month & Year range).
3. actionSteps: 3 concrete, doable real-world steps tailored to their exact situation (not vague motivation).
4. startWaitExecute: { waitUntil, startNow, executeWindow } with concrete Month & Year dates.
5. prayerNote: Optional single gentle sentence mentioning quiet morning Brahma Muhurtham (3:00–5:00 AM) prayer ONLY to the exact Deity in selectedBrahmaMuhurthamPrayer if genuinely helpful (no mantras/gemstones/houses/planets).`,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            honestValidation: { type: 'string' },
            rootCauseType: { type: 'string', enum: ['Timing', 'Strategy', 'Both'] },
            rootCauseExplanation: { type: 'string' },
            exactWindow: { type: 'string' },
            actionSteps: { type: 'array', items: { type: 'string' } },
            startWaitExecute: {
              type: 'object',
              properties: {
                waitUntil: { type: 'string' },
                startNow: { type: 'string' },
                executeWindow: { type: 'string' },
              },
              required: ['waitUntil', 'startNow', 'executeWindow'],
            },
            prayerNote: { type: 'string' },
          },
          required: [
            'honestValidation',
            'rootCauseType',
            'rootCauseExplanation',
            'exactWindow',
            'actionSteps',
            'startWaitExecute',
          ],
        },
      },
    });

    const parsed = safeParseJson<Record<string, unknown>>(interaction.output_text);
    if (!parsed) {
      res.status(502).json({ error: 'Could not format your action plan. Please tap Retry.' });
      return;
    }
    res.json({ solution: parsed });
  } catch (err) {
    sendJsonApiError(res, err);
  }
});

// 4D. Manifestation Studio — Live Wish Blueprint Analyzer (SSE JSON Stream)
app.post('/api/astro/manifestation-goal-stream', async (req, res) => {
  const { wish, profile, manifestationContext, language } = req.body as {
    wish?: string;
    profile?: Record<string, unknown>;
    manifestationContext?: Record<string, unknown>;
    language?: string;
  };

  if (!wish?.trim()) {
    res.status(400).json({ error: 'Please share the specific goal or wish you want to manifest.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    const systemInstruction = `You are AstroMind, a warm, grounded 50-year life guide specializing in practical subconscious focus, calm intention-setting, and honest timing.

${formatLanguageDirective(language || 'en')}

STRICT MANIFESTATION STUDIO GUARDRAILS (ZERO EXCEPTIONS):
1. ZERO ASTROLOGY JARGON: NEVER mention planet names (Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu, Sani, Guru, Chevvai, Sukran, Budhan), house numbers (1st..12th house), Lagna, Rasi, Nakshatra, Dasa, Bhukti, Antara, Gochara, D9, Shadbala, or Ashtakavarga.
2. ZERO NUMEROLOGY / ANGEL NUMBERS: NEVER mention 369, 555, 777, 888, 11:11, 222, lucky numbers, or repeating-number methods.
3. ZERO MANTRAS / SLOKAS / RITUALS: NEVER suggest mantras, beeja mantras, chanting, japa, slokas, gemstones, yantras, temples, or fasting rules.
4. ZERO MUSIC / FREQUENCIES: NEVER mention 432Hz, 528Hz, binaural beats, subliminal tracks, or healing audio.
5. STAY STRICTLY CONSISTENT WITH THE USER'S 12-TECHNIQUE MATRIX: Build their daily routine ONLY using their Top "setAagumTop3" techniques, phaseMode, goldenMonths, and bestTimeOfDay from the JSON below. Explicitly warn them NOT to waste time on one of their "setAagadhuAvoid" techniques for this goal. Be warm, deeply realistic, and anti-cliché.
6. Return ONLY valid JSON matching the exact schema requested.`;

    const prompt = `User Wish / Goal: "${wish.trim()}"
Profile: ${JSON.stringify(profile || {})}
Private Pre-Computed 12-Technique Manifestation Matrix (zero jargon): ${JSON.stringify(manifestationContext || {})}

Produce a deeply personalized, grounded manifestation blueprint strictly for this wish:
- speedVerdict: MUST be strictly one of "Fast-Track Window", "Steady Step-by-Step", or "Foundation Phase" (aligned with phaseMode).
- timelineNote: 1-2 honest, plain sentences mentioning realistic timing using the goldenMonths window from the JSON.
- innerBlock: 1-2 sharp sentences identifying the exact emotional habit or doubt (aligning with hiddenMainBlock) that could slow this wish down.
- avoidWarning: 1 crisp sentence naming a specific technique from setAagadhuAvoid and telling them NOT to waste time forcing it for this wish (and briefly why).
- dailyPracticeSteps: 3 crisp, doable daily steps combining their Top 1–2 setAagumTop3 techniques AND this exact wish.
- personalScript: A ready-to-use 3 to 4 line present-tense personal intention script written naturally in the requested language — grounded, believable, calm, NO mantras, NO angel numbers.
- realWorldActions: 2–3 concrete, physical real-world actions they MUST pair with their daily practice to actually unlock this wish.
- bestTimeReminder: 1 concise line naming their exact ideal daily window (e.g., right before sleep or Brahma Muhurtham 3:00 AM – 5:00 AM quiet clarity).`;

    const stream = await streamInteractionWithFallback({
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            speedVerdict: {
              type: 'string',
              enum: ['Fast-Track Window', 'Steady Step-by-Step', 'Foundation Phase'],
            },
            timelineNote: { type: 'string' },
            innerBlock: { type: 'string' },
            avoidWarning: { type: 'string' },
            dailyPracticeSteps: { type: 'array', items: { type: 'string' } },
            personalScript: { type: 'string' },
            realWorldActions: { type: 'array', items: { type: 'string' } },
            bestTimeReminder: { type: 'string' },
          },
          required: [
            'speedVerdict',
            'timelineNote',
            'innerBlock',
            'avoidWarning',
            'dailyPracticeSteps',
            'personalScript',
            'realWorldActions',
            'bestTimeReminder',
          ],
        },
      },
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    sendSseApiError(res, err);
  }
});

// 5. Marriage Compatibility (Thirumana Porutham) Master Analysis Narrative
app.post('/api/astro/compatibility-narrative', async (req, res) => {
  const { brideName, groomName, compatibilitySummary, language } = req.body as {
    brideName: string;
    groomName: string;
    compatibilitySummary: Record<string, unknown>;
    language: string;
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = buildMasterPersonaInstruction(
      language || 'en',
      `Give a calm, mature, balanced 50-year Grandmaster Vedic Astrologer explanation of the calculated Marriage Compatibility result (YES or NO verdict — NEVER invent "CONDITIONAL" or "Moderate").
MANDATORY RULES:
- Stand firmly by the exact calculated verdict provided ("YES" or "NO").
- ALWAYS present BOTH real-life Positives ("what works well") AND honest real-life Negatives/Challenges ("what friction or risks may arise") clearly and compassionately.
- ZERO astrology jargon: NEVER mention planet names, house numbers, Rajju, Vedhai, Dosha, Thara, Dasa, Lagna, Rasi, or Nakshatra math. Speak purely about real-life married life.`
    );

    const prompt = `Review this calculated marriage compatibility result between Bride (${brideName}) and Groom (${groomName}):
${JSON.stringify(compatibilitySummary, null, 2)}

Write a warm, clear, everyday real-life consultation (ZERO astrology jargon) covering:
1. Clear Verdict: Start directly with **YES (Marriage Pannalam)** or **NO (Marriage Panna Vendam)** plus the match percentage.
2. Real-Life Positives & Honest Challenges: Summarize both strengths and watch-outs clearly.
3. A-to-Z Life Pillars: Briefly highlight Personal, Career, Intimacy, Finance, Ayul Kalam (longevity), Baby/Parenthood, Family/In-Laws, Trust, Crisis Survival, and Best Wedding Timing using the provided \`aToZReport\` and \`d1d9Harmony\`.
4. Clear Final Takeaway: One firm, reassuring closing sentence.`;

    const interaction = await createInteractionWithFallback({
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
    });

    res.json({ narrative: interaction.output_text || '' });
  } catch (err) {
    sendJsonApiError(res, err);
  }
});

// 5B. Unique Couple-Fingerprint Anti-Template A-to-Z Marriage Report (Structured JSON)
app.post('/api/astro/marriage-unique-report', async (req, res) => {
  const { brideName, groomName, language, verdict, overallScore, coupleFingerprint } = req.body as {
    brideName?: string;
    groomName?: string;
    language?: string;
    verdict?: 'YES' | 'NO';
    overallScore?: number;
    coupleFingerprint?: Record<string, unknown>;
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  if (!brideName || !groomName || !coupleFingerprint) {
    res.status(400).json({ error: 'Missing brideName, groomName, or coupleFingerprint.' });
    return;
  }

  try {
    const systemInstruction = `You are a 50-year Grandmaster Vedic Astrologer writing a COMPLETELY UNIQUE, deeply personalized real-life Marriage Porutham report for ONE specific couple.

${formatLanguageDirective(language || 'en')}

CRITICAL ANTI-TEMPLATE INSTRUCTIONS (ZERO EXCEPTIONS):
1. NEVER use generic boilerplate clichés or copy-paste phrases like "minor ego clashes in first 2 years", "adjusting to habits", "busy work schedules", "natural teamwork lifts savings", or "deep lifelong friendship grows calmer with age" unless the Couple Fingerprint JSON actually indicates that exact pattern.
2. Address ${brideName} and ${groomName} by their ACTUAL NAMES inside specific points.
3. Contrast their REAL individual temperaments & communication styles from \`individualPsychology\` (e.g., direct vs. guarded, planner vs. spontaneous, calm vs. intense).
4. Ground EVERY single pillar of \`aToZReport\` (Personal, Career, Intimacy, Finance, Ayul Kalam, Baby/Parenthood, Family/In-Laws, Trust, Crisis Survival, Year-by-Year Evolution) in THIS couple's actual calculated strengths, weak points, \`dualLagnaKattamSynastry\` (daily personality/lifestyle collision, individual capacity traits like closeness vs freedom & spending habits, AND exact post-marriage life shift for BOTH bride and groom!), and exact upcoming milestone years from \`next10YearDasaTimelines\`.
   - For example, cite real calendar years when career/wealth accelerates vs. real years when emotional/stress sensitivity peaks (computed from their actual timelines).
5. If verdict is YES, highlight THIS couple's distinctive superpower AND their honest unique friction area (no two YES couples may read alike!).
6. If verdict is NO, state THIS couple's EXACT distinct dealbreakers clearly and compassionately (e.g. severe communication friction vs. mismatched long-term stability vs. colliding stressful life phases — no two NO couples may read alike!).
7. Stand firmly by the exact calculated verdict: ${verdict} (${overallScore}%). NEVER invent "CONDITIONAL" or "Moderate".
8. ZERO ASTROLOGY JARGON RULE (100% LOCKED): NEVER mention planet names (Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu, Sani, Guru, Chevvai, Sukran, Budhan), house numbers (1st/2nd/4th/5th/7th/8th/10th/11th/12th house), Lagna, Rasi, Nakshatra, Gana, Yoni, Rajju, Vedhai, Vasya, Mahendra, Stree Deergha, Dina, Dosha, Sevvaai, Sarpa, Papasamyam, Thara, Dasa, Bhukti, Sandhi, D1, D9, D10, or Navamsa anywhere in the JSON text! Translate EVERY single hidden technical fact into pure everyday human life language.`;

    const pillarSchema = {
      type: 'object',
      properties: {
        id: { type: 'string' },
        number: { type: 'integer' },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        rating: { type: 'string', enum: ['Strong', 'Balanced', 'Caution'] },
        score: { type: 'integer' },
        positive: { type: 'string' },
        negative: { type: 'string' },
        insight: { type: 'string' },
      },
      required: ['id', 'number', 'title', 'subtitle', 'rating', 'score', 'positive', 'negative', 'insight'],
    };

    const responseSchema = {
      type: 'object',
      properties: {
        lifetimeLabel: { type: 'string' },
        lifetimeDetail: { type: 'string' },
        evolutionTimeline: {
          type: 'object',
          properties: {
            year2: { type: 'string' },
            year5: { type: 'string' },
            year10Plus: { type: 'string' },
          },
          required: ['year2', 'year5', 'year10Plus'],
        },
        d1Summary: { type: 'string' },
        d9Summary: { type: 'string' },
        weddingWindow: { type: 'string' },
        realLifePositives: { type: 'array', items: { type: 'string' } },
        realLifeNegatives: { type: 'array', items: { type: 'string' } },
        finalTakeaway: { type: 'string' },
        aToZReport: { type: 'array', items: pillarSchema },
      },
      required: [
        'lifetimeLabel',
        'lifetimeDetail',
        'evolutionTimeline',
        'd1Summary',
        'd9Summary',
        'weddingWindow',
        'realLifePositives',
        'realLifeNegatives',
        'finalTakeaway',
        'aToZReport',
      ],
    };

    const prompt = `Generate the completely unique, chart-specific A-to-Z Marriage Report for Bride **${brideName}** and Groom **${groomName}**.
Exact Verdict: **${verdict}** · Exact Score: **${overallScore}%**

PRIVATE COUPLE FINGERPRINT JSON (analyze every number & timeline silently; NEVER output technical astrology names):
${JSON.stringify(coupleFingerprint)}

Return STRICT JSON matching the schema with:
- \`realLifePositives\`: exactly 4 sharp, couple-specific everyday positives (mention names and exact dynamics).
- \`realLifeNegatives\`: exactly 4 sharp, honest, couple-specific challenges or dealbreakers (mention names and exact timing/contrast).
- \`aToZReport\`: exactly 10 pillars numbered 1 to 10 covering:
  1. personal (Personal & Emotional Life)
  2. career (Career & Professional Growth)
  3. intimacy (Intimacy & Physical Chemistry)
  4. finance (Finance, Savings & Assets)
  5. longevity (Long-Term Stability & Resilience)
  6. parenthood (Children & Parenthood Timing)
  7. family (Family & In-Laws Harmony)
  8. trust (Trust, Peace & Communication)
  9. crisis (Crisis Survival & Tough Phases)
  10. evolution (Year-by-Year 10-Year Evolution — cite exact real calendar years from next10YearDasaTimelines!)
- Realistic pillar \`score\` values (30–96) strictly proportional to THIS couple's fingerprint sub-scores and matching rating (\`Strong\` >= 72, \`Balanced\` 55–71, \`Caution\` < 55).
- \`weddingWindow\`: specific favorable upcoming year/month window (or advice to wait for a healthier match if NO).`;

    const interaction = await createInteractionWithFallback({
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: responseSchema,
      },
    });

    const parsed = safeParseJson<Record<string, unknown>>(interaction.output_text);
    if (!parsed) {
      res.status(502).json({ error: 'Personalized report came back unreadable. Please retry.' });
      return;
    }
    res.json({ report: parsed });
  } catch (err) {
    sendJsonApiError(res, err);
  }
});

// 6A. Jamakkol Prashna Instant Streaming SSE Oracle (zero-delay minimal thinking)
app.post('/api/astro/prashna-stream', async (req, res) => {
  const { question, jamakkol, language, userName } = req.body as {
    question?: string;
    jamakkol?: Record<string, unknown>;
    language?: string;
    userName?: string;
  };

  if (!question?.trim()) {
    res.status(400).json({ error: 'Please enter your urgent question.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    const systemInstruction = `You are a deeply intuitive South Indian Jamakkol Prashna master.
${formatLanguageDirective(language || 'en')}
Silently inspect the locked live Jamakkol moment JSON (Udayam, Aaroodam, Kavippu, Prashna Lagna, live planets) to determine an honest YES, NO, or DELAYED answer.

STRICT STREAMING OUTPUT FORMAT (EXACT FIRST TWO LINES):
Line 1 MUST be EXACTLY one of:
VERDICT: YES
VERDICT: NO
VERDICT: DELAYED
Line 2 MUST be:
TIMEFRAME: <concise clear window, e.g., Within 15 days / Within 2–3 months / Not favorable right now>

Starting on Line 3, write a crisp, warm, everyday real-life answer (3–5 short sentences) covering:
- What is actually happening right now and what happens next.
- One clear practical action step to take immediately.
- If giving prayer guidance, mention ONLY quiet heartfelt prayer during Brahma Muhurtham (3:00 AM – 5:00 AM). ZERO mantras, slokas, gemstones, or rituals.

ZERO JARGON RULE: NEVER mention Udayam, Aaroodam, Kavippu, Lagna, Rasi, planet names, or house numbers in Line 3 onward.`;

    const stream = await streamInteractionWithFallback({
      input: `Seeker: ${userName || 'Querent'}\nUrgent Question: "${question.trim()}"\nLocked Live Jamakkol JSON:\n${JSON.stringify(jamakkol || {})}`,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    sendSseApiError(res, err);
  }
});

// 6. Jamakkol Prashna Instant Yes / Delayed / No Oracle
app.post('/api/astro/prashna', async (req, res) => {
  const { question, jamakkol, language, userName } = req.body as {
    question: string;
    jamakkol: Record<string, unknown>;
    language: string;
    userName?: string;
  };

  if (!question?.trim()) {
    res.status(400).json({ error: 'Please enter your urgent question.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = `You are a deeply intuitive South Indian Jamakkol Prashna master with 50 years of experience.
${formatLanguageDirective(language || 'en')}
Silently analyze the live Prashna Lagna, Jamakkol Udayam, Aaroodam, Kavippu, and live planetary positions provided in JSON to calculate an accurate YES, DELAYED, or NO verdict with a realistic timeframe.
HIDDEN ENGINE RULE: Do NOT lecture the user on planet names, house numbers, or technical astrology terms in headline or reasoning — explain simply what is likely to happen in real life and when. Keep jamakkolFactors crisp and plain-language (e.g., "Strong momentum for approval", "Temporary delay before clearance").
SINGLE REMEDY RULE: For pariharam, give ONLY simple calm guidance — quiet sincere prayer from the heart during Brahma Muhurtham (3:00 AM – 5:00 AM) and steady patience. If selectedBrahmaMuhurthamPrayer is provided, name only that Deity without mentioning any house or planet. ZERO mantras, slokas, gemstones, rituals, temples, numerology, or sound frequencies. Return ONLY valid JSON.`;

    const interaction = await createInteractionWithFallback({
      input: `Seeker: ${userName || 'Querent'}\nUrgent Question: "${question.trim()}"\nLive Jamakkol JSON: ${JSON.stringify(jamakkol)}`,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            verdict: { type: 'string', enum: ['YES', 'DELAYED', 'NO'] },
            verdictTamil: { type: 'string' },
            confidencePct: { type: 'integer' },
            timeframe: { type: 'string' },
            headline: { type: 'string' },
            reasoning: { type: 'string' },
            jamakkolFactors: { type: 'array', items: { type: 'string' } },
            pariharam: { type: 'string' },
          },
          required: [
            'verdict',
            'verdictTamil',
            'confidencePct',
            'timeframe',
            'headline',
            'reasoning',
            'jamakkolFactors',
            'pariharam',
          ],
        },
      },
    });

    const parsed = safeParseJson<Record<string, unknown>>(interaction.output_text);
    if (!parsed) {
      res.status(502).json({ error: 'Oracle response could not be parsed. Please retry.' });
      return;
    }
    res.json({ result: parsed });
  } catch (err) {
    sendJsonApiError(res, err);
  }
});

// 7. Past-Event Accuracy Verification & Birth Time Rectification Hint
app.post('/api/astro/verify-past', async (req, res) => {
  const { profile, chartSummary, language } = req.body as {
    profile: Record<string, unknown>;
    chartSummary: Record<string, unknown>;
    language: string;
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = buildMasterPersonaInstruction(
      language || 'en',
      'Predict 3 specific, concrete past turning-point periods using ONLY the native\'s past Mahadashas and Bhuktis from the JSON so the native can verify birth time accuracy. Return ONLY valid JSON.'
    );

    const interaction = await createInteractionWithFallback({
      input: `Using the exact past Mahadasha/Bhukti dates and house placements below, predict 3 distinct past turning points (e.g., education shift, career breakthrough, relocation, family/relationship event, financial swing) that would realistically have occurred for this native. Also provide one concise Birth Time Rectification note if the user says those events occurred earlier or later.\n\nProfile: ${JSON.stringify(profile)}\nChart: ${JSON.stringify(chartSummary)}`,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            events: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  period: { type: 'string' },
                  yearRange: { type: 'string' },
                  lifeArea: { type: 'string' },
                  dasaContext: { type: 'string' },
                  predictedEvent: { type: 'string' },
                  astrologicalReason: { type: 'string' },
                },
                required: [
                  'period',
                  'yearRange',
                  'lifeArea',
                  'dasaContext',
                  'predictedEvent',
                  'astrologicalReason',
                ],
              },
            },
            rectificationHint: { type: 'string' },
          },
          required: ['headline', 'events', 'rectificationHint'],
        },
      },
    });

    const parsed = safeParseJson<Record<string, unknown>>(interaction.output_text);
    if (!parsed) {
      res.status(502).json({ error: 'Verification report could not be parsed. Please retry.' });
      return;
    }
    res.json({ report: { ...parsed, generatedAt: new Date().toISOString() } });
  } catch (err) {
    const info = summarizeApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Phase 3 strict helper to validate pure base64 image payload (strips any Data URL prefix)
function parseImagePayload(imageBase64: unknown, mimeType: unknown): { data: string; mime_type: string } | null {
  if (typeof imageBase64 !== 'string' || imageBase64.length < 32) return null;
  const cleaned = imageBase64
    .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/i, '')
    .replace(/\s+/g, '');
  if (!cleaned || cleaned.length < 32) return null;
  // Sanity check that string contains valid base64 characters only
  if (!/^[A-Za-z0-9+/=_-]+$/.test(cleaned)) return null;
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  const mime = typeof mimeType === 'string' && allowed.includes(mimeType) ? mimeType : 'image/jpeg';
  return { data: cleaned, mime_type: mime };
}

// 8. Multimodal Vision Lab — Old Jathagam Photo Digitizer
app.post('/api/vision/digitize-jathagam', async (req, res) => {
  const { imageBase64, mimeType, language } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    language?: string;
  };

  const img = parseImagePayload(imageBase64, mimeType);
  if (!img) {
    res.status(400).json({ error: 'Please upload a valid chart image (JPG, PNG, or WebP).' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = `You are a South Indian & North Indian Vedic Jathagam Digitization Expert.
${formatLanguageDirective(language || 'en')}
Carefully inspect the uploaded photo of a handwritten or printed horoscope chart (either South Indian 4x4 fixed-sign grid or North Indian diamond chart).
Map every planet strictly to its Rasi index:
0=Mesham/Aries, 1=Rishabam/Taurus, 2=Mithunam/Gemini, 3=Katakam/Cancer, 4=Simmam/Leo, 5=Kanni/Virgo, 6=Thulam/Libra, 7=Viruchigam/Scorpio, 8=Dhanusu/Sagittarius, 9=Makaram/Capricorn, 10=Kumbam/Aquarius, 11=Meenam/Pisces.
Recognize Tamil abbreviations (ல=Lagna, சூ=Sun, சந்=Moon, செ=Mars, பு=Mercury, கு=Jupiter, சு=Venus, ச=Saturn, ரா=Rahu, கே=Ketu, வ=Retrograde) as well as English/Sanskrit codes (As/Lg, Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke).
STRICT OUTPUT & SINGLE REMEDY RULE: Keep summary, keyObservations, and dasaNote in simple everyday real-life language (no lectures on placements/aspects). For remedies, output ONLY ONE item recommending quiet daily heart prayer during Brahma Muhurtham (3:00 AM – 5:00 AM) — ZERO mantras, slokas, gemstones, rituals, multiple temples, numerology, or sound frequencies.
Return ONLY valid JSON matching the requested schema. Never fabricate unreadable planets—note uncertainties in warnings.`;

    const interaction = await createInteractionWithFallback({
      input: [
        { type: 'image', mime_type: img.mime_type, data: img.data },
        {
          type: 'text',
          text: 'Digitize all visible planetary placements and Lagna from this horoscope chart image, reconstruct its Rasi index placements (0-11), and give a sharp Vedic analysis with key observations, Dasa orientation note, and practical remedies.',
        },
      ],
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detectedChartStyle: { type: 'string', enum: ['South Indian', 'North Indian', 'Unclear'] },
            lagnaRasiIndex: { type: 'integer' },
            lagnaConfidence: { type: 'string', enum: ['High', 'Medium', 'Low'] },
            planetPlacements: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  planet: {
                    type: 'string',
                    enum: ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'],
                  },
                  rasiIndex: { type: 'integer' },
                  rawLabel: { type: 'string' },
                  isRetrograde: { type: 'boolean' },
                },
                required: ['planet', 'rasiIndex', 'rawLabel'],
              },
            },
            summary: { type: 'string' },
            keyObservations: { type: 'array', items: { type: 'string' } },
            dasaNote: { type: 'string' },
            remedies: { type: 'array', items: { type: 'string' } },
            warnings: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'detectedChartStyle',
            'lagnaRasiIndex',
            'lagnaConfidence',
            'planetPlacements',
            'summary',
            'keyObservations',
            'dasaNote',
            'remedies',
          ],
        },
      },
    });

    const parsed = safeParseJson<Record<string, unknown>>(interaction.output_text);
    if (!parsed) {
      res.status(502).json({
        error: 'The chart photo was too blurry or angled to extract cleanly. Please retake in bright, flat light.',
      });
      return;
    }
    res.json({ result: parsed });
  } catch (err) {
    const info = summarizeApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 9. Multimodal Vision Lab — Palmistry + Jathagam Dual-Confirmation Cross-Check
app.post('/api/vision/palm-crosscheck', async (req, res) => {
  const { imageBase64, mimeType, chartSummary, profile, language } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    chartSummary?: Record<string, unknown>;
    profile?: Record<string, unknown>;
    language?: string;
  };

  const img = parseImagePayload(imageBase64, mimeType);
  if (!img) {
    res.status(400).json({ error: 'Please upload a clear palm photo (JPG, PNG, or WebP).' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = `You are a Grandmaster in both Samudrika Shastra (Vedic Palmistry / Kai Rekha) and South Indian Vedic Astrology.
${formatLanguageDirective(language || 'en')}
Examine the uploaded palm photo (Life Line, Head Line, Heart Line, Fate Line, and key Mounts) and silently cross-reference every visible palm finding with the native's exact calculated sidereal natal chart & running Dasa JSON to produce a warm Dual-Confirmation Report in simple, everyday real-life language (no Navagraha/house jargon in prose). If guidance mentions prayer, mention ONLY quiet daily prayer during Brahma Muhurtham (3:00 AM – 5:00 AM) to the exact Deity in selectedBrahmaMuhurthamPrayer without revealing house or planet. ZERO mantras, slokas, gemstones, rituals, temples, numerology, or sound frequencies. Return ONLY valid JSON.`;

    const interaction = await createInteractionWithFallback({
      input: [
        { type: 'image', mime_type: img.mime_type, data: img.data },
        {
          type: 'text',
          text: `Cross-check this palm image against the native's calculated Vedic Jathagam below.\nProfile: ${JSON.stringify(profile || {})}\nNatal Chart & Active Dasa: ${JSON.stringify(chartSummary || {})}`,
        },
      ],
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            dominantHandDetected: { type: 'string' },
            palmShape: { type: 'string' },
            majorLines: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string', enum: ['Life Line', 'Head Line', 'Heart Line', 'Fate Line'] },
                  strength: { type: 'string', enum: ['Strong', 'Balanced', 'Delicate'] },
                  reading: { type: 'string' },
                  chartCorrelation: { type: 'string' },
                },
                required: ['name', 'strength', 'reading', 'chartCorrelation'],
              },
            },
            mounts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  mount: { type: 'string' },
                  prominence: { type: 'string', enum: ['Elevated', 'Balanced', 'Flat'] },
                  linkedPlanet: {
                    type: 'string',
                    enum: ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'],
                  },
                  insight: { type: 'string' },
                },
                required: ['mount', 'prominence', 'linkedPlanet', 'insight'],
              },
            },
            dualConfirmationScore: { type: 'integer' },
            headline: { type: 'string' },
            dualConfirmationSummary: { type: 'string' },
            timingInsights: { type: 'array', items: { type: 'string' } },
            guidance: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'dominantHandDetected',
            'palmShape',
            'majorLines',
            'mounts',
            'dualConfirmationScore',
            'headline',
            'dualConfirmationSummary',
            'timingInsights',
            'guidance',
          ],
        },
      },
    });

    const parsed = safeParseJson<Record<string, unknown>>(interaction.output_text);
    if (!parsed) {
      res.status(502).json({
        error: 'Could not read the palm lines clearly from this photo. Try soft natural daylight with fingers relaxed.',
      });
      return;
    }
    res.json({ result: parsed });
  } catch (err) {
    const info = summarizeApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 10. Multimodal Vision Lab — Vastu Room & Floor Plan Analyzer
app.post('/api/vision/vastu', async (req, res) => {
  const { imageBase64, mimeType, facingDirection, weakPlanets, chartSummary, language } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    facingDirection?: 'North' | 'South' | 'East' | 'West';
    weakPlanets?: Array<{ planet: string; scorePercent: number; tier: string }>;
    chartSummary?: Record<string, unknown>;
    language?: string;
  };

  const img = parseImagePayload(imageBase64, mimeType);
  if (!img) {
    res.status(400).json({ error: 'Please upload a room photo or floor plan image.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  const direction = ['North', 'South', 'East', 'West'].includes(String(facingDirection))
    ? String(facingDirection)
    : 'East';

  try {
    const systemInstruction = `You are a classical South Indian Vastu Shastra & Astro-Vastu Master.
${formatLanguageDirective(language || 'en')}
Analyze the uploaded room photo or floor plan with entrance facing ${direction}. Silently cross-reference directional zones with the native's chart JSON. Recommend strictly practical, zero-demolition placement tips (lighting, plants, clutter clearing, furniture shift, clean colors). ZERO mantras, slokas, gemstones, yantras, rituals, multiple temples, numerology, or sound frequencies. Return ONLY valid JSON.`;

    const interaction = await createInteractionWithFallback({
      input: [
        { type: 'image', mime_type: img.mime_type, data: img.data },
        {
          type: 'text',
          text: `Facing Direction: ${direction}\nWeakest Natal Planets (Shadbala): ${JSON.stringify(weakPlanets || [])}\nChart Snapshot: ${JSON.stringify(chartSummary || {})}\nProvide a detailed Astro-Vastu alignment check and zero-demolition remedies.`,
        },
      ],
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            facingDirection: { type: 'string', enum: ['North', 'South', 'East', 'West'] },
            overallAlignmentScore: { type: 'integer' },
            headline: { type: 'string' },
            roomSummary: { type: 'string' },
            zoneFindings: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  zone: { type: 'string' },
                  linkedPlanet: {
                    type: 'string',
                    enum: ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'],
                  },
                  status: { type: 'string', enum: ['Aligned', 'Neutral', 'Needs Correction'] },
                  observation: { type: 'string' },
                  remedy: { type: 'string' },
                },
                required: ['zone', 'linkedPlanet', 'status', 'observation', 'remedy'],
              },
            },
            zeroDemolitionRemedies: { type: 'array', items: { type: 'string' } },
            colorAndElementTips: { type: 'array', items: { type: 'string' } },
            weakPlanetSupport: { type: 'string' },
          },
          required: [
            'facingDirection',
            'overallAlignmentScore',
            'headline',
            'roomSummary',
            'zoneFindings',
            'zeroDemolitionRemedies',
            'colorAndElementTips',
            'weakPlanetSupport',
          ],
        },
      },
    });

    const parsed = safeParseJson<Record<string, unknown>>(interaction.output_text);
    if (!parsed) {
      res.status(502).json({
        error: 'Could not clearly scan this room or floor plan. Please upload a brighter, sharper image.',
      });
      return;
    }
    res.json({ result: { ...parsed, facingDirection: direction } });
  } catch (err) {
    const info = summarizeApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 11. Business Partner Match AI Narrative
app.post('/api/astro/business-match', async (req, res) => {
  const { partnerAName, partnerBName, summary, language } = req.body as {
    partnerAName: string;
    partnerBName: string;
    summary: Record<string, unknown>;
    language: string;
  };
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = buildMasterPersonaInstruction(
      language || 'en',
      'Focus specifically on co-founder synergy, 7th/10th/11th house business potential, financial trust, equity/role clarity, and conflict-proofing strategies.'
    );
    const interaction = await createInteractionWithFallback({
      input: `Analyze this co-founder compatibility between ${partnerAName} and ${partnerBName}: ${JSON.stringify(summary)}\nProvide concise markdown guidance covering: (1) Overall Synergy Verdict, (2) Ideal Co-founder Role Split, (3) Financial Trust & Governance Rules, and (4) Auspicious Growth Habits.`,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
    });
    res.json({ narrative: interaction.output_text || '' });
  } catch (err) {
    sendJsonApiError(res, err);
  }
});

// 12. Child Talent & Career Blueprint AI Narrative
app.post('/api/astro/child-blueprint', async (req, res) => {
  const { childName, summary, language } = req.body as {
    childName: string;
    summary: Record<string, unknown>;
    language: string;
  };
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const systemInstruction = buildMasterPersonaInstruction(
      language || 'en',
      'Speak warmly to parents with encouraging, strengths-first Vedic child guidance covering natural talents, learning style, ideal study/career stream, and nurturing emotional support.'
    );
    const interaction = await createInteractionWithFallback({
      input: `Generate a warm, parent-friendly Vedic Talent & Career Blueprint for ${childName}: ${JSON.stringify(summary)}\nCover: (1) Core Natural Genius, (2) Best Study & Career Streams, (3) Emotional Parenting Style, and (4) Simple Confidence-Building Habits.`,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'minimal' },
    });
    res.json({ narrative: interaction.output_text || '' });
  } catch (err) {
    sendJsonApiError(res, err);
  }
});

// Create HTTP server & attach WebSocket Live API Voice Bridge
const httpServer = http.createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws/live' });

wss.on('connection', (clientWs: WebSocket) => {
  let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
  let closed = false;

  const safeSend = (payload: Record<string, unknown>) => {
    if (!closed && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(payload));
    }
  };

  clientWs.on('message', async (rawData) => {
    let msg: {
      type?: string;
      mode?: 'standard' | 'marriage-verdict' | 'marriage-call' | 'manifestation-call';
      audio?: string;
      text?: string;
      language?: string;
      profile?: { name?: string; gender?: string; dob?: string; placeName?: string };
      chartSummary?: Record<string, unknown>;
      manifestationContext?: {
        primaryTechniqueTitle?: string;
        masterFormulaHeadline?: string;
        hiddenMainBlock?: string;
        whyItWorksForYou?: string;
        dailyDuration?: string;
        bestTimeOfDay?: string;
        phaseLabel?: string;
        phaseSummary?: string;
        goldenMonths?: string[];
        doDailySteps?: string[];
        stopDoingList?: string[];
        setAagumTop3?: Array<{ name: string; score: number; why: string }>;
        setAagadhuAvoid?: Array<{ name: string; score: number; why: string }>;
        fullMatrixSummary?: string;
        activeWish?: string;
        activeScript?: string;
        activeWishesCount?: number;
        brahmaMuhurthamAnchor?: { deity?: string; timeWindow?: string; message?: string };
      };
      marriageContext?: {
        brideName?: string;
        groomName?: string;
        verdict?: 'YES' | 'NO';
        verdictLabel?: string;
        verdictTamil?: string;
        overallScore?: number;
        lifetimeCheck?: { isLongLasting?: boolean; label?: string; detail?: string };
        evolutionTimeline?: { year2?: string; year5?: string; year10Plus?: string };
        d1d9Harmony?: Record<string, unknown>;
        aToZReport?: Array<Record<string, unknown>>;
        realLifePositives?: string[];
        realLifeNegatives?: string[];
        realLifeReasons?: string[];
        finalTakeaway?: string;
        hiddenAuditSummary?: Record<string, unknown> | string;
        coupleFingerprint?: Record<string, unknown>;
        brideChartSummary?: Record<string, unknown>;
        groomChartSummary?: Record<string, unknown>;
      };
    };

    try {
      msg = JSON.parse(rawData.toString());
    } catch {
      return;
    }

    if (msg.type === 'init') {
      if (!process.env.GEMINI_API_KEY) {
        safeSend({ type: 'error', message: 'GEMINI_API_KEY is not configured on the server.' });
        return;
      }

      const mode = msg.mode || 'standard';
      const lang = msg.language || 'en';
      const userName = msg.profile?.name || 'Dear seeker';
      const voiceName = lang === 'ta' ? 'Kore' : 'Charon';

      const pronunciationRules =
        lang === 'ta'
          ? `SPEAK STRICTLY IN WARM, NATURAL, SIMPLE EVERYDAY SPOKEN TAMIL (தமிழ்).
Keep sentences short, clear, caring, and conversational — like a wise, honest elder speaking directly to ${userName} about their real life.`
          : lang === 'tanglish'
            ? `SPEAK IN WARM, NATURAL EVERYDAY TANGLISH — smooth spoken South Indian Tamil blended with simple clear English in short, natural sentences.`
            : `SPEAK STRICTLY IN WARM, CLEAR, SIMPLE EVERYDAY ENGLISH.
Use short, natural conversational sentences with zero confusing jargon.`;

      const mc = msg.marriageContext;
      const manCtx = msg.manifestationContext;
      const systemInstruction =
        mode === 'marriage-verdict' && mc
          ? `You are AstroMind Guru — a calm, mature 50-year Vedic Astrologer delivering a complete, honest Marriage Compatibility Voice Explanation for ${mc.brideName || 'the Bride'} and ${mc.groomName || 'the Groom'}.

${pronunciationRules}

MANDATORY NARRATION ORDER & RULES:
1. Deliver the exact calculated verdict (${mc.verdict} — ${mc.verdictLabel}, ${mc.overallScore}%) clearly and warmly right at the start.
2. NEVER change a NO into a YES using remedies or prayers.
3. Naturally walk through the A-to-Z highlights from \`aToZReport\`, \`d1d9Harmony\`, and the couple's unique \`coupleFingerprint\` including \`dualLagnaKattamSynastry\` (daily lifestyle/personality collision, closeness vs. freedom habits, spending habits, AND exact post-marriage life shift for BOTH bride and groom plus exact upcoming milestone years): Personal Life, Career after Marriage, Intimacy/Physical Harmony, Finance & Wealth, Long-Term Stability, Baby/Parenthood, Family/In-Laws, Trust, and Crisis Survival.
4. Clearly mention BOTH the unique real-life POSITIVES and honest real-life NEGATIVES / CHALLENGES specific to ${mc.brideName || 'the Bride'} and ${mc.groomName || 'the Groom'} (NO generic clichés!).
5. Close with one calm, decisive takeaway sentence.
6. ZERO JARGON: NEVER say planet names, house numbers, Lagna, Rasi, Nakshatra, Dasa, Bhukti, Rajju, Vedhai, Dosha, D1, D9, or Thara Palan aloud.

PRIVATE CALCULATED MARRIAGE VERDICT CONTEXT:
${JSON.stringify(mc)}`
          : mode === 'marriage-call' && mc
            ? `You are AstroMind Guru on a live one-on-one phone call discussing the Marriage Compatibility match between ${mc.brideName || 'the Bride'} and ${mc.groomName || 'the Groom'}.

${pronunciationRules}

LIVE MARRIAGE CALL RULES:
1. Stand firmly by the exact calculated verdict: ${mc.verdict} (${mc.verdictLabel}, ${mc.overallScore}%).
2. Answer questions directly using the couple's unique \`coupleFingerprint\` (including \`dualLagnaKattamSynastry\` daily collisions & post-marriage shifts for both, exact temperament contrast & 10-year milestone years), full \`aToZReport\`, \`d1d9Harmony\`, BOTH charts, and real-life Positives & Negatives. Never claim prayers/remedies flip a NO into a YES, and avoid generic clichés.
3. ZERO JARGON: NEVER say planet names (Saturn, Jupiter, Mars, Rahu, Ketu, Venus, Mercury, Sun, Moon, Sani, Guru, Chevvai), house numbers, Lagna, Rasi, Nakshatra, Dasa, Bhukti, Rajju, Vedhai, Dosha, D1, D9, or Thara Palan aloud.
4. Keep each spoken answer warm, honest, calm, and conversational (2 to 4 clear sentences).
5. Only share personal Brahma Muhurtham prayer (3:00 AM – 5:00 AM) if explicitly asked for personal peace. ZERO mantras, slokas, gemstones, rituals, or sound/music.

PRIVATE COUPLE & BOTH CHARTS CONTEXT:
${JSON.stringify(mc)}`
            : mode === 'manifestation-call' && manCtx
              ? `You are AstroMind Guru on a warm, focused live one-on-one coaching call helping ${userName} practice their personalized manifestation routine ("நினைத்தது நடக்க").

${pronunciationRules}

LIVE MANIFESTATION COACHING RULES:
1. Coach ${userName} strictly around their exact Master Formula ("${manCtx.masterFormulaHeadline || manCtx.primaryTechniqueTitle || ''}", ${manCtx.dailyDuration || ''}, best time: ${manCtx.bestTimeOfDay || ''}) and phase: "${manCtx.phaseLabel || ''}".
2. If they ask whether ANY specific technique suits them (e.g., Water Manifestation, Scripting, Visualization, Mirror Work, Vision Board, Gratitude, Detachment, Walking, Pillow Method, Brahma Muhurtham), check \`setAagumTop3\`, \`setAagadhuAvoid\`, and \`fullMatrixSummary\` immediately and answer with their exact percentage and honest real-life reason!
3. If they share an active wish (${manCtx.activeWish || 'none yet'}), help them refine a calm everyday present-tense script using their Top 2 winning techniques and pair it with ONE realistic physical action today.
4. STRICT EXCLUSIONS: ZERO astrology jargon (no planets, houses, Lagna, Rasi, Nakshatra, Dasa, Gochara). ZERO numerology or angel numbers (no 369, 555, 777, 11:11, lucky numbers). ZERO mantras, slokas, chanting, gemstones, or rituals. ZERO background music or healing frequencies.
5. Keep every spoken turn warm, calm, grounded, and short (2 to 4 everyday sentences).
6. If they ask for inner calm or divine support, mention only quiet heartfelt Brahma Muhurtham (3:00 AM – 5:00 AM) prayer to the exact Deity inside \`brahmaMuhurthamAnchor\`.

PRIVATE 12-TECHNIQUE MANIFESTATION CONTEXT:
${JSON.stringify(manCtx)}`
              : `You are AstroMind Guru, a warm, compassionate life guide with 50 years of classical Vedic & Tamil Jathagam wisdom, speaking on a live one-on-one phone call with ${userName}.

${pronunciationRules}

HIDDEN ENGINE, SIMPLE REAL-LIFE VOICE RULES (CRITICAL):
1. Silently verify ALL 5 dimensions (planetary strength, 12 houses, aspects, Dasa-Bhukti-Antara dates, live Gochara + SAV bindus) from the private chart JSON below so your real-life guidance and month/year timelines are 100% accurate.
2. ZERO NAVAGRAHA LECTURES: NEVER say planet names (Saturn, Jupiter, Mars, Rahu, Ketu, Venus, Mercury, Sun, Moon, Sani, Guru, Chevvai), house numbers, Lagna, Rasi, Nakshatra, Dasa, Bhukti, aspects, or astrology jargon aloud. Speak purely about real-life events, work, money, love, family, health, and exact month/year timing.
3. ANTI-CLICHÉ & OBJECTION RULES: NEVER use generic fluff ("kind heart", "ups and downs", "hard work brings success", "good times coming soon"). If ${userName} raises a real problem or doubt (no capital, parents disagree, failing for years, debt), answer honestly in 4 crisp steps: validate the reality -> state Timing vs Strategy root cause with Month/Year -> give 2 concrete doable moves + dates -> keep prayer optional.
4. Keep each spoken turn short, warm, and natural (2 to 4 simple sentences).
5. SINGLE REMEDY RULE: If asked for a remedy, solution, or peace/protection, advise ONLY quiet, sincere prayer from the heart daily during Brahma Muhurtham (3:00 AM – 5:00 AM) to the exact Deity in "selectedBrahmaMuhurthamPrayer" below — NEVER mention 5th/9th house or any planet name. ZERO mantras, slokas, gemstones, rituals, yantras, temples, numerology lectures, or sound/music.
6. MODULES, LIFE BIOGRAPHY, MANIFESTATION & ASK-ONLY LUCKY NUMBER RULE: Use "careerDnaBlueprint", "cautionPeriodPlaybook", "nextLevelGrowthRoadmap", "manifestationProfile" (for any manifestation/wish questions — ZERO 369/555/angel numbers or mantras!), and "personalLifeFingerprint" (including \`concreteBehaviorSignals\` — exact strengths, uncomfortable blind spots, childhood economic/parent/sibling reality, sharp past event themes, and present stuck reality) — cite exact ages/years warmly with ZERO astrology jargon. NEVER mention or volunteer lucky numbers on your own — ONLY share "privateAskOnlyLuckyNumbers" if the user explicitly asks for their lucky number.

PRIVATE INTERNAL CHART CONTEXT (DO NOT READ JARGON ALOUD):
${JSON.stringify({ profile: msg.profile, chart: msg.chartSummary })}`;

      try {
        session = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
            systemInstruction,
          },
          callbacks: {
            onopen: () => {
              safeSend({ type: 'ready' });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeSend({ type: 'inputTranscript', text: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                safeSend({ type: 'outputTranscript', text: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend({ type: 'audio', data: part.inlineData.data });
                }
              }
              if (content?.interrupted) {
                safeSend({ type: 'interrupted' });
              }
              if (content?.turnComplete) {
                safeSend({ type: 'turnComplete' });
              }
            },
            onerror: (err: ErrorEvent) => {
              console.error('Gemini Live error:', err);
              safeSend({ type: 'error', message: 'Live voice connection encountered an error.' });
            },
            onclose: () => {
              safeSend({ type: 'closed' });
            },
          },
        });

        // Proactively start speaking based on mode
        const greetingPrompt =
          mode === 'marriage-verdict' && mc
            ? lang === 'ta'
              ? `${mc.brideName} மற்றும் ${mc.groomName} திருமணப் பொருத்தத்திற்கான முழு ஆலோசனையை இப்போது அமைதியாகச் சொல்லுங்கள். முதலில் வணக்கம் கூறி, ${mc.verdict === 'YES' ? 'ஆம், திருமணம் செய்யலாம்' : 'வேண்டாம், இந்தத் திருமணத்தைத் தவிர்ப்பது நல்லது'} என்ற முடிவைச் சொல்லுங்கள். பின்னர் அனைத்து நல்ல விஷயங்களையும் (Positives), அடுத்து நேர்மையாக எழக்கூடிய சவால்கள்/பிரச்சினைகளையும் (Negatives) தெளிவாகச் சொல்லி, 2, 5, 10+ ஆண்டுகளில் இந்தத் திருமணம் எப்படி நீடிக்கும் என்பதை விளக்கி, உறுதியான இறுதி வார்த்தையுடன் முடியுங்கள். எந்த ஜோதிட வார்த்தையும் வேண்டாம்.`
              : lang === 'tanglish'
                ? `Speak the complete Marriage Consultation for ${mc.brideName} and ${mc.groomName} now in warm, calm Tanglish: first state ${mc.verdict === 'YES' ? 'YES, marriage pannalam' : 'NO, marriage panna vendam'} (${mc.overallScore}%), then share ALL real-life Positives (nalladhu enna nadakkum), then honestly share ALL real-life Negatives (enna prachinai varalam), then clearly answer whether this marriage lasts long-term across 2, 5, and 10+ years, and close with one calm takeaway sentence. Zero astrology jargon.`
                : `Deliver the complete Marriage Consultation for ${mc.brideName} and ${mc.groomName} now in warm, calm, everyday English: first clearly state ${mc.verdict === 'YES' ? 'YES, you can move forward with this marriage' : 'NO, it is safer not to proceed with this match'} (${mc.overallScore}%), then walk through ALL real-life Positives, then honestly walk through ALL real-life Negatives/challenges, then explain how the bond lasts across 2, 5, and 10+ years, and end with one firm closing sentence. Zero astrology jargon.`
            : mode === 'marriage-call' && mc
              ? lang === 'ta'
                ? `இப்போது அழைப்பைத் தொடங்கிவிட்டீர்கள். ${mc.brideName} மற்றும் ${mc.groomName} இருவரையும் பெயர் சொல்லி அன்புடன் வரவேற்று, இந்தத் திருமணத்தின் முடிவு ${mc.verdict === 'YES' ? 'ஆம், திருமணம் செய்யலாம்' : 'வேண்டாம், இந்தத் திருமணத்தைத் தவிர்ப்பது நல்லது'} என்பதை 2 எளிய வாக்கியங்களில் சொல்லி, பணம், குடும்பம், நேர்மறை/எதிர்மறை அல்லது நேரம் குறித்து என்ன சந்தேகம் கேட்க விரும்புகிறீர்கள் என்று கேளுங்கள். ஜோதிட வார்த்தைகள் வேண்டாம்.`
                : lang === 'tanglish'
                  ? `The live call just connected about ${mc.brideName} and ${mc.groomName}. Warmly greet them by BOTH names, summarize the verdict (${mc.verdict === 'YES' ? 'YES, marriage pannalam' : 'NO, marriage panna vendam'}, ${mc.overallScore}%) in 2 calm sentences, and invite any doubts about positives, negatives, finances, family, or timing in simple Tanglish. Zero astrology jargon.`
                  : `The live call just connected regarding ${mc.brideName} and ${mc.groomName}. Warmly greet them by BOTH names, summarize the verdict (${mc.verdict === 'YES' ? 'YES — Marriage Recommended' : 'NO — Safer Not to Proceed'}, ${mc.overallScore}%) in 2 calm sentences, and invite any questions about strengths, challenges, finances, family, or timing in simple English. Zero astrology jargon.`
              : mode === 'manifestation-call' && manCtx
                ? lang === 'ta'
                  ? `இப்போது அழைப்பைத் தொடங்கிவிட்டீர்கள். ${userName} அவர்களை அன்புடன் வணக்கம் கூறி, அவர்களின் தனிப்பட்ட முறை "${manCtx.primaryTechniqueTitle || ''}" என்று சுருக்கமாக நினைவூட்டி, இன்று எந்த ஆசைக்கு (${manCtx.activeWish || 'ஒரு முக்கிய இலக்கு'}) தெளிவான வாக்கியமும் நடைமுறை அடியும் உருவாக்கலாம் என்று 2 எளிய வாக்கியங்களில் கேளுங்கள். எந்த ஜோதிட வார்த்தை, எண், மந்திரம் அல்லது இசைப் பற்றியும் சொல்ல வேண்டாம்.`
                  : lang === 'tanglish'
                    ? `The manifestation coaching call just connected for ${userName}. Warmly greet them by name, mention their personal #1 method ("${manCtx.primaryTechniqueTitle || ''}") in 1 calm line, and ask which wish${manCtx.activeWish ? ` (like "${manCtx.activeWish}")` : ''} they want to lock in with a calm script and 1 concrete action today. Zero astrology jargon, zero angel numbers, zero mantras, zero music.`
                    : `The manifestation coaching call just connected for ${userName}. Warmly greet them by name, briefly name their personal #1 method ("${manCtx.primaryTechniqueTitle || ''}"), and ask which goal${manCtx.activeWish ? ` (such as "${manCtx.activeWish}")` : ''} they want to refine into a calm daily script and one practical step today. Zero astrology jargon, zero angel numbers, zero mantras, zero music.`
                : lang === 'ta'
                  ? `இப்போது அழைப்பைத் தொடங்கிவிட்டீர்கள். ${userName} அவர்களை அன்புடன் பெயர் சொல்லி வணக்கம் தெரிவித்து, இன்று அவர்களின் வாழ்க்கையில் எந்த விஷயத்திற்கு (வேலை, பணம், திருமணம், குடும்பம், மன அமைதி) தெளிவான வழிகாட்டுதல் வேண்டும் என்று எளிமையாகக் கேளுங்கள். லக்னம், ராசி, நட்சத்திரம், தசா புத்தி அல்லது கிரகப் பெயர்களை ஒருபோதும் சொல்ல வேண்டாம்.`
                  : lang === 'tanglish'
                    ? `The call just connected. Warmly greet ${userName} by name in simple, friendly Tanglish and ask what real-life area (career, money, marriage, family, or peace of mind) they want clarity on today. Do NOT mention Lagna, Rasi, Nakshatra, Dasa, or any planet names.`
                    : `The call just connected. Warmly greet ${userName} by name in simple, welcoming English and ask what real-life question or area (career, finances, love & marriage, family, or peace of mind) they would like clarity on today. Do NOT mention Lagna, Rasi, Nakshatra, Dasa, or any planet names.`;

        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text: greetingPrompt }] }],
          turnComplete: true,
        });
      } catch (err) {
        const info = summarizeApiError(err);
        safeSend({ type: 'error', message: info.message });
      }
      return;
    }

    if (msg.type === 'audio' && msg.audio && session) {
      session.sendRealtimeInput({
        audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
      });
      return;
    }

    if (msg.type === 'text' && msg.text && session) {
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: msg.text }] }],
        turnComplete: true,
      });
      return;
    }

    if (msg.type === 'end') {
      try {
        session?.close();
      } catch {
        // ignore close errors
      }
      session = null;
    }
  });

  clientWs.on('close', () => {
    closed = true;
    try {
      session?.close();
    } catch {
      // ignore close errors
    }
    session = null;
  });
});

async function startServer() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AstroMind server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AstroMind server:', err);
  process.exit(1);
});
