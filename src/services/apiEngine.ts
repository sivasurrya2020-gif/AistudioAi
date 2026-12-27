/**
 * Centralized Production-Grade API, Caching, Deduplication & Streaming Engine
 * for AstroMind.
 *
 * Single config switch (`VITE_API_PROXY_URL`): routes through a custom edge/server
 * proxy in production while keeping all Gemini API keys strictly server-side.
 */

export const API_BASE = ((import.meta.env.VITE_API_PROXY_URL as string | undefined) || '').replace(
  /\/+$/,
  ''
);

export const WATCHDOG_TIMEOUT_MS = 25_000;
const RAM_CACHE_MAX = 60;
const RAM_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const CACHE_KEY_PREFIX = 'astromind_cache_';
const GEO_CACHE_PREFIX = 'astromind_geo_v1_';

// =====================================================================
// 1. STRICT ABORTCONTROLLER & 25s STALL WATCHDOG LIFECYCLE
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

export function cancelAllActiveRequests(): void {
  activeControllers.forEach((ctrl) => ctrl.abort());
  activeControllers.clear();
  inFlightRequests.clear();
}

export function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

/**
 * Wraps fetch with a clean 25-second stall watchdog timeout linked to an optional
 * external AbortSignal so mobile dropped connections never hang the UI indefinitely.
 */
export async function fetchWithWatchdog(
  url: string,
  init: RequestInit,
  externalSignal?: AbortSignal,
  timeoutMs = WATCHDOG_TIMEOUT_MS
): Promise<Response> {
  const watchdog = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    watchdog.abort();
  }, timeoutMs);

  const onExternalAbort = () => watchdog.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    return await fetch(url, { ...init, signal: watchdog.signal });
  } catch (err) {
    if (timedOut) {
      throw new Error('Connection timed out after 25s. Please check your network and tap Retry.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

// =====================================================================
// 2. IN-FLIGHT REQUEST DEDUPLICATION
// Prevents double-clicks / rapid tab re-entries from burning API quota.
// =====================================================================
const inFlightRequests = new Map<string, Promise<unknown>>();

export function deduplicateInFlight<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(key);
  if (existing) return existing as Promise<T>;

  const promise = factory().finally(() => {
    if (inFlightRequests.get(key) === promise) {
      inFlightRequests.delete(key);
    }
  });
  inFlightRequests.set(key, promise);
  return promise;
}

// =====================================================================
// 3. 3-TIER ZERO-LAG CACHE WITH SAFE LRU QUOTA EVICTION
// Tier 1: RAM Map (0ms)
// Tier 2: Persistent localStorage (auto-evicts oldest on QuotaExceededError)
// Tier 3: Permanent Geocoding city cache
// =====================================================================
const ramCache = new Map<string, { value: unknown; expiresAt: number }>();

export function getRamCache<T>(key: string): T | null {
  const hit = ramCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    ramCache.delete(key);
    return null;
  }
  // Refresh LRU recency
  ramCache.delete(key);
  ramCache.set(key, hit);
  return hit.value as T;
}

export function setRamCache<T>(key: string, value: T, ttlMs = RAM_CACHE_TTL_MS): void {
  if (ramCache.has(key)) ramCache.delete(key);
  if (ramCache.size >= RAM_CACHE_MAX) {
    const oldest = ramCache.keys().next().value;
    if (oldest !== undefined) ramCache.delete(oldest);
  }
  ramCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function evictOldestLocalCaches(targetEvictions = 8): void {
  try {
    const candidates: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_KEY_PREFIX)) {
        candidates.push(k);
      }
    }
    const removeCount = Math.min(targetEvictions, Math.max(1, Math.ceil(candidates.length / 2)));
    for (let i = 0; i < removeCount && i < candidates.length; i++) {
      localStorage.removeItem(candidates[i]);
    }
  } catch {
    // ignore storage errors
  }
}

export function safeStorageSet(key: string, serialized: string): void {
  try {
    localStorage.setItem(key, serialized);
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    const msg = err instanceof Error ? err.message : '';
    if (name === 'QuotaExceededError' || msg.toLowerCase().includes('quota')) {
      evictOldestLocalCaches(8);
      try {
        localStorage.setItem(key, serialized);
      } catch {
        // fail gracefully without crashing UI
      }
    }
  }
}

export function readTieredCache<T>(key: string): T | null {
  const mem = getRamCache<T>(key);
  if (mem !== null) return mem;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    if (parsed !== null && parsed !== undefined) {
      setRamCache(key, parsed);
      return parsed;
    }
  } catch {
    // ignore corrupted entry
  }
  return null;
}

export function writeTieredCache<T>(key: string, value: T): void {
  setRamCache(key, value);
  try {
    safeStorageSet(key, JSON.stringify(value));
  } catch {
    // ignore serialization errors
  }
}

export function removeTieredCache(key: string): void {
  ramCache.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function readGeoCache<T>(queryKey: string): T | null {
  const fullKey = `${GEO_CACHE_PREFIX}${queryKey.toLowerCase().trim()}`;
  return readTieredCache<T>(fullKey);
}

export function writeGeoCache<T>(queryKey: string, value: T): void {
  const fullKey = `${GEO_CACHE_PREFIX}${queryKey.toLowerCase().trim()}`;
  writeTieredCache(fullKey, value);
}

// =====================================================================
// 4. ULTRA-COMPACT PIPE-DELIMITED SERIALIZER (~50% Token Reduction)
// Example output:
// "LAG:Vir|MOO:Can-Ashlesha|DASA:Ven-Mer(2025-2028)|SAV:28,31,...|P:Sun=Leo(H12,Own);..."
// =====================================================================
export function serializeChartCompact(input: Record<string, unknown>): string {
  const tokens: string[] = [];

  const shortRasi = (val: unknown) =>
    typeof val === 'string' ? val.split(' ')[0].slice(0, 3) : '';
  const shortPlanet = (val: unknown) =>
    typeof val === 'string' ? val.slice(0, 3) : '';

  const lagna = input.lagna as { rasi?: string; nakshatra?: string; pada?: number } | undefined;
  if (lagna?.rasi) {
    tokens.push(`LAG:${shortRasi(lagna.rasi)}${lagna.nakshatra ? `-${lagna.nakshatra}` : ''}`);
  }

  const moon = input.moonRasi as { rasi?: string; nakshatra?: string; pada?: number } | undefined;
  if (moon?.rasi) {
    tokens.push(
      `MOO:${shortRasi(moon.rasi)}${moon.nakshatra ? `-${moon.nakshatra}` : ''}${moon.pada ? `P${moon.pada}` : ''}`
    );
  }

  const dasa = input.currentDasa as {
    maha?: string;
    mahaEnd?: string;
    bhukti?: string;
    bhuktiEnd?: string;
    antara?: string;
    antaraEnd?: string;
  } | undefined;
  if (dasa?.maha) {
    const mEnd = dasa.mahaEnd?.slice(0, 4) || '';
    const bEnd = dasa.bhuktiEnd?.slice(0, 7) || '';
    const aEnd = dasa.antaraEnd?.slice(0, 7) || '';
    tokens.push(
      `DASA:${shortPlanet(dasa.maha)}-${shortPlanet(dasa.bhukti)}-${shortPlanet(dasa.antara)}(m${mEnd}/b${bEnd}/a${aEnd})`
    );
  }

  const planets = input.planets as
    | Array<{ id?: string; rasi?: string; house?: number; dignity?: string; retrograde?: boolean }>
    | undefined;
  if (Array.isArray(planets) && planets.length > 0) {
    const pCompact = planets
      .map(
        (p) =>
          `${shortPlanet(p.id)}=${shortRasi(p.rasi)}H${p.house ?? ''}${p.dignity ? p.dignity.slice(0, 3) : ''}${p.retrograde ? 'R' : ''}`
      )
      .join(',');
    tokens.push(`P:${pCompact}`);
  }

  const sav = input.ashtakavargaByHouse as number[] | undefined;
  if (Array.isArray(sav) && sav.length === 12) {
    tokens.push(`SAV:${sav.join(',')}`);
  }

  const gochara = input.liveTransitsGochara as
    | Array<{ planet?: string; houseFromMoon?: number; status?: string }>
    | undefined;
  if (Array.isArray(gochara) && gochara.length > 0) {
    tokens.push(
      `GO:${gochara
        .filter((t) => ['Jupiter', 'Saturn', 'Rahu', 'Ketu', 'Mars'].includes(t.planet || ''))
        .map((t) => `${shortPlanet(t.planet)}H${t.houseFromMoon}${t.status ? t.status[0] : ''}`)
        .join(',')}`
    );
  }

  const prayer = input.selectedBrahmaMuhurthamPrayer as { deity?: string; timeWindow?: string } | undefined;
  if (prayer?.deity) {
    tokens.push(`PRAYER:${prayer.deity}(${prayer.timeWindow || '3-5AM'})`);
  }

  const career = input.careerDnaBlueprint as {
    recommendedMode?: string;
    primaryStrength?: string;
  } | undefined;
  if (career?.recommendedMode) {
    tokens.push(`CAREER:${career.recommendedMode}`);
  }

  const mp = input.manifestationProfile as {
    primaryTechnique?: string;
    phaseMode?: string;
    goldenMonths?: string[];
  } | undefined;
  if (mp?.primaryTechnique) {
    tokens.push(
      `MAN:${mp.phaseMode || ''}|${(mp.goldenMonths || []).slice(0, 3).join('/')}`
    );
  }

  const yogas = input.keyYogasAndDoshas as string[] | undefined;
  if (Array.isArray(yogas) && yogas.length > 0) {
    tokens.push(`YOG:${yogas.slice(0, 5).join(',')}`);
  }

  return tokens.join('|');
}

// =====================================================================
// 5. LIGHTWEIGHT SECTION-DELIMITER STREAM PARSER
// Parses `[[SECTION:KEY]]` markers token-by-token so cards paint LIVE
// within ~500ms–900ms instead of waiting for a giant JSON closing brace.
// =====================================================================
const SECTION_HEADER_RE = /\[\[SECTION:([A-Z0-9_: -]+)\]\]/g;

export interface SectionStreamUpdate {
  activeSection: string;
  sections: Record<string, string>;
}

export function createSectionStreamParser(
  onUpdate: (state: SectionStreamUpdate) => void
): {
  push: (delta: string) => void;
  getSections: () => Record<string, string>;
} {
  let raw = '';

  const parse = (): SectionStreamUpdate => {
    const sections: Record<string, string> = {};
    const matches = Array.from(raw.matchAll(SECTION_HEADER_RE));

    if (matches.length === 0) {
      return { activeSection: '', sections };
    }

    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const key = m[1].trim();
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? raw.length) : raw.length;
      sections[key] = raw.slice(start, end).trim();
    }

    const activeSection = matches[matches.length - 1][1].trim();
    return { activeSection, sections };
  };

  return {
    push(delta: string) {
      raw += delta;
      onUpdate(parse());
    },
    getSections() {
      return parse().sections;
    },
  };
}
