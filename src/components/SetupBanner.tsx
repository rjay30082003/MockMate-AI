import { AlertTriangle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function SetupBanner() {
  const { isConfigured, systemHealth } = useAuth();
  const missingFirebase = !isConfigured;
  const missingGemini = systemHealth !== null && !systemHealth.geminiConfigured;

  if (!missingFirebase && !missingGemini) return null;

  return (
    <div
      role="alert"
      className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900/70 px-4 py-3 text-sm text-amber-950 dark:text-amber-200"
    >
      <div className="max-w-7xl mx-auto flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
        <div className="space-y-1">
          <p className="font-medium">
            Environment configuration required before running live sessions
          </p>
          <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            {missingFirebase && (
              <span>
                Firebase credentials are missing. Configure{' '}
                <code className="font-mono">VITE_FIREBASE_API_KEY</code>,{' '}
                <code className="font-mono">VITE_FIREBASE_AUTH_DOMAIN</code>,{' '}
                <code className="font-mono">VITE_FIREBASE_PROJECT_ID</code>,{' '}
                <code className="font-mono">VITE_FIREBASE_APP_ID</code> or{' '}
                <code className="font-mono">firebase-applet-config.json</code>.{' '}
              </span>
            )}
            {missingGemini && (
              <span>
                Server-side <code className="font-mono">GEMINI_API_KEY</code> is not set. Add it in your deployment Secrets or{' '}
                <code className="font-mono">.env</code> file to enable AI interviewing and scoring.
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
