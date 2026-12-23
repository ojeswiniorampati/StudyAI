import { useState, type FormEvent } from 'react';
import { CalendarPlus, CheckCircle2, Circle, Loader2, Plus, Trash2 } from 'lucide-react';
import type { Exam, StudyMaterial, StudyTask } from '../lib/types';
import { toIsoDate } from '../lib/validation';

interface ScheduleViewProps {
  materials: StudyMaterial[];
  exams: Exam[];
  tasks: StudyTask[];
  dailyMinutes: number;
  onAddExam: (exam: {
    title: string;
    subject: string;
    examDate: string;
    targetScore: number;
    notes: string;
  }) => Promise<void>;
  onDeleteExam: (examId: string) => Promise<void>;
  onGenerateSchedule: (days: number, budgetMinutes: number) => Promise<void>;
  onToggleTask: (task: StudyTask) => Promise<void>;
  onAddManualTask: (task: {
    title: string;
    subject: string;
    topic: string;
    scheduledDate: string;
    durationMinutes: number;
    priority: 'high' | 'medium' | 'low';
    taskType: 'review' | 'flashcards' | 'quiz' | 'reading';
  }) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

function addDays(offset: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + offset);
  return toIsoDate(dt);
}

export function ScheduleView({
  materials,
  exams,
  tasks,
  dailyMinutes,
  onAddExam,
  onDeleteExam,
  onGenerateSchedule,
  onToggleTask,
  onAddManualTask,
  onDeleteTask,
}: ScheduleViewProps) {
  const [planDays, setPlanDays] = useState(7);
  const [budgetMinutes, setBudgetMinutes] = useState(dailyMinutes || 90);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examDate, setExamDate] = useState(addDays(14));
  const [targetScore, setTargetScore] = useState(85);
  const [savingExam, setSavingExam] = useState(false);

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskTopic, setTaskTopic] = useState('');
  const [taskDate, setTaskDate] = useState(toIsoDate());
  const [taskDuration, setTaskDuration] = useState(45);
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [taskType, setTaskType] = useState<'review' | 'flashcards' | 'quiz' | 'reading'>('review');

  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'completed'>('all');

  async function handleAddExam(e: FormEvent) {
    e.preventDefault();
    if (!examTitle.trim() || !examSubject.trim()) return;
    setSavingExam(true);
    setError(null);
    try {
      await onAddExam({
        title: examTitle.trim(),
        subject: examSubject.trim(),
        examDate,
        targetScore,
        notes: '',
      });
      setExamTitle('');
      setExamSubject('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save exam.');
    } finally {
      setSavingExam(false);
    }
  }

  async function handleGeneratePlan() {
    setError(null);
    if (materials.length === 0 && exams.length === 0) {
      setError('Add at least one study material or upcoming exam before generating an adaptive schedule.');
      return;
    }
    setGenerating(true);
    try {
      await onGenerateSchedule(planDays, budgetMinutes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate adaptive schedule.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleManualTask(e: FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await onAddManualTask({
      title: taskTitle.trim(),
      subject: taskSubject.trim() || 'General Studies',
      topic: taskTopic.trim() || 'Focused Review',
      scheduledDate: taskDate,
      durationMinutes: taskDuration,
      priority: taskPriority,
      taskType,
    });
    setTaskTitle('');
    setTaskTopic('');
    setShowTaskForm(false);
  }

  const visibleTasks = tasks.filter((t) => {
    if (filterMode === 'pending') return !t.completed;
    if (filterMode === 'completed') return t.completed;
    return true;
  });

  const groupedByDate = new Map<string, StudyTask[]>();
  for (const t of visibleTasks) {
    const bucket = groupedByDate.get(t.scheduledDate) || [];
    bucket.push(t);
    groupedByDate.set(t.scheduledDate, bucket);
  }
  const sortedDates = [...groupedByDate.keys()].sort();

  const completedCount = tasks.filter((t) => t.completed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Adaptive Study Schedule
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {completedCount} of {tasks.length} study sessions completed · {exams.length} upcoming {exams.length === 1 ? 'exam' : 'exams'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTaskForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Manual Session</span>
        </button>
      </div>

      {/* Generator panel */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label htmlFor="sch-days" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Planning horizon
            </label>
            <select
              id="sch-days"
              value={planDays}
              onChange={(e) => setPlanDays(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value={5}>Next 5 days</option>
              <option value={7}>Next 7 days</option>
              <option value={14}>Next 14 days</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="sch-mins" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Daily study budget (minutes)
            </label>
            <input
              id="sch-mins"
              type="number"
              min={15}
              max={360}
              step={15}
              value={budgetMinutes}
              onChange={(e) => setBudgetMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-4">
            <button
              type="button"
              onClick={() => void handleGeneratePlan()}
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {generating && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{generating ? 'Building Adaptive Plan...' : 'Generate Adaptive Plan'}</span>
            </button>
          </div>
        </div>
        {error && (
          <p className="mt-3 text-xs text-red-700 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
      </section>

      {showTaskForm && (
        <form
          onSubmit={handleManualTask}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Session title</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Review Chapter 4 formulas"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Subject</label>
            <input
              type="text"
              value={taskSubject}
              onChange={(e) => setTaskSubject(e.target.value)}
              placeholder="Physics"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Date</label>
            <input
              type="date"
              required
              value={taskDate}
              onChange={(e) => setTaskDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Min</label>
            <input
              type="number"
              min={5}
              max={360}
              value={taskDuration}
              onChange={(e) => setTaskDuration(Number(e.target.value))}
              className="w-full px-2 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type</label>
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as typeof taskType)}
              className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="review">Review</option>
              <option value="flashcards">Flashcards</option>
              <option value="quiz">Quiz</option>
              <option value="reading">Reading</option>
            </select>
          </div>
          <div className="sm:col-span-1">
            <button
              type="submit"
              className="w-full px-3 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 cursor-pointer"
            >
              Save
            </button>
          </div>
          <div className="sm:col-span-6">
            <input
              type="text"
              value={taskTopic}
              onChange={(e) => setTaskTopic(e.target.value)}
              placeholder="Specific topic (optional)"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-6 flex items-center gap-2 justify-end text-xs">
            <span className="text-slate-500">Priority:</span>
            {(['high', 'medium', 'low'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setTaskPriority(p)}
                className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                  taskPriority === p
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </form>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Timeline */}
        <section className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Study Timeline</h2>
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
              {(['all', 'pending', 'completed'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilterMode(m)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                    filterMode === m
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {sortedDates.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No scheduled study sessions in this view. Generate an adaptive plan or add a manual session.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedDates.map((dateStr) => {
                const dayTasks = groupedByDate.get(dateStr) || [];
                const totalMins = dayTasks.reduce((s, t) => s + t.durationMinutes, 0);
                return (
                  <div
                    key={dateStr}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {dateStr}
                      </h3>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {totalMins} min planned
                      </span>
                    </div>

                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {dayTasks.map((task) => (
                        <li key={task.id} className="py-3 flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => void onToggleTask(task)}
                            aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                            className="mt-0.5 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 shrink-0 cursor-pointer"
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
                              {task.subject} · {task.topic} · {task.taskType} ·{' '}
                              <span className="font-mono tabular-nums">{task.durationMinutes} min</span> ·{' '}
                              <span
                                className={
                                  task.priority === 'high'
                                    ? 'text-red-700 dark:text-red-400 font-medium'
                                    : task.priority === 'medium'
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-slate-500'
                                }
                              >
                                {task.priority} priority
                              </span>
                            </p>
                            {task.reason && (
                              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{task.reason}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void onDeleteTask(task.id)}
                            aria-label="Delete study task"
                            className="p-1 text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Exams */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Upcoming Exams</h2>

          <form onSubmit={handleAddExam} className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <input
              type="text"
              required
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="Exam title (e.g., Midterm II)"
              maxLength={140}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              required
              value={examSubject}
              onChange={(e) => setExamSubject(e.target.value)}
              placeholder="Subject"
              maxLength={80}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={targetScore}
                onChange={(e) => setTargetScore(Number(e.target.value))}
                placeholder="Target %"
                className="px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={savingExam}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>{savingExam ? 'Adding...' : 'Add Exam Date'}</span>
            </button>
          </form>

          {exams.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No exam dates added yet. Add your exam schedule to prioritize revision sessions automatically.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {exams.map((exam) => (
                <li key={exam.id} className="py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {exam.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {exam.subject} · <span className="font-mono tabular-nums">{exam.examDate}</span> · Target{' '}
                      <span className="font-mono tabular-nums">{exam.targetScore}%</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteExam(exam.id)}
                    aria-label="Delete exam"
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
