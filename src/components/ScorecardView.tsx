import { CheckCircle2, AlertCircle, Target, ListChecks } from 'lucide-react';
import { SessionScorecard, QuestionTurn, TargetDomain, InterviewMode } from '../types';

interface ScorecardViewProps {
  role: TargetDomain;
  mode: InterviewMode;
  dateLabel?: string;
  scorecard: SessionScorecard;
  questionsAndAnswers: QuestionTurn[];
}

function getScoreTier(score: number): { label: string; colorClass: string } {
  if (score >= 80) {
    return { label: 'Placement Ready', colorClass: 'text-emerald-700 dark:text-emerald-400' };
  }
  if (score >= 60) {
    return { label: 'Developing Well', colorClass: 'text-amber-700 dark:text-amber-400' };
  }
  return { label: 'Needs Focused Drill', colorClass: 'text-red-700 dark:text-red-400' };
}

export function ScorecardView({
  role,
  mode,
  dateLabel,
  scorecard,
  questionsAndAnswers,
}: ScorecardViewProps) {
  const tier = getScoreTier(scorecard.overallScore);

  return (
    <div className="space-y-8">
      {/* Top Executive Summary Block */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {role} Track · {mode === 'voice' ? 'Voice Mode' : 'Text Mode'}
              {dateLabel ? ` · ${dateLabel}` : ''}
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Interview Performance Scorecard
            </h2>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Overall Personal Improvement Score
            </p>
            <div className="flex sm:justify-end items-baseline gap-2.5 mt-0.5">
              <span className="text-4xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {scorecard.overallScore}
              </span>
              <span className="text-sm font-mono text-slate-400">/ 100</span>
              <span className={`text-xs font-semibold ${tier.colorClass}`}>{tier.label}</span>
            </div>
          </div>
        </div>

        {/* 4 Core Dimension Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Content &amp; Relevance</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {scorecard.content}
              <span className="text-sm font-normal text-slate-400"> / 10</span>
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">STAR Structure</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {scorecard.starStructure}
              <span className="text-sm font-normal text-slate-400"> / 10</span>
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Confidence &amp; Delivery</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {scorecard.confidence}
              <span className="text-sm font-normal text-slate-400"> / 10</span>
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Filler Words Detected</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {scorecard.fillerWords.count}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {scorecard.fillerWords.words.length > 0
                ? scorecard.fillerWords.words.join(' · ')
                : 'None detected'}
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Executive Debrief
          </h3>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {scorecard.feedback}
          </p>
        </div>
      </section>

      {/* Strengths & Weaknesses */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Key Strengths
            </h3>
          </div>
          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            {scorecard.strengths.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Priority Gaps to Fix
            </h3>
          </div>
          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            {scorecard.weaknesses.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Actionable Tips & Personalized Practice Plan */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Actionable Improvement Tips
            </h3>
          </div>
          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            {scorecard.actionableTips.map((tip, idx) => (
              <li key={idx} className="leading-relaxed">
                {tip}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Next-Session Practice Plan
            </h3>
          </div>
          <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            {scorecard.practicePlan.map((step, idx) => (
              <li key={idx} className="flex gap-3 leading-relaxed">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 mt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Full Question-by-Question Transcript */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
        <div className="p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Full Interview Transcript ({questionsAndAnswers.length} Questions)
          </h3>
        </div>
        {questionsAndAnswers.map((turn) => (
          <div key={turn.questionNumber} className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Question {turn.questionNumber} · {turn.competencyTested}
              </span>
              <span className="font-mono tabular-nums">
                Content {turn.evaluation.contentScore}/10 · STAR {turn.evaluation.starScore}/10 · Confidence{' '}
                {turn.evaluation.confidenceScore}/10 · Score {turn.evaluation.overallScore}/100
              </span>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Interviewer: {turn.question}
              </p>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {turn.answer}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <p>
                <span className="font-semibold text-slate-800 dark:text-slate-200">Coach note: </span>
                {turn.evaluation.feedback}
              </p>
              {turn.evaluation.fillerWords.count > 0 && (
                <p>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Filler words ({turn.evaluation.fillerWords.count}):{' '}
                  </span>
                  {turn.evaluation.fillerWords.words.join(' · ')}
                </p>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
