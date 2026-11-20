# Firestore Security Specification (`krmu-campus-platform`)

## 1. Core Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched is denied (`match /{document=**} { allow read, write: if false; }`).
2. **Server-Enforced Roles (RBAC)**: Only an existing `admin` (or verified bootstrapped admin `harshdager857@gmail.com`) may assign or modify roles (`applicant`, `student`, `moderator`, `staff`, `admin`) in `/users/{userId}`. Clients creating their own profile are strictly constrained to `role == 'applicant'`.
3. **Private Escalations**: Public visitors and non-staff users cannot read or list `/escalations/{escalationId}` (except verified users reading/deleting only escalations whose `userId` matches their own `request.auth.uid`). Only verified `staff` or `admin` can list all escalations and advance `status`.
4. **Terminal State Lock on Escalations**: Once an escalation reaches `status == 'Resolved'`, non-admin staff cannot overwrite it; only `admin` may override.
5. **Signed-In-Only Persistence for Profiles, Trackers & Assessments**: Guest users retain localStorage state; Firestore `/student_profiles/{userId}`, `/trackers/{userId}`, and `/assessments/{assessmentId}` are readable/writable strictly by the verified owner (`request.auth.uid`).
6. **Immutable Consents**: Consent records in `/consents/{consentId}` must set `accepted == true` and `createdAt == request.time`, cannot be updated after creation, and can only be read or deleted by the verified owner or `staff`/`admin`.
7. **Privacy-Safe Analytics Events**: `/analytics_events/{eventId}` strictly rejects any unexpected fields (`hasOnly(['eventType', 'module', 'label', 'createdAt'])`), forbids PII fields (`name`, `email`, `phone`, `userId`, `query`), validates `createdAt == request.time`, and restricts reads strictly to `staff` or `admin`.
8. **Student Account Linking, Numeric Enrollment Unlock & Record Isolation (Demo-grade verification)**: `/enrollments/{userId}` stores each signed-in user's chosen programme, simulated fee payment reference (`feeStatus == 'simulated_paid'`), and 64-char SHA-256 hash (`rollNumberHash`) of their emailed numeric roll or admission number (`^[0-9]{6,12}$`). `/student_links/{userId}` can only be read by the verified Google owner (`request.auth.uid`) or `staff`/`admin`, and writes require an atomic batch matching `enrollments/{uid}.verified == true` and `users/{uid}.portalUnlocked == true` (`Demo-grade verification` on Starter Tier). `/student_records/{rollNumber}` and `/roster/{rollNumber}` forbid public `list` queries and allow `get` only to `staff`/`admin` or the verified student whose `student_links/{uid}.rollNumber` matches `rollNumber` (students may update only `programme`, `courses`, `fees`, `updatedAt` on their own linked record).
9. **Zero-PII Roster Lookup**: `/roster_lookup/{rollNumber}` stores only `rollNumber`, `isDemo`, and `updatedAt` (no PII), forbids `list` enumeration, and restricts reads to verified students, moderators, staff, and admins, and creates to `staff`/`admin` or verified users with an `/enrollments/{uid}` record verified in the same batch (`^[0-9]{6,12}$`).
10. **Verified Student Service Tickets**: `/student_service_tickets/{ticketId}` requires verified student status (`isVerifiedStudent()`) or `staff`/`admin` for reads/lists/writes, matching `userId == request.auth.uid`, matching `student_links/{uid}.rollNumber`, initial `status == 'Submitted'`, and terminal `'Resolved'` lock unless overridden by `admin`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected `PERMISSION_DENIED`)
1. **Privilege Escalation on Signup**: `POST /users/{uid}` with `role: "admin"` or `"staff"` by a non-admin user.
2. **Self-Promotion via Update**: `PATCH /users/{uid}` changing `role` from `"applicant"` to `"staff"`.
3. **Ghost Field Injection on User Profile**: `PATCH /users/{uid}` adding `{ isVerified: true, staffBypass: true }`.
4. **Email Verification Spoof**: Attempt admin write with `email: "harshdager857@gmail.com"` when `email_verified: false`.
5. **Public Visitor Reading Escalations**: Unauthenticated `get` or `list` on `/escalations`.
6. **Cross-User Escalation Read**: Signed-in `applicant` (`uid_A`) attempting `get` on an escalation owned by `uid_B`.
7. **Escalation Status Bypass on Create**: Creating an escalation with `status: "Resolved"` directly instead of `"Pending"`.
8. **Modifying Resolved Escalation**: Staff updating an already `"Resolved"` escalation without `admin` role.
9. **Resource Poisoning / Oversized ID**: Writing `/escalations/<200-char-invalid-id>` or `query` > 1000 chars.
10. **Cross-User Profile / Tracker Read or Write**: `uid_A` attempting `get` or `set` on `/student_profiles/{uid_B}` or `/trackers/{uid_B}`.
11. **Mutating Historical Consent**: Signed-in owner attempting `update` on `/consents/{consentId}` to alter timestamp or purpose.
12. **PII Leak in Analytics Events**: Logging `/analytics_events/{id}` with `{ eventType: "module_opened", email: "test@example.com", phone: "9876543210" }` or an unauthenticated `list` on `/analytics_events`.
13. **Cross-Student Record Read**: Signed-in student linked to `DEMO-001` attempting `get` on `/student_records/DEMO-002` or `list` on `/student_records`.
14. **Roster Enumeration / Hijack**: Non-staff user calling `list` on `/roster` or `/roster_lookup`, or attempting to overwrite `linkedUid` on an already claimed real roster entry.
15. **Student Record Tampering**: Signed-in student attempting `update` on `/student_records/{rollNumber}` to alter attendance percentages or exam results.
16. **Service Ticket Spoofing**: Creating `/student_service_tickets/{id}` for another `rollNumber` not linked to `request.auth.uid`, or with initial `status: "Resolved"`.

## 3. Campus Community Invariants (12 Collections)
11. **Verified Student Gate & 18+ Guidelines**: Access to `profiles`, `groups`, `memberships`, `follows`, `posts`, `comments`, `likes`, `topics`, `notifications`, `blocks`, and `reports` requires a verified user (`email_verified == true`) linked to a roster roll number in `/student_links/{uid}` (or `staff`/`admin`), plus `age18PlusVerified == true` and `guidelinesAccepted == true` on profile creation.
12. **Zero Images, Zero DMs, Zero Relationship Status, No Unrequested Contact PII**: `profiles` and `posts`/`comments` strictly enforce `hasOnly(...)` key allowlists forbidding image URLs, file attachments, DMs, or `relationshipStatus`. Profile section visibilities default to `'only_me'` (`contactHidden == true`).
13. **Admin-Controlled Faculty & Club Accounts**: Students creating `/profiles/{uid}` can only set `accountType in ['student', 'senior']`. Only `admin` may create `'faculty'` or `'club'` accounts (beyond the fixed `demo_*` seed IDs).
14. **Blocking Enforced in Rules**: `blocks/{blockerUid}__{blockedUid}` strictly verifies `blockerUid == request.auth.uid`. `follows`, `comments`, `likes`, and `notifications` check `!isBlockedPair(...)` so blocked users cannot follow, comment, like, or notify each other.
15. **Faculty Verification Integrity**: Students creating `achievement` posts must set `facultyVerified == false`. Only verified `faculty` profiles or `staff`/`admin` can update `facultyVerified` to `true`.
16. **Group Visibility & Membership Sync**: Creating a `group` or joining a `public`/`private` group enforces membership status transitions (`active`, `pending`, `invited`); only active group admins can approve requests or invite members.
17. **Private Notifications, Reports & Immutable Moderation Log**: `notifications` are readable/updatable only by `recipientUid`; `reports` are readable only by `staff`/`admin` or `reporterUid`; `moderation_log` is strictly readable/creatable only by `moderator`/`staff`/`admin` and cannot be updated or deleted.

## 4. Campus Community Adversarial Payloads (Expected `PERMISSION_DENIED`)
17. **Unlinked Visitor Reading Community**: Signed-in user without `/student_links/{uid}` attempting `list` or `get` on `/profiles`, `/posts`, or `/groups`.
18. **Self-Creating Faculty or Club Account**: Student creating `/profiles/{uid}` with `accountType: "faculty"` or `"club"`.
19. **Ghost Fields / Pilot Policy Bypass**: Creating `/profiles/{uid}` with `relationshipStatus: "Single"` or `/posts/{id}` with `imageUrl: "https://..."`.
20. **Under-18 or Guidelines Bypass**: Creating `/profiles/{uid}` with `age18PlusVerified: false` or `guidelinesAccepted: false`.
21. **Self-Verifying Achievement**: Student creating or updating `/posts/{id}` with `facultyVerified: true`.
22. **Blocked User Interaction**: User A attempting to create `/follows`, `/comments`, `/likes`, or `/notifications` targeting User B when `/blocks/{B}__{A}` or `/blocks/{A}__{B}` exists.
23. **Cross-User Notification Read**: Student attempting `get` or `list` on `/notifications` belonging to another `recipientUid`.
24. **Report Enumeration / Tampering**: Student attempting `list` on `/reports` of other users or updating report `status` to `'Resolved'`.
25. **Moderation Log Tampering**: Non-moderator reading `/moderation_log`, or moderator attempting `update`/`delete` on `/moderation_log/{id}`.

