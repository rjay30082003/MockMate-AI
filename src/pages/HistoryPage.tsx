import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2, Mic } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../hooks/useAuth';
import { subscribeToUserInterviews, deleteInterviewById } from '../services/dbService';
import { getFriendlyErrorMessage } from '../utils/errors';
import { InterviewSession, TARGET_DOMAINS, TargetDomain } from '../types';

export function HistoryPage() {
  const { firebaseUser } = useAuth();
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [domainFilter, setDomainFilter] = useState<'All' | TargetDomain>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<InterviewSession | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoading(true);
    const unsub = subscribeToUserInterviews(
      firebaseUser.uid,
      (data) => {
        setSessions(data);
        setLoading(false);
      },
      (err) => {
        setError(getFriendlyErrorMessage(err));
        setLoading(false);
      }
    );
    return () => unsub();
  }, [firebaseUser]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (domainFilter !== 'All' && s.role !== domainFilter) return false;
      if (!q) return true;
      const inRole = s.role.toLowerCase().includes(q);
      const inFeedback = s.scorecard.feedback.toLowerCase().includes(q);
      const inQuestions = s.questionsAndAnswers.some(
        (qa) => qa.question.toLowerCase().includes(q) || qa.answer.toLowerCase().includes(q)
      );
      return inRole || inFeedback || inQuestions;
    });
  }, [sessions, domainFilter, searchQuery]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteInterviewById(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not delete this interview session.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      breadcrumb="Interview History"
      action={
        <Link
          to="/interview"
          className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>New Interview</span>
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Interview History &amp; Scorecards
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Review every completed transcript, STAR structure breakdown, filler-word count, and
            practice plan.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {(['All', ...TARGET_DOMAINS] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setDomainFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  domainFilter === tab
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search transcripts or feedback..."
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 dark:focus:ring-blue-500"
            />
          </div>
        </div>

        {/* History Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-12 bg-slate-100 dark:bg-slate-800/50 rounded animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {sessions.length === 0
                  ? 'No completed mock interviews yet'
                  : 'No interviews match your current filter'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {sessions.length === 0
                  ? 'Launch your first 5-question session in the Interview Studio to build your history.'
                  : 'Try selecting All domains or clearing your search query.'}
              </p>
              {sessions.length === 0 && (
                <Link
                  to="/interview"
                  className="inline-block mt-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  Start first mock interview
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-6 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Mode</th>
                    <th className="py-3 px-4 font-medium text-right">Overall</th>
                    <th className="py-3 px-4 font-medium text-right">Content</th>
                    <th className="py-3 px-4 font-medium text-right">STAR</th>
                    <th className="py-3 px-4 font-medium text-right">Confidence</th>
                    <th className="py-3 px-4 font-medium text-right">Fillers</th>
                    <th className="py-3 px-6 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                  {filtered.map((s) => {
                    const dateStr =
                      s.createdAt?.toDate?.()?.toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }) || 'Recent';
                    return (
                      <tr
                        key={s.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-6 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {dateStr}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {s.role}
                        </td>
                        <td className="py-3.5 px-4 capitalize text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {s.mode}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {s.scorecard.overallScore}/100
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {s.scorecard.content}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {s.scorecard.starStructure}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {s.scorecard.confidence}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {s.scorecard.fillerWords.count}
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <Link
                              to={`/history/${s.id}`}
                              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              View details
                            </Link>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(s)}
                              aria-label={`Delete ${s.role} session`}
                              className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete interview session?"
        description="This will permanently remove the transcript and scorecard from your history. Note that deleting a session does not reset free-tier session usage."
        confirmLabel="Delete session"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
