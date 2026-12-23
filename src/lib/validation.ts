/**
 * Shared validation constants synchronized verbatim with firebase-blueprint.json
 * and firestore.rules to guarantee outgoing Firestore payloads always pass rules.
 */

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const LIMITS = {
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 100,
  EXAM_GOAL_MAX: 160,
  TITLE_MAX: 140,
  TASK_TITLE_MAX: 160,
  SUBJECT_MAX: 80,
  TOPIC_MAX: 100,
  FILE_NAME_MAX: 180,
  CONTENT_PREVIEW_MAX: 15000,
  SUMMARY_MAX: 15000,
  KEY_CONCEPTS_MAX: 12,
  WEAK_TOPICS_MAX: 10,
  STRONG_TOPICS_MAX: 10,
  CONCEPT_ITEM_MAX: 140,
  FLASHCARD_FRONT_MAX: 600,
  FLASHCARD_BACK_MAX: 1500,
  QUIZ_QUESTIONS_MAX: 15,
  ATTEMPT_FEEDBACK_MAX: 1500,
  TASK_REASON_MAX: 400,
  EXAM_NOTES_MAX: 500,
} as const;

export function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function clampStringList(items: string[], maxItems: number, maxItemLen: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const clean = clampString(String(raw || ''), maxItemLen);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}

export function clampInt(value: number, min: number, max: number): number {
  const num = Number.isFinite(value) ? Math.round(value) : min;
  return Math.max(min, Math.min(max, num));
}

export function toIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ensureValidDate(input: string, fallbackOffsetDays = 0): string {
  const trimmed = input.trim();
  if (DATE_PATTERN.test(trimmed)) return trimmed;
  const dt = new Date();
  dt.setDate(dt.getDate() + fallbackOffsetDays);
  return toIsoDate(dt);
}

export function ensureOptionalDate(input: string): string {
  const trimmed = input.trim();
  return DATE_PATTERN.test(trimmed) ? trimmed : '';
}

export function ensureOptionalId(input: string): string {
  const trimmed = input.trim();
  return trimmed.length > 0 && trimmed.length <= LIMITS.ID_MAX && ID_PATTERN.test(trimmed) ? trimmed : '';
}

export function wordCountOf(text: string): number {
  const matches = text.trim().match(/\S+/g);
  return matches ? Math.min(matches.length, 200000) : 0;
}
