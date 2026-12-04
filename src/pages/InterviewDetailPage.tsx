import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, RotateCcw } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ScorecardView } from '../components/ScorecardView';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { getInterviewById, deleteInterviewById } from '../services/dbService';
import { getFriendlyErrorMessage } from '../utils/errors';
import { InterviewSession } from '../types';

export function InterviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [session, setSession] = useState<InterviewSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    getInterviewById(id)
      .then((data) => {
        setSession(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(getFriendlyErrorMessage(err, 'Could not load this interview scorecard.'));
        setLoading(false);
      });
  }, [id]);

  const handleDelete = async () => {
    if (!session || deleting) return;
    setDeleting(true);
    try {
      await deleteInterviewById(session.id);
      navigate('/history', { replace: true });
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <AppShell breadcrumb="Scorecard Detail">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Interview History</span>
          </Link>

          {session && (
            <div className="flex items-center gap-3">
              <Link
                to={`/interview?domain=${encodeURIComponent(session.role)}`}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Practice {session.role} again</span>
              </Link>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
            <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
          </div>
        ) : error ? (
          <div className="p-6 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        ) : !session ? (
          <div className="p-10 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Interview session not found
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              This session may have been deleted or belongs to a different account.
            </p>
            <Link
              to="/history"
              className="inline-block px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Return to History
            </Link>
          </div>
        ) : (
          <ScorecardView
            role={session.role}
            mode={session.mode}
            dateLabel={
              session.createdAt?.toDate?.()?.toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }) || undefined
            }
            scorecard={session.scorecard}
            questionsAndAnswers={session.questionsAndAnswers}
          />
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete interview scorecard?"
        description="This permanently removes this transcript and scorecard from Firestore. This action cannot be undone."
        confirmLabel="Delete permanently"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </AppShell>
  );
}
