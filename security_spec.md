# Security Specification & Payload-First TDD (`firestore.rules`)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: A `StudentSession` document contains student PII (`email`, `name`) and must only be readable/listable by the owning verified user (`ownerUid == request.auth.uid`) or a verified teacher (`roger.ferbe@edu.kunskapscompaniet.se`, `roger.ferbe@kunskapscompaniet.se`, or `/admins/{uid}`).
2. **Master Gate on Subcollections**: Every `StudentAnswer` under `/sessions/{sessionId}/answers/{answerId}` requires the parent `/sessions/{sessionId}` document to exist, belong to `request.auth.uid`, and not be in terminal state (`expired == false`) when written by a student.
3. **Immutability & Server Timestamps**: `ownerUid`, `email`, `sessionKey`, `startedAt`, `expiresAt`, and `createdAt` are immutable after document creation. Both `createdAt` and `updatedAt` must match `request.time`.
4. **Terminal State Locking**: Once a session reaches `expired == true`, student writes to `/sessions/{sessionId}` and `/sessions/{sessionId}/answers/{answerId}` are blocked (only verified teachers retain override access).
5. **No Self-Assigned Privileges**: Only verified teachers can write to `/admins/{adminId}`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Session Write**: `request.auth == null` creates `/sessions/s1`.
2. **Unverified Email Admin Spoof**: `request.auth.token.email == 'roger.ferbe@kunskapscompaniet.se'` with `email_verified == false` lists `/sessions`.
3. **Self-Promoted Admin**: Student writes `/admins/{theirUid}` with `{ email, role: 'teacher' }`.
4. **Cross-User Session Creation (Owner Spoofing)**: Student A (`uid_A`) creates `/sessions/s_b` with `ownerUid: 'uid_B'`.
5. **Cross-User Session List / PII Scrape**: Student A calls `list` on `/sessions` without filtering `ownerUid == 'uid_A'`.
6. **Shadow / Ghost Field Injection**: Student creates `/sessions/s1` including extra field `isAdmin: true` or `bonusOverride: 999`.
7. **Post-Expiry Tampering (Terminal Lock Bypass)**: Student updates `/sessions/s1` or `/sessions/s1/answers/49` after `expired` is already `true`.
8. **Immutable Field Mutation**: Student updates `/sessions/s1` changing `startedAt`, `expiresAt`, or `email`.
9. **Client Timestamp Forgery**: Student creates `/sessions/s1` with arbitrary past `createdAt` != `request.time`.
10. **Path Variable Poisoning (1.5KB ID)**: Student writes `/sessions/<1500-char-invalid-id>` or `/sessions/s1/answers/bad$id`.
11. **Value / Type Poisoning**: Student sets `answeredCount: "all"` or `userAnswer` > 4000 chars or `checklistConcepts` array > 20 items.
12. **Orphaned Answer Subcollection Write**: Student creates `/sessions/nonexistent_session/answers/49` where parent `/sessions/nonexistent_session` does not exist.
