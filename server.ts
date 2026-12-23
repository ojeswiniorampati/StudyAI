import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

const app = express();
app.use(express.json({ limit: '16mb' }));

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment variables.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function runJsonInteraction<T>(
  systemInstruction: string,
  input: string | Array<Record<string, unknown>>,
  schema: Record<string, unknown>,
  thinkingLevel: 'low' | 'medium' | 'high' = 'low',
): Promise<T> {
  const ai = getAiClient();
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: input as never,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: thinkingLevel },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: schema as never,
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('The AI service returned an empty response.');
      }
      return JSON.parse(raw) as T;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const retryable = msg.includes('429') || msg.includes('503') || msg.includes('timeout') || msg.includes('UNAVAILABLE');
      if (!retryable || attempt === maxAttempts) break;
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function sendApiError(res: Response, err: unknown, fallback = 'AI service request failed.') {
  const message = err instanceof Error ? err.message : fallback;
  const status =
    message.includes('API_KEY') || message.includes('GEMINI_API_KEY')
      ? 500
      : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
        ? 429
        : message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : 502;
  console.error('[StudyAI API Error]', message);
  res.status(status).json({ error: message });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'StudyAI API' });
});

// 1. Process uploaded document or pasted notes -> summary, extracted text, key concepts
const processSchema = z.object({
  title: z.string().max(140).optional().default(''),
  subject: z.string().max(80).optional().default(''),
  rawText: z.string().max(80000).optional().default(''),
  fileBase64: z.string().max(14_000_000).optional().default(''),
  fileMimeType: z.string().max(100).optional().default(''),
  fileName: z.string().max(180).optional().default(''),
});

app.post('/api/study/process', async (req: Request, res: Response) => {
  const parsed = processSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid material payload.', details: parsed.error.flatten() });
    return;
  }

  const { title, subject, rawText, fileBase64, fileMimeType, fileName } = parsed.data;
  if (!rawText.trim() && !fileBase64.trim()) {
    res.status(400).json({ error: 'Please paste study notes or attach a supported file.' });
    return;
  }

  try {
    const promptLines = [
      title ? `Suggested title: ${title}` : 'Suggest a concise, accurate academic title.',
      subject ? `Suggested subject: ${subject}` : 'Identify the academic subject.',
      'Produce:',
      '1. extractedText: Clean, readable study text extracted from the material (up to ~12,000 characters, preserving core definitions, facts, formulas, and structure).',
      '2. summary: A crisp, well-structured Markdown study summary using clear headings (## Overview, ## Core Concepts, ## Key Takeaways, ## Exam Focus Areas), bullet points, and bolded key terms.',
      '3. keyConcepts: 4 to 10 concise concept names (2-5 words each).',
      '4. suggestedWeakTopics: 2 to 5 concepts from this material that students commonly find challenging on exams.',
      rawText ? `\nMaterial content:\n${rawText.slice(0, 45000)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const input: string | Array<Record<string, unknown>> = fileBase64
      ? [
          {
            type: fileMimeType.startsWith('image/') ? 'image' : 'document',
            mime_type: fileMimeType || 'application/pdf',
            data: fileBase64,
          },
          {
            type: 'text',
            text: `${promptLines}\nSource file: ${fileName || 'uploaded document'}`,
          },
        ]
      : promptLines;

    const result = await runJsonInteraction<{
      title: string;
      subject: string;
      extractedText: string;
      summary: string;
      keyConcepts: string[];
      suggestedWeakTopics: string[];
    }>(
      'You are an expert university educator and instructional designer. Extract accurate knowledge strictly grounded in the provided study material. Do not invent facts outside the source.',
      input,
      {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Concise academic title (max 100 chars).' },
          subject: { type: 'string', description: 'Academic subject name (max 60 chars).' },
          extractedText: { type: 'string', description: 'Clean extracted study text preserving essential facts and definitions.' },
          summary: { type: 'string', description: 'Structured Markdown study summary with headings and bullets.' },
          keyConcepts: { type: 'array', items: { type: 'string' }, description: '4 to 10 concise concept labels.' },
          suggestedWeakTopics: { type: 'array', items: { type: 'string' }, description: '2 to 5 challenging concepts students should focus on.' },
        },
        required: ['title', 'subject', 'extractedText', 'summary', 'keyConcepts', 'suggestedWeakTopics'],
      },
      'low',
    );

    res.json({
      title: (title.trim() || result.title || 'Untitled Study Material').slice(0, 140),
      subject: (subject.trim() || result.subject || 'General Studies').slice(0, 80),
      extractedText: (rawText.trim() || result.extractedText || '').slice(0, 15000),
      summary: (result.summary || '').slice(0, 15000),
      keyConcepts: Array.isArray(result.keyConcepts) ? result.keyConcepts.slice(0, 12) : [],
      suggestedWeakTopics: Array.isArray(result.suggestedWeakTopics) ? result.suggestedWeakTopics.slice(0, 5) : [],
    });
  } catch (err) {
    sendApiError(res, err, 'Failed to process study material.');
  }
});

// 2. Generate structured flashcards
const flashcardsSchema = z.object({
  title: z.string().min(1).max(140),
  subject: z.string().min(1).max(80),
  content: z.string().min(10).max(20000),
  count: z.number().int().min(3).max(15).default(8),
  focusTopics: z.array(z.string().max(100)).max(10).optional().default([]),
});

app.post('/api/study/flashcards', async (req: Request, res: Response) => {
  const parsed = flashcardsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid flashcard generation request.' });
    return;
  }

  const { title, subject, content, count, focusTopics } = parsed.data;
  try {
    const prompt = [
      `Create exactly ${count} high-retention active-recall flashcards from the study material below.`,
      `Material: ${title} (${subject})`,
      focusTopics.length > 0 ? `Give priority to these focus/weak topics: ${focusTopics.join(', ')}` : '',
      'Each flashcard front must be a focused question or prompt (no vague labels).',
      'Each back must be a concise, accurate, memorable explanation directly supported by the text.',
      'Assign difficulty ("easy", "medium", or "hard") evenly based on conceptual depth.',
      `\nStudy content:\n${content}`,
    ]
      .filter(Boolean)
      .join('\n');

    const result = await runJsonInteraction<{
      cards: Array<{ topic: string; front: string; back: string; difficulty: 'easy' | 'medium' | 'hard' }>;
    }>(
      'You create rigorous active-recall study flashcards grounded strictly in the provided academic material.',
      prompt,
      {
        type: 'object',
        properties: {
          cards: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                topic: { type: 'string' },
                front: { type: 'string' },
                back: { type: 'string' },
                difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
              },
              required: ['topic', 'front', 'back', 'difficulty'],
            },
          },
        },
        required: ['cards'],
      },
      'low',
    );

    res.json({ cards: (result.cards || []).slice(0, count) });
  } catch (err) {
    sendApiError(res, err, 'Failed to generate flashcards.');
  }
});

// 3. Generate intelligent quiz
const quizSchema = z.object({
  title: z.string().min(1).max(140),
  subject: z.string().min(1).max(80),
  content: z.string().min(10).max(20000),
  format: z.enum(['mcq', 'true_false', 'short_answer', 'mixed']).default('mixed'),
  difficulty: z.enum(['foundation', 'standard', 'challenge']).default('standard'),
  count: z.number().int().min(3).max(12).default(6),
  focusTopics: z.array(z.string().max(100)).max(10).optional().default([]),
});

app.post('/api/study/quiz', async (req: Request, res: Response) => {
  const parsed = quizSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quiz generation request.' });
    return;
  }

  const { title, subject, content, format, difficulty, count, focusTopics } = parsed.data;
  try {
    const formatGuide =
      format === 'mcq'
        ? 'All questions must be type "mcq" with exactly 4 distinct options.'
        : format === 'true_false'
          ? 'All questions must be type "true_false" with options ["True", "False"].'
          : format === 'short_answer'
            ? 'All questions must be type "short_answer" with options [] and a clear rubric explaining required key points.'
            : 'Mix question types: include "mcq" (4 options), "true_false" (["True", "False"]), and "short_answer" (options [], concise rubric).';

    const prompt = [
      `Generate a ${difficulty}-level academic assessment with exactly ${count} questions.`,
      `Material: ${title} (${subject})`,
      formatGuide,
      focusTopics.length > 0 ? `Emphasize these weak/focus topics: ${focusTopics.join(', ')}` : '',
      'For mcq, correctAnswer must match one of the 4 option strings verbatim.',
      'For true_false, correctAnswer must be exactly "True" or "False".',
      'For short_answer, correctAnswer must be a crisp model answer.',
      'Give every question a clear short topic label (2-4 words) so analytics can pinpoint weak topics.',
      `\nStudy content:\n${content}`,
    ]
      .filter(Boolean)
      .join('\n');

    const result = await runJsonInteraction<{
      quizTitle: string;
      questions: Array<{
        type: 'mcq' | 'true_false' | 'short_answer';
        topic: string;
        question: string;
        options: string[];
        correctAnswer: string;
        rubric: string;
        explanation: string;
        points: number;
      }>;
    }>(
      'You are an academic assessment designer. Write fair, unambiguous exam questions grounded strictly in the provided source text.',
      prompt,
      {
        type: 'object',
        properties: {
          quizTitle: { type: 'string' },
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string', enum: ['mcq', 'true_false', 'short_answer'] },
                topic: { type: 'string' },
                question: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctAnswer: { type: 'string' },
                rubric: { type: 'string' },
                explanation: { type: 'string' },
                points: { type: 'integer' },
              },
              required: ['type', 'topic', 'question', 'options', 'correctAnswer', 'rubric', 'explanation', 'points'],
            },
          },
        },
        required: ['quizTitle', 'questions'],
      },
      'medium',
    );

    const normalizedQuestions = (result.questions || []).slice(0, count).map((q, idx) => ({
      id: `q_${idx + 1}`,
      type: q.type,
      topic: String(q.topic || 'General').slice(0, 80),
      question: String(q.question || '').slice(0, 600),
      options:
        q.type === 'true_false'
          ? ['True', 'False']
          : q.type === 'short_answer'
            ? []
            : Array.isArray(q.options)
              ? q.options.slice(0, 4).map((o) => String(o).slice(0, 260))
              : [],
      correctAnswer: String(q.correctAnswer || '').slice(0, 500),
      rubric: String(q.rubric || '').slice(0, 400),
      explanation: String(q.explanation || '').slice(0, 600),
      points: q.type === 'short_answer' ? 2 : 1,
    }));

    res.json({
      quizTitle: String(result.quizTitle || `${title} — Practice Quiz`).slice(0, 140),
      questions: normalizedQuestions,
    });
  } catch (err) {
    sendApiError(res, err, 'Failed to generate quiz.');
  }
});

// 4. Evaluate quiz answers + diagnose weak topics
const evaluateSchema = z.object({
  quizTitle: z.string().min(1).max(140),
  subject: z.string().min(1).max(80),
  questions: z.array(
    z.object({
      id: z.string(),
      type: z.enum(['mcq', 'true_false', 'short_answer']),
      topic: z.string(),
      question: z.string(),
      options: z.array(z.string()).optional().default([]),
      correctAnswer: z.string(),
      rubric: z.string().optional().default(''),
      explanation: z.string().optional().default(''),
      points: z.number().min(1).max(10).default(1),
    }),
  ).min(1).max(15),
  userAnswers: z.record(z.string(), z.string().max(1500)),
});

app.post('/api/study/evaluate', async (req: Request, res: Response) => {
  const parsed = evaluateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quiz submission payload.' });
    return;
  }

  const { quizTitle, subject, questions, userAnswers } = parsed.data;
  try {
    const shortItems = questions
      .filter((q) => q.type === 'short_answer')
      .map((q) => ({
        id: q.id,
        question: q.question,
        modelAnswer: q.correctAnswer,
        rubric: q.rubric,
        maxPoints: q.points,
        studentAnswer: (userAnswers[q.id] || '').trim(),
      }));

    const shortGrades = new Map<string, { earnedPoints: number; isCorrect: boolean; note: string }>();

    if (shortItems.length > 0) {
      const gradingResult = await runJsonInteraction<{
        grades: Array<{ id: string; earnedPoints: number; isCorrect: boolean; note: string }>;
      }>(
        'You are a fair, constructive college TA grading short-answer exam responses strictly against the provided model answer and rubric. Award partial credit when the core idea is present.',
        `Grade these short-answer responses for "${quizTitle}" (${subject}):\n${JSON.stringify(shortItems, null, 2)}`,
        {
          type: 'object',
          properties: {
            grades: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  earnedPoints: { type: 'number' },
                  isCorrect: { type: 'boolean' },
                  note: { type: 'string' },
                },
                required: ['id', 'earnedPoints', 'isCorrect', 'note'],
              },
            },
          },
          required: ['grades'],
        },
        'low',
      );
      for (const g of gradingResult.grades || []) {
        shortGrades.set(g.id, g);
      }
    }

    let totalScore = 0;
    let totalPoints = 0;
    const topicStats = new Map<string, { earned: number; total: number }>();

    const evaluatedAnswers = questions.map((q) => {
      const userAnswer = (userAnswers[q.id] || '').trim();
      const maxPts = q.points || 1;
      totalPoints += maxPts;

      let earned = 0;
      let isCorrect = false;
      let feedback = q.explanation || '';

      if (q.type === 'short_answer') {
        const g = shortGrades.get(q.id);
        if (g && userAnswer.length > 0) {
          earned = Math.max(0, Math.min(maxPts, Math.round(g.earnedPoints * 2) / 2));
          isCorrect = earned >= maxPts * 0.7;
          feedback = g.note || q.explanation || '';
        } else {
          earned = 0;
          isCorrect = false;
          feedback = userAnswer.length === 0 ? 'No answer provided.' : q.explanation || '';
        }
      } else {
        isCorrect = userAnswer.toLowerCase() === q.correctAnswer.trim().toLowerCase();
        earned = isCorrect ? maxPts : 0;
        feedback = q.explanation || (isCorrect ? 'Correct.' : `Correct answer: ${q.correctAnswer}`);
      }

      totalScore += earned;
      const stat = topicStats.get(q.topic) || { earned: 0, total: 0 };
      stat.earned += earned;
      stat.total += maxPts;
      topicStats.set(q.topic, stat);

      return {
        questionId: q.id,
        topic: q.topic,
        question: q.question,
        type: q.type,
        userAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
        earnedPoints: earned,
        maxPoints: maxPts,
        feedback: feedback.slice(0, 400),
      };
    });

    const percentage = totalPoints > 0 ? Math.round((totalScore / totalPoints) * 100) : 0;
    const weakTopics: string[] = [];
    const strongTopics: string[] = [];

    for (const [topic, stat] of topicStats.entries()) {
      const ratio = stat.total > 0 ? stat.earned / stat.total : 0;
      if (ratio < 0.7) {
        weakTopics.push(topic);
      } else {
        strongTopics.push(topic);
      }
    }

    // Generate concise holistic coaching feedback
    let overallFeedback = '';
    try {
      const fb = await runJsonInteraction<{ feedback: string }>(
        'You write concise, encouraging, specific academic study feedback (2-4 sentences). No emojis, no fluff.',
        `Student completed "${quizTitle}" (${subject}) with ${totalScore}/${totalPoints} (${percentage}%). Weak topics: ${weakTopics.join(', ') || 'None'}. Strong topics: ${strongTopics.join(', ') || 'None'}. Provide actionable next-step guidance.`,
        {
          type: 'object',
          properties: {
            feedback: { type: 'string' },
          },
          required: ['feedback'],
        },
        'low',
      );
      overallFeedback = fb.feedback;
    } catch {
      overallFeedback =
        weakTopics.length > 0
          ? `You scored ${percentage}%. Prioritize revisiting ${weakTopics.slice(0, 3).join(', ')} using flashcards before your next timed quiz.`
          : `Strong performance at ${percentage}%. Schedule a brief spaced-repetition check later this week to keep these topics sharp.`;
    }

    res.json({
      score: Math.round(totalScore * 2) / 2,
      totalPoints,
      percentage,
      weakTopics: weakTopics.slice(0, 10),
      strongTopics: strongTopics.slice(0, 10),
      answers: evaluatedAnswers,
      feedback: overallFeedback.slice(0, 1500),
    });
  } catch (err) {
    sendApiError(res, err, 'Failed to evaluate quiz attempt.');
  }
});

// 5. Generate adaptive study schedule
const scheduleSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.number().int().min(3).max(14).default(7),
  dailyMinutes: z.number().int().min(15).max(360).default(90),
  materials: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      subject: z.string(),
      weakTopics: z.array(z.string()).default([]),
      keyConcepts: z.array(z.string()).default([]),
    }),
  ).max(30),
  weakTopics: z.array(z.string()).max(20).default([]),
  exams: z.array(
    z.object({
      title: z.string(),
      subject: z.string(),
      examDate: z.string(),
      targetScore: z.number().optional(),
    }),
  ).max(15).default([]),
});

app.post('/api/study/schedule', async (req: Request, res: Response) => {
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid schedule generation request.' });
    return;
  }

  const { startDate, days, dailyMinutes, materials, weakTopics, exams } = parsed.data;
  if (materials.length === 0 && exams.length === 0) {
    res.status(400).json({ error: 'Add at least one study material or upcoming exam before generating a schedule.' });
    return;
  }

  try {
    const prompt = [
      `Design a realistic, adaptive ${days}-day study schedule starting on ${startDate}.`,
      `Daily budget: approximately ${dailyMinutes} minutes per day.`,
      `Prioritize weak topics early using active recall (flashcards), targeted review, and practice quizzes, then taper into mixed review closer to exam dates.`,
      `Upcoming exams:\n${JSON.stringify(exams, null, 2)}`,
      `Flagged weak topics across quizzes: ${weakTopics.join(', ') || 'None yet'}`,
      `Available study materials:\n${JSON.stringify(materials, null, 2)}`,
      `Generate 8 to 14 concrete study tasks distributed cleanly across ${days} days from ${startDate}. Each scheduledDate must be YYYY-MM-DD within that window. Include the exact materialId from the list above when relevant (or empty string "").`,
    ].join('\n\n');

    const result = await runJsonInteraction<{
      tasks: Array<{
        title: string;
        subject: string;
        topic: string;
        scheduledDate: string;
        durationMinutes: number;
        priority: 'high' | 'medium' | 'low';
        taskType: 'review' | 'flashcards' | 'quiz' | 'reading';
        reason: string;
        examDate: string;
        materialId: string;
      }>;
    }>(
      'You are an academic study strategist specializing in spaced repetition, interleaving, and exam readiness. Keep task descriptions actionable and realistic.',
      prompt,
      {
        type: 'object',
        properties: {
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                subject: { type: 'string' },
                topic: { type: 'string' },
                scheduledDate: { type: 'string' },
                durationMinutes: { type: 'integer' },
                priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                taskType: { type: 'string', enum: ['review', 'flashcards', 'quiz', 'reading'] },
                reason: { type: 'string' },
                examDate: { type: 'string' },
                materialId: { type: 'string' },
              },
              required: ['title', 'subject', 'topic', 'scheduledDate', 'durationMinutes', 'priority', 'taskType', 'reason', 'examDate', 'materialId'],
            },
          },
        },
        required: ['tasks'],
      },
      'low',
    );

    res.json({ tasks: (result.tasks || []).slice(0, 14) });
  } catch (err) {
    sendApiError(res, err, 'Failed to generate adaptive study schedule.');
  }
});

// Mount Vite in dev or serve built assets in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyAI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudyAI server:', err);
  process.exit(1);
});
