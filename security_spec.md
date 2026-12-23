# StudyAI Firestore Security Specification

## 1. Data Invariants
1. Every document lives strictly under `/users/{userId}` and requires `request.auth.uid == userId`, `request.auth.token.email_verified == true`, and `data.ownerId == request.auth.uid`.
2. Document IDs match `^[a-zA-Z0-9_\-]+$` and are bounded to 128 characters.
3. No shadow/unknown fields are accepted on `create` (`hasAll` + `hasOnly`).
4. All `update` paths validate full entity shape via `isValid[Entity](incoming())`, enforce immutable `ownerId` and `createdAt`, require `updatedAt == request.time`, and restrict mutations via `affectedKeys().hasOnly(...)`.
5. `Flashcard` and `Quiz` creation requires the referenced `materialId` document to exist under the same user (`exists(...)`).
6. `QuizAttempt` creation requires the referenced `quizId` document to exist and `QuizAttempt` records are strictly immutable (no `update` allowed).
7. All arrays (`keyConcepts`, `weakTopics`, `strongTopics`, `questions`, `answers`) are strictly bounded in size and check element 0 type when non-empty.
8. Every `list` query evaluates `isOwner(userId) && resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/alice/materials/mat_1`.
2. Unverified email user (`email_verified: false`) attempting `create` on `/users/alice/materials/mat_1`.
3. Cross-tenant read: `bob` querying `list` on `/users/alice/materials`.
4. Identity spoofing: `bob` creating `/users/bob/materials/mat_1` with `ownerId: "alice"`.
5. Shadow field injection: `alice` creating `/users/alice/materials/mat_1` with extra field `isAdmin: true`.
6. Invalid ID poisoning: `alice` creating `/users/alice/materials/bad$id/with/symbols`.
7. Timestamp spoofing: `alice` creating `/users/alice/exams/exam_1` with client-forged `createdAt: 2020-01-01`.
8. Orphaned flashcard: `alice` creating `/users/alice/flashcards/fc_1` pointing to nonexistent `materialId: "missing"`.
9. Unbounded array attack: `alice` creating `/users/alice/quizzes/q_1` with 25 questions (> 15 max).
10. Quiz attempt mutation: `alice` attempting `update` on immutable `/users/alice/attempts/att_1` to alter `score: 100`.
11. Value poisoning on update: `alice` updating `/users/alice/studyTasks/t_1` with `durationMinutes: 99999`.
12. Owner reassignment on update: `alice` updating `/users/alice/exams/exam_1` changing `ownerId: "bob"`.
