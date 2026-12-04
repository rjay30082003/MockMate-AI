import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_DOMAINS = ['Finance', 'Marketing', 'HR', 'Consulting', 'Operations'] as const;
type Domain = (typeof ALLOWED_DOMAINS)[number];

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseApiKey(): string | undefined {
  if (process.env.VITE_FIREBASE_API_KEY) {
    return process.env.VITE_FIREBASE_API_KEY;
  }
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseConfigFile;
      return parsed.apiKey;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10 && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface AuthenticatedRequest extends Request {
  authUid?: string;
  authEmail?: string;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  const firebaseApiKey = loadFirebaseApiKey();
  if (!firebaseApiKey) {
    res.status(503).json({
      error: 'Firebase project configuration is missing on the server.',
      code: 'FIREBASE_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }

    const payload = (await verifyRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId || user.disabled) {
      res.status(401).json({ error: 'Account could not be verified or is disabled.' });
      return;
    }
    if (!user.emailVerified) {
      res.status(403).json({ error: 'Please verify your email address before starting an interview.' });
      return;
    }

    req.authUid = user.localId;
    req.authEmail = user.email;
    next();
  } catch {
    res.status(503).json({ error: 'Unable to verify authentication right now. Please try again.' });
  }
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable = msg.includes('503') || msg.includes('500') || msg.includes('UNAVAILABLE') || msg.includes('fetch failed');
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function handleGeminiError(err: unknown, res: Response): void {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'GEMINI_NOT_CONFIGURED') {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      code: 'GEMINI_NOT_CONFIGURED',
    });
    return;
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('400')) {
    res.status(502).json({
      error: 'AI coaching service rejected the API key. Please check GEMINI_API_KEY in Settings > Secrets.',
      code: 'GEMINI_KEY_ERROR',
    });
    return;
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    res.status(429).json({
      error: 'AI coaching rate limit reached. Please wait a few seconds and try again.',
      code: 'GEMINI_RATE_LIMIT',
    });
    return;
  }
  console.error('Gemini API error:', raw);
  res.status(502).json({
    error: 'The AI interviewer could not respond right now. Please retry submitting your response.',
    code: 'GEMINI_UPSTREAM_ERROR',
  });
}

function isValidDomain(value: unknown): value is Domain {
  return typeof value === 'string' && (ALLOWED_DOMAINS as readonly string[]).includes(value);
}

function sanitizeShortString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      geminiConfigured: isGeminiConfigured(),
      firebaseConfigured: Boolean(loadFirebaseApiKey()),
    });
  });

  // 1. Start a 5-question MBA placement interview session
  app.post('/api/interview/start', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { domain, mode, candidateName, customBankQuestions } = req.body ?? {};
      if (!isValidDomain(domain)) {
        res.status(400).json({ error: 'Please select a valid target role (Finance, Marketing, HR, Consulting, or Operations).' });
        return;
      }
      if (mode !== 'text' && mode !== 'voice') {
        res.status(400).json({ error: 'Interview mode must be either text or voice.' });
        return;
      }

      const safeName = sanitizeShortString(candidateName, 80) || 'Candidate';
      const safeBank: string[] = Array.isArray(customBankQuestions)
        ? customBankQuestions
            .filter((q): q is string => typeof q === 'string' && q.trim().length >= 10)
            .slice(0, 6)
            .map((q) => q.trim().slice(0, 400))
        : [];

      const ai = getGeminiClient();
      const bankNote =
        safeBank.length > 0
          ? `\nOptional campus placement question bank inspirations for ${domain}:\n- ${safeBank.join('\n- ')}\nYou may adapt one of these for Question 1 or craft a fresh equivalent.`
          : '';

      const prompt = `You are a senior recruiter interviewing an MBA/PGDM candidate named ${safeName} for a campus placement role in ${domain}.
This is Question 1 of a 5-question placement interview conducted in ${mode} mode.
Craft a realistic, crisp opening interview question specifically tailored to ${domain} campus placements in India/global top B-schools (combining behavioral STAR potential or practical domain judgment). Keep the question direct, 1 to 3 sentences.${bankNote}`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a seasoned MBA campus placement interviewer. Be realistic, structured, and crisp. Return strictly valid JSON matching the requested schema.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                greeting: {
                  type: Type.STRING,
                  description: 'A brief 1-sentence professional opening greeting welcoming the candidate.',
                },
                question: {
                  type: Type.STRING,
                  description: 'Question 1 for the interview.',
                },
                competencyTested: {
                  type: Type.STRING,
                  description: 'Short label of the MBA competency being evaluated (e.g., Valuation Fundamentals, Consumer Insight, Stakeholder Alignment).',
                },
              },
              required: ['greeting', 'question', 'competencyTested'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        greeting: string;
        question: string;
        competencyTested: string;
      };

      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 2. Evaluate an individual answer + generate instant scorecard + contextual follow-up
  app.post('/api/interview/evaluate-answer', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { domain, mode, questionNumber, totalQuestions, question, answer, previousTurns, customBankQuestions } =
        req.body ?? {};

      if (!isValidDomain(domain)) {
        res.status(400).json({ error: 'Invalid target domain.' });
        return;
      }
      if (mode !== 'text' && mode !== 'voice') {
        res.status(400).json({ error: 'Invalid interview mode.' });
        return;
      }
      const qNum = Number(questionNumber);
      const totalQ = Number(totalQuestions) || 5;
      if (!Number.isInteger(qNum) || qNum < 1 || qNum > 5) {
        res.status(400).json({ error: 'Invalid question number.' });
        return;
      }

      const safeQuestion = sanitizeShortString(question, 1000);
      const safeAnswer = sanitizeShortString(answer, 5000);
      if (!safeQuestion || safeAnswer.length < 5) {
        res.status(400).json({ error: 'Please provide a fuller answer (at least a few words) before submitting.' });
        return;
      }

      const safeHistory = Array.isArray(previousTurns)
        ? previousTurns.slice(0, 4).map((t: { question?: unknown; answer?: unknown }, idx: number) => ({
            q: sanitizeShortString(t?.question, 400),
            a: sanitizeShortString(t?.answer, 800),
            num: idx + 1,
          }))
        : [];

      const safeBank: string[] = Array.isArray(customBankQuestions)
        ? customBankQuestions
            .filter((q): q is string => typeof q === 'string' && q.trim().length >= 10)
            .slice(0, 5)
            .map((q) => q.trim().slice(0, 400))
        : [];

      const historyText =
        safeHistory.length > 0
          ? `\nPrevious questions & answers in this session:\n${safeHistory
              .map((h) => `Q${h.num}: ${h.q}\nA${h.num}: ${h.a}`)
              .join('\n\n')}`
          : '';

      const bankText =
        safeBank.length > 0 && qNum < totalQ
          ? `\nOptional domain question bank prompts to draw from if appropriate:\n- ${safeBank.join('\n- ')}`
          : '';

      const isFinalQuestion = qNum >= totalQ;

      const prompt = `Evaluate this MBA/PGDM campus placement interview response for a ${domain} role (${mode} mode).
Question ${qNum} of ${totalQ}: "${safeQuestion}"
Candidate's Answer: "${safeAnswer}"${historyText}${bankText}

Scoring rubric:
1. contentScore (integer 1-10): Domain depth, business acumen, quantitative/analytical precision, relevance to ${domain}.
2. starScore (integer 1-10): Clarity of structure, Situation-Task-Action-Result adherence (or MECE/logical framework for case questions).
3. confidenceScore (integer 1-10): Executive presence, decisiveness, clarity of communication, ownership of results.
4. fillerWords: Count and exact list of detected verbal/written filler words or hedging phrases (e.g., "um", "uh", "like", "basically", "actually", "you know", "sort of", "kind of", "literally", "I guess"). If none exist, return count 0 and empty array.
5. overallScore (integer 0-100): Overall Personal Improvement Score for this answer.
6. feedback: Concise, constructive coaching critique (2-3 sentences) referencing specifics from what the candidate actually said.
7. tips: 2-3 specific, actionable improvements the candidate can immediately apply.
${
  isFinalQuestion
    ? '8. This was the final question (5 of 5). Set nextQuestion to "" and nextCompetency to "".'
    : `8. Generate Question ${qNum + 1} of ${totalQ}: Make it a sharp contextual follow-up probing an assumption/gap in their answer OR a progressive ${domain} scenario/case question that avoids repeating prior topics.`
}`;

      const ai = getGeminiClient();
      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are an exacting yet constructive MBA placement coach and hiring panelist. Grade honestly without inflating scores for short or vague answers. Always return valid JSON.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                contentScore: { type: Type.INTEGER },
                starScore: { type: Type.INTEGER },
                confidenceScore: { type: Type.INTEGER },
                fillerWords: {
                  type: Type.OBJECT,
                  properties: {
                    count: { type: Type.INTEGER },
                    words: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['count', 'words'],
                },
                overallScore: { type: Type.INTEGER },
                feedback: { type: Type.STRING },
                tips: { type: Type.ARRAY, items: { type: Type.STRING } },
                nextQuestion: { type: Type.STRING },
                nextCompetency: { type: Type.STRING },
              },
              required: [
                'contentScore',
                'starScore',
                'confidenceScore',
                'fillerWords',
                'overallScore',
                'feedback',
                'tips',
                'nextQuestion',
                'nextCompetency',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        contentScore: number;
        starScore: number;
        confidenceScore: number;
        fillerWords: { count: number; words: string[] };
        overallScore: number;
        feedback: string;
        tips: string[];
        nextQuestion: string;
        nextCompetency: string;
      };

      // Clamp bounds defensively
      parsed.contentScore = Math.max(1, Math.min(10, Math.round(parsed.contentScore || 5)));
      parsed.starScore = Math.max(1, Math.min(10, Math.round(parsed.starScore || 5)));
      parsed.confidenceScore = Math.max(1, Math.min(10, Math.round(parsed.confidenceScore || 5)));
      parsed.overallScore = Math.max(0, Math.min(100, Math.round(parsed.overallScore || 50)));
      parsed.fillerWords = {
        count: Math.max(0, Math.round(parsed.fillerWords?.count || 0)),
        words: Array.isArray(parsed.fillerWords?.words)
          ? parsed.fillerWords.words.slice(0, 25).map((w) => String(w).slice(0, 40))
          : [],
      };
      parsed.tips = Array.isArray(parsed.tips) ? parsed.tips.slice(0, 4).map((t) => String(t).slice(0, 350)) : [];

      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 3. Finalize session scorecard & personalized next-session practice plan
  app.post('/api/interview/finalize', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { domain, mode, turns } = req.body ?? {};
      if (!isValidDomain(domain)) {
        res.status(400).json({ error: 'Invalid target domain.' });
        return;
      }
      if (mode !== 'text' && mode !== 'voice') {
        res.status(400).json({ error: 'Invalid interview mode.' });
        return;
      }
      if (!Array.isArray(turns) || turns.length === 0 || turns.length > 5) {
        res.status(400).json({ error: 'Interview transcript must contain between 1 and 5 answered questions.' });
        return;
      }

      const transcriptSummary = turns
        .map(
          (
            t: {
              question?: unknown;
              answer?: unknown;
              evaluation?: {
                contentScore?: number;
                starScore?: number;
                confidenceScore?: number;
                overallScore?: number;
                fillerWords?: { count?: number; words?: string[] };
              };
            },
            idx: number
          ) => {
            const q = sanitizeShortString(t.question, 500);
            const a = sanitizeShortString(t.answer, 1200);
            const ev = t.evaluation;
            return `Q${idx + 1}: ${q}\nA${idx + 1}: ${a}\nScores -> Content: ${ev?.contentScore ?? '-'}/10, STAR: ${ev?.starScore ?? '-'}/10, Confidence: ${ev?.confidenceScore ?? '-'}/10, Fillers: ${ev?.fillerWords?.count ?? 0} (${(ev?.fillerWords?.words ?? []).join(', ')})`;
          }
        )
        .join('\n\n');

      const prompt = `Synthesize a final MBA/PGDM campus placement interview scorecard for this ${domain} mock interview (${mode} mode).

Full Interview Transcript & Per-Question Scores:
${transcriptSummary}

Produce:
- content (number 1-10, 1 decimal max)
- starStructure (number 1-10, 1 decimal max)
- confidence (number 1-10, 1 decimal max)
- fillerWords: total count across all answers and deduplicated list of filler words detected
- overallScore (integer 0-100): Overall Personal Improvement Score
- feedback: Executive summary (3-4 sentences) evaluating readiness for Day-0/Day-1 MBA campus placements
- strengths: 3 concrete strengths demonstrated in the transcript
- weaknesses: 3 concrete areas needing improvement
- actionableTips: 3-4 crisp, specific tactics to improve answers
- practicePlan: 3 concrete, sequential drills the student should complete before their next MockMate AI session`;

      const ai = getGeminiClient();
      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a lead MBA career services director delivering an authoritative, practical placement readiness debrief. Return strictly valid JSON.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                content: { type: Type.NUMBER },
                starStructure: { type: Type.NUMBER },
                confidence: { type: Type.NUMBER },
                fillerWords: {
                  type: Type.OBJECT,
                  properties: {
                    count: { type: Type.INTEGER },
                    words: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['count', 'words'],
                },
                overallScore: { type: Type.INTEGER },
                feedback: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                actionableTips: { type: Type.ARRAY, items: { type: Type.STRING } },
                practicePlan: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'content',
                'starStructure',
                'confidence',
                'fillerWords',
                'overallScore',
                'feedback',
                'strengths',
                'weaknesses',
                'actionableTips',
                'practicePlan',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        content: number;
        starStructure: number;
        confidence: number;
        fillerWords: { count: number; words: string[] };
        overallScore: number;
        feedback: string;
        strengths: string[];
        weaknesses: string[];
        actionableTips: string[];
        practicePlan: string[];
      };

      const clamp10 = (n: number) => Math.round(Math.max(1, Math.min(10, Number(n) || 5)) * 10) / 10;
      const sanitized = {
        content: clamp10(parsed.content),
        starStructure: clamp10(parsed.starStructure),
        confidence: clamp10(parsed.confidence),
        fillerWords: {
          count: Math.max(0, Math.min(1000, Math.round(parsed.fillerWords?.count || 0))),
          words: Array.isArray(parsed.fillerWords?.words)
            ? parsed.fillerWords.words.slice(0, 40).map((w) => String(w).slice(0, 50))
            : [],
        },
        overallScore: Math.max(0, Math.min(100, Math.round(parsed.overallScore || 50))),
        feedback: sanitizeShortString(parsed.feedback, 3800) || 'Session completed.',
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 8).map((s) => String(s).slice(0, 380)) : [],
        weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.slice(0, 8).map((s) => String(s).slice(0, 380)) : [],
        actionableTips: Array.isArray(parsed.actionableTips)
          ? parsed.actionableTips.slice(0, 8).map((s) => String(s).slice(0, 480))
          : [],
        practicePlan: Array.isArray(parsed.practicePlan)
          ? parsed.practicePlan.slice(0, 8).map((s) => String(s).slice(0, 480))
          : [],
      };

      res.json(sanitized);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MockMate AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
