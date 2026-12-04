import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  increment,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { User } from 'firebase/auth';
import {
  db,
  storage,
  handleFirestoreError,
  OperationType,
  BOOTSTRAPPED_ADMIN_EMAIL,
} from './firebase';
import {
  UserProfile,
  TargetDomain,
  UserPreferences,
  InterviewSession,
  InterviewMode,
  QuestionTurn,
  SessionScorecard,
  NotificationItem,
  QuestionBankEntry,
  QuestionDifficulty,
  AccountStatus,
  SubscriptionPlan,
  UserRole,
  TARGET_DOMAINS,
} from '../types';

function sanitizeDomain(domain: string | undefined): TargetDomain {
  if (domain && (TARGET_DOMAINS as string[]).includes(domain)) {
    return domain as TargetDomain;
  }
  return 'Consulting';
}

function generateDocId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${randomPart}`;
}

// ============================================================================
// User Profile Operations
// ============================================================================

export async function ensureUserProfile(firebaseUser: User, preferredName?: string): Promise<UserProfile> {
  const userPath = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      await updateDoc(userRef, {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const refreshed = await getDoc(userRef);
      return refreshed.data() as UserProfile;
    }

    const isBootstrapAdmin =
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified;

    const fullName = (preferredName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'MBA Candidate')
      .trim()
      .slice(0, 120);

    const newProfilePayload = {
      uid: firebaseUser.uid,
      fullName,
      email: (firebaseUser.email || '').trim().toLowerCase().slice(0, 254),
      photoURL: (firebaseUser.photoURL || '').slice(0, 1000),
      role: (isBootstrapAdmin ? 'admin' : 'user') as UserRole,
      accountStatus: 'active' as AccountStatus,
      plan: 'free' as SubscriptionPlan,
      freeSessionsUsed: 0,
      targetDomain: 'Consulting' as TargetDomain,
      preferences: {
        theme: 'light' as const,
        emailNotifications: true,
        practiceReminders: true,
      },
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newProfilePayload);

    // Send welcome notification
    const welcomeId = generateDocId('notif');
    await setDoc(doc(db, 'notifications', welcomeId), {
      userId: firebaseUser.uid,
      title: 'Welcome to MockMate AI',
      message:
        'You have 2 complimentary 5-question MBA placement mock interviews ready. Pick a domain and start practicing.',
      read: false,
      createdAt: serverTimestamp(),
    });

    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const userPath = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, userPath);
      } catch {
        // Already surfaced via onError
      }
    }
  );
}

export async function updateUserProfile(
  uid: string,
  updates: {
    fullName?: string;
    photoURL?: string;
    targetDomain?: TargetDomain;
    preferences?: UserPreferences;
  }
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.fullName !== undefined) {
      payload.fullName = updates.fullName.trim().slice(0, 120) || 'MBA Candidate';
    }
    if (updates.photoURL !== undefined) {
      payload.photoURL = updates.photoURL.trim().slice(0, 1000);
    }
    if (updates.targetDomain !== undefined) {
      payload.targetDomain = sanitizeDomain(updates.targetDomain);
    }
    if (updates.preferences !== undefined) {
      payload.preferences = {
        theme: updates.preferences.theme === 'dark' ? 'dark' : 'light',
        emailNotifications: Boolean(updates.preferences.emailNotifications),
        practiceReminders: Boolean(updates.preferences.practiceReminders),
      };
    }

    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function upgradeUserToPro(uid: string): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      plan: 'pro',
      updatedAt: serverTimestamp(),
    });
    const notifId = generateDocId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      userId: uid,
      title: 'MockMate Pro Activated',
      message:
        'Your account is now on the Pro Plan (₹299/month) with unlimited mock interviews, voice mode, and full analytics.',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function uploadProfileAvatar(uid: string, file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image file.');
  }
  const maxBytes = 2 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Profile picture must be 2MB or smaller.');
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const safeFileName = `avatar_${Date.now()}.${ext}`;
  const storageRef = ref(storage, `avatars/${uid}/${safeFileName}`);

  await uploadBytes(storageRef, file, { contentType: file.type });
  const downloadURL = await getDownloadURL(storageRef);
  await updateUserProfile(uid, { photoURL: downloadURL });
  return downloadURL;
}

export async function deleteUserFirestoreData(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);

    const interviewsSnap = await getDocs(query(collection(db, 'interviews'), where('userId', '==', uid)));
    interviewsSnap.forEach((d) => batch.delete(d.ref));

    const notifSnap = await getDocs(query(collection(db, 'notifications'), where('userId', '==', uid)));
    notifSnap.forEach((d) => batch.delete(d.ref));

    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

// ============================================================================
// Interview Sessions Operations
// ============================================================================

export async function saveCompletedInterview(params: {
  userId: string;
  role: TargetDomain;
  mode: InterviewMode;
  questionsAndAnswers: QuestionTurn[];
  scorecard: SessionScorecard;
}): Promise<string> {
  const interviewId = generateDocId('int');
  const interviewPath = `interviews/${interviewId}`;

  const sanitizedTurns = params.questionsAndAnswers.slice(0, 5).map((turn, index) => ({
    questionNumber: index + 1,
    question: turn.question.slice(0, 1000),
    competencyTested: (turn.competencyTested || 'Core Competency').slice(0, 120),
    answer: turn.answer.slice(0, 5000),
    evaluation: {
      contentScore: Math.max(1, Math.min(10, Math.round(turn.evaluation.contentScore))),
      starScore: Math.max(1, Math.min(10, Math.round(turn.evaluation.starScore))),
      confidenceScore: Math.max(1, Math.min(10, Math.round(turn.evaluation.confidenceScore))),
      overallScore: Math.max(0, Math.min(100, Math.round(turn.evaluation.overallScore))),
      fillerWords: {
        count: Math.max(0, Math.round(turn.evaluation.fillerWords.count)),
        words: turn.evaluation.fillerWords.words.slice(0, 30).map((w) => w.slice(0, 50)),
      },
      feedback: turn.evaluation.feedback.slice(0, 1500),
      tips: turn.evaluation.tips.slice(0, 5).map((t) => t.slice(0, 400)),
    },
  }));

  const sanitizedScorecard: SessionScorecard = {
    content: Math.max(1, Math.min(10, Number(params.scorecard.content) || 5)),
    starStructure: Math.max(1, Math.min(10, Number(params.scorecard.starStructure) || 5)),
    confidence: Math.max(1, Math.min(10, Number(params.scorecard.confidence) || 5)),
    overallScore: Math.max(0, Math.min(100, Math.round(params.scorecard.overallScore || 50))),
    fillerWords: {
      count: Math.max(0, Math.min(1000, Math.round(params.scorecard.fillerWords?.count || 0))),
      words: (params.scorecard.fillerWords?.words || []).slice(0, 40).map((w) => w.slice(0, 50)),
    },
    feedback: (params.scorecard.feedback || 'Interview session completed.').slice(0, 3800),
    strengths: (params.scorecard.strengths || []).slice(0, 8).map((s) => s.slice(0, 380)),
    weaknesses: (params.scorecard.weaknesses || []).slice(0, 8).map((w) => w.slice(0, 380)),
    actionableTips: (params.scorecard.actionableTips || []).slice(0, 8).map((t) => t.slice(0, 480)),
    practicePlan: (params.scorecard.practicePlan || []).slice(0, 8).map((p) => p.slice(0, 480)),
  };

  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'interviews', interviewId), {
      userId: params.userId,
      role: sanitizeDomain(params.role),
      mode: params.mode === 'voice' ? 'voice' : 'text',
      status: 'completed',
      questionsAndAnswers: sanitizedTurns,
      scorecard: sanitizedScorecard,
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', params.userId), {
      freeSessionsUsed: increment(1),
      updatedAt: serverTimestamp(),
    });

    const notifId = generateDocId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      userId: params.userId,
      title: `${params.role} Mock Completed`,
      message: `You scored ${sanitizedScorecard.overallScore}/100 in your ${params.role} (${params.mode}) session. Review your STAR scorecard and practice plan.`,
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return interviewId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, interviewPath);
  }
}

export function subscribeToUserInterviews(
  uid: string,
  onData: (sessions: InterviewSession[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'interviews';
  const q = query(collection(db, 'interviews'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items: InterviewSession[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<InterviewSession, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled
      }
    }
  );
}

export async function getInterviewById(interviewId: string): Promise<InterviewSession | null> {
  const path = `interviews/${interviewId}`;
  try {
    const snap = await getDoc(doc(db, 'interviews', interviewId));
    if (!snap.exists()) return null;
    return {
      id: snap.id,
      ...(snap.data() as Omit<InterviewSession, 'id'>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteInterviewById(interviewId: string): Promise<void> {
  const path = `interviews/${interviewId}`;
  try {
    await deleteDoc(doc(db, 'interviews', interviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Notifications Operations
// ============================================================================

export function subscribeToNotifications(
  uid: string,
  onData: (items: NotificationItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'notifications';
  const q = query(collection(db, 'notifications'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items: NotificationItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NotificationItem, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled
      }
    }
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(notifications: NotificationItem[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function deleteNotification(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Question Bank & Admin Operations
// ============================================================================

export async function getActiveQuestionsByDomain(domain: TargetDomain): Promise<QuestionBankEntry[]> {
  const path = 'questionBank';
  try {
    const q = query(collection(db, 'questionBank'), where('active', '==', true));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<QuestionBankEntry, 'id'>) }))
      .filter((item) => item.domain === domain);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToAllUsers(
  onData: (users: UserProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as UserProfile));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch {
        // Handled
      }
    }
  );
}

export async function adminUpdateUser(
  targetUid: string,
  updates: { accountStatus?: AccountStatus; role?: UserRole; plan?: SubscriptionPlan; email?: string }
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.accountStatus) payload.accountStatus = updates.accountStatus;
    if (updates.role) payload.role = updates.role;
    if (updates.plan) payload.plan = updates.plan;
    await updateDoc(doc(db, 'users', targetUid), payload);

    // Keep /admins/{uid} synced when toggling role
    if (updates.role === 'admin' && updates.email) {
      await setDoc(doc(db, 'admins', targetUid), {
        uid: targetUid,
        email: updates.email.toLowerCase(),
        grantedAt: serverTimestamp(),
      });
    } else if (updates.role === 'user') {
      try {
        await deleteDoc(doc(db, 'admins', targetUid));
      } catch {
        // Ignore if doc did not exist
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToAllInterviews(
  onData: (sessions: InterviewSession[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'interviews'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InterviewSession, 'id'>) })));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'interviews');
      } catch {
        // Handled
      }
    }
  );
}

export function subscribeToAllQuestions(
  onData: (questions: QuestionBankEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'questionBank'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuestionBankEntry, 'id'>) })));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'questionBank');
      } catch {
        // Handled
      }
    }
  );
}

export async function adminCreateQuestion(params: {
  domain: TargetDomain;
  question: string;
  difficulty: QuestionDifficulty;
  category: string;
  active: boolean;
  createdBy: string;
}): Promise<string> {
  const id = generateDocId('qb');
  const path = `questionBank/${id}`;
  try {
    await setDoc(doc(db, 'questionBank', id), {
      domain: sanitizeDomain(params.domain),
      question: params.question.trim().slice(0, 500),
      difficulty: params.difficulty,
      category: params.category.trim().slice(0, 60) || 'General',
      active: Boolean(params.active),
      createdBy: params.createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpdateQuestion(
  questionId: string,
  updates: {
    domain?: TargetDomain;
    question?: string;
    difficulty?: QuestionDifficulty;
    category?: string;
    active?: boolean;
  }
): Promise<void> {
  const path = `questionBank/${questionId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.domain !== undefined) payload.domain = sanitizeDomain(updates.domain);
    if (updates.question !== undefined) payload.question = updates.question.trim().slice(0, 500);
    if (updates.difficulty !== undefined) payload.difficulty = updates.difficulty;
    if (updates.category !== undefined) payload.category = updates.category.trim().slice(0, 60);
    if (updates.active !== undefined) payload.active = Boolean(updates.active);
    await updateDoc(doc(db, 'questionBank', questionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteQuestion(questionId: string): Promise<void> {
  const path = `questionBank/${questionId}`;
  try {
    await deleteDoc(doc(db, 'questionBank', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterQuestionBank(adminUid: string): Promise<void> {
  const starterQuestions: Array<{
    domain: TargetDomain;
    question: string;
    difficulty: QuestionDifficulty;
    category: string;
  }> = [
    {
      domain: 'Finance',
      question: 'Walk me through how a 10% increase in depreciation flows across the three financial statements, assuming a 25% corporate tax rate.',
      difficulty: 'Core',
      category: 'Financial Accounting',
    },
    {
      domain: 'Marketing',
      question: 'An Indian D2C skincare brand sees strong trial purchases but 18% repeat retention at 90 days. How would you diagnose and fix the retention funnel?',
      difficulty: 'Intermediate',
      category: 'Brand & Retention',
    },
    {
      domain: 'HR',
      question: 'Tell me about a time you navigated resistance while rolling out a new policy or team process. How did you secure buy-in from skeptical stakeholders?',
      difficulty: 'Core',
      category: 'Change Management',
    },
    {
      domain: 'Consulting',
      question: 'A regional hospital chain has experienced a 15% drop in EBITDA margin over two quarters despite flat patient volume. Structure your diagnostic approach.',
      difficulty: 'Advanced',
      category: 'Profitability Case',
    },
    {
      domain: 'Operations',
      question: 'A quick-commerce dark store network is missing its 15-minute delivery SLA during weekend peaks. Which bottlenecks would you measure and optimize first?',
      difficulty: 'Intermediate',
      category: 'Supply Chain & SLA',
    },
  ];

  try {
    const batch = writeBatch(db);
    for (const item of starterQuestions) {
      const id = generateDocId('qb');
      batch.set(doc(db, 'questionBank', id), {
        ...item,
        active: true,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'questionBank');
  }
}
