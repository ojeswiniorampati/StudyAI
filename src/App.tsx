import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BookOpen,
  Calendar,
  FileText,
  Layers,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Moon,
  Network,
  Sun,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  evaluateQuiz,
  generateFlashcards,
  generateQuiz,
  generateStudySchedule,
  processStudyMaterial,
} from './lib/api';
import {
  createAttempt,
  createExam,
  createFlashcardsBatch,
  createMaterial,
  createQuiz,
  createStudyTask,
  createStudyTasksBatch,
  deleteExam,
  deleteFlashcard,
  deleteMaterialWithChildren,
  deleteQuiz,
  deleteStudyTask,
  fetchAttempts,
  fetchExams,
  fetchFlashcards,
  fetchMaterials,
  fetchQuizzes,
  fetchStudyTasks,
  getOrCreateProfile,
  rateFlashcardMastery,
  toggleStudyTaskCompleted,
  updateMaterialContent,
  updateMaterialCounts,
  updateProfilePreferences,
} from './lib/repository';
import type {
  Exam,
  Flashcard,
  NavSection,
  Quiz,
  QuizAttempt,
  StudyMaterial,
  StudyTask,
  UserProfile,
} from './lib/types';
import { clampStringList, LIMITS, toIsoDate } from './lib/validation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { OverviewView } from './components/OverviewView';
import { MaterialsView } from './components/MaterialsView';
import { FlashcardsView } from './components/FlashcardsView';
import { QuizzesView } from './components/QuizzesView';
import { ScheduleView } from './components/ScheduleView';
import { AnalyticsView } from './components/AnalyticsView';
import { ArchitectureView } from './components/ArchitectureView';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'materials', label: 'Materials', icon: BookOpen },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'quizzes', label: 'Quizzes', icon: FileText },
  { id: 'schedule', label: 'Schedule', icon: Calendar },
  { id: 'analytics', label: 'Analytics', icon: LineChart },
  { id: 'architecture', label: 'Curriculum', icon: Network },
];

function StudyAIApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('studyai-theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [focusedMaterialId, setFocusedMaterialId] = useState<string | null>(null);

  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('studyai-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const loadWorkspaceData = useCallback(async (uid: string, displayName: string) => {
    setDataLoading(true);
    setDataError(null);
    try {
      const [prof, mats, cards, qzs, atts, tks, exs] = await Promise.all([
        getOrCreateProfile(uid, displayName),
        fetchMaterials(uid),
        fetchFlashcards(uid),
        fetchQuizzes(uid),
        fetchAttempts(uid),
        fetchStudyTasks(uid),
        fetchExams(uid),
      ]);
      setProfile(prof);
      setMaterials(mats);
      setFlashcards(cards);
      setQuizzes(qzs);
      setAttempts(atts);
      setTasks(tks);
      setExams(exs);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    void loadWorkspaceData(user.uid, user.displayName || 'Student');
  }, [authReady, user, loadWorkspaceData]);

  async function handleSignIn() {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg.includes('popup-closed') ? 'Sign-in window was closed before completing.' : msg);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setMaterials([]);
    setFlashcards([]);
    setQuizzes([]);
    setAttempts([]);
    setTasks([]);
    setExams([]);
    setProfile(null);
  }

  function handleNavigate(next: NavSection) {
    setSection(next);
    setMobileMenuOpen(false);
  }

  // --- Handlers ---
  async function handleProcessMaterial(payload: {
    title?: string;
    subject?: string;
    rawText?: string;
    fileBase64?: string;
    fileMimeType?: string;
    fileName?: string;
    sourceType: 'text' | 'file' | 'pdf';
  }): Promise<string | null> {
    if (!user) return null;
    const processed = await processStudyMaterial({
      title: payload.title,
      subject: payload.subject,
      rawText: payload.rawText,
      fileBase64: payload.fileBase64,
      fileMimeType: payload.fileMimeType,
      fileName: payload.fileName,
    });
    const newId = await createMaterial(user.uid, {
      title: processed.title,
      subject: processed.subject,
      sourceType: payload.sourceType,
      fileName: payload.fileName || '',
      contentPreview: processed.extractedText,
      summary: processed.summary,
      keyConcepts: processed.keyConcepts,
      weakTopics: processed.suggestedWeakTopics,
    });
    const updated = await fetchMaterials(user.uid);
    setMaterials(updated);
    flashNotice('Study material summarized and saved.');
    return newId;
  }

  async function handleUpdateMaterial(
    materialId: string,
    updates: {
      title: string;
      subject: string;
      summary: string;
      keyConcepts: string[];
      weakTopics: string[];
    },
  ) {
    if (!user) return;
    await updateMaterialContent(user.uid, materialId, updates);
    setMaterials(await fetchMaterials(user.uid));
    flashNotice('Summary updated.');
  }

  async function handleDeleteMaterial(material: StudyMaterial) {
    if (!user) return;
    const linkedCards = flashcards.filter((c) => c.materialId === material.id).map((c) => c.id);
    const linkedQuizzes = quizzes.filter((q) => q.materialId === material.id).map((q) => q.id);
    await deleteMaterialWithChildren(user.uid, material.id, linkedCards, linkedQuizzes);
    const [mats, cards, qzs] = await Promise.all([
      fetchMaterials(user.uid),
      fetchFlashcards(user.uid),
      fetchQuizzes(user.uid),
    ]);
    setMaterials(mats);
    setFlashcards(cards);
    setQuizzes(qzs);
    flashNotice('Material removed.');
  }

  async function handleGenerateFlashcards(material: StudyMaterial, count: number) {
    if (!user) return;
    const res = await generateFlashcards({
      title: material.title,
      subject: material.subject,
      content: `${material.summary}\n\n${material.contentPreview}`.slice(0, 18000),
      count,
      focusTopics: material.weakTopics,
    });
    await createFlashcardsBatch(user.uid, material.id, material.subject, res.cards);
    const nextCards = await fetchFlashcards(user.uid);
    setFlashcards(nextCards);
    const cardCountForMat = nextCards.filter((c) => c.materialId === material.id).length;
    await updateMaterialCounts(user.uid, material.id, {
      flashcardCount: cardCountForMat,
      quizCount: quizzes.filter((q) => q.materialId === material.id).length,
      weakTopics: material.weakTopics,
    });
    setMaterials(await fetchMaterials(user.uid));
    flashNotice(`Generated ${res.cards.length} flashcards.`);
  }

  async function handleRateCard(card: Flashcard, mastery: 'new' | 'learning' | 'mastered') {
    if (!user) return;
    await rateFlashcardMastery(user.uid, card.id, mastery, card.reviewCount + 1);
    setFlashcards((prev) =>
      prev.map((c) =>
        c.id === card.id ? { ...c, mastery, reviewCount: c.reviewCount + 1 } : c,
      ),
    );
  }

  async function handleDeleteCard(card: Flashcard) {
    if (!user) return;
    await deleteFlashcard(user.uid, card.id);
    const nextCards = flashcards.filter((c) => c.id !== card.id);
    setFlashcards(nextCards);
    const mat = materials.find((m) => m.id === card.materialId);
    if (mat) {
      await updateMaterialCounts(user.uid, mat.id, {
        flashcardCount: nextCards.filter((c) => c.materialId === mat.id).length,
        quizCount: mat.quizCount,
        weakTopics: mat.weakTopics,
      });
      setMaterials(await fetchMaterials(user.uid));
    }
  }

  async function handleGenerateQuiz(options: {
    material: StudyMaterial;
    format: 'mcq' | 'true_false' | 'short_answer' | 'mixed';
    difficulty: 'foundation' | 'standard' | 'challenge';
    count: number;
  }): Promise<Quiz | null> {
    if (!user) return null;
    const { material, format, difficulty, count } = options;
    const generated = await generateQuiz({
      title: material.title,
      subject: material.subject,
      content: `${material.summary}\n\n${material.contentPreview}`.slice(0, 18000),
      format,
      difficulty,
      count,
      focusTopics: material.weakTopics,
    });
    const newId = await createQuiz(user.uid, {
      materialId: material.id,
      title: generated.quizTitle,
      subject: material.subject,
      format,
      difficulty,
      questions: generated.questions,
    });
    const nextQuizzes = await fetchQuizzes(user.uid);
    setQuizzes(nextQuizzes);
    await updateMaterialCounts(user.uid, material.id, {
      flashcardCount: flashcards.filter((c) => c.materialId === material.id).length,
      quizCount: nextQuizzes.filter((q) => q.materialId === material.id).length,
      weakTopics: material.weakTopics,
    });
    setMaterials(await fetchMaterials(user.uid));
    flashNotice('Quiz generated and ready.');
    return nextQuizzes.find((q) => q.id === newId) || null;
  }

  async function handleSubmitQuiz(
    quiz: Quiz,
    userAnswers: Record<string, string>,
  ): Promise<QuizAttempt | null> {
    if (!user) return null;
    const graded = await evaluateQuiz({
      quizTitle: quiz.title,
      subject: quiz.subject,
      questions: quiz.questions,
      userAnswers,
    });
    const attId = await createAttempt(user.uid, {
      quizId: quiz.id,
      materialId: quiz.materialId,
      quizTitle: quiz.title,
      subject: quiz.subject,
      ...graded,
    });
    const nextAttempts = await fetchAttempts(user.uid);
    setAttempts(nextAttempts);

    // Sync diagnosed weak topics back to parent material
    const mat = materials.find((m) => m.id === quiz.materialId);
    if (mat) {
      const mergedWeak = clampStringList(
        [...graded.weakTopics, ...mat.weakTopics.filter((t) => !graded.strongTopics.includes(t))],
        LIMITS.WEAK_TOPICS_MAX,
        LIMITS.CONCEPT_ITEM_MAX,
      );
      await updateMaterialCounts(user.uid, mat.id, {
        flashcardCount: flashcards.filter((c) => c.materialId === mat.id).length,
        quizCount: quizzes.filter((q) => q.materialId === mat.id).length,
        weakTopics: mergedWeak,
      });
      setMaterials(await fetchMaterials(user.uid));
    }

    flashNotice(`Quiz graded: ${graded.percentage}%`);
    return nextAttempts.find((a) => a.id === attId) || null;
  }

  async function handleDeleteQuiz(quiz: Quiz) {
    if (!user) return;
    await deleteQuiz(user.uid, quiz.id);
    const nextQuizzes = quizzes.filter((q) => q.id !== quiz.id);
    setQuizzes(nextQuizzes);
    const mat = materials.find((m) => m.id === quiz.materialId);
    if (mat) {
      await updateMaterialCounts(user.uid, mat.id, {
        flashcardCount: mat.flashcardCount,
        quizCount: nextQuizzes.filter((q) => q.materialId === mat.id).length,
        weakTopics: mat.weakTopics,
      });
      setMaterials(await fetchMaterials(user.uid));
    }
  }

  async function handleAddExam(exam: {
    title: string;
    subject: string;
    examDate: string;
    targetScore: number;
    notes: string;
  }) {
    if (!user) return;
    await createExam(user.uid, exam);
    setExams(await fetchExams(user.uid));
    flashNotice('Exam date added.');
  }

  async function handleDeleteExam(examId: string) {
    if (!user) return;
    await deleteExam(user.uid, examId);
    setExams((prev) => prev.filter((e) => e.id !== examId));
  }

  async function handleGenerateSchedule(days: number, budgetMinutes: number) {
    if (!user) return;
    const weakTopics = clampStringList(
      [
        ...attempts.flatMap((a) => a.weakTopics),
        ...materials.flatMap((m) => m.weakTopics),
      ],
      20,
      LIMITS.CONCEPT_ITEM_MAX,
    );
    const res = await generateStudySchedule({
      startDate: toIsoDate(),
      days,
      dailyMinutes: budgetMinutes,
      materials: materials.map((m) => ({
        id: m.id,
        title: m.title,
        subject: m.subject,
        weakTopics: m.weakTopics,
        keyConcepts: m.keyConcepts,
      })),
      weakTopics,
      exams: exams.map((e) => ({
        title: e.title,
        subject: e.subject,
        examDate: e.examDate,
        targetScore: e.targetScore,
      })),
    });
    const validIds = new Set(materials.map((m) => m.id));
    await createStudyTasksBatch(user.uid, res.tasks, validIds);
    setTasks(await fetchStudyTasks(user.uid));
    flashNotice(`Added ${res.tasks.length} adaptive study sessions.`);
  }

  async function handleToggleTask(task: StudyTask) {
    if (!user) return;
    const nextVal = !task.completed;
    await toggleStudyTaskCompleted(user.uid, task.id, nextVal);
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, completed: nextVal } : t)),
    );
  }

  async function handleAddManualTask(task: {
    title: string;
    subject: string;
    topic: string;
    scheduledDate: string;
    durationMinutes: number;
    priority: 'high' | 'medium' | 'low';
    taskType: 'review' | 'flashcards' | 'quiz' | 'reading';
  }) {
    if (!user) return;
    await createStudyTask(
      user.uid,
      { ...task, reason: 'Added manually', examDate: '', materialId: '' },
      new Set(materials.map((m) => m.id)),
    );
    setTasks(await fetchStudyTasks(user.uid));
    flashNotice('Study session added.');
  }

  async function handleDeleteTask(taskId: string) {
    if (!user) return;
    await deleteStudyTask(user.uid, taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  }

  async function handleSaveProfile(updates: {
    displayName: string;
    examGoal: string;
    dailyMinutes: number;
  }) {
    if (!user) return;
    await updateProfilePreferences(user.uid, updates);
    setProfile((prev) => (prev ? { ...prev, ...updates } : { ownerId: user.uid, ...updates }));
    flashNotice('Preferences updated.');
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FB] dark:bg-[#0B1120] text-slate-600 dark:text-slate-400 text-sm">
        Loading StudyAI...
      </div>
    );
  }

  if (!user) {
    return <SignInView onSignIn={() => void handleSignIn()} loading={authLoading} error={authError} />;
  }

  const currentLabel = NAV_ITEMS.find((i) => i.id === section)?.label || 'Overview';

  return (
    <div className="min-h-screen flex bg-[#F8F9FB] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 px-6 flex items-center border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            StudyAI
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Student profile'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 flex items-center justify-center text-xs font-semibold shrink-0">
                {(profile?.displayName || user.displayName || 'S').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                {profile?.displayName || user.displayName || 'Student'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.email || ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <span className="font-display text-lg font-semibold">StudyAI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavigate(id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg cursor-pointer ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 font-medium'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 lg:h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
              StudyAI <span aria-hidden="true">/</span>{' '}
              <span className="font-medium text-slate-900 dark:text-slate-100">{currentLabel}</span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {notice && (
              <span className="hidden sm:inline text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                {notice}
              </span>
            )}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {dataError && (
            <div className="mb-6 p-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300">
              {dataError}
            </div>
          )}

          {dataLoading ? (
            <div className="space-y-4">
              <div className="h-10 w-64 rounded-lg bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((k) => (
                  <div key={k} className="h-28 rounded-xl bg-slate-200/60 dark:bg-slate-800/70 animate-pulse" />
                ))}
              </div>
              <div className="h-64 rounded-xl bg-slate-200/60 dark:bg-slate-800/70 animate-pulse" />
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <OverviewView
                  displayName={profile?.displayName || user.displayName || 'Student'}
                  materials={materials}
                  flashcards={flashcards}
                  attempts={attempts}
                  tasks={tasks}
                  exams={exams}
                  onNavigate={handleNavigate}
                  onToggleTask={handleToggleTask}
                />
              )}

              {section === 'materials' && (
                <MaterialsView
                  materials={materials}
                  onProcessMaterial={handleProcessMaterial}
                  onUpdateMaterial={handleUpdateMaterial}
                  onDeleteMaterial={handleDeleteMaterial}
                  onGenerateFlashcardsFrom={(mat) => {
                    setFocusedMaterialId(mat.id);
                    setSection('flashcards');
                  }}
                  onGenerateQuizFrom={(mat) => {
                    setFocusedMaterialId(mat.id);
                    setSection('quizzes');
                  }}
                />
              )}

              {section === 'flashcards' && (
                <FlashcardsView
                  materials={materials}
                  flashcards={flashcards}
                  initialMaterialId={focusedMaterialId}
                  onGenerateFlashcards={handleGenerateFlashcards}
                  onRateCard={handleRateCard}
                  onDeleteCard={handleDeleteCard}
                />
              )}

              {section === 'quizzes' && (
                <QuizzesView
                  materials={materials}
                  quizzes={quizzes}
                  attempts={attempts}
                  initialMaterialId={focusedMaterialId}
                  onGenerateQuiz={handleGenerateQuiz}
                  onSubmitQuiz={handleSubmitQuiz}
                  onDeleteQuiz={handleDeleteQuiz}
                />
              )}

              {section === 'schedule' && (
                <ScheduleView
                  materials={materials}
                  exams={exams}
                  tasks={tasks}
                  dailyMinutes={profile?.dailyMinutes || 90}
                  onAddExam={handleAddExam}
                  onDeleteExam={handleDeleteExam}
                  onGenerateSchedule={handleGenerateSchedule}
                  onToggleTask={handleToggleTask}
                  onAddManualTask={handleAddManualTask}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {section === 'analytics' && (
                <AnalyticsView
                  materials={materials}
                  flashcards={flashcards}
                  attempts={attempts}
                  tasks={tasks}
                />
              )}

              {section === 'architecture' && (
                <ArchitectureView
                  profile={profile}
                  onSaveProfile={handleSaveProfile}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudyAIApp />
    </ErrorBoundary>
  );
}
