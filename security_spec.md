# MockMate AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **PII Isolation**: User profile documents (`/users/{userId}`) contain emails and personal details and may only be read by the document owner (`uid == userId`) or a verified admin. Non-owner reads and unauthenticated reads are denied.
2. **No Self-Assigned Privileges**: A standard user cannot register with `role: "admin"`, `plan: "pro"`, or `accountStatus: "deactivated"`, nor mutate `role` or `accountStatus` on update.
3. **Monotonic Quota Enforcement**: A user updating `freeSessionsUsed` may only increment it by `+1` per completed session and may never decrement or reset it.
4. **Ownership & Parent Integrity**: Every `/interviews/{interviewId}` and `/notifications/{notificationId}` document must belong to an existing user in `/users/{uid}` and match `request.auth.uid` on creation.
5. **Terminal State Immutability**: Once an interview session is saved with `status: "completed"`, non-admin users cannot edit its transcript or scorecard scores.
6. **Verified Identity & Temporal Integrity**: All standard writes mandate `request.auth.token.email_verified == true` and strict server timestamps (`request.time`) for `createdAt`, `lastLoginAt`, and `updatedAt`.
7. **Strict Key Allowlists & Volumetric Caps**: Every collection enforces `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, regex path ID hardening, string `.size()` bounds, and bounded list sizes.
8. **Secure List Queries**: `allow list` rules explicitly evaluate `resource.data` without `get()` or `exists()` lookups.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Class | Collection | Adversarial Payload / Action | Expected Result |
|---|-------------|-----------|-----------------------------|-----------------|
| 1 | Self-Assigned Admin | `/users/{uid}` | Create user doc with `role: "admin"` as regular user | `PERMISSION_DENIED` |
| 2 | Shadow Field Injection | `/users/{uid}` | Update profile adding ghost key `isSuperAdmin: true` | `PERMISSION_DENIED` |
| 3 | Free-Tier Quota Reset | `/users/{uid}` | Update `freeSessionsUsed` from `2` back to `0` | `PERMISSION_DENIED` |
| 4 | Cross-User PII Read | `/users/{otherUid}` | Authenticated non-admin attempts `get` on another user | `PERMISSION_DENIED` |
| 5 | Unverified Email Spoof | `/users/{uid}` | Admin email with `email_verified: false` attempts read/write | `PERMISSION_DENIED` |
| 6 | Identity Spoofing | `/interviews/{id}` | Create interview with `userId: "victim-uid"` | `PERMISSION_DENIED` |
| 7 | Scorecard Tampering | `/interviews/{id}` | Owner updates completed interview `scorecard.overallScore: 100` | `PERMISSION_DENIED` |
| 8 | Resource Poisoning ID | `/interviews/{badId}` | Create doc with 200-char or `$bad!id` document ID | `PERMISSION_DENIED` |
| 9 | Oversized String DoW | `/notifications/{id}` | Create notification with 5,000-char `message` | `PERMISSION_DENIED` |
| 10 | Forged Timestamp | `/interviews/{id}` | Create interview with client-supplied past `createdAt` | `PERMISSION_DENIED` |
| 11 | Non-Admin Question Edit | `/questionBank/{id}` | Regular student creates/updates question bank entry | `PERMISSION_DENIED` |
| 12 | Cross-User List Scrape | `/interviews` | Regular user runs unscoped `list` query without `userId` filter | `PERMISSION_DENIED` |
