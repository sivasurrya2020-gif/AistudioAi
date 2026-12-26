import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { PlaceResult } from '../types/astro';

interface PlaceAutocompleteProps {
  label?: string;
  placeholder?: string;
  value: PlaceResult | null;
  dob?: string;
  onSelect: (place: PlaceResult) => void;
  required?: boolean;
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

  useEffect(() => {
    if (value?.displayName) {
      skipNextSearch.current = true;
      setQuery(value.displayName);
    }
  }, [value?.displayName]);

  // Recompute UTC offset automatically when DOB changes (historical DST precision)
  useEffect(() => {
    if (!value || !dob) return;
    let active = true;
    fetch(`/api/timezone?lat=${value.lat}&lng=${value.lng}&date=${encodeURIComponent(dob)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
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
    return () => {
      active = false;
    };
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
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmed)}${dob ? `&date=${encodeURIComponent(dob)}` : ''}`
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Could not load locations.');
          setResults([]);
        } else {
          setResults(data.results || []);
          setOpen(true);
        }
      } catch {
        setError('Network error while searching locations.');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [query, dob]);

  const handleChoose = (place: PlaceResult) => {
    skipNextSearch.current = true;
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
