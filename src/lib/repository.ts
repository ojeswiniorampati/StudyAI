import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  EvaluatedAnswer,
  Exam,
  Flashcard,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  StudyMaterial,
  StudyTask,
  UserProfile,
} from './types';
import {
  clampInt,
  clampString,
  clampStringList,
  ensureOptionalDate,
  ensureOptionalId,
  ensureValidDate,
  LIMITS,
  wordCountOf,
} from './validation';

function sortByTimestampDesc<T extends { createdAt?: { toMillis?: () => number }; completedAt?: { toMillis?: () => number } }>(
  items: T[],
  key: 'createdAt' | 'completedAt' = 'createdAt',
): T[] {
  return [...items].sort((a, b) => {
    const am = a[key]?.toMillis?.() ?? 0;
    const bm = b[key]?.toMillis?.() ?? 0;
    return bm - am;
  });
}

// --- User Profile ---
export async function getOrCreateProfile(uid: string, fallbackName: string): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const payload = {
      ownerId: uid,
      displayName: clampString(fallbackName || 'Student', LIMITS.DISPLAY_NAME_MAX) || 'Student',
      examGoal: 'Prepare thoroughly for upcoming exams',
      dailyMinutes: 90,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ownerId: uid,
      displayName: payload.displayName,
      examGoal: payload.examGoal,
      dailyMinutes: payload.dailyMinutes,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateProfilePreferences(
  uid: string,
  updates: { displayName: string; examGoal: string; dailyMinutes: number },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampString(updates.displayName || 'Student', LIMITS.DISPLAY_NAME_MAX) || 'Student',
      examGoal: clampString(updates.examGoal || '', LIMITS.EXAM_GOAL_MAX),
      dailyMinutes: clampInt(updates.dailyMinutes, 10, 480),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Materials ---
export async function fetchMaterials(uid: string): Promise<StudyMaterial[]> {
  const path = `users/${uid}/materials`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyMaterial, 'id'>) }));
    return sortByTimestampDesc(items, 'createdAt');
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMaterial(
  uid: string,
  input: {
    title: string;
    subject: string;
    sourceType: 'text' | 'file' | 'pdf';
    fileName: string;
    contentPreview: string;
    summary: string;
    keyConcepts: string[];
    weakTopics: string[];
  },
): Promise<string> {
  const path = `users/${uid}/materials`;
  const preview = clampString(input.contentPreview || input.summary || 'Study notes', LIMITS.CONTENT_PREVIEW_MAX) || 'Study notes';
  const summary = clampString(input.summary || preview, LIMITS.SUMMARY_MAX) || preview;
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      title: clampString(input.title || 'Untitled Material', LIMITS.TITLE_MAX) || 'Untitled Material',
      subject: clampString(input.subject || 'General Studies', LIMITS.SUBJECT_MAX) || 'General Studies',
      sourceType: input.sourceType,
      fileName: clampString(input.fileName || '', LIMITS.FILE_NAME_MAX),
      contentPreview: preview,
      summary,
      keyConcepts: clampStringList(input.keyConcepts, LIMITS.KEY_CONCEPTS_MAX, LIMITS.CONCEPT_ITEM_MAX),
      weakTopics: clampStringList(input.weakTopics, LIMITS.WEAK_TOPICS_MAX, LIMITS.CONCEPT_ITEM_MAX),
      flashcardCount: 0,
      quizCount: 0,
      wordCount: wordCountOf(preview),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMaterialContent(
  uid: string,
  materialId: string,
  updates: {
    title: string;
    subject: string;
    summary: string;
    keyConcepts: string[];
    weakTopics: string[];
  },
): Promise<void> {
  const path = `users/${uid}/materials/${materialId}`;
  try {
    await updateDoc(doc(db, path), {
      title: clampString(updates.title || 'Untitled Material', LIMITS.TITLE_MAX) || 'Untitled Material',
      subject: clampString(updates.subject || 'General Studies', LIMITS.SUBJECT_MAX) || 'General Studies',
      summary: clampString(updates.summary || 'No summary', LIMITS.SUMMARY_MAX) || 'No summary',
      keyConcepts: clampStringList(updates.keyConcepts, LIMITS.KEY_CONCEPTS_MAX, LIMITS.CONCEPT_ITEM_MAX),
      weakTopics: clampStringList(updates.weakTopics, LIMITS.WEAK_TOPICS_MAX, LIMITS.CONCEPT_ITEM_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateMaterialCounts(
  uid: string,
  materialId: string,
  updates: { flashcardCount: number; quizCount: number; weakTopics: string[] },
): Promise<void> {
  const path = `users/${uid}/materials/${materialId}`;
  try {
    await updateDoc(doc(db, path), {
      flashcardCount: clampInt(updates.flashcardCount, 0, 500),
      quizCount: clampInt(updates.quizCount, 0, 200),
      weakTopics: clampStringList(updates.weakTopics, LIMITS.WEAK_TOPICS_MAX, LIMITS.CONCEPT_ITEM_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMaterialWithChildren(
  uid: string,
  materialId: string,
  linkedFlashcardIds: string[],
  linkedQuizIds: string[],
): Promise<void> {
  const path = `users/${uid}/materials/${materialId}`;
  try {
    const batch = writeBatch(db);
    for (const id of linkedFlashcardIds.slice(0, 150)) {
      batch.delete(doc(db, `users/${uid}/flashcards/${id}`));
    }
    for (const id of linkedQuizIds.slice(0, 150)) {
      batch.delete(doc(db, `users/${uid}/quizzes/${id}`));
    }
    batch.delete(doc(db, path));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Flashcards ---
export async function fetchFlashcards(uid: string): Promise<Flashcard[]> {
  const path = `users/${uid}/flashcards`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Flashcard, 'id'>) }));
    return sortByTimestampDesc(items, 'createdAt');
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createFlashcardsBatch(
  uid: string,
  materialId: string,
  subject: string,
  cards: Array<{ topic: string; front: string; back: string; difficulty: 'easy' | 'medium' | 'hard' }>,
): Promise<void> {
  const path = `users/${uid}/flashcards`;
  try {
    const batch = writeBatch(db);
    const safeSubject = clampString(subject || 'General Studies', LIMITS.SUBJECT_MAX) || 'General Studies';
    for (const card of cards.slice(0, 20)) {
      const ref = doc(collection(db, path));
      batch.set(ref, {
        ownerId: uid,
        materialId,
        subject: safeSubject,
        topic: clampString(card.topic || 'Core Concept', LIMITS.TOPIC_MAX) || 'Core Concept',
        front: clampString(card.front || 'Question', LIMITS.FLASHCARD_FRONT_MAX) || 'Question',
        back: clampString(card.back || 'Answer', LIMITS.FLASHCARD_BACK_MAX) || 'Answer',
        difficulty: card.difficulty,
        mastery: 'new',
        reviewCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function rateFlashcardMastery(
  uid: string,
  cardId: string,
  mastery: 'new' | 'learning' | 'mastered',
  nextReviewCount: number,
): Promise<void> {
  const path = `users/${uid}/flashcards/${cardId}`;
  try {
    await updateDoc(doc(db, path), {
      mastery,
      reviewCount: clampInt(nextReviewCount, 0, 10000),
      lastReviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFlashcard(uid: string, cardId: string): Promise<void> {
  const path = `users/${uid}/flashcards/${cardId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Quizzes ---
export async function fetchQuizzes(uid: string): Promise<Quiz[]> {
  const path = `users/${uid}/quizzes`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quiz, 'id'>) }));
    return sortByTimestampDesc(items, 'createdAt');
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createQuiz(
  uid: string,
  input: {
    materialId: string;
    title: string;
    subject: string;
    format: 'mcq' | 'true_false' | 'short_answer' | 'mixed';
    difficulty: 'foundation' | 'standard' | 'challenge';
    questions: QuizQuestion[];
  },
): Promise<string> {
  const path = `users/${uid}/quizzes`;
  const boundedQuestions = input.questions.slice(0, LIMITS.QUIZ_QUESTIONS_MAX).map((q, idx) => ({
    id: q.id || `q_${idx + 1}`,
    type: q.type,
    topic: clampString(q.topic || 'General', 80) || 'General',
    question: clampString(q.question || '', 600),
    options: Array.isArray(q.options) ? q.options.slice(0, 4).map((o) => clampString(o, 260)) : [],
    correctAnswer: clampString(q.correctAnswer || '', 500),
    rubric: clampString(q.rubric || '', 400),
    explanation: clampString(q.explanation || '', 600),
    points: clampInt(q.points || 1, 1, 10),
  }));
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      materialId: input.materialId,
      title: clampString(input.title || 'Practice Quiz', LIMITS.TITLE_MAX) || 'Practice Quiz',
      subject: clampString(input.subject || 'General Studies', LIMITS.SUBJECT_MAX) || 'General Studies',
      format: input.format,
      difficulty: input.difficulty,
      questions: boundedQuestions,
      questionCount: boundedQuestions.length,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteQuiz(uid: string, quizId: string): Promise<void> {
  const path = `users/${uid}/quizzes/${quizId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Attempts ---
export async function fetchAttempts(uid: string): Promise<QuizAttempt[]> {
  const path = `users/${uid}/attempts`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }));
    return sortByTimestampDesc(items, 'completedAt');
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAttempt(
  uid: string,
  input: {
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
  },
): Promise<string> {
  const path = `users/${uid}/attempts`;
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      quizId: input.quizId,
      materialId: input.materialId,
      quizTitle: clampString(input.quizTitle || 'Quiz', LIMITS.TITLE_MAX) || 'Quiz',
      subject: clampString(input.subject || 'General Studies', LIMITS.SUBJECT_MAX) || 'General Studies',
      score: Math.max(0, Math.min(150, input.score)),
      totalPoints: Math.max(1, Math.min(150, input.totalPoints)),
      percentage: Math.max(0, Math.min(100, input.percentage)),
      weakTopics: clampStringList(input.weakTopics, LIMITS.WEAK_TOPICS_MAX, LIMITS.CONCEPT_ITEM_MAX),
      strongTopics: clampStringList(input.strongTopics, LIMITS.STRONG_TOPICS_MAX, LIMITS.CONCEPT_ITEM_MAX),
      answers: input.answers.slice(0, LIMITS.QUIZ_QUESTIONS_MAX),
      feedback: clampString(input.feedback || 'Quiz completed.', LIMITS.ATTEMPT_FEEDBACK_MAX) || 'Quiz completed.',
      completedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// --- Study Tasks ---
export async function fetchStudyTasks(uid: string): Promise<StudyTask[]> {
  const path = `users/${uid}/studyTasks`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyTask, 'id'>) }));
    return items.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createStudyTask(
  uid: string,
  input: {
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
  },
  validMaterialIds: Set<string>,
): Promise<string> {
  const path = `users/${uid}/studyTasks`;
  const safeMatId = ensureOptionalId(input.materialId);
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      title: clampString(input.title || 'Study Session', LIMITS.TASK_TITLE_MAX) || 'Study Session',
      subject: clampString(input.subject || 'General Studies', LIMITS.SUBJECT_MAX) || 'General Studies',
      topic: clampString(input.topic || 'Core Review', LIMITS.TOPIC_MAX) || 'Core Review',
      scheduledDate: ensureValidDate(input.scheduledDate, 0),
      durationMinutes: clampInt(input.durationMinutes, 5, 360),
      priority: input.priority,
      taskType: input.taskType,
      reason: clampString(input.reason || '', LIMITS.TASK_REASON_MAX),
      completed: false,
      examDate: ensureOptionalDate(input.examDate),
      materialId: safeMatId && validMaterialIds.has(safeMatId) ? safeMatId : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createStudyTasksBatch(
  uid: string,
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
  }>,
  validMaterialIds: Set<string>,
): Promise<void> {
  const path = `users/${uid}/studyTasks`;
  try {
    const batch = writeBatch(db);
    for (const task of tasks.slice(0, 14)) {
      const ref = doc(collection(db, path));
      const safeMatId = ensureOptionalId(task.materialId);
      batch.set(ref, {
        ownerId: uid,
        title: clampString(task.title || 'Study Session', LIMITS.TASK_TITLE_MAX) || 'Study Session',
        subject: clampString(task.subject || 'General Studies', LIMITS.SUBJECT_MAX) || 'General Studies',
        topic: clampString(task.topic || 'Review', LIMITS.TOPIC_MAX) || 'Review',
        scheduledDate: ensureValidDate(task.scheduledDate, 0),
        durationMinutes: clampInt(task.durationMinutes, 5, 360),
        priority: task.priority,
        taskType: task.taskType,
        reason: clampString(task.reason || '', LIMITS.TASK_REASON_MAX),
        completed: false,
        examDate: ensureOptionalDate(task.examDate),
        materialId: safeMatId && validMaterialIds.has(safeMatId) ? safeMatId : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleStudyTaskCompleted(
  uid: string,
  taskId: string,
  completed: boolean,
): Promise<void> {
  const path = `users/${uid}/studyTasks/${taskId}`;
  try {
    await updateDoc(doc(db, path), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStudyTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/studyTasks/${taskId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Exams ---
export async function fetchExams(uid: string): Promise<Exam[]> {
  const path = `users/${uid}/exams`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Exam, 'id'>) }));
    return items.sort((a, b) => a.examDate.localeCompare(b.examDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createExam(
  uid: string,
  input: { title: string; subject: string; examDate: string; targetScore: number; notes: string },
): Promise<string> {
  const path = `users/${uid}/exams`;
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      title: clampString(input.title || 'Upcoming Exam', LIMITS.TITLE_MAX) || 'Upcoming Exam',
      subject: clampString(input.subject || 'General Studies', LIMITS.SUBJECT_MAX) || 'General Studies',
      examDate: ensureValidDate(input.examDate, 14),
      targetScore: clampInt(input.targetScore, 0, 100),
      notes: clampString(input.notes || '', LIMITS.EXAM_NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteExam(uid: string, examId: string): Promise<void> {
  const path = `users/${uid}/exams/${examId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
