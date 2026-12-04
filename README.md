# MockMate AI — MBA & PGDM Campus Placement Interview Coach

MockMate AI is a full-stack AI mock interview coaching platform built with **React**, **TypeScript**, **Tailwind CSS**, **Express**, **Google Gemini API (`@google/genai`)**, and **Firebase (Authentication, Cloud Firestore, and Firebase Storage)**.

## Core Features

- **Role-Based AI Mock Interview Simulator**: 5-question placement interviews across **Finance, Marketing, HR, Consulting, and Operations** in both **Text Mode** and **Voice Mode** (Web Speech API live speech-to-text with editable transcript before submission).
- **Instant & Final Scorecards**: Per-answer and end-of-session structured evaluations covering **Content & Relevance (1–10)**, **STAR Framework Adherence (1–10)**, **Confidence & Delivery (1–10)**, **Filler Words (count + list)**, **Overall Personal Improvement Score (0–100)**, actionable tips, and a 3-step next-session practice plan.
- **Progress Dashboard**: Completed session totals, Recharts score-trend visualization, strengths/weaknesses breakdown, and searchable interview history with full transcripts.
- **Freemium & Pro Plan (₹299/month)**: Tracks `freeSessionsUsed` in Firestore, grants 2 free complete interviews per verified user, and locks new sessions behind a clean upgrade flow ready to integrate with Razorpay or Stripe webhooks.
- **Open Public Firebase Authentication**: Supports any email provider (Email/Password registration, login with Remember Me persistence, forgot/reset password, email verification + resend, password change, re-authenticated account deletion) and Google Sign-In.
- **Admin Panel (`role === "admin"`)**: Platform analytics, user activation/deactivation and plan controls, live interview activity monitor, and full CRUD management for the MBA role question bank.

---

## Step-by-Step Firebase & Environment Setup

### 1. Configure Environment Variables

Copy `.env.example` to `.env` and populate your server-side `GEMINI_API_KEY`:

```bash
cp .env.example .env
```

- **`GEMINI_API_KEY`** (Server-side only — never use a `VITE_` prefix): Required by `server.ts` for `/api/interview/*` routes.
- **`firebase-applet-config.json`** (or optional `VITE_FIREBASE_*` overrides): Supplies public Firebase Web SDK configuration (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`, `firestoreDatabaseId`).

### 2. Enable Firebase Authentication Providers

In the [Firebase Console](https://console.firebase.google.com/) for your project:

1. Navigate to **Authentication > Sign-in method**.
2. Verify **Google** is enabled (enabled automatically by AI Studio provisioning).
3. Enable **Email/Password** so users can register, sign in, reset passwords, and verify emails with any email address.
4. Under **Authentication > Settings > Authorized domains**, verify your preview and production domains are listed.

### 3. Deploy Firestore & Storage Security Rules

Rules files are included in the project root:

- `firestore.rules` — Enforces PII isolation, verified email writes, monotonic `freeSessionsUsed` increments, immutable completed scorecards, strict key allowlists, and role-based admin isolation.
- `storage.rules` — Restricts `/avatars/{userId}/{fileName}` uploads to authenticated, verified owners with strictly `image/jpeg`, `image/png`, or `image/webp` files up to `2 MB`.

Deploy with Firebase CLI:

```bash
firebase deploy --only firestore:rules,storage
```

Verify rules linting locally:

```bash
npm run lint:rules
```

---

## Local Development & Deployment

```bash
# Install dependencies
npm install

# Run full-stack Express + Vite dev server on port 3000
npm run dev

# Type-check and build production bundle
npm run lint
npm run build

# Start production server
NODE_ENV=production npm start
```

---

## Verification & Testing Checklist

### Authentication & Access Control
- [ ] **Public Access**: Register with any standard email (Gmail, Yahoo, Outlook) without college domain restrictions.
- [ ] **Email Verification**: Confirm new Email/Password sign-ups hit the Verification Gate, can resend the verification link, and unlock the Dashboard once verified.
- [ ] **Google Sign-In**: Sign in via Google popup and verify automatic profile creation in `users/{uid}` and immediate Dashboard access.
- [ ] **Session Persistence & Remember Me**: Test signing in with Remember Me checked vs. unchecked and refreshing the page.
- [ ] **Forgot & Change Password**: Trigger password reset email from `/forgot-password` and update password from `/settings`.
- [ ] **Protected Routes**: Visit `/dashboard`, `/interview`, `/history`, `/settings`, and `/admin` while signed out and verify redirection to `/login`.
- [ ] **Account Deletion**: Delete a test account in `/settings`, confirm re-authentication prompt, and verify removal from Firebase Auth and Firestore.

### Core MockMate AI Flow & Firestore CRUD
- [ ] **Interview Studio (Text Mode)**: Run a complete 5-question interview in any domain, verify per-question scorecards appear immediately, and confirm the final scorecard saves to `interviews/{id}`.
- [ ] **Interview Studio (Voice Mode)**: Record speech in Chrome/Edge, edit the live transcript, submit, and confirm accurate filler-word detection.
- [ ] **Freemium Limit**: Complete 2 sessions on a Free account, verify session 3 displays the Pro Plan (₹299/month) paywall, activate Pro, and verify unlimited sessions unlock.
- [ ] **Dashboard & History**: Verify KPI metrics, score trend chart, search/filter controls, scorecard detail view, and session deletion.
- [ ] **Profile Photo Upload**: Upload a JPG/PNG/WebP under 2 MB in `/settings` and reject invalid file types or files > 2 MB.
- [ ] **Admin Panel**: Sign in as an admin (`role === "admin"`), toggle a user's `accountStatus`, seed or add/pause/delete questions in `questionBank`, and verify non-admin users are redirected away from `/admin`.

### Security Rules & Mobile Responsiveness
- [ ] **Security Rules**: Confirm `npm run lint:rules` passes with zero errors and review `security_spec.md` / `firestore.rules.test.ts` against the Firebase Emulator Suite.
- [ ] **Responsive & Dual Theme**: Verify mobile drawer navigation, table horizontal scrolling, and Light/Dark mode contrast across 375px mobile, 768px tablet, and 1440px desktop viewports.
