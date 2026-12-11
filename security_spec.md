# Security Specification & Payload-First TDD (`firestore.rules`)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: A `StudentSession` document contains student PII (`email`, `name`) and must only be readable/listable by the owning verified user (`ownerUid == request.auth.uid`) or a verified teacher (`roger.ferbe@edu.kunskapscompaniet.se`, `roger.ferbe@kunskapscompaniet.se`, or `/admins/{uid}`).
2. **Master Gate on Subcollections**: Every `StudentAnswer` under `/sessions/{sessionId}/answers/{answerId}` requires the parent `/sessions/{sessionId}` document to exist, belong to `request.auth.uid`, and not be in terminal state (`expired == false`) when written by a student. Every `SpartaCommand` under `/spartaChallenges/{challengeId}/commands/{commandId}` requires the parent `/spartaChallenges/{challengeId}` document to exist and the writer to be either `p1Uid` or `p2Uid` matching their declared `role`.
3. **Immutability & Server Timestamps**: `ownerUid`, `email`, `sessionKey`, `startedAt`, `expiresAt`, and `createdAt` on sessions (and `challengeId`, `p1Uid`, `createdAt` on Sparta challenges) are immutable after document creation. Both `createdAt` and `updatedAt` must match `request.time`.
4. **Terminal State Locking**: Once a session reaches `expired == true`, student writes to `/sessions/{sessionId}` and `/sessions/{sessionId}/answers/{answerId}` are blocked. Once a Sparta challenge reaches `status == 'finished'`, updates to `/spartaChallenges/{challengeId}` are completely blocked; rematches create a new challenge document and link via a validated `rematch` command pointing to an existing `nextChallengeId`.
5. **No Self-Assigned Privileges & No PII in Challenges**: Only verified teachers can write to `/admins/{adminId}`. `/spartaChallenges` stores only gameplay handles (`p1Name`, `p2Name`) and UIDs, never email addresses, and forbids `list` queries (`allow list: if false`).

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Session or Challenge Write**: `request.auth == null` creates `/sessions/s1` or `/spartaChallenges/sp-123`.
2. **Unverified Email Admin Spoof**: `request.auth.token.email == 'roger.ferbe@kunskapscompaniet.se'` with `email_verified == false` lists `/sessions`.
3. **Self-Promoted Admin**: Student writes `/admins/{theirUid}` with `{ email, role: 'teacher' }`.
4. **Cross-User Session/Challenge Creation (Owner Spoofing)**: User A (`uid_A`) creates `/sessions/s_b` with `ownerUid: 'uid_B'` or `/spartaChallenges/sp-1` with `p1Uid: 'uid_B'`.
5. **Cross-User List / Scrape**: Student A calls `list` on `/sessions` without filtering `ownerUid == 'uid_A'`, or any user calls `list` on `/spartaChallenges`.
6. **Shadow / Ghost Field Injection**: User creates/updates `/sessions/s1` or `/spartaChallenges/sp-1` including extra field `isAdmin: true` or `bonusOverride: 999`.
7. **Post-Expiry / Post-Finish Tampering (Terminal Lock Bypass)**: Student updates `/sessions/s1` after `expired == true`, or player updates `/spartaChallenges/sp-1` after `status == 'finished'`.
8. **Immutable Field Mutation**: Student updates `/sessions/s1` changing `startedAt`/`email`, or `p2` updates `/spartaChallenges/sp-1` changing `p1Uid`, `p2Uid`, or `syncWorld`.
9. **Client Timestamp Forgery**: User creates `/sessions/s1` or `/spartaChallenges/sp-1` with arbitrary past `createdAt` != `request.time`.
10. **Path Variable Poisoning (1.5KB ID)**: User writes `/sessions/<1500-char-invalid-id>` or `/spartaChallenges/bad$id`.
11. **Value / Type Poisoning**: User sets `answeredCount: "all"`, `p1Name` > 40 chars, `status: "hacked"`, or `unlockedKws` > 10 items.
12. **Orphaned / Unauthorized Subcollection Write**: User C (not `p1Uid`/`p2Uid`) writes `/spartaChallenges/sp-1/commands/cmd-1`, or `p2` impersonates `role: 'p1'`, or writes a `rematch` pointing to a nonexistent `nextChallengeId`.
