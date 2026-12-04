import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';

export function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-5">
        <p className="text-sm font-mono tabular-nums text-blue-700 dark:text-blue-400">Error 404</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Page not found
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
          >
            Return home
          </Link>
          <Link
            to="/dashboard"
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
