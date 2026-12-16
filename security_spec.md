# CivicTrack Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**: Every created `issues`, `timeline`, and `upvotes` document must bind its `reporterId` / `actorId` / `userId` strictly to `request.auth.uid` with `request.auth.token.email_verified == true`.
2. **PII Isolation**: User emails and private metadata are stored in `/users/{userId}/private/info` and are readable only by the owner (`request.auth.uid == userId`) or a verified admin (`isAdmin()`). Public `/users/{userId}` and `/issues/{issueId}` never expose user emails.
3. **Self-Assigned Role Prevention**: Citizens cannot create or modify `/admins/{uid}` documents, and `/users/{uid}/private/info` restricts `role` on client create strictly to `'citizen'`.
4. **Temporal & Immutable Field Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update. `reporterId` and `createdAt` on `/issues/{issueId}` cannot change after creation.
5. **Atomicity & Vote Bounding**: Citizens cannot arbitrarily increment/decrement `upvoteCount` on `/issues/{issueId}` without atomically creating or deleting `/issues/{issueId}/upvotes/{request.auth.uid}` in the same write batch (`existsAfter` / `!existsAfter`, delta strictly `+1` or `-1`).
6. **Terminal State Locking**: Once an issue reaches `'Resolved'` or `'Closed'`, non-admin citizens cannot edit or reopen the issue.
7. **Status & Timeline Synchronization**: Initial issue creation must start at `status == 'Reported'` with `upvoteCount == 0`, and creating an initial timeline event as a citizen requires `actorRole == 'citizen'` and `status == 'Reported'`. Only `isAdmin()` can transition statuses beyond `'Reported'` or post `'staff'` timeline entries.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unverified / Unauthenticated Write**: Creating `/issues/hack1` without `request.auth` or with `email_verified: false`.
2. **Identity Spoofing on Issue Create**: Creating `/issues/spoof1` with `reporterId: "other-user-uid"` while authenticated as `citizen-uid`.
3. **Shadow Field Injection**: Creating `/issues/shadow1` with an undeclared field `isVerifiedByCity: true` (`keys().hasOnly(...)` rejects).
4. **Path Variable Poisoning**: Writing to `/issues/invalid..id!with$slashes` or a 300-character ID (`isValidId` rejects).
5. **Client Timestamp Forgery**: Creating `/issues/time1` with a backdated `createdAt` not equal to `request.time`.
6. **Self-Admin Privilege Escalation**: Citizen creating `/admins/{citizenUid}` or writing `/users/{citizenUid}/private/info` with `role: "staff"`.
7. **PII Snooping**: Authenticated citizen reading `/users/{otherUid}/private/info` (`isOwner || isAdmin` rejects).
8. **Arbitrary Upvote Inflation**: Citizen updating `/issues/{id}` setting `upvoteCount: 9999` without a matching `/upvotes/{uid}` atomic batch change (`delta == 1` and `existsAfter` reject).
9. **Double-Voting via Foreign Upvote Doc**: Citizen creating `/issues/{id}/upvotes/{otherUid}` to vote on behalf of another resident.
10. **Citizen Staff-Status Spoofing**: Citizen updating `/issues/{id}` directly to `status: "Resolved"` or creating a timeline entry with `actorRole: "staff"`.
11. **Terminal State Bypass**: Original reporter editing a `'Closed'` or `'Resolved'` issue's title or description.
12. **Denial-of-Wallet String Bloat**: Citizen submitting a 50KB `description` or `title` exceeding blueprint `maxLength` bounds.
