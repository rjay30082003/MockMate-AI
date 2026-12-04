import { Timestamp } from 'firebase/firestore';

export type TargetDomain = 'Finance' | 'Marketing' | 'HR' | 'Consulting' | 'Operations';
export const TARGET_DOMAINS: TargetDomain[] = ['Finance', 'Marketing', 'HR', 'Consulting', 'Operations'];

export type InterviewMode = 'text' | 'voice';
export type UserRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'deactivated';
export type SubscriptionPlan = 'free' | 'pro';
export type QuestionDifficulty = 'Core' | 'Intermediate' | 'Advanced';

export const FREE_SESSION_LIMIT = 2;

export interface UserPreferences {
  theme: 'light' | 'dark';
  emailNotifications: boolean;
  practiceReminders: boolean;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  photoURL: string;
  role: UserRole;
  accountStatus: AccountStatus;
  plan: SubscriptionPlan;
  freeSessionsUsed: number;
  targetDomain: TargetDomain;
  preferences: UserPreferences;
  createdAt: Timestamp | null;
  lastLoginAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface FillerWordSummary {
  count: number;
  words: string[];
}

export interface AnswerEvaluation {
  contentScore: number;
  starScore: number;
  confidenceScore: number;
  fillerWords: FillerWordSummary;
  overallScore: number;
  feedback: string;
  tips: string[];
}

export interface QuestionTurn {
  questionNumber: number;
  question: string;
  competencyTested: string;
  answer: string;
  evaluation: AnswerEvaluation;
}

export interface SessionScorecard {
  content: number;
  starStructure: number;
  confidence: number;
  fillerWords: FillerWordSummary;
  overallScore: number;
  feedback: string;
  strengths: string[];
  weaknesses: string[];
  actionableTips: string[];
  practicePlan: string[];
}

export interface InterviewSession {
  id: string;
  userId: string;
  role: TargetDomain;
  mode: InterviewMode;
  status: 'completed';
  questionsAndAnswers: QuestionTurn[];
  scorecard: SessionScorecard;
  createdAt: Timestamp | null;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: Timestamp | null;
}

export interface QuestionBankEntry {
  id: string;
  domain: TargetDomain;
  question: string;
  difficulty: QuestionDifficulty;
  category: string;
  active: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SystemHealth {
  status: string;
  geminiConfigured: boolean;
  firebaseConfigured: boolean;
}
