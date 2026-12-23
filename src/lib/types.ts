import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'overview'
  | 'materials'
  | 'flashcards'
  | 'quizzes'
  | 'schedule'
  | 'analytics'
  | 'architecture';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  examGoal: string;
  dailyMinutes: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudyMaterial {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  sourceType: 'text' | 'file' | 'pdf';
  fileName: string;
  contentPreview: string;
  summary: string;
  keyConcepts: string[];
  weakTopics: string[];
  flashcardCount: number;
  quizCount: number;
  wordCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Flashcard {
  id: string;
  ownerId: string;
  materialId: string;
  subject: string;
  topic: string;
  front: string;
  back: string;
  difficulty: 'easy' | 'medium' | 'hard';
  mastery: 'new' | 'learning' | 'mastered';
  reviewCount: number;
  lastReviewedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'true_false' | 'short_answer';
  topic: string;
  question: string;
  options: string[];
  correctAnswer: string;
  rubric: string;
  explanation: string;
  points: number;
}

export interface Quiz {
  id: string;
  ownerId: string;
  materialId: string;
  title: string;
  subject: string;
  format: 'mcq' | 'true_false' | 'short_answer' | 'mixed';
  difficulty: 'foundation' | 'standard' | 'challenge';
  questions: QuizQuestion[];
  questionCount: number;
  createdAt?: Timestamp;
}

export interface EvaluatedAnswer {
  questionId: string;
  topic: string;
  question: string;
  type: 'mcq' | 'true_false' | 'short_answer';
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  feedback: string;
}

export interface QuizAttempt {
  id: string;
  ownerId: string;
  quizId: string;
  materialId: string;
  quizTitle: string;
  subject: string;
  score: number;
  totalPoints: number;
  percentage: number;
  weakTopics: string[];
  strongTopics: string[];
  answers: EvaluatedAnswer[];
  feedback: string;
  completedAt?: Timestamp;
}

export interface StudyTask {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  topic: string;
  scheduledDate: string;
  durationMinutes: number;
  priority: 'high' | 'medium' | 'low';
  taskType: 'review' | 'flashcards' | 'quiz' | 'reading';
  reason: string;
  completed: boolean;
  examDate: string;
  materialId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Exam {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  examDate: string;
  targetScore: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
