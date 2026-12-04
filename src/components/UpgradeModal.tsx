import { useState } from 'react';
import { Check, X, CreditCard, ShieldCheck } from 'lucide-react';
import { upgradeUserToPro } from '../services/dbService';
import { getFriendlyErrorMessage } from '../utils/errors';

interface UpgradeModalProps {
  open: boolean;
  uid: string;
  onClose: () => void;
  onUpgraded?: () => void;
}

export function UpgradeModal({ open, uid, onClose, onUpgraded }: UpgradeModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleActivatePro = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await upgradeUserToPro(uid);
      onUpgraded?.();
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not complete plan upgrade. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              MockMate Pro · For Placement-Ready MBA &amp; PGDM Candidates
            </p>
            <h2
              id="upgrade-modal-title"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Upgrade to unlimited mock interviews
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close upgrade modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-5 border-y border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-4">
          <div>
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              ₹299
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400"> / month</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 text-right">
            Cancel anytime · Ready for Razorpay &amp; Stripe billing
          </p>
        </div>

        <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
          {[
            'Unlimited 5-question AI mock interviews across all 5 MBA domains',
            'Full Voice Mode with live editable speech-to-text transcripts',
            'Complete STAR structure, content, confidence & filler-word analytics',
            'Permanent interview archive with personalized practice plans',
          ].map((benefit) => (
            <li key={benefit} className="flex items-start gap-2.5">
              <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={handleActivatePro}
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <CreditCard className="w-4 h-4" />
            <span>{submitting ? 'Activating Pro Plan...' : 'Activate Pro Plan — ₹299/month'}</span>
          </button>
          <p className="text-xs text-center text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
            <span>Updates your Firestore subscription status immediately (gateway hook ready).</span>
          </p>
        </div>
      </div>
    </div>
  );
}
