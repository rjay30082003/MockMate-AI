import { PublicLayout } from '../components/PublicLayout';

export function PrivacyPage() {
  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
        <header className="space-y-2 pb-6 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Effective Date: December 2026 · MockMate AI
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Privacy Policy
          </h1>
        </header>

        <section className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            01. Information We Collect
          </h2>
          <p>
            When you create a MockMate AI account, we store your name, email address, optional
            profile photo, target MBA domain, notification preferences, and the transcripts and
            scorecards of mock interviews you choose to complete.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            02. How We Use Your Data
          </h2>
          <p>
            Interview answers are transmitted over encrypted HTTPS to our server-side AI scoring
            endpoints strictly to generate contextual follow-up questions, STAR scorecards, and
            personalized practice plans. Voice Mode uses your browser’s local Web Speech API and
            only submits the editable text transcript when you click Submit.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            03. Data Isolation &amp; Security
          </h2>
          <p>
            Your profile and interview history are protected in Cloud Firestore by strict ownership
            security rules. Other students cannot read your profile details, email address,
            transcripts, or scorecards.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            04. Account Deletion
          </h2>
          <p>
            You may permanently delete your MockMate AI account and associated Firestore records at
            any time from Profile &amp; Settings after re-authenticating.
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
