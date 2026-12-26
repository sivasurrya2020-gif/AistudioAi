import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  CheckCircle2,
  Compass,
  Hand,
  Home,
  Loader2,
  ScanLine,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import {
  BirthProfile,
  DigitizedChartResult,
  JathagamChart,
  PalmAnalysisResult,
  PlanetId,
  VastuAnalysisResult,
} from '../types/astro';
import { PLANET_META, RASIS } from '../lib/constants';
import { buildChartSummaryForAI } from '../lib/vedicEngine';

type ScannerMode = 'jathagam' | 'palm' | 'vastu';

interface CosmicScannerViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

// Client-side resize/compress so phone camera photos upload fast & stay well below payload limits
async function compressImageFile(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format. Please choose JPG, PNG, or WebP.'));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: String(reader.result), mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve({ dataUrl, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// Compact digital South Indian 4x4 grid reconstructed strictly from Vision placements
function DigitizedSouthIndianGrid({ data }: { data: DigitizedChartResult }) {
  const byRasi = new Map<number, { planet: PlanetId; rawLabel: string; isRetrograde?: boolean }[]>();
  for (let i = 0; i < 12; i++) byRasi.set(i, []);
  for (const p of data.planetPlacements) {
    if (p.rasiIndex >= 0 && p.rasiIndex <= 11) {
      byRasi.get(p.rasiIndex)!.push(p);
    }
  }

  const grid: (number | null)[][] = [
    [11, 0, 1, 2],
    [10, null, null, 3],
    [9, null, null, 4],
    [8, 7, 6, 5],
  ];

  return (
    <div className="mx-auto w-full max-w-[440px] rounded-2xl border border-[#E5C158]/30 bg-[#06091A]/95 p-3">
      <div className="grid grid-cols-4 gap-1 aspect-square">
        {grid.flatMap((row, rIdx) =>
          row.map((rasiIdx, cIdx) => {
            if (rIdx === 1 && cIdx === 1) {
              return (
                <div
                  key="center"
                  className="col-span-2 row-span-2 flex flex-col items-center justify-center rounded-xl border border-[#E5C158]/18 bg-[#0B1026]/80 p-3 text-center"
                >
                  <p className="font-serif text-lg font-semibold gold-gradient-text">
                    Digitized Rasi
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {data.detectedChartStyle} Source
                  </p>
                  {data.lagnaRasiIndex >= 0 && data.lagnaRasiIndex <= 11 && (
                    <p className="mt-2 font-mono text-[10px] text-[#F0D788]">
                      Lagna: {RASIS[data.lagnaRasiIndex].name.split(' ')[0]}
                    </p>
                  )}
                </div>
              );
            }
            if (rasiIdx === null) return null;
            const occupants = byRasi.get(rasiIdx) || [];
            const isLagna = data.lagnaRasiIndex === rasiIdx;
            return (
              <div
                key={rasiIdx}
                className={`relative flex flex-col rounded-lg border p-1.5 ${
                  isLagna
                    ? 'border-[#E5C158]/60 bg-[#E5C158]/[0.10]'
                    : 'border-white/[0.10] bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[9px] text-slate-500">
                    {RASIS[rasiIdx].name.slice(0, 3)}
                  </span>
                  {isLagna && (
                    <span className="font-mono text-[9px] font-semibold text-[#F0D788]">
                      ASC
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {occupants.map((o, idx) => (
                    <span
                      key={`${o.planet}-${idx}`}
                      className="font-mono text-[11px] font-semibold"
                      style={{ color: PLANET_META[o.planet]?.color || '#E5C158' }}
                    >
                      {PLANET_META[o.planet]?.short || o.rawLabel}
                      {o.isRetrograde ? '(R)' : ''}
                    </span>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function CosmicScannerView({ profile, chart }: CosmicScannerViewProps) {
  const [mode, setMode] = useState<ScannerMode>('jathagam');
  const [facing, setFacing] = useState<'North' | 'South' | 'East' | 'West'>('East');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [jathagamResult, setJathagamResult] = useState<DigitizedChartResult | null>(null);
  const [palmResult, setPalmResult] = useState<PalmAnalysisResult | null>(null);
  const [vastuResult, setVastuResult] = useState<VastuAnalysisResult | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (file?: File | null) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      setPreviewUrl(compressed.dataUrl);
      setMimeType(compressed.mimeType);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load image.');
    }
  };

  const resetMode = (next: ScannerMode) => {
    setMode(next);
    setError(null);
    setPreviewUrl(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleAnalyze = async () => {
    if (!previewUrl) {
      setError('Please upload a clear photo first.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const chartSummary = buildChartSummaryForAI(chart);
      const weakPlanets = [...chart.shadbala]
        .sort((a, b) => a.scorePercent - b.scorePercent)
        .slice(0, 3)
        .map((s) => ({ planet: s.planet, scorePercent: s.scorePercent, tier: s.tier }));

      const endpoint =
        mode === 'jathagam'
          ? '/api/vision/digitize-jathagam'
          : mode === 'palm'
            ? '/api/vision/palm-crosscheck'
            : '/api/vision/vastu';

      const payload =
        mode === 'jathagam'
          ? { imageBase64: previewUrl, mimeType, language: profile.language }
          : mode === 'palm'
            ? {
                imageBase64: previewUrl,
                mimeType,
                language: profile.language,
                profile: { name: profile.name, dob: profile.dob, placeName: profile.placeName },
                chartSummary,
              }
            : {
                imageBase64: previewUrl,
                mimeType,
                facingDirection: facing,
                weakPlanets,
                chartSummary,
                language: profile.language,
              };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Vision analysis could not be completed.');
        return;
      }

      if (mode === 'jathagam') setJathagamResult(data.result as DigitizedChartResult);
      else if (mode === 'palm') setPalmResult(data.result as PalmAnalysisResult);
      else setVastuResult(data.result as VastuAnalysisResult);
    } catch {
      setError('Network error while contacting Cosmic Scanner.');
    } finally {
      setLoading(false);
    }
  };

  const modeMeta = {
    jathagam: {
      title: 'Old Jathagam Photo Digitizer',
      subtitle: 'Upload a handwritten or printed South/North Indian chart photo to reconstruct a clean digital chart and receive full insights.',
      hint: 'Ensure all 12 boxes and planet abbreviations (Tamil or English) are clearly lit and straight.',
      icon: ScanLine,
    },
    palm: {
      title: 'Palmistry + Jathagam Cross-Check',
      subtitle: 'Upload a crisp photo of your open palm to compare major lines & mounts directly against your calculated natal chart & Dasa.',
      hint: 'Photograph your palm in soft natural light with fingers relaxed and lines in sharp focus.',
      icon: Hand,
    },
    vastu: {
      title: 'Vastu Room & Floor Plan Analyzer',
      subtitle: 'Upload a room photo or floor plan with entrance direction to align spaces with your weakest natal planets without demolition.',
      hint: 'Choose your main entrance/room facing direction below before running the Astro-Vastu scan.',
      icon: Home,
    },
  }[mode];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-8"
    >
      {/* Header & Mode Switcher */}
      <section className="glass-panel rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-wide text-[#E5C158]">
              Multimodal Vision Lab · Gemini Vision
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-white">
              Cosmic Scanner
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {modeMeta.subtitle}
            </p>
          </div>

          <div className="cosmic-scroll flex items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-[#080C1D]/90 p-1">
            {(
              [
                { id: 'jathagam', label: 'Jathagam Digitizer', icon: ScanLine },
                { id: 'palm', label: 'Palm + Chart', icon: Hand },
                { id: 'vastu', label: 'Vastu Analyzer', icon: Home },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => resetMode(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition whitespace-nowrap ${
                    mode === item.id
                      ? 'bg-[#E5C158] text-[#05060F]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Upload Dropzone & Controls */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <label
              className="group relative flex min-h-[250px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#E5C158]/35 bg-white/[0.02] p-6 text-center transition hover:border-[#E5C158]/70 hover:bg-white/[0.04]"
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Uploaded scan preview"
                  className="max-h-[300px] w-auto rounded-xl object-contain"
                />
              ) : (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5C158]/30 bg-[#E5C158]/10 text-[#E5C158]">
                    <Camera className="h-6 w-6" />
                  </div>
                  <p className="mt-4 text-sm font-medium text-white">
                    Click to upload photo (JPG, PNG, WebP)
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-400">
                    {modeMeta.hint}
                  </p>
                </>
              )}
            </label>
          </div>

          <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 lg:col-span-5">
            <div className="space-y-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-white">
                  {modeMeta.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Images are resized automatically in your browser for fast, crisp recognition and analyzed securely on the server.
                </p>
              </div>

              {mode === 'vastu' && (
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                    <Compass className="h-3.5 w-3.5 text-[#E5C158]" />
                    Facing Direction
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['North', 'East', 'South', 'West'] as const).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setFacing(dir)}
                        className={`rounded-lg border py-2 text-xs font-medium transition ${
                          facing === dir
                            ? 'border-[#E5C158] bg-[#E5C158]/15 text-[#F9E8B0]'
                            : 'border-white/10 bg-[#080C1D]/80 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {dir}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mode !== 'jathagam' && (
                <div className="rounded-xl border border-white/[0.06] bg-[#080C1D]/70 p-3 text-[11px] text-slate-300">
                  Cross-referencing live with <span className="text-[#F0D788] font-medium">{profile.name}</span> ·{' '}
                  {chart.lagna.rasiName.split(' ')[0]} Lagna · {chart.currentDasa.maha.lord}–{chart.currentDasa.bhukti.lord} Dasa
                </div>
              )}
            </div>

            <div className="space-y-3">
              {error && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                {previewUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewUrl(null);
                      if (fileRef.current) fileRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs text-slate-300 hover:text-white"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Replace
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={loading || !previewUrl}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 py-2.5 text-sm font-semibold text-[#05060F] transition hover:brightness-110 disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
                  <span>{loading ? 'Analyzing Image...' : 'Run Vision Analysis'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Digitized Jathagam Result */}
      {mode === 'jathagam' && jathagamResult && (
        <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-white">
                Reconstructed Digital Chart & Reading
              </h2>
              <p className="text-xs text-slate-400">
                Detected {jathagamResult.detectedChartStyle} layout · Lagna confidence: {jathagamResult.lagnaConfidence}
              </p>
            </div>
            <span className="font-mono text-xs text-[#E5C158]">
              {jathagamResult.planetPlacements.length} Planets Mapped
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <DigitizedSouthIndianGrid data={jathagamResult} />
            </div>
            <div className="space-y-4 lg:col-span-7">
              <p className="text-sm leading-relaxed text-slate-200">{jathagamResult.summary}</p>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="text-xs font-semibold text-[#F0D788]">Key Observations</p>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                  {jathagamResult.keyObservations.map((obs, i) => (
                    <li key={i}>• {obs}</li>
                  ))}
                </ul>
              </div>
              <p className="text-xs text-slate-300">
                <span className="font-semibold text-white">Dasa Note:</span> {jathagamResult.dasaNote}
              </p>
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4">
                <p className="text-xs font-semibold text-emerald-300">Suggested Remedies</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-200">
                  {jathagamResult.remedies.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
              {jathagamResult.warnings && jathagamResult.warnings.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/[0.07] p-3 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>{jathagamResult.warnings.join(' · ')}</div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Palmistry Dual-Confirmation Result */}
      {mode === 'palm' && palmResult && (
        <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.08] pb-5">
            <div>
              <p className="font-mono text-[11px] text-[#E5C158]">
                Dual-Confirmation Report · {palmResult.dominantHandDetected} · {palmResult.palmShape}
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
                {palmResult.headline}
              </h2>
            </div>
            <div className="shrink-0 rounded-2xl border border-emerald-400/35 bg-emerald-500/[0.08] px-5 py-3 text-center">
              <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-300">
                {palmResult.dualConfirmationScore}%
              </div>
              <div className="text-[10px] text-slate-300">Chart Alignment</div>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{palmResult.dualConfirmationSummary}</p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {palmResult.majorLines.map((line) => (
              <div key={line.name} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg font-semibold text-white">{line.name}</h3>
                  <span className="font-mono text-[11px] text-[#E5C158]">{line.strength}</span>
                </div>
                <p className="mt-2 text-xs text-slate-300 leading-relaxed">{line.reading}</p>
                <p className="mt-2.5 border-t border-white/[0.06] pt-2 text-[11px] text-emerald-200/90">
                  Jathagam Match: {line.chartCorrelation}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {palmResult.mounts.map((m) => (
              <div key={m.mount} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{m.mount}</span>
                  <span className="font-mono text-[10px]" style={{ color: PLANET_META[m.linkedPlanet]?.color }}>
                    {m.linkedPlanet}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-[#E5C158]">{m.prominence}</p>
                <p className="mt-1.5 text-[11px] text-slate-300">{m.insight}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-[#F0D788]">Timing Insights</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {palmResult.timingInsights.map((t, i) => (
                  <li key={i}>• {t}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.05] p-4">
              <p className="text-xs font-semibold text-emerald-300">Practical Guidance</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                {palmResult.guidance.map((g, i) => (
                  <li key={i}>• {g}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Vastu Analysis Result */}
      {mode === 'vastu' && vastuResult && (
        <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.08] pb-5">
            <div>
              <p className="font-mono text-[11px] text-[#E5C158]">
                Astro-Vastu Report · {vastuResult.facingDirection}-Facing Space
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
                {vastuResult.headline}
              </h2>
            </div>
            <div className="shrink-0 rounded-2xl border border-[#E5C158]/35 bg-[#E5C158]/[0.08] px-5 py-3 text-center">
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#F0D788]">
                {vastuResult.overallAlignmentScore}%
              </div>
              <div className="text-[10px] text-slate-300">Vastu Harmony</div>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{vastuResult.roomSummary}</p>
          <p className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 text-xs text-slate-200">
            <span className="font-semibold text-[#F0D788]">Weak Planet Alignment:</span> {vastuResult.weakPlanetSupport}
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {vastuResult.zoneFindings.map((z, idx) => (
              <div key={idx} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-lg font-semibold text-white">{z.zone}</span>
                  <span className={`text-[11px] font-medium ${z.status === 'Aligned' ? 'text-emerald-300' : z.status === 'Needs Correction' ? 'text-amber-300' : 'text-slate-300'}`}>
                    {z.status} · {z.linkedPlanet}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300">{z.observation}</p>
                <p className="mt-2 border-t border-white/[0.06] pt-2 text-[11px] text-[#F0D788]">
                  Fix: {z.remedy}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Zero-Demolition Remedies
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                {vastuResult.zeroDemolitionRemedies.map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-[#F0D788]">Colors & Elements</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {vastuResult.colorAndElementTips.map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </motion.div>
  );
}
