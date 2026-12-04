import { auth } from './firebase';
import {
  TargetDomain,
  InterviewMode,
  AnswerEvaluation,
  QuestionTurn,
  SessionScorecard,
  SystemHealth,
} from '../types';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Please sign in to access the AI Interview Studio.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function fetchSystemHealth(): Promise<SystemHealth> {
  const res = await fetch('/api/health');
  return parseJsonResponse<SystemHealth>(res);
}

export interface StartInterviewResponse {
  greeting: string;
  question: string;
  competencyTested: string;
}

export async function startInterviewApi(params: {
  domain: TargetDomain;
  mode: InterviewMode;
  candidateName: string;
  customBankQuestions?: string[];
}): Promise<StartInterviewResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/interview/start', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return parseJsonResponse<StartInterviewResponse>(res);
}

export interface EvaluateAnswerResponse extends AnswerEvaluation {
  nextQuestion: string;
  nextCompetency: string;
}

export async function evaluateAnswerApi(params: {
  domain: TargetDomain;
  mode: InterviewMode;
  questionNumber: number;
  totalQuestions: number;
  question: string;
  answer: string;
  previousTurns: Array<{ question: string; answer: string }>;
  customBankQuestions?: string[];
}): Promise<EvaluateAnswerResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/interview/evaluate-answer', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return parseJsonResponse<EvaluateAnswerResponse>(res);
}

export async function finalizeInterviewApi(params: {
  domain: TargetDomain;
  mode: InterviewMode;
  turns: QuestionTurn[];
}): Promise<SessionScorecard> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/interview/finalize', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return parseJsonResponse<SessionScorecard>(res);
}
