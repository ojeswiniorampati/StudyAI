import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Flashcard, QuizAttempt, StudyMaterial, StudyTask } from '../lib/types';

interface AnalyticsViewProps {
  materials: StudyMaterial[];
  flashcards: Flashcard[];
  attempts: QuizAttempt[];
  tasks: StudyTask[];
}

export function AnalyticsView({ materials, flashcards, attempts, tasks }: AnalyticsViewProps) {
  const orderedAttempts = [...attempts].reverse();
  const scoreTrendData = orderedAttempts.map((att, idx) => ({
    label: `#${idx + 1}`,
    title: att.quizTitle,
    score: att.percentage,
  }));

  // Subject accuracy aggregation
  const subjectStats = new Map<string, { total: number; count: number }>();
  for (const att of attempts) {
    const entry = subjectStats.get(att.subject) || { total: 0, count: 0 };
    entry.total += att.percentage;
    entry.count += 1;
    subjectStats.set(att.subject, entry);
  }
  const subjectChartData = [...subjectStats.entries()].map(([subject, stat]) => ({
    subject: subject.length > 16 ? `${subject.slice(0, 15)}…` : subject,
    average: Math.round(stat.total / stat.count),
    attempts: stat.count,
  }));

  // Topic performance across evaluated answers
  const topicAgg = new Map<string, { earned: number; total: number; subject: string }>();
  for (const att of attempts) {
    for (const ans of att.answers) {
      const key = ans.topic.trim() || 'General';
      const entry = topicAgg.get(key) || { earned: 0, total: 0, subject: att.subject };
      entry.earned += ans.earnedPoints;
      entry.total += ans.maxPoints;
      topicAgg.set(key, entry);
    }
  }
  const topicRows = [...topicAgg.entries()]
    .map(([topic, stat]) => {
      const accuracy = stat.total > 0 ? Math.round((stat.earned / stat.total) * 100) : 0;
      const status = accuracy >= 75 ? 'Strong' : accuracy >= 50 ? 'Needs review' : 'Weak topic';
      return { topic, subject: stat.subject, accuracy, status, earned: stat.earned, total: stat.total };
    })
    .sort((a, b) => a.accuracy - b.accuracy);

  const avgScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / attempts.length)
      : 0;
  const highestScore =
    attempts.length > 0 ? Math.max(...attempts.map((a) => a.percentage)) : 0;
  const masteredCards = flashcards.filter((c) => c.mastery === 'mastered').length;
  const learningCards = flashcards.filter((c) => c.mastery === 'learning').length;
  const newCards = flashcards.filter((c) => c.mastery === 'new').length;
  const taskCompletionPct =
    tasks.length > 0
      ? Math.round((tasks.filter((t) => t.completed).length / tasks.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Learning Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Track quiz score trends, subject mastery, flashcard retention, and diagnosed topic gaps.
        </p>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Score</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {attempts.length > 0 ? `${avgScore}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Best: {attempts.length > 0 ? `${highestScore}%` : '—'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Quizzes Graded</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {attempts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {materials.length} materials indexed
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Flashcard Mastery</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {flashcards.length > 0 ? `${Math.round((masteredCards / flashcards.length) * 100)}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {masteredCards} mastered · {learningCards} learning · {newCards} new
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Plan Completion</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {tasks.length > 0 ? `${taskCompletionPct}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {tasks.filter((t) => t.completed).length} / {tasks.length} sessions done
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Quiz Score Trajectory</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Percentage score across chronological quiz attempts
          </p>

          {scoreTrendData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Complete a quiz to plot your score trend.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={scoreTrendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.45} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val}%`, 'Score']}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.title || ''}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#1D4ED8"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#scoreFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Average by Subject</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Mean quiz score across each academic subject
          </p>

          {subjectChartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Subject comparisons appear after your first graded quiz.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.45} vertical={false} />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val}%`, 'Average']}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="average" fill="#0F172A" radius={[4, 4, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Topic Diagnostics Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Topic Mastery Diagnostics</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Sorted from lowest accuracy upward so weak topics stand out first
          </p>
        </div>

        {topicRows.length === 0 ? (
          <p className="px-6 py-10 text-sm text-slate-500 dark:text-slate-400 text-center">
            No topic-level quiz data yet. Take a practice quiz to populate weak-topic diagnostics.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-left">
                  <th className="px-6 py-3 font-medium">Topic</th>
                  <th className="px-4 py-3 font-medium">Subject</th>
                  <th className="px-4 py-3 font-medium text-right">Points</th>
                  <th className="px-4 py-3 font-medium text-right">Accuracy</th>
                  <th className="px-6 py-3 font-medium text-right">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {topicRows.map((row) => (
                  <tr key={row.topic} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">{row.topic}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{row.subject}</td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-right text-slate-600 dark:text-slate-400">
                      {row.earned}/{row.total}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-slate-100">
                      {row.accuracy}%
                    </td>
                    <td
                      className={`px-6 py-3 text-xs font-medium text-right whitespace-nowrap ${
                        row.status === 'Strong'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : row.status === 'Needs review'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
