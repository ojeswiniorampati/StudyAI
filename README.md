# StudyAI — AI-Powered Personalized Learning & Assessment Platform

**Live Frontend:** [https://ais-pre-kpwxogqhrenpm5brmzaqcp-1001097933164.asia-east1.run.app](https://ais-pre-kpwxogqhrenpm5brmzaqcp-1001097933164.asia-east1.run.app)

StudyAI is a full-stack study companion and assessment platform that helps students transform lecture notes, textbooks, PDFs, and images into structured summaries, active-recall flashcards, rubric-graded quizzes, adaptive exam schedules, and visual learning analytics in one workspace.

---

## Features & Curriculum Mapping

1. **AI Learning Architecture** — Modular React + Vite frontend paired with a typed Express API server, server-side Gemini Interactions API, and owner-scoped Cloud Firestore persistence with Google Sign-In.
2. **Study Material Processing & Flashcards** — Upload `.pdf`, `.txt`, `.md`, `.csv`, or image files (or paste notes) to generate clean Markdown summaries, key concepts, focus topics, and interactive 3D active-recall flashcard decks with mastery tracking (`New`, `Learning`, `Mastered`).
3. **Intelligent Quiz & Assessment Engine** — Generate `Mixed`, `Multiple Choice`, `True / False`, or `Short Answer` quizzes at `Foundation`, `Standard`, or `Challenge` difficulty. Objective questions are graded deterministically, short answers are evaluated against rubrics, and weak topics are automatically surfaced and synced back to each study material.
4. **Adaptive Study Scheduling & Learning Analytics** — Manage upcoming exam dates and daily study budgets to generate prioritized multi-day study plans. Track quiz score trajectories, subject averages, flashcard retention, and topic mastery diagnostics using interactive charts.
5. **Full-Stack Integration & Security** — Request validation via Zod, synchronized client/database validation rules (`firebase-blueprint.json` and `firestore.rules`), structured error handling, and full light/dark mode support.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide React, React Markdown (`remark-gfm`)
- **Backend:** Express, Node.js, `@google/genai` (Gemini Interactions API), Zod
- **Database & Auth:** Firebase Authentication (Google Sign-In) & Cloud Firestore

---

## API Endpoints

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health check |
| `POST` | `/api/study/process` | Extract text, Markdown summary, and key concepts from uploaded files or notes |
| `POST` | `/api/study/flashcards` | Generate active-recall flashcards prioritized around weak topics |
| `POST` | `/api/study/quiz` | Generate multi-format quizzes with model answers and rubrics |
| `POST` | `/api/study/evaluate` | Score quiz submissions, grade short answers, and identify weak topics |
| `POST` | `/api/study/schedule` | Build an adaptive multi-day study plan aligned to exam dates |

---

## Data Model (Cloud Firestore)

All records are isolated per authenticated user under `/users/{userId}` and protected by owner-only security rules in `firestore.rules`:

- `/users/{userId}` — Profile and daily study preferences
- `/users/{userId}/materials/{materialId}` — Uploaded study materials, summaries, concepts, and weak topics
- `/users/{userId}/flashcards/{cardId}` — Active-recall flashcards and mastery status
- `/users/{userId}/quizzes/{quizId}` — Generated quizzes and question sets
- `/users/{userId}/attempts/{attemptId}` — Immutable graded quiz attempts and diagnostics
- `/users/{userId}/studyTasks/{taskId}` — Adaptive and manual study sessions
- `/users/{userId}/exams/{examId}` — Upcoming exam dates and target scores

---

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**  
   Copy `.env.example` to `.env` and fill in your values:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   APP_URL="http://localhost:3000"
   ```

3. **Run the development server**
   ```bash
   npm run dev
   ```
   The full-stack app (Express API + Vite frontend) starts on `http://localhost:3000`.

4. **Build for production**
   ```bash
   npm run build
   npm start
   ```

5. **Type-check & lint Firestore rules**
   ```bash
   npm run lint
   npx eslint firestore.rules
   ```

---

## Security Note

Please review and harden `firestore.rules` before sharing your deployment broadly, and never commit `.env` files or API keys to version control.
