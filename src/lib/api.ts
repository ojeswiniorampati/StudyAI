import type { EvaluatedAnswer, QuizQuestion } from './types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}.`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export interface ProcessMaterialResponse {
  title: string;
  subject: string;
  extractedText: string;
  summary: string;
  keyConcepts: string[];
  suggestedWeakTopics: string[];
}

export function processStudyMaterial(input: {
  title?: string;
  subject?: string;
  rawText?: string;
  fileBase64?: string;
  fileMimeType?: string;
  fileName?: string;
}): Promise<ProcessMaterialResponse> {
  return postJson('/api/study/process', input);
}

export interface GeneratedFlashcardItem {
  topic: string;
  front: string;
  back: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export function generateFlashcards(input: {
  title: string;
  subject: string;
  content: string;
  count: number;
  focusTopics?: string[];
}): Promise<{ cards: GeneratedFlashcardItem[] }> {
  return postJson('/api/study/flashcards', input);
}

export function generateQuiz(input: {
  title: string;
  subject: string;
  content: string;
  format: 'mcq' | 'true_false' | 'short_answer' | 'mixed';
  difficulty: 'foundation' | 'standard' | 'challenge';
  count: number;
  focusTopics?: string[];
}): Promise<{ quizTitle: string; questions: QuizQuestion[] }> {
  return postJson('/api/study/quiz', input);
}

export interface EvaluateQuizResponse {
  score: number;
  totalPoints: number;
  percentage: number;
  weakTopics: string[];
  strongTopics: string[];
  answers: EvaluatedAnswer[];
  feedback: string;
}

export function evaluateQuiz(input: {
  quizTitle: string;
  subject: string;
  questions: QuizQuestion[];
  userAnswers: Record<string, string>;
}): Promise<EvaluateQuizResponse> {
  return postJson('/api/study/evaluate', input);
}

export interface GeneratedTaskItem {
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
}

export function generateStudySchedule(input: {
  startDate: string;
  days: number;
  dailyMinutes: number;
  materials: Array<{
    id: string;
    title: string;
    subject: string;
    weakTopics: string[];
    keyConcepts: string[];
  }>;
  weakTopics: string[];
  exams: Array<{
    title: string;
    subject: string;
    examDate: string;
    targetScore?: number;
  }>;
}): Promise<{ tasks: GeneratedTaskItem[] }> {
  return postJson('/api/study/schedule', input);
}
