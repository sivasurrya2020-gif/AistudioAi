import { useEffect, useState } from 'react';
import { Clock, RotateCcw } from 'lucide-react';
import { Language } from '../types/astro';
import { getLocalizedQuotaCopy } from '../services/geminiService';

interface QuotaErrorBannerProps {
  error: string;
  language: Language;
  isQuotaError: boolean;
  onRetry?: () => void;
  retryDisabled?: boolean;
  cooldownSeconds?: number;
}

export function QuotaErrorBanner({
  error,
  language,
  isQuotaError,
  onRetry,
  retryDisabled = false,
  cooldownSeconds = 30,
}: QuotaErrorBannerProps) {
  const [remaining, setRemaining] = useState(isQuotaError ? cooldownSeconds : 0);
  const copy = getLocalizedQuotaCopy(language);

  useEffect(() => {
    if (!isQuotaError) {
      setRemaining(0);
      return;
    }
    setRemaining(cooldownSeconds);
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isQuotaError, cooldownSeconds, error]);

  const waiting = isQuotaError && remaining > 0;

  return (
    <div
      className={`rounded-xl border px-4 py-3 text-xs sm:text-sm ${
        isQuotaError
          ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
          : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          {isQuotaError ? (
            <>
              <p className="font-semibold text-[#F9E8B0]">{copy.title}</p>
              <p className="text-xs leading-relaxed text-amber-100/90">{copy.body}</p>
              <p className="text-[11px] text-amber-200/80">{copy.hint}</p>
            </>
          ) : (
            <p className="text-xs leading-relaxed">{error}</p>
          )}
        </div>

        {onRetry && (
          <button
            type="button"
            disabled={retryDisabled || waiting}
            onClick={onRetry}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
          >
            {waiting ? (
              <>
                <Clock className="h-3.5 w-3.5 text-[#F0D788]" />
                <span>{copy.retryIn(remaining)}</span>
              </>
            ) : (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isQuotaError ? copy.retryBtn : language === 'ta' ? 'மீண்டும் முயற்சிக்கவும்' : 'Retry'}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
