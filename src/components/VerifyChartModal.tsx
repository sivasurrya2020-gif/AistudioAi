import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Loader2, ShieldCheck, X } from 'lucide-react';
import { BirthProfile, JathagamChart, PastVerificationReport } from '../types/astro';
import { buildChartSummaryForAI } from '../lib/vedicEngine';
import {
  acquireScopedAbort,
  cancelScopedRequest,
  fetchPastVerification,
} from '../services/geminiService';

interface VerifyChartModalProps {
  profile: BirthProfile;
  chart: JathagamChart;
  onClose: () => void;
}

export function VerifyChartModal({ profile, chart, onClose }: VerifyChartModalProps) {
  const [report, setReport] = useState<PastVerificationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [votes, setVotes] = useState<Record<number, 'yes' | 'no'>>({});

  useEffect(() => {
    return () => cancelScopedRequest('verify-past');
  }, []);

  const runVerification = async () => {
    const controller = acquireScopedAbort('verify-past');
    setLoading(true);
    setError(null);
    setVotes({});
    try {
      const nextReport = await fetchPastVerification(
        {
          profile: {
            name: profile.name,
            gender: profile.gender,
            dob: profile.dob,
            tob: profile.timeUnknown ? 'Unknown (Prashna fallback)' : profile.tob,
            placeName: profile.placeName,
          },
          chartSummary: buildChartSummaryForAI(chart),
          language: profile.language,
        },
        controller.signal
      );
      setReport(nextReport);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Network error while checking past turning points.');
    } finally {
      setLoading(false);
    }
  };

  const yesCount = Object.values(votes).filter((v) => v === 'yes').length;
  const noCount = Object.values(votes).filter((v) => v === 'no').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#05060F]/85 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel relative w-full max-w-2xl rounded-2xl p-6 sm:p-7 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5 text-[#E5C158]">
          <ShieldCheck className="h-5 w-5" />
          <span className="font-mono text-xs tracking-wide">Birth Time Accuracy Check</span>
        </div>
        <h2 className="mt-1 font-serif text-3xl font-semibold text-white">
          Verify My Chart
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          AstroMind predicts 3 major past turning-point periods solely from your past Mahadashas and Bhuktis so you can confirm whether your birth time is accurately calibrated.
        </p>

        {!report && !loading && (
          <div className="mt-6">
            <button
              type="button"
              onClick={runVerification}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-5 py-2.5 text-sm font-semibold text-[#05060F] hover:brightness-110"
            >
              Predict 3 Past Turning Points
            </button>
          </div>
        )}

        {loading && (
          <div className="mt-8 flex items-center gap-3 text-sm text-[#F0D788]">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Scanning past Vimshottari Mahadasha & Bhukti windows...</span>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </p>
        )}

        {report && (
          <div className="mt-6 space-y-4">
            <p className="text-sm font-medium text-[#F0D788]">{report.headline}</p>

            <div className="space-y-3">
              {report.events.map((ev, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs tabular-nums text-[#E5C158]">
                        {ev.yearRange} · {ev.dasaContext}
                      </span>
                      <h3 className="mt-0.5 text-sm font-semibold text-white">{ev.lifeArea}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setVotes((v) => ({ ...v, [idx]: 'yes' }))}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium border transition ${
                          votes[idx] === 'yes'
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/10 text-slate-300 hover:bg-white/5'
                        }`}
                      >
                        <Check className="h-3 w-3" /> Matched
                      </button>
                      <button
                        type="button"
                        onClick={() => setVotes((v) => ({ ...v, [idx]: 'no' }))}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium border transition ${
                          votes[idx] === 'no'
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                            : 'border-white/10 text-slate-300 hover:bg-white/5'
                        }`}
                      >
                        Off
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-200">{ev.predictedEvent}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{ev.astrologicalReason}</p>
                </div>
              ))}
            </div>

            {(yesCount > 0 || noCount > 0) && (
              <div
                className={`rounded-xl border p-4 text-xs ${
                  noCount >= 2
                    ? 'border-amber-400/40 bg-amber-500/10 text-amber-100'
                    : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
                }`}
              >
                <p className="font-semibold">
                  {noCount >= 2
                    ? 'Birth Time Rectification Recommended'
                    : `Chart Alignment: ${yesCount}/${report.events.length} past events confirmed`}
                </p>
                <p className="mt-1 leading-relaxed">{report.rectificationHint}</p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={runVerification}
                className="rounded-xl border border-white/12 px-4 py-2 text-xs text-slate-300 hover:text-white"
              >
                Re-check Periods
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#E5C158] px-4 py-2 text-xs font-semibold text-[#05060F]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
