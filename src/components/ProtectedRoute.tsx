import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { MailCheck, RefreshCw, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { resendVerificationEmail } from '../services/authService';
import { getFriendlyErrorMessage } from '../utils/errors';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { firebaseUser, profile, loading, refreshVerification, signOut } = useAuth();
  const location = useLocation();
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-4">
          <div className="h-6 w-32 bg-slate-200 dark:bg-slate-800 rounded animate-pulse mx-auto" />
          <div className="h-3 w-48 bg-slate-200 dark:bg-slate-800 rounded animate-pulse mx-auto" />
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // Email verification gate for Email/Password accounts
  if (!firebaseUser.emailVerified) {
    const handleResend = async () => {
      setError(null);
      setNotice(null);
      setResending(true);
      try {
        await resendVerificationEmail();
        setNotice('A fresh verification link has been sent to your inbox. Check your spam folder if you do not see it.');
      } catch (err) {
        setError(getFriendlyErrorMessage(err));
      } finally {
        setResending(false);
      }
    };

    const handleCheck = async () => {
      setError(null);
      setNotice(null);
      setChecking(true);
      try {
        const verified = await refreshVerification();
        if (!verified) {
          setNotice('Your email is not verified yet. Open the verification link in your inbox, then click Refresh again.');
        }
      } catch (err) {
        setError(getFriendlyErrorMessage(err));
      } finally {
        setChecking(false);
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-6">
          <div className="w-11 h-11 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 flex items-center justify-center">
            <MailCheck className="w-5 h-5 text-blue-700 dark:text-blue-400" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Verify your email to continue
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              We sent a verification link to{' '}
              <span className="font-medium text-slate-900 dark:text-slate-200">
                {firebaseUser.email}
              </span>
              . Confirm your address to activate your MockMate AI workspace and save interview scorecards securely.
            </p>
          </div>

          {notice && (
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-300">
              {notice}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleCheck}
              disabled={checking}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking verification...' : "I've verified my email"}</span>
            </button>
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline disabled:opacity-50"
              >
                {resending ? 'Sending...' : 'Resend verification email'}
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Deactivated account gate
  if (profile?.accountStatus === 'deactivated') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-5">
          <div className="w-11 h-11 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Account deactivated
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Your MockMate AI account has been deactivated by an administrator. If you believe this was in error, contact support from the Help page.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  // Strict RBAC check for Admin routes
  if (requireAdmin && profile?.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
