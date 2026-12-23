import { useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { UserProfile } from '../lib/types';

interface ArchitectureViewProps {
  profile: UserProfile | null;
  onSaveProfile: (updates: {
    displayName: string;
    examGoal: string;
    dailyMinutes: number;
  }) => Promise<void>;
}

const objectives = [
  {
    id: '01',
    title: 'Requirements & AI Learning Architecture',
    module: 'Overview & System Blueprint',
    skills: 'AI Solution Design · Generative AI · LLMs · Problem Solving',
    implementation:
      'Modular React frontend communicates with a typed Express API layer backed by server-side Gemini Interactions API and owner-scoped Cloud Firestore persistence.',
  },
  {
    id: '02',
    title: 'Study Material Processing & Content Generation',
    module: 'Study Materials & Flashcards',
    skills: 'Prompt Engineering · NLP · Critical Thinking',
    implementation:
      'Accepts pasted notes, text/CSV/Markdown files, PDFs, and images; extracts structured Markdown summaries, key concepts, and active-recall flashcards via JSON Schema.',
  },
  {
    id: '03',
    title: 'Intelligent Quiz & Assessment Engine',
    module: 'Quizzes & Assessment',
    skills: 'Cloud Computing · Structured Evaluation · Assessment Design',
    implementation:
      'Generates MCQ, True/False, and Short-Answer assessments. Deterministically scores objective questions and applies rubric-based AI grading for short responses to pinpoint weak topics.',
  },
  {
    id: '04',
    title: 'Personalized Scheduling & Learning Analytics',
    module: 'Schedule & Analytics',
    skills: 'AI Ethics & Governance · Critical Thinking · Adaptive Planning',
    implementation:
      'Produces exam-aware study plans prioritizing flagged weak topics within daily minute budgets, paired with score trend charts and topic-level diagnostic tables.',
  },
  {
    id: '05',
    title: 'Full-Stack Integration, Testing & Deployment',
    module: 'Cloud Firestore & Express Server',
    skills: 'Communication · Validation · Security Rules',
    implementation:
      'Enforces Zod validation on API inputs, synchronized schema limits on Firestore rules, verified Google Authentication, and explicit error propagation across every request.',
  },
];

const endpoints = [
  { method: 'GET', path: '/api/health', purpose: 'Service liveness check' },
  { method: 'POST', path: '/api/study/process', purpose: 'Extract text, summary, and key concepts from documents or notes' },
  { method: 'POST', path: '/api/study/flashcards', purpose: 'Generate active-recall flashcards prioritized around weak topics' },
  { method: 'POST', path: '/api/study/quiz', purpose: 'Generate MCQ, true/false, short-answer, or mixed assessments' },
  { method: 'POST', path: '/api/study/evaluate', purpose: 'Score responses, grade rubrics, and diagnose weak/strong topics' },
  { method: 'POST', path: '/api/study/schedule', purpose: 'Create multi-day adaptive plans aligned to exam dates' },
];

export function ArchitectureView({ profile, onSaveProfile }: ArchitectureViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [examGoal, setExamGoal] = useState(profile?.examGoal || '');
  const [dailyMinutes, setDailyMinutes] = useState(profile?.dailyMinutes || 90);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await onSaveProfile({ displayName, examGoal, dailyMinutes });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Curriculum &amp; Architecture
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
            StudyAI implements all five project curriculum objectives end to end. This workspace runs on a React + Vite frontend, Express API backend using the Gemini Interactions API server-side, and Cloud Firestore with owner-isolated security rules.
          </p>
        </div>
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 min-h-[170px]">
          <img
            src="/src/assets/images/architecture_workspace_1798030018120.jpg"
            alt="Organized flat-lay study desk with structured diagram notebook and index cards"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Data Flow Diagram */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">System Data Flow</h2>
        <div className="mt-5 grid sm:grid-cols-4 gap-4 items-center">
          <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">Layer 1</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">React Frontend</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Uploads, flashcards, quizzes, schedule, charts</p>
          </div>
          <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 relative">
            <ArrowRight className="hidden sm:block w-4 h-4 text-slate-400 absolute -left-3.5 top-1/2 -translate-y-1/2 bg-white dark:bg-slate-900" />
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">Layer 2</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Express API</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Zod input checks, rubric grading, JSON schemas</p>
          </div>
          <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 relative">
            <ArrowRight className="hidden sm:block w-4 h-4 text-slate-400 absolute -left-3.5 top-1/2 -translate-y-1/2 bg-white dark:bg-slate-900" />
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">Layer 3</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Gemini API</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Server-side extraction, summaries, quizzes, plans</p>
          </div>
          <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 relative">
            <ArrowRight className="hidden sm:block w-4 h-4 text-slate-400 absolute -left-3.5 top-1/2 -translate-y-1/2 bg-white dark:bg-slate-900" />
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">Layer 4</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Cloud Firestore</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Owner-isolated subcollections with strict rules</p>
          </div>
        </div>
      </section>

      {/* Curriculum Objectives */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Course Objectives Mapping</h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {objectives.map((obj) => (
            <div key={obj.id} className="p-6 grid md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-4">
                <p className="font-mono text-xs text-blue-700 dark:text-blue-400 tabular-nums">
                  Objective {obj.id} · {obj.module}
                </p>
                <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {obj.title}
                </h3>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{obj.skills}</p>
              </div>
              <p className="md:col-span-8 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {obj.implementation}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* API Reference & Student Preferences */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">API Endpoints</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 text-left">
                  <th className="px-6 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 font-medium">Route</th>
                  <th className="px-6 py-2.5 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {endpoints.map((ep) => (
                  <tr key={ep.path}>
                    <td className="px-6 py-3 font-mono text-xs text-blue-700 dark:text-blue-400">{ep.method}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {ep.path}
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400">{ep.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Student Preferences</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Default goals saved privately to your Firestore profile.
          </p>
          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Display name
              </label>
              <input
                id="pref-name"
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="pref-goal" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Study goal
              </label>
              <input
                id="pref-goal"
                type="text"
                maxLength={160}
                value={examGoal}
                onChange={(e) => setExamGoal(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="pref-mins" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Daily study target (minutes)
              </label>
              <input
                id="pref-mins"
                type="number"
                min={10}
                max={480}
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
              {saved && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </span>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
