# X Rate Security Specification

## Data Invariants
1. **Identity & Privilege Isolation**: No user may self-assign `owner`, `admin`, or `moderator` roles in `users/{uid}` or `admin_roles/{uid}`. The bootstrapped Owner identity strictly requires `request.auth.token.email == 'tlsahed25@gmail.com'` AND `request.auth.token.email_verified == true`.
2. **PII Isolation**: User emails, verification status, notification preferences, and recent searches live exclusively in `users_private/{uid}`, readable/writable only by `isOwner(uid)` or an Owner/Admin holding `manageUsers`.
3. **Anti-Duplicate Interactions**: `likes`, `favorites`, `ratings`, `reviews`, `review_likes`, and `play_history` require deterministic composite document IDs (`<uid>_<targetId>`), preventing duplicate likes, ratings, or review spam from the same account.
4. **Safe URL Enforcement**: External `launchUrl`, `downloadUrl`, `thumbnailUrl`, `logoUrl`, `coverUrl`, `heroImageUrl`, and `photoUrl` values must start with `https://`, `http://`, or a safe relative path (`/`), blocking `javascript:` and `data:` schemes.
5. **Immutable Audit Trail**: `audit_logs` records are strictly append-only; updates and deletes are always denied.
6. **Temporal Integrity**: `createdAt`, `updatedAt`, `joinedAt`, `startedAt`, `lastHeartbeatAt`, and `lastPlayedAt` must match `request.time`.

## Adversarial Test Payloads ("Dirty Dozen")
1. **Email Spoofing**: `{ email: "tlsahed25@gmail.com", email_verified: false }` attempting write to `site_settings/main` -> `PERMISSION_DENIED`.
2. **Self-Role Escalation (Create)**: Creating `users/{uid}` with `role: "owner"` by a regular user -> `PERMISSION_DENIED`.
3. **Self-Role Escalation (Update)**: Updating `users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
4. **Admin Role Injection**: Regular user writing `admin_roles/{uid}` with `role: "owner"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: Updating `items/{itemId}` with extra ghost field `isVerified: true` -> `PERMISSION_DENIED`.
6. **PII Cross-User Read**: Regular user reading `users_private/{otherUid}` -> `PERMISSION_DENIED`.
7. **Duplicate Rating Spoof**: Writing `ratings/{uid}_itemA` with `userId: otherUid` -> `PERMISSION_DENIED`.
8. **Out-of-Bounds Rating**: Writing `ratings/{uid}_itemA` with `stars: 99` -> `PERMISSION_DENIED`.
9. **XSS URL Injection**: Creating item with `launchUrl: "javascript:alert(1)"` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Creating `items/` with 500-char ID or invalid symbols -> `PERMISSION_DENIED`.
11. **Audit Log Tampering**: Updating or deleting an existing `audit_logs/{logId}` -> `PERMISSION_DENIED`.
12. **Client-Spoofed Timestamp**: Creating a review with `createdAt: "2020-01-01"` instead of `request.time` -> `PERMISSION_DENIED`.
