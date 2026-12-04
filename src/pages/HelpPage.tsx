import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../hooks/useAuth';

const FAQ_ITEMS = [
  {
    q: 'Who can sign up for MockMate AI?',
    a: 'MockMate AI is open to everyone. Any student or professional preparing for MBA/PGDM campus placements can register with Gmail, Yahoo, Outlook, any other email address, or Google Sign-In.',
  },
  {
    q: 'How are my mock interview responses evaluated?',
    a: 'After each of the 5 questions—and again at the end of the session—our AI coach grades your answer on Content & Relevance (1–10), STAR Structure (1–10), Confidence & Delivery (1–10), exact filler words detected, and an Overall Personal Improvement Score (0–100) paired with actionable coaching tips and a next-session practice plan.',
  },
  {
    q: 'How does Voice Mode work?',
    a: 'Voice Mode uses your browser’s Web Speech API to transcribe your spoken answer in real time. You can review and edit any transcription details in the live transcript box before submitting for scoring. Chrome and Edge provide the best speech recognition accuracy.',
  },
  {
    q: 'What is included in the Free Tier vs. Pro Plan?',
    a: 'Every new account receives 2 complete 5-question mock interviews with full scorecards and transcript history at no cost. Upgrading to MockMate Pro (₹299/month) unlocks unlimited interviews across all five MBA domains.',
  },
  {
    q: 'How do I delete my account and interview data?',
    a: 'Open Profile & Settings, scroll to the Delete Account section, and confirm deletion after re-authenticating. Your profile, notifications, and saved transcripts are permanently deleted.',
  },
];

function HelpContent() {
  return (
    <div className="max-w-3xl space-y-10">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Help &amp; Support
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Answers to common questions about MBA placement mock interviews, STAR scoring, voice
          transcription, and account management.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
        {FAQ_ITEMS.map((item) => (
          <div key={item.q} className="p-6 space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {item.q}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {item.a}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Need additional assistance?
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Reach out to placement support at{' '}
          <a
            href="mailto:support@mockmateai.example"
            className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
          >
            support@mockmateai.example
          </a>{' '}
          or review our{' '}
          <Link to="/privacy" className="text-blue-700 dark:text-blue-400 hover:underline">
            Privacy Policy
          </Link>{' '}
          and{' '}
          <Link to="/terms" className="text-blue-700 dark:text-blue-400 hover:underline">
            Terms &amp; Conditions
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

export function HelpPage() {
  const { firebaseUser, profile } = useAuth();

  if (firebaseUser && firebaseUser.emailVerified && profile?.accountStatus !== 'deactivated') {
    return (
      <AppShell breadcrumb="Help & Support">
        <HelpContent />
      </AppShell>
    );
  }

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <HelpContent />
      </div>
    </PublicLayout>
  );
}
