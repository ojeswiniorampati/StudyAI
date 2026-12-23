import { ArrowRight, CheckCircle2, Circle, Plus } from 'lucide-react';
import type { Exam, Flashcard, NavSection, QuizAttempt, StudyMaterial, StudyTask } from '../lib/types';
import { toIsoDate } from '../lib/validation';

interface OverviewViewProps {
  displayName: string;
  materials: StudyMaterial[];
  flashcards: Flashcard[];
  attempts: QuizAttempt[];
  tasks: StudyTask[];
  exams: Exam[];
  onNavigate: (section: NavSection) => void;
  onToggleTask: (task: StudyTask) => Promise<void>;
}

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function OverviewView({
  displayName,
  materials,
  flashcards,
  attempts,
  tasks,
  exams,
  onNavigate,
  onToggleTask,
}: OverviewViewProps) {
  const todayIso = toIsoDate();
  const masteredCount = flashcards.filter((c) => c.mastery === 'mastered').length;
  const avgScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / attempts.length)
      : null;

  const upcomingExams = exams
    .map((e) => ({ ...e, days: daysUntil(e.examDate) }))
    .filter((e) => e.days >= 0)
    .sort((a, b) => a.days - b.days);
  const nextExam = upcomingExams[0] || null;

  const todayTasks = tasks.filter((t) => t.scheduledDate === todayIso);
  const previewTasks = (todayTasks.length > 0 ? todayTasks : tasks.filter((t) => !t.completed)).slice(0, 5);

  // Aggregate weak topics from attempts + materials
  const weakFreq = new Map<string, number>();
  for (const attempt of attempts) {
    for (const topic of attempt.weakTopics) {
      weakFreq.set(topic, (weakFreq.get(topic) || 0) + 2);
    }
  }
  for (const mat of materials) {
    for (const topic of mat.weakTopics) {
      weakFreq.set(topic, (weakFreq.get(topic) || 0) + 1);
    }
  }
  const topWeakTopics = [...weakFreq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([topic, weight]) => ({ topic, weight }));

  const firstName = displayName.split(' ')[0] || 'Student';

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {materials.length === 0
              ? 'Start by uploading lecture notes or a PDF to generate summaries, flashcards, and quizzes.'
              : `${materials.length} study ${materials.length === 1 ? 'material' : 'materials'} indexed · ${tasks.filter((t) => !t.completed).length} scheduled ${tasks.filter((t) => !t.completed).length === 1 ? 'session' : 'sessions'} remaining`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('materials')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Study Material</span>
        </button>
      </div>

      {/* KPI Strip — single elevation, hairline borders, tabular numerals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Study Materials</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {materials.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {new Set(materials.map((m) => m.subject)).size} subjects covered
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Flashcards Mastered</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {masteredCount}
            <span className="text-sm font-normal text-slate-400 dark:text-slate-500"> / {flashcards.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {flashcards.length > 0 ? `${Math.round((masteredCount / flashcards.length) * 100)}% retention` : 'No cards yet'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Quiz Score</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {avgScore !== null ? `${avgScore}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {attempts.length} {attempts.length === 1 ? 'attempt' : 'attempts'} graded
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Next Exam</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {nextExam ? (nextExam.days === 0 ? 'Today' : `${nextExam.days}d`) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {nextExam ? `${nextExam.title} · ${nextExam.examDate}` : 'No exams scheduled'}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Up Next Tasks */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {todayTasks.length > 0 ? "Today's study sessions" : 'Upcoming study sessions'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open schedule</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {previewTasks.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No study sessions scheduled yet. Add an exam or study material to build an adaptive plan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="mt-4 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Build Study Schedule
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {previewTasks.map((task) => (
                <li key={task.id} className="py-3.5 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void onToggleTask(task)}
                    aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                    className="mt-0.5 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors shrink-0 cursor-pointer"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        task.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {task.subject} · {task.taskType} ·{' '}
                      <span className="font-mono tabular-nums">{task.durationMinutes} min</span> ·{' '}
                      <span className="font-mono tabular-nums">{task.scheduledDate}</span>
                      {task.priority === 'high' ? ' · High priority' : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Weak Topics & Quick Access */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Priority weak topics</h2>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Analytics
              </button>
            </div>

            {topWeakTopics.length === 0 ? (
              <p className="pt-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Complete a practice quiz to automatically identify weak topics and prioritize them in your schedule.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {topWeakTopics.map((item) => (
                  <li key={item.topic} className="py-3 flex items-center justify-between gap-3">
                    <span className="text-sm text-slate-800 dark:text-slate-200 truncate">{item.topic}</span>
                    <span className="text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap shrink-0">
                      Needs review
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('flashcards')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Review Flashcards
              </button>
              <button
                type="button"
                onClick={() => onNavigate('quizzes')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Take Practice Quiz
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Recent quiz results</h2>
            {attempts.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                No completed attempts yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {attempts.slice(0, 3).map((att) => (
                  <li key={att.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {att.quizTitle}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {att.subject} · {att.score}/{att.totalPoints} pts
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
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
