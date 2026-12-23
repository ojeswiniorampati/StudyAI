import { ArrowRight, BookOpen, Calendar, LineChart, ShieldCheck } from 'lucide-react';

interface SignInViewProps {
  onSignIn: () => void;
  loading: boolean;
  error: string | null;
}

const curriculumSteps = [
  {
    number: '01',
    title: 'Learning Architecture',
    detail: 'Unified React, Express, Gemini, and Cloud Firestore design mapped to student workflows.',
  },
  {
    number: '02',
    title: 'Material Processing & Flashcards',
    detail: 'Upload PDFs, images, or notes to generate structured Markdown summaries and active-recall decks.',
  },
  {
    number: '03',
    title: 'Intelligent Quiz Assessment',
    detail: 'Multiple-choice, true/false, and rubric-graded short-answer exams with weak-topic detection.',
  },
  {
    number: '04',
    title: 'Adaptive Scheduling & Analytics',
    detail: 'Exam-aware study plans paired with score trends, mastery ratios, and topic gap analysis.',
  },
  {
    number: '05',
    title: 'Full-Stack Deployment',
    detail: 'Validated API contracts, hardened database security rules, and persistent cloud storage.',
  },
];

export function SignInView({ onSignIn, loading, error }: SignInViewProps) {
  return (
    <div className="min-h-screen bg-[#F8F9FB] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between gap-8">
        <span className="font-display text-xl font-semibold tracking-tight whitespace-nowrap shrink-0">
          StudyAI
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
          <a href="#workflow" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Workflow
          </a>
          <a href="#curriculum" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Curriculum
          </a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 pb-20 pt-6 lg:pt-12">
        <section className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-blue-700 dark:text-blue-400">
              Personalized Learning &amp; Assessment Platform
            </p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl font-semibold leading-[1.08] tracking-tight text-slate-900 dark:text-slate-50">
              Turn raw notes into exam-ready mastery.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
              Upload lecture notes, textbooks, or PDFs in one calm academic workspace. Generate concise summaries, active-recall flashcards, rubric-graded quizzes, and adaptive schedules synced to your cloud account.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Private Cloud Firestore sync · No setup required
              </span>
            </div>

            {error && (
              <p className="mt-4 text-sm text-red-700 dark:text-red-400" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 min-h-[300px] lg:min-h-[420px]">
              <img
                src="/src/assets/images/hero_study_desk_1798030017541.jpg"
                alt="Sunlit university library desk with textbook, laptop, and cobalt notebook"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        <section
          id="workflow"
          className="mt-16 grid sm:grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 py-8 gap-8"
        >
          <div>
            <BookOpen className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">Structured Summaries</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Distill pasted notes or PDF uploads into organized Markdown guides and core concepts.
            </p>
          </div>
          <div>
            <ShieldCheck className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">Rubric-Graded Quizzes</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Assess comprehension across multiple choice, true/false, and short-answer prompts.
            </p>
          </div>
          <div>
            <Calendar className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">Adaptive Schedules</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Prioritize weak topics automatically around your exam calendar and daily study budget.
            </p>
          </div>
          <div>
            <LineChart className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">Learning Analytics</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Track quiz score trajectories, flashcard mastery, and subject gaps over time.
            </p>
          </div>
        </section>

        <section id="curriculum" className="mt-16">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Built around the five core objectives
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Every module in the StudyAI workspace maps directly to a milestone in the applied AI engineering curriculum.
            </p>
          </div>

          <div className="mt-8 divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
            {curriculumSteps.map((step) => (
              <div key={step.number} className="py-5 grid sm:grid-cols-12 gap-3 sm:gap-6 items-baseline">
                <span className="sm:col-span-1 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {step.number}
                </span>
                <h3 className="sm:col-span-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {step.title}
                </h3>
                <p className="sm:col-span-7 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
