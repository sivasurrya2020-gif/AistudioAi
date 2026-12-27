/**
 * Centralized Resilient API & Vision Preparation Service for AstroMind.
 *
 * All Gemini model invocations route cleanly through the server proxy (`API_BASE`).
 * Migrating to an edge proxy in production requires changing ONLY `API_BASE`.
 */

import type {
  DigitizedChartResult,
  Language,
  ManifestationGoalPlan,
  MarriagePillarItem,
  MultiDimensionalReport,
  PalmAnalysisResult,
  PastVerificationReport,
  PersonalLifeBiographyReport,
  VastuAnalysisResult,
} from '../types/astro';

export const API_BASE = '';

export interface RawChatInput {
  role?: string;
  content?: string;
  text?: string;
}

export interface SanitizedGeminiTurn {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

/**
 * Strict Gemini Chat Payload Sanitizer (`sanitizeChatContents`).
 * 1. Never allows empty/whitespace/non-string turns (eliminates 400 "missing text").
 * 2. Maps roles strictly to `'user'` | `'model'` (never `'assistant'` / `'system'`).
 * 3. Guarantees array starts with a `'user'` turn.
 * 4. Guarantees strict `user -> model -> user` alternation (merges consecutive same-role turns).
 * 5. Formats every part strictly as `{ text: cleanedText }`.
 */
export function sanitizeChatContents(
  rawMessages: RawChatInput[],
  maxTurns = 12
): SanitizedGeminiTurn[] {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) return [];

  const turns: SanitizedGeminiTurn[] = [];

  for (const msg of rawMessages) {
    if (!msg || typeof msg !== 'object') continue;
    const rawText = typeof msg.text === 'string' ? msg.text : typeof msg.content === 'string' ? msg.content : '';
    const cleanedText = rawText.trim();
    if (!cleanedText) continue;

    // Map strictly to 'user' or 'model' (skip any system role inside contents)
    const rawRole = String(msg.role || '').toLowerCase();
    if (rawRole === 'system') continue;
    const role: 'user' | 'model' = rawRole === 'user' ? 'user' : 'model';

    const prev = turns[turns.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text = `${prev.parts[0].text}\n${cleanedText}`;
    } else {
      turns.push({ role, parts: [{ text: cleanedText }] });
    }
  }

  // Always start on a 'user' turn
  while (turns.length > 0 && turns[0].role !== 'user') {
    turns.shift();
  }

  // Trim to latest turns while still preserving a leading 'user' turn
  if (turns.length > maxTurns) {
    const sliced = turns.slice(-maxTurns);
    while (sliced.length > 0 && sliced[0].role !== 'user') {
      sliced.shift();
    }
    return sliced;
  }

  return turns;
}

/**
 * Normalizes a non-empty system instruction string.
 */
export function sanitizeSystemInstruction(instruction?: string | null): string | undefined {
  if (typeof instruction !== 'string') return undefined;
  const trimmed = instruction.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export interface PreparedVisionImage {
  pureBase64: string;
  mimeType: 'image/jpeg';
  previewDataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

const BASE64_PREFIX_RE = /^data:image\/[a-zA-Z0-9.+-]+;base64,/;

/**
 * Client-side Image Normalization & Compression Utility (`prepareImageForVision`).
 * Resizes proportionally to max 1280px, exports as JPEG 0.82 (~180KB–350KB),
 * and strips the Data URL prefix strictly so `data` contains PURE base64 only.
 */
export async function prepareImageForVision(
  file: File,
  maxDim = 1280,
  quality = 0.82
): Promise<PreparedVisionImage> {
  if (!file || (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(file.name))) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo. Please try again.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onerror = () =>
      reject(new Error('Could not decode this photo format. Try taking a fresh photo or exporting as JPG/PNG.'));
    el.onload = () => resolve(el);
    el.src = originalDataUrl;
  });

  let { width, height } = img;
  if (!width || !height) {
    throw new Error('Uploaded photo appears empty or corrupted.');
  }
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Your browser could not prepare this image for scanning.');
  }

  // Paint crisp white background behind transparent PNG/WebP before JPEG conversion
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const previewDataUrl = canvas.toDataURL('image/jpeg', quality);
  const pureBase64 = previewDataUrl.replace(BASE64_PREFIX_RE, '').replace(/\s+/g, '');

  if (!pureBase64 || pureBase64.length < 32) {
    throw new Error('Compressed image was empty. Please choose a clearer photo.');
  }

  const compressedBytes = Math.round((pureBase64.length * 3) / 4);

  return {
    pureBase64,
    mimeType: 'image/jpeg',
    previewDataUrl,
    originalBytes: file.size,
    compressedBytes,
    width,
    height,
  };
}

/**
 * Formats bytes into human-readable KB / MB labels.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// =====================================================================
// ABORT MANAGER — Cancels stale in-flight requests per logical scope
// =====================================================================
const activeControllers = new Map<string, AbortController>();

export function acquireScopedAbort(scope: string): AbortController {
  const prev = activeControllers.get(scope);
  if (prev) {
    prev.abort();
  }
  const next = new AbortController();
  activeControllers.set(scope, next);
  return next;
}

export function cancelScopedRequest(scope: string): void {
  const prev = activeControllers.get(scope);
  if (prev) {
    prev.abort();
    activeControllers.delete(scope);
  }
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

// =====================================================================
// SESSION + PERSISTENT LOCALSTORAGE CACHE — 0ms Repeat Navigation
// Strict format: astromind_cache_v1_{profileHash}_{language}_{moduleName}
// =====================================================================
const aiCache = new Map<string, { value: unknown; expiresAt: number }>();
const AI_CACHE_MAX = 40;
const AI_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

export function buildProfileHash(input: {
  id?: string;
  dob?: string;
  tob?: string;
  lat?: number;
  lng?: number;
  timeUnknown?: boolean;
  ayanamsa?: string;
}): string {
  const raw = [
    input.dob || '',
    input.timeUnknown ? 'unk' : input.tob || '',
    typeof input.lat === 'number' ? input.lat.toFixed(2) : '',
    typeof input.lng === 'number' ? input.lng.toFixed(2) : '',
    input.ayanamsa || 'lahiri',
  ].join('|');
  // Compact deterministic FNV-1a 32-bit hash (safe for localStorage keys)
  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function buildAstroCacheKey(
  profileHash: string,
  language: Language,
  moduleName: string
): string {
  return `astromind_cache_v2_${profileHash}_${language}_${moduleName}`;
}

export function buildManifestationCacheKey(
  profileHash: string,
  language: Language
): string {
  return `astromind_cache_v3_${profileHash}_${language}_manifestation`;
}

export function readPersistentCache<T>(key: string): T | null {
  const mem = getCachedAiReport<T>(key);
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    if (parsed !== null && parsed !== undefined) {
      setCachedAiReport(key, parsed);
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function writePersistentCache<T>(key: string, value: T): void {
  setCachedAiReport(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedAiReport<T>(key: string): T | null {
  const hit = aiCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    aiCache.delete(key);
    return null;
  }
  aiCache.delete(key);
  aiCache.set(key, hit);
  return hit.value as T;
}

export function setCachedAiReport<T>(key: string, value: T, ttlMs = AI_CACHE_TTL_MS): void {
  if (aiCache.has(key)) aiCache.delete(key);
  if (aiCache.size >= AI_CACHE_MAX) {
    const oldest = aiCache.keys().next().value;
    if (oldest !== undefined) aiCache.delete(oldest);
  }
  aiCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function clearCachedAiReport(key: string): void {
  aiCache.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/**
 * Strips null, undefined, and empty string fields recursively before sending
 * chart/fingerprint JSON to the server to cut input token usage by 40–50%.
 */
export function compactPayload<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => compactPayload(v)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === null || v === undefined || v === '') continue;
      if (Array.isArray(v) && v.length === 0) continue;
      out[k] = compactPayload(v);
    }
    return out as T;
  }
  return value;
}

// =====================================================================
// QUOTA-AWARE ERROR HANDLING — NO BLIND RETRIES ON HTTP 429!
// Server already cascades Primary -> Flash-Lite on 429.
// Only retry ONCE after 1500ms on 503/network errors.
// =====================================================================
export class QuotaCooldownError extends Error {
  code = 'QUOTA_EXHAUSTED' as const;
  retryAfterSeconds: number;
  constructor(retryAfterSeconds = 30) {
    super('QUOTA_EXHAUSTED');
    this.name = 'QuotaCooldownError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isQuotaCooldownError(err: unknown): err is QuotaCooldownError {
  return (
    err instanceof QuotaCooldownError ||
    (err instanceof Error &&
      (err.message === 'QUOTA_EXHAUSTED' ||
        err.message.toLowerCase().includes('quota') ||
        err.message.includes('429')))
  );
}

export function getLocalizedQuotaCopy(language: Language): {
  title: string;
  body: string;
  hint: string;
  retryBtn: string;
  retryIn: (seconds: number) => string;
} {
  if (language === 'ta') {
    return {
      title: 'இன்றைய API பயன்பாட்டு வரம்பு எட்டப்பட்டுள்ளது',
      body: 'தயவுசெய்து சிறிது நேரம் காத்திருந்து மீண்டும் முயற்சிக்கவும். இது உங்கள் சேமிக்கப்பட்ட தகவல்களைப் பாதிக்காது.',
      hint: 'வரம்பில்லா பயன்பாட்டிற்கு Settings > Secrets பகுதியில் வேறு API Key மாற்றலாம்.',
      retryBtn: 'மீண்டும் முயற்சிக்கவும்',
      retryIn: (s) => `${s} விநாடிகளில் முயற்சிக்கவும்...`,
    };
  }
  if (language === 'tanglish') {
    return {
      title: 'API Quota Limit Reach Aayiduchu',
      body: 'Konjam neram wait panni retry pannunga. Already save aana reports instant-a open aagum.',
      hint: 'High-volume use-ku Settings > Secrets-la billing API key switch pannalam.',
      retryBtn: 'Retry Pannunga',
      retryIn: (s) => `${s}s-la retry pannalam...`,
    };
  }
  return {
    title: 'Daily API Quota Limit Reached',
    body: 'Both primary and fallback models are temporarily at capacity. Your saved reports still load instantly.',
    hint: 'For higher limits, you can switch to a billing-enabled API key in Settings > Secrets.',
    retryBtn: 'Retry Now',
    retryIn: (s) => `Retry in ${s}s...`,
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });
}

function friendlyBusyMessage(status: number, fallback?: string): string {
  if (status === 429 || fallback === 'QUOTA_EXHAUSTED') {
    return 'QUOTA_EXHAUSTED';
  }
  if (status === 503 || status === 502 || status === 504) {
    return 'Our server is momentarily busy. Please tap Retry in a few seconds.';
  }
  return fallback || 'Could not complete your request right now. Please try again.';
}

async function fetchWithSingleTransientRetry(
  url: string,
  init: RequestInit,
  signal?: AbortSignal
): Promise<Response> {
  try {
    const res = await fetch(`${API_BASE}${url}`, { ...init, signal });
    // NEVER blindly retry 429 — server already ran Primary -> Flash-Lite cascade!
    if (res.status === 503) {
      await sleep(1500, signal);
      return await fetch(`${API_BASE}${url}`, { ...init, signal });
    }
    return res;
  } catch (err) {
    if (isAbortError(err)) throw err;
    await sleep(1500, signal);
    return await fetch(`${API_BASE}${url}`, { ...init, signal });
  }
}

async function postJson<T>(
  url: string,
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<T> {
  const res = await fetchWithSingleTransientRetry(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    signal
  );

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    if (res.status === 429 || data.code === 'QUOTA_EXHAUSTED' || data.error === 'QUOTA_EXHAUSTED') {
      const retrySec = typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : 30;
      throw new QuotaCooldownError(retrySec);
    }
    const serverErr = typeof data.error === 'string' ? data.error : undefined;
    throw new Error(friendlyBusyMessage(res.status, serverErr));
  }
  return data as T;
}

// =====================================================================
// SSE STREAMING HELPER
// =====================================================================
async function streamSsePost(
  url: string,
  body: Record<string, unknown>,
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetchWithSingleTransientRetry(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    signal
  );

  if (!res.ok || !res.body) {
    let errData: { error?: string; code?: string; retryAfterSeconds?: number } = {};
    try {
      errData = (await res.json()) as typeof errData;
    } catch {
      errData = {};
    }
    if (res.status === 429 || errData.code === 'QUOTA_EXHAUSTED' || errData.error === 'QUOTA_EXHAUSTED') {
      throw new QuotaCooldownError(errData.retryAfterSeconds || 30);
    }
    throw new Error(friendlyBusyMessage(res.status, errData.error));
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedAny = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new DOMException('Aborted', 'AbortError');
      }
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';

      for (const ev of events) {
        const line = ev.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        try {
          const parsed = JSON.parse(payload) as {
            text?: string;
            error?: string;
            code?: string;
            retryAfterSeconds?: number;
            done?: boolean;
          };
          if (parsed.code === 'QUOTA_EXHAUSTED' || parsed.error === 'QUOTA_EXHAUSTED') {
            throw new QuotaCooldownError(parsed.retryAfterSeconds || 30);
          }
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (typeof parsed.text === 'string' && parsed.text.length > 0) {
            receivedAny = true;
            onChunk(parsed.text);
          }
        } catch (parseErr) {
          if (parseErr instanceof QuotaCooldownError) throw parseErr;
          if (parseErr instanceof Error && !parseErr.message.includes('JSON')) {
            throw parseErr;
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (!receivedAny) {
    throw new Error('No response was received. Please tap Retry.');
  }
}

// =====================================================================
// HIGH-LEVEL DOMAIN METHODS
// =====================================================================

export async function streamAstroChat(params: {
  profile: Record<string, unknown>;
  chartSummary: Record<string, unknown>;
  history: RawChatInput[];
  language: Language;
  onChunk: (text: string) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const sanitized = sanitizeChatContents(params.history, 10);
  if (sanitized.length === 0) {
    throw new Error('Please enter a message before sending.');
  }
  await streamSsePost(
    '/api/astro/chat',
    {
      profile: params.profile,
      chartSummary: params.chartSummary,
      contents: sanitized,
      // Include legacy messages mirror for compatibility with any proxy
      messages: sanitized.map((t) => ({
        role: t.role === 'user' ? 'user' : 'assistant',
        content: t.parts[0].text,
      })),
      language: params.language,
    },
    params.onChunk,
    params.signal
  );
}

export async function streamPrashna(params: {
  question: string;
  jamakkol: Record<string, unknown>;
  language: Language;
  userName?: string;
  onChunk: (text: string) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const cleanedQ = params.question.trim();
  if (!cleanedQ) throw new Error('Please enter your urgent question.');
  await streamSsePost(
    '/api/astro/prashna-stream',
    {
      question: cleanedQ,
      jamakkol: params.jamakkol,
      language: params.language,
      userName: params.userName,
    },
    params.onChunk,
    params.signal
  );
}

export async function fetchPredictionsReport(params: {
  cacheKey: string;
  forceRefresh?: boolean;
  profile: Record<string, unknown>;
  chartSummary: Record<string, unknown>;
  language: Language;
  signal?: AbortSignal;
}): Promise<MultiDimensionalReport> {
  if (!params.forceRefresh) {
    const cached = readPersistentCache<MultiDimensionalReport>(params.cacheKey);
    if (cached) return cached;
  }
  const data = await postJson<{ report: MultiDimensionalReport }>(
    '/api/astro/predictions',
    {
      profile: compactPayload(params.profile),
      chartSummary: compactPayload(params.chartSummary),
      language: params.language,
    },
    params.signal
  );
  if (!data?.report) throw new Error('Predictions report could not be generated.');
  writePersistentCache(params.cacheKey, data.report);
  return data.report;
}

function safeParseClientJson<T>(raw: string): T | null {
  let cleaned = raw.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fence) cleaned = fence[1].trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const obj = cleaned.match(/\{[\s\S]*\}/);
    if (!obj) return null;
    try {
      return JSON.parse(obj[0]) as T;
    } catch {
      return null;
    }
  }
}

export async function streamPersonalLifeBiography(params: {
  cacheKey: string;
  forceRefresh?: boolean;
  profile: Record<string, unknown>;
  lifeFingerprint: Record<string, unknown>;
  language: Language;
  onProgress?: (charsReceived: number) => void;
  signal?: AbortSignal;
}): Promise<PersonalLifeBiographyReport> {
  if (!params.forceRefresh) {
    const cached = readPersistentCache<PersonalLifeBiographyReport>(params.cacheKey);
    if (cached) return cached;
  }

  let buffer = '';
  await streamSsePost(
    '/api/astro/life-biography-stream',
    {
      profile: compactPayload(params.profile),
      lifeFingerprint: compactPayload(params.lifeFingerprint),
      language: params.language,
    },
    (chunk) => {
      buffer += chunk;
      params.onProgress?.(buffer.length);
    },
    params.signal
  );

  const parsed = safeParseClientJson<Omit<PersonalLifeBiographyReport, 'generatedAt'>>(buffer);
  if (!parsed || !parsed.section1Childhood || !parsed.section5Evolution) {
    throw new Error('Could not complete your life biography right now. Please tap Retry.');
  }

  const report: PersonalLifeBiographyReport = {
    ...parsed,
    generatedAt: new Date().toISOString(),
  };
  writePersistentCache(params.cacheKey, report);
  return report;
}

export interface UniqueMarriageReportPayload {
  lifetimeLabel?: string;
  lifetimeDetail?: string;
  evolutionTimeline?: { year2: string; year5: string; year10Plus: string };
  d1Summary?: string;
  d9Summary?: string;
  weddingWindow?: string;
  realLifePositives?: string[];
  realLifeNegatives?: string[];
  finalTakeaway?: string;
  aToZReport?: MarriagePillarItem[];
}

export async function fetchUniqueMarriageReport(params: {
  cacheKey: string;
  forceRefresh?: boolean;
  brideName: string;
  groomName: string;
  language: Language;
  verdict: 'YES' | 'NO';
  overallScore: number;
  coupleFingerprint: Record<string, unknown>;
  signal?: AbortSignal;
}): Promise<UniqueMarriageReportPayload> {
  if (!params.forceRefresh) {
    const cached = readPersistentCache<UniqueMarriageReportPayload>(params.cacheKey);
    if (cached) return cached;
  }
  const data = await postJson<{ report: UniqueMarriageReportPayload }>(
    '/api/astro/marriage-unique-report',
    {
      brideName: params.brideName,
      groomName: params.groomName,
      language: params.language,
      verdict: params.verdict,
      overallScore: params.overallScore,
      coupleFingerprint: compactPayload(params.coupleFingerprint),
    },
    params.signal
  );
  if (!data?.report) throw new Error('Could not generate personalized marriage report.');
  writePersistentCache(params.cacheKey, data.report);
  return data.report;
}

export async function fetchCompatibilityNarrative(
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<string> {
  const data = await postJson<{ narrative: string }>('/api/astro/compatibility-narrative', body, signal);
  return data.narrative || '';
}

export async function fetchBusinessMatchNarrative(
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<string> {
  const data = await postJson<{ narrative: string }>('/api/astro/business-match', body, signal);
  return data.narrative || '';
}

export async function fetchChildBlueprintNarrative(
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<string> {
  const data = await postJson<{ narrative: string }>('/api/astro/child-blueprint', body, signal);
  return data.narrative || '';
}

export async function fetchPastVerification(
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<PastVerificationReport> {
  const data = await postJson<{ report: PastVerificationReport }>('/api/astro/verify-past', body, signal);
  if (!data?.report) throw new Error('Past verification report was empty.');
  return data.report;
}

export async function scanJathagamImage(params: {
  image: PreparedVisionImage;
  language: Language;
  signal?: AbortSignal;
}): Promise<DigitizedChartResult> {
  const data = await postJson<{ result: DigitizedChartResult }>(
    '/api/vision/digitize-jathagam',
    {
      imageBase64: params.image.pureBase64,
      mimeType: params.image.mimeType,
      language: params.language,
    },
    params.signal
  );
  if (!data?.result) throw new Error('Could not extract chart details from this photo.');
  return data.result;
}

export async function scanPalmImage(params: {
  image: PreparedVisionImage;
  language: Language;
  profile: Record<string, unknown>;
  chartSummary: Record<string, unknown>;
  signal?: AbortSignal;
}): Promise<PalmAnalysisResult> {
  const data = await postJson<{ result: PalmAnalysisResult }>(
    '/api/vision/palm-crosscheck',
    {
      imageBase64: params.image.pureBase64,
      mimeType: params.image.mimeType,
      language: params.language,
      profile: params.profile,
      chartSummary: params.chartSummary,
    },
    params.signal
  );
  if (!data?.result) throw new Error('Could not analyze this palm photo.');
  return data.result;
}

export async function scanVastuImage(params: {
  image: PreparedVisionImage;
  facingDirection: 'North' | 'South' | 'East' | 'West';
  weakPlanets: Array<{ planet: string; scorePercent: number; tier: string }>;
  chartSummary: Record<string, unknown>;
  language: Language;
  signal?: AbortSignal;
}): Promise<VastuAnalysisResult> {
  const data = await postJson<{ result: VastuAnalysisResult }>(
    '/api/vision/vastu',
    {
      imageBase64: params.image.pureBase64,
      mimeType: params.image.mimeType,
      facingDirection: params.facingDirection,
      weakPlanets: params.weakPlanets,
      chartSummary: params.chartSummary,
      language: params.language,
    },
    params.signal
  );
  if (!data?.result) throw new Error('Could not analyze this room or floor plan.');
  return data.result;
}

// =====================================================================
// SERVER-VERIFIED ADMIN DEBUG PASSCODE HELPERS
// =====================================================================
export interface AdminPinStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
}

export async function getAdminPinStatus(): Promise<AdminPinStatus> {
  const res = await fetchWithSingleTransientRetry('/api/admin/status', { method: 'GET' });
  if (!res.ok) return { configured: false, source: 'unconfigured' };
  return (await res.json()) as AdminPinStatus;
}

export async function setupAdminPin(pin: string): Promise<{ token: string }> {
  return postJson<{ token: string }>('/api/admin/setup-pin', { pin });
}

export async function verifyAdminPin(pin: string): Promise<{ token: string }> {
  return postJson<{ token: string }>('/api/admin/verify-pin', { pin });
}

export interface ClientObjectionSolution {
  honestValidation: string;
  rootCauseType: 'Timing' | 'Strategy' | 'Both';
  rootCauseExplanation: string;
  exactWindow: string;
  actionSteps: string[];
  startWaitExecute: {
    waitUntil: string;
    startNow: string;
    executeWindow: string;
  };
  prayerNote?: string;
}

export async function solveClientObjection(params: {
  objection: string;
  profile: Record<string, unknown>;
  chartSummary: Record<string, unknown>;
  language: Language;
  signal?: AbortSignal;
}): Promise<ClientObjectionSolution> {
  const cleaned = params.objection.trim();
  if (!cleaned) {
    throw new Error('Please describe your real problem or question.');
  }
  const data = await postJson<{ solution: ClientObjectionSolution }>(
    '/api/astro/solve-objection',
    {
      objection: cleaned,
      profile: compactPayload(params.profile),
      chartSummary: compactPayload(params.chartSummary),
      language: params.language,
    },
    params.signal
  );
  if (!data?.solution) {
    throw new Error('Could not prepare your action plan right now. Please try again.');
  }
  return data.solution;
}

export async function streamManifestationGoalPlan(params: {
  wish: string;
  profile: Record<string, unknown>;
  manifestationContext: Record<string, unknown>;
  language: Language;
  onProgress?: (charsReceived: number) => void;
  signal?: AbortSignal;
}): Promise<ManifestationGoalPlan> {
  const cleanedWish = params.wish.trim();
  if (!cleanedWish) {
    throw new Error('Please enter what you want to manifest.');
  }

  let buffer = '';
  await streamSsePost(
    '/api/astro/manifestation-goal-stream',
    {
      wish: cleanedWish,
      profile: compactPayload(params.profile),
      manifestationContext: compactPayload(params.manifestationContext),
      language: params.language,
    },
    (chunk) => {
      buffer += chunk;
      params.onProgress?.(buffer.length);
    },
    params.signal
  );

  const parsed = safeParseClientJson<Omit<ManifestationGoalPlan, 'wish' | 'generatedAt'>>(buffer);
  if (
    !parsed ||
    !parsed.personalScript ||
    !Array.isArray(parsed.dailyPracticeSteps) ||
    !Array.isArray(parsed.realWorldActions)
  ) {
    throw new Error('Could not complete your manifestation plan right now. Please tap Retry.');
  }

  return {
    wish: cleanedWish,
    speedVerdict: parsed.speedVerdict || 'Steady Step-by-Step',
    timelineNote: parsed.timelineNote || '',
    innerBlock: parsed.innerBlock || '',
    dailyPracticeSteps: parsed.dailyPracticeSteps,
    personalScript: parsed.personalScript,
    realWorldActions: parsed.realWorldActions,
    bestTimeReminder: parsed.bestTimeReminder || '',
    generatedAt: new Date().toISOString(),
  };
}
