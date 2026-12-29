# Security Specification — AI Learning Experience

## 1. Data Invariants

1. **Zero Public Response Access**: Unauthenticated participants and non-admin signed-in users can NEVER `get`, `list`, `update`, or `delete` any document under `/responses/{responseId}` or `/responses/{responseId}/private/{contactId}`.
2. **Public Submission Only (`isTest == false`)**: Unauthenticated participants can ONLY `create` a new `/responses/{responseId}` document with `status == 'completed'`, `isTest == false`, `submittedAt == request.time`, and strict allowlisted keys. Only a verified Admin can create `isTest == true` test records.
3. **PII Isolation (Split Collection)**: Optional Group G personal information (fullName, organization, email, consentToContact) is isolated in `/responses/{responseId}/private/contact` with Admin-only read/list/delete.
4. **Admin Authorization Integrity**: Admin identity is verified exclusively via `request.auth != null && request.auth.token.email_verified == true` AND either the bootstrapped owner email (`tritam100974@gmail.com`) OR an existing document at `/admins/$(request.auth.uid)`. Never rely on client claims or unverified emails.
5. **Immutable Responses**: Once created, responses cannot be modified (`allow update: if false`). Admins may delete erroneous/test records.
6. **Settings & Questions Governance**: `/settings/{settingId}` allows `get` only on `brand` and `survey`; writes require `isAdmin()` and strict key/type/size validation with `updatedAt == request.time`. `/questions/{questionId}` allows public `get`/`list` for rendering the survey; writes require `isAdmin()`.
7. **ID Poisoning & Payload Size Guards**: Every single-doc path validates `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and every string/list/map enforces upper size bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Public Response Read**: Anonymous `getDoc('/responses/resp-1')` → `PERMISSION_DENIED`.
2. **Public Response List Scraping**: Anonymous `getDocs('/responses')` → `PERMISSION_DENIED`.
3. **Non-Admin Authenticated Scrape**: Signed-in Google user `random@gmail.com` running `getDocs('/responses')` → `PERMISSION_DENIED`.
4. **Unverified Admin Email Spoof**: Token `{ email: 'tritam100974@gmail.com', email_verified: false }` → `PERMISSION_DENIED`.
5. **Test Data Injection by Public**: Anonymous create `/responses/abc` with `isTest: true` → `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Anonymous create `/responses/abc` with extra field `isAdmin: true` → `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: Anonymous create `/responses/abc` with `submittedAt: '2020-01-01T00:00:00Z'` → `PERMISSION_DENIED`.
8. **ID Poisoning**: Anonymous create `/responses/bad id with spaces!` or `> 128` chars → `PERMISSION_DENIED`.
9. **Oversized Payload / Denial of Wallet**: Anonymous create `/responses/abc` with `submissionCode` of 500 chars → `PERMISSION_DENIED`.
10. **Response Tampering**: Anonymous or Admin `updateDoc('/responses/resp-1', { npsScore: 10 })` → `PERMISSION_DENIED`.
11. **PII Subcollection Leak**: Non-admin `getDoc('/responses/resp-1/private/contact')` → `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Non-admin `setDoc('/admins/myUid', { email: 'evil@test.com', role: 'owner', ... })` → `PERMISSION_DENIED`.
