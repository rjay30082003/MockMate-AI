import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Mic, FileText, BarChart3, Target } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useAuth } from '../hooks/useAuth';
import { TARGET_DOMAINS } from '../types';

const DOMAIN_DETAILS: Record<
  (typeof TARGET_DOMAINS)[number],
  { focus: string; samplePrompt: string }
> = {
  Finance: {
    focus: 'Valuation, DCF modeling, 3-statement linkages, corporate finance, and risk cases.',
    samplePrompt: 'Walk through how a ₹50 Cr increase in depreciation impacts EBITDA, net income, and free cash flow.',
  },
  Marketing: {
    focus: 'Go-to-market launches, pricing strategy, consumer funnels, and brand positioning.',
    samplePrompt: 'A D2C personal care brand sees strong first-order volume but 19% 90-day retention. Diagnose the funnel.',
  },
  HR: {
    focus: 'Organizational design, change management, performance calibration, and conflict resolution.',
    samplePrompt: 'Describe a situation where you aligned skeptical managers behind a new appraisal process.',
  },
  Consulting: {
    focus: 'Profitability trees, market entry sizing, MECE problem structuring, and executive synthesis.',
    samplePrompt: 'A regional logistics operator lost 14% EBITDA margin despite flat shipment volume. Structure your approach.',
  },
  Operations: {
    focus: 'Supply chain bottlenecks, inventory turnover, capacity planning, and SLA governance.',
    samplePrompt: 'A quick-commerce dark store misses its 15-minute SLA on weekends. Which levers do you measure first?',
  },
};

export function LandingPage() {
  const { firebaseUser } = useAuth();
  const [selectedDomain, setSelectedDomain] = useState<(typeof TARGET_DOMAINS)[number]>('Consulting');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studioImgFailed, setStudioImgFailed] = useState(false);

  const primaryCtaTarget = firebaseUser ? '/interview' : '/register';

  return (
    <PublicLayout>
      {/* Hero Section: Two-column balanced split with dominant focal visual */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              MBA &amp; PGDM Campus Placement Prep · Text &amp; Voice Modes · Open Access
            </p>
            <h1
              className="font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1]"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                textWrap: 'balance',
              }}
            >
              Practice placement interviews with structured STAR scoring.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
              MockMate AI runs realistic 5-question MBA placement interviews across Finance,
              Marketing, HR, Consulting, and Operations—scoring every response on domain depth,
              STAR structure, delivery confidence, and filler words.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={primaryCtaTarget}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Try your first free mock interview in 5 minutes</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!firebaseUser && (
                <Link
                  to="/login"
                  className="px-4 py-3.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
                >
                  Already have an account? Sign in
                </Link>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              2 free complete sessions included · Any personal email or Google account accepted
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_campus_interview_1796357700942.jpg"
                  alt="MBA candidate preparing structured case notes before a placement interview"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[320px] flex flex-col items-center justify-center p-8 text-center bg-slate-100 dark:bg-slate-900">
                  <Target className="w-10 h-10 text-blue-700 dark:text-blue-400 mb-3" />
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    MockMate AI Interview Studio
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    5-question domain-specific campus placement simulations
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4-column structured specification strip below the hero split */}
        <div className="mt-14 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-1">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              5 Domains
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Finance, Marketing, HR, Consulting, Operations
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              5 Questions
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Contextual follow-ups adapted to every answer
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              0–100 Scale
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Content, STAR adherence, confidence &amp; filler words
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              2 Free Mocks
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Full scorecards included before upgrading to Pro
            </p>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section
        id="how-it-works"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-16 lg:py-24"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-3">
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
              style={{ textWrap: 'balance' }}
            >
              Built around how MBA hiring panels actually evaluate candidates.
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400">
              Every session follows a clear four-step practice loop designed to turn unstructured
              answers into crisp, panel-ready responses.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col justify-between space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-mono tabular-nums text-blue-700 dark:text-blue-400">
                  01. Adaptive Interviewing
                </p>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                  Text and Voice modes with editable live transcripts
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Type structured responses or speak naturally using live browser speech-to-text.
                  Review and refine your captured transcript before submitting each answer so
                  scoring reflects your real phrasing.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>Structured Text Mode</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-slate-500" />
                  <span>Web Speech Voice Mode</span>
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
              <p className="text-xs font-mono tabular-nums text-blue-700 dark:text-blue-400">
                02. Per-Answer Scorecards
              </p>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Instant STAR &amp; filler-word audit
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Right after each question, see your Content (1–10), STAR Structure (1–10),
                Confidence (1–10), exact filler words detected, and specific rewrite tips.
              </p>
            </div>

            <div className="lg:col-span-5 p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
              <p className="text-xs font-mono tabular-nums text-blue-700 dark:text-blue-400">
                03. Longitudinal Progress
              </p>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Track score trends across placement prep weeks
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Monitor your Overall Personal Improvement Score (0–100) over time, pinpoint recurring
                weaknesses, and revisit every past transcript and practice plan.
              </p>
            </div>

            <div className="lg:col-span-7 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 min-h-[220px]">
              {!studioImgFailed ? (
                <img
                  src="/src/assets/images/boardroom_case_prep_1796357703508.jpg"
                  alt="Executive campus placement interview room"
                  referrerPolicy="no-referrer"
                  onError={() => setStudioImgFailed(true)}
                  className="w-full h-full object-cover max-h-[260px]"
                />
              ) : (
                <div className="h-full p-8 flex flex-col justify-center">
                  <BarChart3 className="w-8 h-8 text-blue-700 dark:text-blue-400 mb-3" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Personalized Next-Session Practice Plans
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Concrete drills generated from your actual transcript gaps.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Domain Preview Section */}
      <section id="domains" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="space-y-8">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Five core MBA placement tracks
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400">
              Select a functional domain to preview the competencies and question style evaluated by
              MockMate AI.
            </p>
          </div>

          {/* Interactive segmented filter bar */}
          <div
            role="tablist"
            aria-label="MBA target domains"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800"
          >
            {TARGET_DOMAINS.map((domain) => (
              <button
                key={domain}
                type="button"
                role="tab"
                aria-selected={selectedDomain === domain}
                onClick={() => setSelectedDomain(domain)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  selectedDomain === domain
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {domain}
              </button>
            ))}
          </div>

          <div className="p-6 sm:p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                {selectedDomain} Placement Track
              </p>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Core evaluation areas
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {DOMAIN_DETAILS[selectedDomain].focus}
              </p>
            </div>
            <div className="lg:col-span-7 pt-6 lg:pt-0 lg:pl-8 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Sample opening prompt
              </p>
              <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                “{DOMAIN_DETAILS[selectedDomain].samplePrompt}”
              </p>
              <div className="pt-2">
                <Link
                  to={primaryCtaTarget}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <span>Start a {selectedDomain} mock interview</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Freemium Pricing Section */}
      <section
        id="pricing"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-16 lg:py-24"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-xl space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Start free, upgrade when placement season ramps up.
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400">
              Every registered student receives two complete 5-question interviews at no cost.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Free Tier */}
            <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    For first-time placement prep
                  </p>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    Free Starter
                  </h3>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    ₹0
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    / 2 complete sessions
                  </span>
                </div>
                <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  {[
                    '2 full 5-question mock interviews across any domain',
                    'Text and browser Voice input with editable transcript',
                    'Instant Content, STAR, Confidence & filler-word scores',
                    'Saved transcript archive and personalized practice plan',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 shrink-0 mt-0.5 text-slate-600 dark:text-slate-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to={primaryCtaTarget}
                className="w-full py-2.5 px-4 text-center text-sm font-semibold text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-900 rounded-lg transition-colors"
              >
                Create free account
              </Link>
            </div>

            {/* Pro Tier */}
            <div className="p-8 rounded-xl border-2 border-blue-700 dark:border-blue-500 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                    For intensive campus placement cohorts
                  </p>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    MockMate Pro
                  </h3>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    ₹299
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">/ month</span>
                </div>
                <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  {[
                    'Unlimited 5-question AI mock interviews in all 5 domains',
                    'Unlimited Voice Mode with live speech-to-text transcripts',
                    'Longitudinal score trend charts and weakness tracking',
                    'Full searchable interview archive with detailed scorecards',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 shrink-0 mt-0.5 text-blue-700 dark:text-blue-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to={primaryCtaTarget}
                className="w-full py-2.5 px-4 text-center text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Try your first free mock interview
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
