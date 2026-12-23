import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Play, Trash2, XCircle } from 'lucide-react';
import type { Quiz, QuizAttempt, StudyMaterial } from '../lib/types';

interface QuizzesViewProps {
  materials: StudyMaterial[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  initialMaterialId?: string | null;
  onGenerateQuiz: (options: {
    material: StudyMaterial;
    format: 'mcq' | 'true_false' | 'short_answer' | 'mixed';
    difficulty: 'foundation' | 'standard' | 'challenge';
    count: number;
  }) => Promise<Quiz | null>;
  onSubmitQuiz: (
    quiz: Quiz,
    userAnswers: Record<string, string>,
  ) => Promise<QuizAttempt | null>;
  onDeleteQuiz: (quiz: Quiz) => Promise<void>;
}

export function QuizzesView({
  materials,
  quizzes,
  attempts,
  initialMaterialId,
  onGenerateQuiz,
  onSubmitQuiz,
  onDeleteQuiz,
}: QuizzesViewProps) {
  const [materialId, setMaterialId] = useState(initialMaterialId || materials[0]?.id || '');
  const [format, setFormat] = useState<'mcq' | 'true_false' | 'short_answer' | 'mixed'>('mixed');
  const [difficulty, setDifficulty] = useState<'foundation' | 'standard' | 'challenge'>('standard');
  const [count, setCount] = useState(6);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<QuizAttempt | null>(null);

  useEffect(() => {
    if (initialMaterialId) setMaterialId(initialMaterialId);
  }, [initialMaterialId]);

  useEffect(() => {
    if (!materialId && materials[0]) setMaterialId(materials[0].id);
  }, [materials, materialId]);

  async function handleGenerate() {
    const mat = materials.find((m) => m.id === materialId);
    if (!mat) return;
    setError(null);
    setGenerating(true);
    try {
      const created = await onGenerateQuiz({ material: mat, format, difficulty, count });
      if (created) {
        setActiveQuiz(created);
        setAnswers({});
        setLastAttempt(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate quiz.');
    } finally {
      setGenerating(false);
    }
  }

  function startQuiz(quiz: Quiz) {
    setActiveQuiz(quiz);
    setAnswers({});
    setLastAttempt(null);
    setError(null);
  }

  async function handleSubmit() {
    if (!activeQuiz) return;
    setError(null);
    setSubmitting(true);
    try {
      const attempt = await onSubmitQuiz(activeQuiz, answers);
      if (attempt) {
        setLastAttempt(attempt);
        setActiveQuiz(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to grade quiz submission.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Quizzes &amp; Assessment
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Generate multi-format practice exams, receive rubric-based grading, and automatically pinpoint weak topics.
        </p>
      </div>

      {/* Generator Bar */}
      {!activeQuiz && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="grid sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label htmlFor="qz-material" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Study material
              </label>
              <select
                id="qz-material"
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
                disabled={materials.length === 0}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {materials.length === 0 ? (
                  <option value="">Upload material first</option>
                ) : (
                  materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="qz-format" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Format
              </label>
              <select
                id="qz-format"
                value={format}
                onChange={(e) => setFormat(e.target.value as typeof format)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="mixed">Mixed</option>
                <option value="mcq">Multiple Choice</option>
                <option value="true_false">True / False</option>
                <option value="short_answer">Short Answer</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="qz-difficulty" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Difficulty
              </label>
              <select
                id="qz-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="foundation">Foundation</option>
                <option value="standard">Standard</option>
                <option value="challenge">Challenge</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="qz-count" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Questions
              </label>
              <select
                id="qz-count"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value={4}>4 questions</option>
                <option value={6}>6 questions</option>
                <option value={8}>8 questions</option>
                <option value={10}>10 questions</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={generating || materials.length === 0}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {generating && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{generating ? 'Building...' : 'Create Quiz'}</span>
              </button>
            </div>
          </div>
          {error && (
            <p className="mt-3 text-xs text-red-700 dark:text-red-400" role="alert">
              {error}
            </p>
          )}
        </section>
      )}

      {/* Active Quiz Taking View */}
      {activeQuiz && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeQuiz.subject} · {activeQuiz.difficulty} ·{' '}
                <span className="font-mono tabular-nums">{activeQuiz.questionCount} questions</span>
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                {activeQuiz.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveQuiz(null)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Exit Quiz
            </button>
          </div>

          <div className="space-y-6">
            {activeQuiz.questions.map((q, index) => (
              <div key={q.id} className="pb-6 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Question {index + 1} · {q.topic} · {q.type.replace('_', ' ')} ·{' '}
                  <span className="font-mono tabular-nums">{q.points} {q.points === 1 ? 'pt' : 'pts'}</span>
                </p>
                <p className="mt-1.5 text-base font-medium text-slate-900 dark:text-slate-100 leading-snug">
                  {q.question}
                </p>

                {(q.type === 'mcq' || q.type === 'true_false') && (
                  <div className="mt-3 grid gap-2">
                    {q.options.map((opt) => {
                      const selected = answers[q.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className={`text-left px-4 py-2.5 text-sm rounded-lg border transition-colors cursor-pointer ${
                            selected
                              ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 font-medium'
                              : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.type === 'short_answer' && (
                  <textarea
                    rows={3}
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Write a concise, clear response..."
                    className="mt-3 w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                )}
              </div>
            ))}
          </div>

          {error && (
            <p className="text-sm text-red-700 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {Object.values(answers).filter((v) => v.trim().length > 0).length} of {activeQuiz.questions.length} answered
            </span>
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Grading Answers...' : 'Submit Quiz'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Result Report */}
      {!activeQuiz && lastAttempt && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest Evaluation · {lastAttempt.subject}</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                {lastAttempt.quizTitle}
              </h2>
            </div>
            <div className="text-right">
              <p
                className={`font-mono text-3xl font-semibold tabular-nums ${
                  lastAttempt.percentage >= 75
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : lastAttempt.percentage >= 50
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-700 dark:text-red-400'
                }`}
              >
                {lastAttempt.percentage}%
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {lastAttempt.score} / {lastAttempt.totalPoints} points
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {lastAttempt.feedback}
          </p>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 pb-4 border-b border-slate-100 dark:border-slate-800 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-red-700 dark:text-red-400 mb-1">Weak Topics Identified</h3>
              <p className="text-slate-700 dark:text-slate-300">
                {lastAttempt.weakTopics.join(' · ') || 'None — strong mastery across all tested topics.'}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1">Strong Topics</h3>
              <p className="text-slate-700 dark:text-slate-300">
                {lastAttempt.strongTopics.join(' · ') || 'Keep practicing to lock in strong areas.'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {lastAttempt.answers.map((ans, idx) => (
              <div key={ans.questionId} className="py-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 flex gap-3">
                {ans.isCorrect ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                )}
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {idx + 1}. {ans.question}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Your answer: <span className="text-slate-900 dark:text-slate-200">{ans.userAnswer || '(blank)'}</span>
                    {!ans.isCorrect && (
                      <>
                        {' · '}Model answer: <span className="text-slate-900 dark:text-slate-200">{ans.correctAnswer}</span>
                      </>
                    )}
                    {' · '}
                    <span className="font-mono tabular-nums">
                      {ans.earnedPoints}/{ans.maxPoints} pts
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{ans.feedback}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Saved Quizzes & Attempt History */}
      {!activeQuiz && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-4 border-b border-slate-100 dark:border-slate-800">
              Saved Quizzes
            </h2>
            {quizzes.length === 0 ? (
              <p className="py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
                No quizzes generated yet. Choose a material above to create your first practice test.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {quizzes.map((qz) => (
                  <li key={qz.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {qz.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {qz.subject} · {qz.format.replace('_', ' ')} · {qz.difficulty} ·{' '}
                        <span className="font-mono tabular-nums">{qz.questionCount} items</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startQuiz(qz)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3 h-3" />
                        <span>Take Quiz</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteQuiz(qz)}
                        aria-label="Delete quiz"
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 pb-4 border-b border-slate-100 dark:border-slate-800">
              Attempt History
            </h2>
            {attempts.length === 0 ? (
              <p className="py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
                Completed quiz scores will appear here.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {attempts.map((att) => (
                  <li key={att.id}>
                    <button
                      type="button"
                      onClick={() => setLastAttempt(att)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {att.quizTitle}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {att.weakTopics.length > 0
                            ? `Weak: ${att.weakTopics.slice(0, 2).join(', ')}`
                            : 'No weak topics flagged'}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                          att.percentage >= 75
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : att.percentage >= 50
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {att.percentage}%
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
