import React, { useEffect, useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Plus, Trash2, Search, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../hooks/useAuth';
import {
  subscribeToAllUsers,
  subscribeToAllInterviews,
  subscribeToAllQuestions,
  adminUpdateUser,
  adminCreateQuestion,
  adminUpdateQuestion,
  adminDeleteQuestion,
  seedStarterQuestionBank,
} from '../services/dbService';
import { getFriendlyErrorMessage } from '../utils/errors';
import {
  UserProfile,
  InterviewSession,
  QuestionBankEntry,
  TARGET_DOMAINS,
  TargetDomain,
  QuestionDifficulty,
} from '../types';

type AdminTab = 'analytics' | 'users' | 'activity' | 'questions';

export function AdminPanelPage() {
  const { firebaseUser } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [interviews, setInterviews] = useState<InterviewSession[]>([]);
  const [questions, setQuestions] = useState<QuestionBankEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User filter & action state
  const [userSearch, setUserSearch] = useState('');
  const [statusTarget, setStatusTarget] = useState<UserProfile | null>(null);
  const [updatingUser, setUpdatingUser] = useState(false);

  // Question Bank form state
  const [qDomain, setQDomain] = useState<TargetDomain>('Consulting');
  const [qDifficulty, setQDifficulty] = useState<QuestionDifficulty>('Core');
  const [qCategory, setQCategory] = useState('');
  const [qText, setQText] = useState('');
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    setLoading(true);
    let doneCount = 0;
    const markLoaded = () => {
      doneCount += 1;
      if (doneCount >= 3) setLoading(false);
    };

    const unsubUsers = subscribeToAllUsers(
      (data) => {
        setUsers(data);
        markLoaded();
      },
      (err) => {
        setError(getFriendlyErrorMessage(err));
        markLoaded();
      }
    );

    const unsubInterviews = subscribeToAllInterviews(
      (data) => {
        setInterviews(data);
        markLoaded();
      },
      (err) => {
        setError(getFriendlyErrorMessage(err));
        markLoaded();
      }
    );

    const unsubQuestions = subscribeToAllQuestions(
      (data) => {
        setQuestions(data);
        markLoaded();
      },
      (err) => {
        setError(getFriendlyErrorMessage(err));
        markLoaded();
      }
    );

    return () => {
      unsubUsers();
      unsubInterviews();
      unsubQuestions();
    };
  }, []);

  const analytics = useMemo(() => {
    const totalUsers = users.length;
    const activeUsers = users.filter((u) => u.accountStatus === 'active').length;
    const proUsers = users.filter((u) => u.plan === 'pro').length;
    const totalInterviews = interviews.length;
    const avgScore =
      totalInterviews > 0
        ? Math.round(
            interviews.reduce((sum, s) => sum + (s.scorecard?.overallScore || 0), 0) /
              totalInterviews
          )
        : 0;

    const byDomain = TARGET_DOMAINS.map((domain) => ({
      domain,
      sessions: interviews.filter((i) => i.role === domain).length,
    }));

    return { totalUsers, activeUsers, proUsers, totalInterviews, avgScore, byDomain };
  }, [users, interviews]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.targetDomain.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const handleToggleAccountStatus = async () => {
    if (!statusTarget || updatingUser) return;
    setUpdatingUser(true);
    setError(null);
    try {
      const nextStatus = statusTarget.accountStatus === 'active' ? 'deactivated' : 'active';
      await adminUpdateUser(statusTarget.uid, { accountStatus: nextStatus });
      setStatusTarget(null);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setUpdatingUser(false);
    }
  };

  const handleTogglePlan = async (u: UserProfile) => {
    setError(null);
    try {
      await adminUpdateUser(u.uid, { plan: u.plan === 'pro' ? 'free' : 'pro' });
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || savingQuestion) return;
    setError(null);

    if (qText.trim().length < 10) {
      setError('Interview question must be at least 10 characters long.');
      return;
    }

    setSavingQuestion(true);
    try {
      await adminCreateQuestion({
        domain: qDomain,
        question: qText.trim(),
        difficulty: qDifficulty,
        category: qCategory.trim() || 'Core Placement',
        active: true,
        createdBy: firebaseUser.uid,
      });
      setQText('');
      setQCategory('');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleSeedBank = async () => {
    if (!firebaseUser || seeding) return;
    setSeeding(true);
    setError(null);
    try {
      await seedStarterQuestionBank(firebaseUser.uid);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <AppShell breadcrumb="Admin Panel">
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Platform Administration
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Monitor candidate activity, manage account status, curate MBA domain question banks, and
            inspect platform analytics.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Segmented Admin Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          {(
            [
              { id: 'analytics', label: 'Platform Analytics' },
              { id: 'users', label: `Registered Users (${users.length})` },
              { id: 'activity', label: `Interview Activity (${interviews.length})` },
              { id: 'questions', label: `Question Bank (${questions.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Platform Analytics */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Registered Accounts</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {loading ? '—' : analytics.totalUsers}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {analytics.activeUsers} active
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Pro Subscribers</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {loading ? '—' : analytics.proUsers}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">₹299/mo tier</p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Completed Interviews</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {loading ? '—' : analytics.totalInterviews}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Platform Avg Score</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {loading ? '—' : analytics.totalInterviews > 0 ? `${analytics.avgScore}/100` : 'No data'}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Completed Sessions by MBA Domain
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Distribution of completed mock interviews across placement tracks
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.byDomain} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="domain" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Bar dataKey="sessions" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Registered Users */}
        {activeTab === 'users' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="relative w-full max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name, email, domain..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-6 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Plan</th>
                    <th className="py-3 px-4 font-medium text-right">Sessions</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-6 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                  {filteredUsers.map((u) => {
                    const isSelf = u.uid === firebaseUser?.uid;
                    return (
                      <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-6">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {u.fullName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {u.email} · {u.targetDomain}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 capitalize text-xs text-slate-700 dark:text-slate-300">
                          {u.role}
                        </td>
                        <td className="py-3.5 px-4 capitalize text-xs font-medium text-slate-700 dark:text-slate-300">
                          {u.plan}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {u.freeSessionsUsed}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span
                            className={
                              u.accountStatus === 'active'
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-red-700 dark:text-red-400 font-medium'
                            }
                          >
                            {u.accountStatus === 'active' ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3 text-xs">
                            <button
                              type="button"
                              onClick={() => void handleTogglePlan(u)}
                              className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              Set {u.plan === 'pro' ? 'Free' : 'Pro'}
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => setStatusTarget(u)}
                                className={`font-medium hover:underline ${
                                  u.accountStatus === 'active'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {u.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Platform Interview Activity */}
        {activeTab === 'activity' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {interviews.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No completed interviews recorded on the platform yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-6 font-medium">Date</th>
                      <th className="py-3 px-4 font-medium">Candidate</th>
                      <th className="py-3 px-4 font-medium">Domain</th>
                      <th className="py-3 px-4 font-medium">Mode</th>
                      <th className="py-3 px-4 font-medium text-right">Overall</th>
                      <th className="py-3 px-4 font-medium text-right">STAR</th>
                      <th className="py-3 px-6 font-medium text-right">Fillers</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                    {interviews.slice(0, 50).map((s) => {
                      const owner = users.find((u) => u.uid === s.userId);
                      const dateStr =
                        s.createdAt?.toDate?.()?.toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        }) || 'Recent';
                      return (
                        <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-6 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {dateStr}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-800 dark:text-slate-200">
                            {owner ? owner.fullName : s.userId.slice(0, 10)}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                            {s.role}
                          </td>
                          <td className="py-3 px-4 capitalize text-xs text-slate-600 dark:text-slate-400">
                            {s.mode}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {s.scorecard.overallScore}/100
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {s.scorecard.starStructure}/10
                          </td>
                          <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {s.scorecard.fillerWords.count}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Role Question Bank CRUD */}
        {activeTab === 'questions' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddQuestion}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Add Domain Interview Question
                </h2>
                {questions.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSeedBank}
                    disabled={seeding}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{seeding ? 'Seeding...' : 'Seed 5 starter questions'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Target domain
                  </label>
                  <select
                    value={qDomain}
                    onChange={(e) => setQDomain(e.target.value as TargetDomain)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {TARGET_DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Difficulty
                  </label>
                  <select
                    value={qDifficulty}
                    onChange={(e) => setQDifficulty(e.target.value as QuestionDifficulty)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="Core">Core</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Topic category
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={qCategory}
                    onChange={(e) => setQCategory(e.target.value)}
                    placeholder="e.g., Profitability Case, DCF, GTM"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Question prompt
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  placeholder="Write a realistic MBA campus placement question..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingQuestion}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{savingQuestion ? 'Adding...' : 'Add to Question Bank'}</span>
                </button>
              </div>
            </form>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              {questions.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No custom questions yet. Add prompts above or seed the 5 starter domain prompts.
                </p>
              ) : (
                questions.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.domain} · {item.difficulty} · {item.category} ·{' '}
                        <span
                          className={
                            item.active
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : 'text-slate-400'
                          }
                        >
                          {item.active ? 'Active' : 'Paused'}
                        </span>
                      </p>
                      <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                        {item.question}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => void adminUpdateQuestion(item.id, { active: !item.active })}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                      >
                        {item.active ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void adminDeleteQuestion(item.id)}
                        aria-label="Delete question"
                        className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={
          statusTarget?.accountStatus === 'active'
            ? `Deactivate ${statusTarget.fullName}?`
            : `Reactivate ${statusTarget?.fullName}?`
        }
        description={
          statusTarget?.accountStatus === 'active'
            ? 'Deactivated users are blocked from starting new interviews or accessing their workspace until reactivated.'
            : 'Reactivating restores full workspace access for this user.'
        }
        confirmLabel={statusTarget?.accountStatus === 'active' ? 'Deactivate account' : 'Activate account'}
        variant={statusTarget?.accountStatus === 'active' ? 'danger' : 'primary'}
        loading={updatingUser}
        onConfirm={handleToggleAccountStatus}
        onCancel={() => setStatusTarget(null)}
      />
    </AppShell>
  );
}
