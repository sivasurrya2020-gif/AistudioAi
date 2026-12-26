import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Loader2, ShieldCheck, X } from 'lucide-react';
import {
  AdminPinStatus,
  getAdminPinStatus,
  setupAdminPin,
  verifyAdminPin,
} from '../services/geminiService';

interface AdminPinModalProps {
  onClose: () => void;
  onUnlocked: (token: string) => void;
}

export default function AdminPinModal({ onClose, onUnlocked }: AdminPinModalProps) {
  const [status, setStatus] = useState<AdminPinStatus | null>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getAdminPinStatus()
      .then((s) => {
        if (active) setStatus(s);
      })
      .catch(() => {
        if (active) setStatus({ configured: false, source: 'unconfigured' });
      });
    return () => {
      active = false;
    };
  }, []);

  const isSetupMode = status !== null && !status.configured;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pin.trim();
    if (!cleaned) {
      setError('Please enter your passcode.');
      return;
    }
    if (isSetupMode && cleaned !== confirmPin.trim()) {
      setError('Passcodes do not match.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = isSetupMode
        ? await setupAdminPin(cleaned)
        : await verifyAdminPin(cleaned);
      onUnlocked(res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify passcode.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05060F]/85 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.form
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="glass-panel relative w-full max-w-sm rounded-2xl border border-[#E5C158]/30 p-6 shadow-2xl space-y-4"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-[#E5C158]">
          {isSetupMode ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          <span className="font-mono text-[11px] uppercase tracking-wider">
            {isSetupMode ? 'First-Run Setup' : 'Restricted Access'}
          </span>
        </div>

        <div>
          <h2 className="font-serif text-2xl font-semibold text-white">
            {isSetupMode ? 'Claim Admin Passcode' : 'Admin Debug Panel'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {status === null
              ? 'Checking server security status...'
              : isSetupMode
                ? 'Set a passcode to protect internal verification math on this server (or configure ADMIN_DEBUG_PIN in Settings > Secrets).'
                : 'Enter the server passcode to unlock the internal calculation proof tab.'}
          </p>
        </div>

        <div className="space-y-3">
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder={isSetupMode ? 'Choose passcode (4+ chars)' : 'Enter passcode'}
            autoFocus
            className="w-full rounded-xl border border-white/15 bg-[#080C1D]/90 px-4 py-2.5 font-mono text-sm tracking-widest text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-500 outline-none focus:border-[#E5C158]/60"
          />
          {isSetupMode && (
            <input
              type="password"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="Confirm passcode"
              className="w-full rounded-xl border border-white/15 bg-[#080C1D]/90 px-4 py-2.5 font-mono text-sm tracking-widest text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-500 outline-none focus:border-[#E5C158]/60"
            />
          )}
        </div>

        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || status === null}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F0D788] via-[#E5C158] to-[#C99D31] px-4 py-2.5 text-sm font-semibold text-[#05060F] transition hover:brightness-110 disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isSetupMode ? 'Save & Unlock' : 'Unlock Debug Tab'}</span>
        </button>
      </motion.form>
    </div>
  );
}
