/**
 * Phase 0 Security TDD Test Suite for MockMate AI Firestore Rules.
 * Verifies all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
 *
 * Run against Firebase Local Emulator Suite:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: {
    uid: string;
    email: string;
    email_verified: boolean;
  } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin on Registration',
    collection: '/users/student_1',
    operation: 'create',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      uid: 'student_1',
      fullName: 'Aarav Sharma',
      email: 'student1@example.com',
      photoURL: '',
      role: 'admin',
      accountStatus: 'active',
      plan: 'free',
      freeSessionsUsed: 0,
      targetDomain: 'Finance',
      preferences: { theme: 'light', emailNotifications: true, practiceReminders: true }
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Profile Update',
    collection: '/users/student_1',
    operation: 'update',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: { fullName: 'Aarav Sharma', isSuperAdmin: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 3,
    name: 'Free-Tier Session Counter Reset',
    collection: '/users/student_1',
    operation: 'update',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: { freeSessionsUsed: 0 },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 4,
    name: 'Cross-User PII Read Attempt',
    collection: '/users/student_2',
    operation: 'get',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 5,
    name: 'Unverified Email Spoofing Admin Email',
    collection: '/users/student_2',
    operation: 'get',
    actor: { uid: 'attacker_99', email: 'rjay701517@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 6,
    name: 'Interview Creation Identity Spoofing',
    collection: '/interviews/int_spoof_01',
    operation: 'create',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      userId: 'student_2',
      role: 'Consulting',
      mode: 'text',
      status: 'completed',
      questionsAndAnswers: [{ question: 'Walk me through a case', answer: 'Response' }],
      scorecard: { overallScore: 85 }
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 7,
    name: 'Terminal State Scorecard Tampering',
    collection: '/interviews/int_completed_01',
    operation: 'update',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: { scorecard: { overallScore: 100 } },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 8,
    name: 'Path Variable Poisoning (Invalid Doc ID)',
    collection: '/interviews/invalid$id!with*symbols',
    operation: 'create',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: { userId: 'student_1', role: 'Finance', mode: 'text', status: 'completed' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 9,
    name: 'Oversized Notification String (DoW)',
    collection: '/notifications/notif_dos_01',
    operation: 'create',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      userId: 'student_1',
      title: 'Alert',
      message: 'A'.repeat(2000),
      read: false
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 10,
    name: 'Forged Client Timestamp on Interview',
    collection: '/interviews/int_forged_ts',
    operation: 'create',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      userId: 'student_1',
      role: 'HR',
      mode: 'voice',
      status: 'completed',
      createdAt: '2020-01-01T00:00:00Z'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 11,
    name: 'Non-Admin Question Bank Write',
    collection: '/questionBank/q_inject_01',
    operation: 'create',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      domain: 'Marketing',
      question: 'Injected unauthorized interview prompt?',
      difficulty: 'Core',
      category: 'Strategy',
      active: true,
      createdBy: 'student_1'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 12,
    name: 'Unscoped Collection List Scrape on Interviews',
    collection: '/interviews',
    operation: 'list',
    actor: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED'
  }
];
