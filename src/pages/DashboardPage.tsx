import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ArrowRight, Mic, Lock, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { UpgradeModal } from '../components/UpgradeModal';
import { useAuth } from '../hooks/useAuth';
import { subscribeToUserInterviews } from '../services/dbService';
import { InterviewSession, TARGET_DOMAINS, FREE_SESSION_LIMIT } from '../types';

function formatShortDate(session: InterviewSession): string {
  const date = session.createdAt?.toDate?.();
  if (!date) return 'Recent';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function DashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoadingSessions(true);
    const unsub = subscribeToUserInterviews(
      firebaseUser.uid,
      (data) => {
        setSessions(data);
        setLoadingSessions(false);
      },
      () => {
        setLoadingSessions(false);
      }
    );
    return () => unsub();
  }, [firebaseUser]);

  const isPro = profile?.plan === 'pro';
  const used = profile?.freeSessionsUsed ?? sessions.length;
  const isLimitReached = !isPro && used >= FREE_SESSION_LIMIT;

  const stats = useMemo(() => {
    if (sessions.length === 0) {
      return {
        total: 0,
        avgOverall: 0,
        avgContent: 0,
        avgStar: 0,
        avgConfidence: 0,
        avgFillers: 0,
        trendData: [] as Array<{ label: string; score: number; role: string }>,
        recentStrengths: [] as string[],
        recentWeaknesses: [] as string[],
      };
    }

    const total = sessions.length;
    const sumOverall = sessions.reduce((acc, s) => acc + (s.scorecard?.overallScore || 0), 0);
    const sumContent = sessions.reduce((acc, s) => acc + (s.scorecard?.content || 0), 0);
    const sumStar = sessions.reduce((acc, s) => acc + (s.scorecard?.starStructure || 0), 0);
    const sumConf = sessions.reduce((acc, s) => acc + (s.scorecard?.confidence || 0), 0);
    const sumFillers = sessions.reduce((acc, s) => acc + (s.scorecard?.fillerWords?.count || 0), 0);

    const chronological = [...sessions].reverse();
    const trendData = chronological.map((s, idx) => ({
      label: `#${idx + 1} · ${formatShortDate(s)}`,
      score: s.scorecard?.overallScore || 0,
      role: s.role,
    }));

    const strengthsSet = new Set<string>();
    const weaknessesSet = new Set<string>();
    sessions.slice(0, 3).forEach((s) => {
      s.scorecard?.strengths?.forEach((st) => strengthsSet.add(st));
      s.scorecard?.weaknesses?.forEach((wk) => weaknessesSet.add(wk));
    });

    return {
      total,
      avgOverall: Math.round(sumOverall / total),
      avgContent: Math.round((sumContent / total) * 10) / 10,
      avgStar: Math.round((sumStar / total) * 10) / 10,
      avgConfidence: Math.round((sumConf / total) * 10) / 10,
      avgFillers: Math.round((sumFillers / total) * 10) / 10,
      trendData,
      recentStrengths: Array.from(strengthsSet).slice(0, 4),
      recentWeaknesses: Array.from(weaknessesSet).slice(0, 4),
    };
  }, [sessions]);

  const displayName = profile?.fullName || firebaseUser?.displayName || 'MBA Candidate';
  const photoURL = profile?.photoURL || firebaseUser?.photoURL || '';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <AppShell
      breadcrumb="Dashboard"
      action={
        isLimitReached ? (
          <button
            type="button"
            onClick={() => setUpgradeOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Upgrade to Pro
          </button>
        ) : (
          <Link
            to="/interview"
            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>New Interview</span>
          </Link>
        )
      }
    >
      <div className="space-y-8">
        {/* Candidate Overview Header */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-blue-700 text-white text-lg font-bold flex items-center justify-center shrink-0">
                {initials || 'MC'}
              </div>
            )}
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Welcome back, {displayName.split(' ')[0]}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Target track: {profile?.targetDomain || 'Consulting'} ·{' '}
                {isPro
                  ? 'Pro Plan (Unlimited sessions)'
                  : `Free Tier (${Math.min(used, FREE_SESSION_LIMIT)} of ${FREE_SESSION_LIMIT} free sessions used)`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isPro && (
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Upgrade to Pro (₹299/mo)
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLimitReached ? setUpgradeOpen(true) : navigate('/interview'))}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
            >
              {isLimitReached ? <Lock className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              <span>{isLimitReached ? 'Unlock unlimited interviews' : 'Start mock interview'}</span>
            </button>
          </div>
        </section>

        {/* 4-Column Tabular KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Interviews Completed</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {loadingSessions ? '—' : stats.total}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Average Overall Score</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {loadingSessions ? '—' : stats.total > 0 ? `${stats.avgOverall}/100` : 'No data'}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Avg STAR Adherence</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {loadingSessions ? '—' : stats.total > 0 ? `${stats.avgStar}/10` : 'No data'}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Avg Filler Words</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {loadingSessions ? '—' : stats.total > 0 ? stats.avgFillers : 'No data'}
            </p>
          </div>
        </section>

        {/* Quick-Start Role Launcher */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Quick-start a domain mock interview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Jump straight into a 5-question simulation tailored to your target placement shortlist.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {TARGET_DOMAINS.map((domain) => (
              <button
                key={domain}
                type="button"
                onClick={() =>
                  isLimitReached
                    ? setUpgradeOpen(true)
                    : navigate(`/interview?domain=${encodeURIComponent(domain)}`)
                }
                className="px-4 py-3 text-left rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-700 dark:hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors group"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400">
                  {domain}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  5 questions
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Score Trend Chart + Strengths & Weaknesses */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Score Trend Over Time
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Overall Personal Improvement Score (0–100) across completed sessions
                </p>
              </div>
            </div>

            {loadingSessions ? (
              <div className="h-64 rounded-lg bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            ) : stats.trendData.length === 0 ? (
              <div className="h-64 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <Sparkles className="w-6 h-6 text-slate-400" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    No score history yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                    Complete your first 5-question mock interview to chart your placement readiness trajectory.
                  </p>
                </div>
                <Link
                  to="/interview"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  Start first session
                </Link>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.trendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#1d4ed8"
                      strokeWidth={2}
                      fill="url(#scoreFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Competency Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Aggregated from your recent completed scorecards
              </p>
            </div>

            {stats.total === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Once you finish an interview, your strongest dimensions and recurring coaching priorities will be summarized here.
              </p>
            ) : (
              <>
                <div className="space-y-3">
                  {[
                    { label: 'Content & Relevance', value: stats.avgContent },
                    { label: 'STAR Structure', value: stats.avgStar },
                    { label: 'Confidence & Delivery', value: stats.avgConfidence },
                  ].map((metric) => (
                    <div key={metric.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-slate-300">{metric.label}</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {metric.value} / 10
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                          style={{ width: `${(metric.value / 10) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  {stats.recentStrengths.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Consistent strengths
                      </p>
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                        {stats.recentStrengths.slice(0, 2).map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {stats.recentWeaknesses.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                        Focus areas for next session
                      </p>
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                        {stats.recentWeaknesses.slice(0, 2).map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </section>

        {/* Recent Interview History Table */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Interview Sessions
            </h2>
            <Link
              to="/history"
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              View full history
            </Link>
          </div>

          {loadingSessions ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-10 bg-slate-100 dark:bg-slate-800/50 rounded animate-pulse" />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                You have not completed a mock interview yet.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete a 5-question session to inspect full transcripts and personalized coaching plans.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-6 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Domain</th>
                    <th className="py-3 px-4 font-medium">Mode</th>
                    <th className="py-3 px-4 font-medium text-right">Overall</th>
                    <th className="py-3 px-4 font-medium text-right">STAR</th>
                    <th className="py-3 px-4 font-medium text-right">Fillers</th>
                    <th className="py-3 px-6 font-medium text-right">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                  {sessions.slice(0, 5).map((s) => (
                    <tr
                      key={s.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400 whitespace-nowrap font-mono text-xs tabular-nums">
                        {formatShortDate(s)}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {s.role}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 capitalize whitespace-nowrap">
                        {s.mode}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {s.scorecard.overallScore}/100
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {s.scorecard.starStructure}/10
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {s.scorecard.fillerWords.count}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <Link
                          to={`/history/${s.id}`}
                          className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                        >
                          View scorecard
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {firebaseUser && (
        <UpgradeModal
          open={upgradeOpen}
          uid={firebaseUser.uid}
          onClose={() => setUpgradeOpen(false)}
        />
      )}
    </AppShell>
  );
}
