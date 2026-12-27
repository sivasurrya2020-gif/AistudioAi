import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { PlaceResult } from '../types/astro';
import { fetchWithWatchdog, readGeoCache, writeGeoCache } from '../services/apiEngine';

interface PlaceAutocompleteProps {
  label?: string;
  placeholder?: string;
  value: PlaceResult | null;
  dob?: string;
  onSelect: (place: PlaceResult) => void;
  required?: boolean;
}

const CITY_CACHE_KEY = 'astromind_city_cache_v1';
const CITY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CITY_CACHE_MAX = 80;

interface CachedCityEntry {
  results: PlaceResult[];
  expiresAt: number;
}

const memoryCityCache = new Map<string, CachedCityEntry>();
let localCacheLoaded = false;

function hydrateCityCache() {
  if (localCacheLoaded) return;
  localCacheLoaded = true;
  try {
    const raw = localStorage.getItem(CITY_CACHE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw) as Record<string, CachedCityEntry>;
    const now = Date.now();
    for (const [k, v] of Object.entries(obj)) {
      if (v && Array.isArray(v.results) && v.expiresAt > now) {
        memoryCityCache.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function getCachedCities(key: string): PlaceResult[] | null {
  hydrateCityCache();
  const entry = memoryCityCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCityCache.delete(key);
    return null;
  }
  return entry.results;
}

function setCachedCities(key: string, results: PlaceResult[]): void {
  hydrateCityCache();
  if (memoryCityCache.has(key)) memoryCityCache.delete(key);
  if (memoryCityCache.size >= CITY_CACHE_MAX) {
    const oldest = memoryCityCache.keys().next().value;
    if (oldest !== undefined) memoryCityCache.delete(oldest);
  }
  memoryCityCache.set(key, { results, expiresAt: Date.now() + CITY_CACHE_TTL_MS });
  try {
    const serialized: Record<string, CachedCityEntry> = {};
    for (const [k, v] of memoryCityCache.entries()) {
      serialized[k] = v;
    }
    localStorage.setItem(CITY_CACHE_KEY, JSON.stringify(serialized));
  } catch {
    // ignore quota errors
  }
}

export function PlaceAutocomplete({
  label = 'Place of Birth',
  placeholder = 'Search any city, town, or village worldwide...',
  value,
  dob,
  onSelect,
  required = true,
}: PlaceAutocompleteProps) {
  const [query, setQuery] = useState(value?.displayName || '');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const skipNextSearch = useRef(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (value?.displayName) {
      skipNextSearch.current = true;
      setQuery(value.displayName);
    }
  }, [value?.displayName]);

  // Recompute UTC offset automatically when DOB changes (historical DST precision)
  useEffect(() => {
    if (!value || !dob) return;
    const controller = new AbortController();
    fetch(`/api/timezone?lat=${value.lat}&lng=${value.lng}&date=${encodeURIComponent(dob)}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (
          data.utcOffsetMinutes !== value.utcOffsetMinutes ||
          data.utcOffsetLabel !== value.utcOffsetLabel
        ) {
          onSelect({
            ...value,
            timezone: data.timezone,
            utcOffsetMinutes: data.utcOffsetMinutes,
            utcOffsetLabel: data.utcOffsetLabel,
          });
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [dob]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      searchAbortRef.current?.abort();
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = `${trimmed.toLowerCase()}|${dob || ''}`;
    const cached = getCachedCities(cacheKey) || readGeoCache<PlaceResult[]>(cacheKey);
    if (cached) {
      searchAbortRef.current?.abort();
      setResults(cached);
      setError(null);
      setLoading(false);
      setOpen(true);
      return;
    }

    const timer = window.setTimeout(async () => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;

      setLoading(true);
      setError(null);
      try {
        const res = await fetchWithWatchdog(
          `/api/geocode?q=${encodeURIComponent(trimmed)}${dob ? `&date=${encodeURIComponent(dob)}` : ''}`,
          { method: 'GET' },
          controller.signal
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Could not load locations.');
          setResults([]);
        } else {
          const list = Array.isArray(data.results) ? (data.results as PlaceResult[]) : [];
          if (list.length > 0) {
            setCachedCities(cacheKey, list);
            writeGeoCache(cacheKey, list);
          }
          setResults(list);
          setOpen(true);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError('Network error while searching locations.');
        setResults([]);
      } finally {
        if (searchAbortRef.current === controller) {
          setLoading(false);
        }
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [query, dob]);

  const handleChoose = (place: PlaceResult) => {
    skipNextSearch.current = true;
    searchAbortRef.current?.abort();
    setQuery(place.displayName);
    setOpen(false);
    setResults([]);
    onSelect(place);
  };

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label className="block text-xs font-medium tracking-wide text-slate-300">
        {label} {required && <span className="text-[#E5C158]">*</span>}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full rounded-xl border border-white/10 bg-[#080C1D]/90 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#E5C158]/60 focus:ring-2 focus:ring-[#E5C158]/20"
        />
        {loading ? (
          <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#E5C158]" />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition hover:text-white"
            aria-label="Clear location"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {/* Selected coordinates & timezone readout */}
      {value && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 font-mono text-[11px] tabular-nums text-[#E5C158]/90">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {value.lat.toFixed(4)}°{value.lat >= 0 ? 'N' : 'S'}, {Math.abs(value.lng).toFixed(4)}°{value.lng >= 0 ? 'E' : 'W'}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-300">{value.timezone}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-emerald-300/90">{value.utcOffsetLabel}</span>
        </div>
      )}

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {open && results.length > 0 && (
        <ul className="cosmic-scroll absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#E5C158]/25 bg-[#090E23]/98 p-1.5 shadow-2xl backdrop-blur-xl">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleChoose(item)}
                className="flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-white/[0.06]"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{item.name}</p>
                  <p className="truncate text-xs text-slate-400">{item.displayName}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#E5C158]">
                  {item.utcOffsetLabel}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
