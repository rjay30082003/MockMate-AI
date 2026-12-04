import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Mic,
  MicOff,
  FileText,
  Send,
  ArrowRight,
  Lock,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ScorecardView } from '../components/ScorecardView';
import { UpgradeModal } from '../components/UpgradeModal';
import { useAuth } from '../hooks/useAuth';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import {
  startInterviewApi,
  evaluateAnswerApi,
  finalizeInterviewApi,
  EvaluateAnswerResponse,
} from '../services/interviewApi';
import { getActiveQuestionsByDomain, saveCompletedInterview } from '../services/dbService';
import { getFriendlyErrorMessage } from '../utils/errors';
import {
  TargetDomain,
  TARGET_DOMAINS,
  InterviewMode,
  QuestionTurn,
  SessionScorecard,
  FREE_SESSION_LIMIT,
} from '../types';

const TOTAL_QUESTIONS = 5;

type StudioPhase = 'setup' | 'interview' | 'completed';

export function InterviewStudioPage() {
  const { firebaseUser, profile } = useAuth();
  const [searchParams] = useSearchParams();

  const initialDomainParam = searchParams.get('domain');
  const defaultDomain: TargetDomain =
    initialDomainParam && (TARGET_DOMAINS as string[]).includes(initialDomainParam)
      ? (initialDomainParam as TargetDomain)
      : profile?.targetDomain || 'Consulting';

  const [phase, setPhase] = useState<StudioPhase>('setup');
  const [domain, setDomain] = useState<TargetDomain>(defaultDomain);
  const [mode, setMode] = useState<InterviewMode>('text');

  const [greeting, setGreeting] = useState('');
  const [currentQuestionNumber, setCurrentQuestionNumber] = useState(1);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [currentCompetency, setCurrentCompetency] = useState('');
  const [bankPrompts, setBankPrompts] = useState<string[]>([]);

  const [answerDraft, setAnswerDraft] = useState('');
  const [turns, setTurns] = useState<QuestionTurn[]>([]);
  const [latestEvaluation, setLatestEvaluation] = useState<EvaluateAnswerResponse | null>(null);

  const [finalScorecard, setFinalScorecard] = useState<SessionScorecard | null>(null);
  const [savedInterviewId, setSavedInterviewId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    if (
      initialDomainParam &&
      (TARGET_DOMAINS as string[]).includes(initialDomainParam) &&
      phase === 'setup'
    ) {
      setDomain(initialDomainParam as TargetDomain);
    }
  }, [initialDomainParam, phase]);

  const handleVoiceChunk = useCallback((chunk: string) => {
    setAnswerDraft((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed} ${chunk}` : chunk;
    });
  }, []);

  const speech = useSpeechRecognition(handleVoiceChunk);

  const isPro = profile?.plan === 'pro';
  const sessionsUsed = profile?.freeSessionsUsed ?? 0;
  const isLockedByFreemium = !isPro && sessionsUsed >= FREE_SESSION_LIMIT && phase === 'setup';

  const handleStartSession = async () => {
    if (!firebaseUser || busy) return;
    if (!isPro && sessionsUsed >= FREE_SESSION_LIMIT) {
      setUpgradeOpen(true);
      return;
    }

    setError(null);
    setBusy(true);
    setBusyLabel(`Preparing ${domain} interviewer...`);

    try {
      let customQuestions: string[] = [];
      try {
        const bank = await getActiveQuestionsByDomain(domain);
        customQuestions = bank.map((b) => b.question);
      } catch {
        // Proceed with Gemini domain curriculum if question bank is empty
      }
      setBankPrompts(customQuestions);

      const started = await startInterviewApi({
        domain,
        mode,
        candidateName: profile?.fullName || firebaseUser.displayName || 'Candidate',
        customBankQuestions: customQuestions,
      });

      setGreeting(started.greeting);
      setCurrentQuestion(started.question);
      setCurrentCompetency(started.competencyTested);
      setCurrentQuestionNumber(1);
      setTurns([]);
      setLatestEvaluation(null);
      setFinalScorecard(null);
      setSavedInterviewId(null);
      setAnswerDraft('');
      setPhase('interview');
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not start the interview session. Please retry.'));
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  };

  const handleSubmitAnswer = async () => {
    if (busy) return;
    if (speech.listening) {
      speech.stop();
    }

    const cleaned = answerDraft.trim();
    if (cleaned.length < 10) {
      setError('Please provide a fuller response (at least 10 characters) before submitting.');
      return;
    }

    setError(null);
    setBusy(true);
    setBusyLabel('Evaluating structure, STAR clarity, and filler words...');

    try {
      const result = await evaluateAnswerApi({
        domain,
        mode,
        questionNumber: currentQuestionNumber,
        totalQuestions: TOTAL_QUESTIONS,
        question: currentQuestion,
        answer: cleaned,
        previousTurns: turns.map((t) => ({ question: t.question, answer: t.answer })),
        customBankQuestions: bankPrompts,
      });

      const newTurn: QuestionTurn = {
        questionNumber: currentQuestionNumber,
        question: currentQuestion,
        competencyTested: currentCompetency,
        answer: cleaned,
        evaluation: {
          contentScore: result.contentScore,
          starScore: result.starScore,
          confidenceScore: result.confidenceScore,
          fillerWords: result.fillerWords,
          overallScore: result.overallScore,
          feedback: result.feedback,
          tips: result.tips,
        },
      };

      setTurns((prev) => [...prev, newTurn]);
      setLatestEvaluation(result);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not score your answer. Please retry submitting.'));
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  };

  const handleAdvanceOrFinish = async () => {
    if (!latestEvaluation || !firebaseUser || busy) return;

    if (currentQuestionNumber < TOTAL_QUESTIONS) {
      setCurrentQuestionNumber((prev) => prev + 1);
      setCurrentQuestion(
        latestEvaluation.nextQuestion ||
          `Follow up on your previous response: what key metrics would you track to validate your ${domain} recommendation?`
      );
      setCurrentCompetency(latestEvaluation.nextCompetency || `${domain} Deep Dive`);
      setAnswerDraft('');
      setLatestEvaluation(null);
      setError(null);
      return;
    }

    // Finalize and persist to Firestore
    setError(null);
    setBusy(true);
    setBusyLabel('Generating final placement scorecard and practice plan...');

    try {
      const scorecard = await finalizeInterviewApi({
        domain,
        mode,
        turns,
      });

      const interviewId = await saveCompletedInterview({
        userId: firebaseUser.uid,
        role: domain,
        mode,
        questionsAndAnswers: turns,
        scorecard,
      });

      setFinalScorecard(scorecard);
      setSavedInterviewId(interviewId);
      setPhase('completed');
    } catch (err) {
      setError(
        getFriendlyErrorMessage(
          err,
          'Could not finalize and save your scorecard. Click Finish again to retry.'
        )
      );
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  };

  const handleResetStudio = () => {
    if (speech.listening) speech.stop();
    setPhase('setup');
    setTurns([]);
    setLatestEvaluation(null);
    setFinalScorecard(null);
    setSavedInterviewId(null);
    setAnswerDraft('');
    setError(null);
  };

  const wordCount = answerDraft.trim() ? answerDraft.trim().split(/\s+/).length : 0;

  return (
    <AppShell
      breadcrumb="Interview Studio"
      action={
        phase === 'interview' ? (
          <button
            type="button"
            onClick={handleResetStudio}
            disabled={busy}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Exit session
          </button>
        ) : null
      }
    >
      {/* Freemium Paywall Lock State */}
      {isLockedByFreemium ? (
        <div className="max-w-2xl mx-auto py-8">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-6">
            <div className="w-11 h-11 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900 flex items-center justify-center">
              <Lock className="w-5 h-5 text-amber-700 dark:text-amber-400" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Free Tier Limit Reached · {sessionsUsed} of {FREE_SESSION_LIMIT} sessions completed
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Upgrade to MockMate Pro for unlimited interviews
              </h1>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                You have completed your 2 complimentary MBA mock interviews. Upgrade to the Pro Plan
                (₹299/month) to unlock unlimited 5-question sessions across all five domains, Voice
                Mode, and full longitudinal analytics.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Upgrade to Pro — ₹299/month
              </button>
              <Link
                to="/history"
                className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Review past scorecards
              </Link>
            </div>
          </div>
        </div>
      ) : phase === 'setup' ? (
        /* Stage 1: Role & Mode Setup */
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Configure your mock interview
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Each session runs 5 contextual questions with per-answer STAR coaching and a saved
              placement scorecard.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-8">
            {/* Domain Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  01. Select target placement role
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400">5 questions</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {TARGET_DOMAINS.map((d) => {
                  const selected = domain === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDomain(d)}
                      className={`px-3 py-3 text-sm font-semibold rounded-lg border transition-colors text-center ${
                        selected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-700 dark:border-blue-500 text-blue-800 dark:text-blue-300'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode Selection */}
            <div className="space-y-3 pt-6 border-t border-slate-200 dark:border-slate-800">
              <label className="text-sm font-semibold text-slate-900 dark:text-slate-100 block">
                02. Choose response mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`p-4 text-left rounded-lg border transition-colors space-y-1.5 ${
                    mode === 'text'
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-700 dark:border-blue-500'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>Text Mode</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Draft crisp, structured answers in writing. Ideal for drilling MECE frameworks
                    and quantitative case logic.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('voice')}
                  className={`p-4 text-left rounded-lg border transition-colors space-y-1.5 ${
                    mode === 'voice'
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-700 dark:border-blue-500'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Mic className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>Voice Mode (Speech-to-Text)</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Speak your answers aloud with live browser transcription. Edit any transcript
                    words before submitting for scoring.
                  </p>
                </button>
              </div>
              {mode === 'voice' && !speech.supported && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Your current browser does not expose the Web Speech API. You can still type into
                  the transcript box or switch to Chrome/Edge for live voice capture.
                </p>
              )}
            </div>

            {/* Session Summary & Launch CTA */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                <p>
                  {isPro
                    ? 'Pro Plan active · Unlimited mock interviews'
                    : `Free Tier · ${Math.max(0, FREE_SESSION_LIMIT - sessionsUsed)} free session${
                        FREE_SESSION_LIMIT - sessionsUsed === 1 ? '' : 's'
                      } remaining`}
                </p>
                <p>Scores are saved automatically to your dashboard when Question 5 completes.</p>
              </div>
              <button
                type="button"
                onClick={handleStartSession}
                disabled={busy}
                className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50"
              >
                <span>{busy ? busyLabel || 'Starting...' : `Start ${domain} Interview`}</span>
                {!busy && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      ) : phase === 'interview' ? (
        /* Stage 2: Live 5-Question Interview Interface */
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Session Progress Header */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {domain} Mock Interview · {mode === 'voice' ? 'Voice Mode' : 'Text Mode'}
              </span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Question {currentQuestionNumber} of {TOTAL_QUESTIONS} · {currentCompetency}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
                style={{ width: `${(currentQuestionNumber / TOTAL_QUESTIONS) * 100}%` }}
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {/* Interviewer Question Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-3">
            {currentQuestionNumber === 1 && greeting && (
              <p className="text-sm text-slate-500 dark:text-slate-400">{greeting}</p>
            )}
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              Question {currentQuestionNumber} · Evaluating {currentCompetency}
            </p>
            <h2 className="text-lg sm:text-xl font-semibold leading-snug text-slate-900 dark:text-slate-100">
              {currentQuestion}
            </h2>
          </div>

          {/* Answer Input OR Instant Feedback Panel */}
          {!latestEvaluation ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5">
              {mode === 'voice' && (
                <div className="pb-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={speech.listening ? speech.stop : speech.start}
                        disabled={busy || !speech.supported}
                        className={`px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50 ${
                          speech.listening
                            ? 'bg-red-600 hover:bg-red-700 text-white'
                            : 'bg-blue-700 hover:bg-blue-800 text-white'
                        }`}
                      >
                        {speech.listening ? (
                          <>
                            <MicOff className="w-4 h-4" />
                            <span>Stop Recording</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4" />
                            <span>Start Recording</span>
                          </>
                        )}
                      </button>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {speech.listening
                          ? 'Listening live — speak clearly, then edit transcript below if needed'
                          : 'Click Start Recording to dictate your answer'}
                      </span>
                    </div>
                  </div>

                  {speech.interimText && (
                    <p className="text-xs italic text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-2.5">
                      Live capture: {speech.interimText}
                    </p>
                  )}

                  {speech.error && (
                    <p className="text-xs text-amber-700 dark:text-amber-400">{speech.error}</p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="interview-answer"
                    className="font-medium text-slate-700 dark:text-slate-300"
                  >
                    {mode === 'voice'
                      ? 'Editable Live Transcript'
                      : 'Your Structured Answer (STAR: Situation · Task · Action · Result)'}
                  </label>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {wordCount} words
                  </span>
                </div>
                <textarea
                  id="interview-answer"
                  rows={7}
                  maxLength={5000}
                  disabled={busy}
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  placeholder={
                    mode === 'voice'
                      ? 'Your spoken transcript will appear here in real time. You can edit any words before submitting...'
                      : 'Structure your response clearly with context, your specific actions, trade-offs considered, and measurable outcomes...'
                  }
                  className="w-full px-4 py-3 text-sm leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 dark:focus:ring-blue-500 resize-y"
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => setAnswerDraft('')}
                  disabled={busy || !answerDraft}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-40"
                >
                  Clear answer
                </button>
                <button
                  type="button"
                  onClick={handleSubmitAnswer}
                  disabled={busy || answerDraft.trim().length < 10}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{busy ? busyLabel || 'Scoring answer...' : 'Submit Answer for Feedback'}</span>
                </button>
              </div>
            </div>
          ) : (
            /* Instant Per-Answer Scorecard */
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Question {currentQuestionNumber} Instant Scorecard
                  </h3>
                </div>
                <span className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-slate-100">
                  {latestEvaluation.overallScore}/100
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Content &amp; Relevance</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {latestEvaluation.contentScore}/10
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">STAR Structure</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {latestEvaluation.starScore}/10
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Confidence</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {latestEvaluation.confidenceScore}/10
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Filler Words</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {latestEvaluation.fillerWords.count}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {latestEvaluation.fillerWords.words.length > 0
                      ? latestEvaluation.fillerWords.words.join(' · ')
                      : 'None'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Coaching Feedback
                </p>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {latestEvaluation.feedback}
                </p>
              </div>

              {latestEvaluation.tips.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Actionable Improvements
                  </p>
                  <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
                    {latestEvaluation.tips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={handleAdvanceOrFinish}
                  disabled={busy}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
                >
                  <span>
                    {busy
                      ? busyLabel || 'Finalizing scorecard...'
                      : currentQuestionNumber < TOTAL_QUESTIONS
                      ? `Continue to Question ${currentQuestionNumber + 1}`
                      : 'Finish & Save Complete Scorecard'}
                  </span>
                  {!busy && <ArrowRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Stage 3: Completed Full Session Scorecard */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Session saved to your placement archive
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {domain} Mock Interview Complete
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {savedInterviewId && (
                <Link
                  to={`/history/${savedInterviewId}`}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  Open permanent link
                </Link>
              )}
              <button
                type="button"
                onClick={handleResetStudio}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Start another interview</span>
              </button>
            </div>
          </div>

          {finalScorecard && (
            <ScorecardView
              role={domain}
              mode={mode}
              scorecard={finalScorecard}
              questionsAndAnswers={turns}
            />
          )}
        </div>
      )}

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
