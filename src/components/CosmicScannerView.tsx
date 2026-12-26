import { DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Compass,
  Hand,
  Home,
  Loader2,
  RotateCcw,
  ScanLine,
  Upload,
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
import {
  acquireScopedAbort,
  cancelScopedRequest,
  formatBytes,
  prepareImageForVision,
  PreparedVisionImage,
  scanJathagamImage,
  scanPalmImage,
  scanVastuImage,
} from '../services/geminiService';

type ScannerMode = 'jathagam' | 'palm' | 'vastu';
type ScanStage = 'idle' | 'compressing' | 'uploading' | 'analyzing';

interface CosmicScannerViewProps {
  profile: BirthProfile;
  chart: JathagamChart;
}

const SCANNER_ABORT_SCOPE = 'cosmic-scanner';

// Compact digital South Indian 4x4 grid reconstructed strictly from Vision placements
function DigitizedSouthIndianGrid({ data }: { data: DigitizedChartResult }) {
  const byRasi = new Map<number, { planet: PlanetId; rawLabel: string; isRetrograde?: boolean }[]>();
  for (let i = 0; i < 12; i++) byRasi.set(i, []);
  for (const p of data.planetPlacements || []) {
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
    <div className="mx-auto w-full max-w-[420px] rounded-2xl border border-[#E5C158]/30 bg-[#06091A]/95 p-3">
      <div className="grid aspect-square grid-cols-4 gap-1">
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
  const [prepared, setPrepared] = useState<PreparedVisionImage | null>(null);
  const [stage, setStage] = useState<ScanStage>('idle');
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [jathagamResult, setJathagamResult] = useState<DigitizedChartResult | null>(null);
  const [palmResult, setPalmResult] = useState<PalmAnalysisResult | null>(null);
  const [vastuResult, setVastuResult] = useState<VastuAnalysisResult | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  const chartSummary = useMemo(
    () => buildChartSummaryForAI(chart, profile.dob, profile.language),
    [chart, profile.dob, profile.language]
  );

  const weakPlanets = useMemo(
    () =>
      [...chart.shadbala]
        .sort((a, b) => a.scorePercent - b.scorePercent)
        .slice(0, 3)
        .map((s) => ({ planet: s.planet, scorePercent: s.scorePercent, tier: s.tier })),
    [chart.shadbala]
  );

  useEffect(() => {
    return () => {
      cancelScopedRequest(SCANNER_ABORT_SCOPE);
    };
  }, []);

  const clearInputs = () => {
    setPrepared(null);
    setError(null);
    setStage('idle');
    if (fileRef.current) fileRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
  };

  const handleFileChange = async (file?: File | null) => {
    if (!file) return;
    setError(null);
    setStage('compressing');
    try {
      const normalized = await prepareImageForVision(file, 1280, 0.82);
      setPrepared(normalized);
      setStage('idle');
    } catch (e) {
      setPrepared(null);
      setStage('idle');
      setError(e instanceof Error ? e.message : 'Could not load this image. Please try JPG, PNG, or WebP.');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) void handleFileChange(file);
  };

  const resetMode = (next: ScannerMode) => {
    cancelScopedRequest(SCANNER_ABORT_SCOPE);
    setMode(next);
    clearInputs();
  };

  const handleAnalyze = async () => {
    if (!prepared) {
      setError('Please upload or capture a clear photo first.');
      return;
    }

    const controller = acquireScopedAbort(SCANNER_ABORT_SCOPE);
    setError(null);
    setStage('uploading');

    try {
      // Transition quickly to 'analyzing' once request dispatches
      const stageTimer = window.setTimeout(() => {
        setStage((prev) => (prev === 'uploading' ? 'analyzing' : prev));
      }, 350);

      try {
        if (mode === 'jathagam') {
          const result = await scanJathagamImage({
            image: prepared,
            language: profile.language,
            signal: controller.signal,
          });
          setJathagamResult(result);
        } else if (mode === 'palm') {
          const result = await scanPalmImage({
            image: prepared,
            language: profile.language,
            profile: { name: profile.name, dob: profile.dob, placeName: profile.placeName },
            chartSummary,
            signal: controller.signal,
          });
          setPalmResult(result);
        } else {
          const result = await scanVastuImage({
            image: prepared,
            facingDirection: facing,
            weakPlanets,
            chartSummary,
            language: profile.language,
            signal: controller.signal,
          });
          setVastuResult(result);
        }
      } finally {
        window.clearTimeout(stageTimer);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(
        err instanceof Error
          ? err.message
          : 'This photo could not be scanned cleanly. Please try a brighter, sharper photo.'
      );
    } finally {
      setStage('idle');
    }
  };

  const loading = stage !== 'idle';
  const stageLabel =
    stage === 'compressing'
      ? 'Optimizing photo size...'
      : stage === 'uploading'
        ? 'Sending crisp photo securely...'
        : stage === 'analyzing'
          ? 'Scanning details & preparing reading...'
          : 'Run Vision Analysis';

  const modeMeta = {
    jathagam: {
      title: 'Old Jathagam Photo Digitizer',
      subtitle: 'Upload or photograph a handwritten or printed South/North Indian chart to reconstruct the 12 boxes and receive a simple real-life reading.',
      hint: 'Hold the camera flat above all 12 boxes in even daylight so Tamil or English symbols stay crisp.',
      icon: ScanLine,
    },
    palm: {
      title: 'Palmistry + Jathagam Cross-Check',
      subtitle: 'Upload a clear photo of your open palm to cross-check key lines against your pre-calculated birth profile for a dual-confirmation real-life report.',
      hint: 'Use soft daylight with fingers relaxed and lines facing the lens straight on.',
      icon: Hand,
    },
    vastu: {
      title: 'Vastu Room & Floor Plan Analyzer',
      subtitle: 'Combine a room photo or floor plan with its facing direction for practical, zero-demolition placement advice.',
      hint: 'Select your entrance or room facing direction below before scanning.',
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
              Multimodal Vision Lab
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

        {/* Hidden file + mobile camera inputs */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => void handleFileChange(e.target.files?.[0])}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => void handleFileChange(e.target.files?.[0])}
        />

        {/* Drag-and-Drop Zone + Controls */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => {
                if (!loading) fileRef.current?.click();
              }}
              className={`group relative flex min-h-[260px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed p-5 text-center transition ${
                dragging
                  ? 'border-[#E5C158] bg-[#E5C158]/10'
                  : 'border-[#E5C158]/35 bg-white/[0.02] hover:border-[#E5C158]/70 hover:bg-white/[0.04]'
              }`}
            >
              {prepared ? (
                <div className="flex w-full flex-col items-center gap-3">
                  <img
                    src={prepared.previewDataUrl}
                    alt="Uploaded scan preview"
                    className="max-h-[270px] w-auto rounded-xl border border-white/10 object-contain shadow-xl"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[10px]">
                    <span className="rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 text-emerald-200">
                      {formatBytes(prepared.originalBytes)} → {formatBytes(prepared.compressedBytes)}
                    </span>
                    <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-slate-300">
                      {prepared.width}×{prepared.height} · JPEG
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5C158]/30 bg-[#E5C158]/10 text-[#E5C158]">
                    {stage === 'compressing' ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <Upload className="h-6 w-6" />
                    )}
                  </div>
                  <p className="mt-4 text-sm font-medium text-white">
                    {dragging
                      ? 'Drop your photo here'
                      : 'Drag & drop or tap to upload a photo'}
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-400">
                    {modeMeta.hint}
                  </p>
                  <div
                    className="mt-4 flex flex-wrap items-center justify-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 text-xs font-medium text-white transition hover:border-[#E5C158]/50 hover:text-[#F0D788]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Browse Files
                    </button>
                    <button
                      type="button"
                      onClick={() => cameraRef.current?.click()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#E5C158]/12 px-4 text-xs font-medium text-[#F9E8B0] transition hover:bg-[#E5C158]/20"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Use Camera
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 lg:col-span-5">
            <div className="space-y-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-white">
                  {modeMeta.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Large phone photos (10MB+) are resized automatically to crisp 1280px JPEG inside your browser for instant, reliable scanning.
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
                        className={`min-h-[40px] rounded-lg border py-2 text-xs font-medium transition ${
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
                  Cross-checking privately against{' '}
                  <span className="font-medium text-[#F0D788]">{profile.name}</span>&apos;s pre-cached birth profile.
                </div>
              )}

              {loading && (
                <div className="space-y-2 rounded-xl border border-[#E5C158]/25 bg-[#E5C158]/[0.06] p-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F9E8B0]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{stageLabel}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-[#E5C158] to-emerald-300"
                      initial={{ width: '15%' }}
                      animate={{
                        width: stage === 'compressing' ? '30%' : stage === 'uploading' ? '60%' : '88%',
                      }}
                      transition={{ duration: 0.6 }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-3">
              {error && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  <span>{error}</span>
                  {prepared && (
                    <button
                      type="button"
                      onClick={() => void handleAnalyze()}
                      disabled={loading}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-300/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/30"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Retry
                    </button>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                {prepared && (
                  <button
                    type="button"
                    onClick={clearInputs}
                    disabled={loading}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs text-slate-300 hover:text-white disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Replace
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleAnalyze()}
                  disabled={loading || !prepared}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 py-2.5 text-sm font-semibold text-[#05060F] transition hover:brightness-110 disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
                  <span>{loading ? 'Scanning...' : 'Run Vision Analysis'}</span>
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
              {(jathagamResult.planetPlacements || []).length} Placements Mapped
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <DigitizedSouthIndianGrid data={jathagamResult} />
            </div>
            <div className="space-y-4 lg:col-span-7">
              <p className="text-sm leading-relaxed text-slate-200">{jathagamResult.summary}</p>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="text-xs font-semibold text-[#F0D788]">Key Real-Life Observations</p>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                  {(jathagamResult.keyObservations || []).map((obs, i) => (
                    <li key={i}>• {obs}</li>
                  ))}
                </ul>
              </div>
              <p className="text-xs text-slate-300">
                <span className="font-semibold text-white">Timing Note:</span> {jathagamResult.dasaNote}
              </p>
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4">
                <p className="text-xs font-semibold text-emerald-300">Quiet Daily Guidance</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-200">
                  {(jathagamResult.remedies || []).map((r, i) => (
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
          <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center sm:justify-between">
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
              <div className="text-[10px] text-slate-300">Profile Alignment</div>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{palmResult.dualConfirmationSummary}</p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(palmResult.majorLines || []).map((line) => (
              <div key={line.name} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg font-semibold text-white">{line.name}</h3>
                  <span className="font-mono text-[11px] text-[#E5C158]">{line.strength}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">{line.reading}</p>
                <p className="mt-2.5 border-t border-white/[0.06] pt-2 text-[11px] text-emerald-200/90">
                  Cross-Check: {line.chartCorrelation}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-[#F0D788]">Timing Insights</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {(palmResult.timingInsights || []).map((t, i) => (
                  <li key={i}>• {t}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.05] p-4">
              <p className="text-xs font-semibold text-emerald-300">Practical Guidance</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                {(palmResult.guidance || []).map((g, i) => (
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
          <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[11px] text-[#E5C158]">
                Space Harmony Report · {vastuResult.facingDirection}-Facing
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-white">
                {vastuResult.headline}
              </h2>
            </div>
            <div className="shrink-0 rounded-2xl border border-[#E5C158]/35 bg-[#E5C158]/[0.08] px-5 py-3 text-center">
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#F0D788]">
                {vastuResult.overallAlignmentScore}%
              </div>
              <div className="text-[10px] text-slate-300">Space Harmony</div>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{vastuResult.roomSummary}</p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(vastuResult.zoneFindings || []).map((z, idx) => (
              <div key={idx} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-lg font-semibold text-white">{z.zone}</span>
                  <span
                    className={`text-[11px] font-medium ${
                      z.status === 'Aligned'
                        ? 'text-emerald-300'
                        : z.status === 'Needs Correction'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {z.status}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300">{z.observation}</p>
                <p className="mt-2 border-t border-white/[0.06] pt-2 text-[11px] text-[#F0D788]">
                  Placement Tip: {z.remedy}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Zero-Demolition Placement Advice
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                {(vastuResult.zeroDemolitionRemedies || []).map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-[#F0D788]">Colors & Elements</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {(vastuResult.colorAndElementTips || []).map((c, i) => (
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
