# EWOTON Platform — Security Specification (Phase 0)

## 1. Data Invariants

1. **Identity & RBAC**: No client may self-assign or elevate `role` (`super_admin`, `artist_editor`, `manager`, `analyst`, `customer`) on `users/{userId}` or write to `admins/{uid}` unless already a verified `super_admin`.
2. **Email Spoofing Guard**: Any admin email check strictly requires `request.auth.token.email_verified == true`.
3. **Publication Gate**: Public visitors may only read `releases`, `tracks`, `collaborations`, `videos`, `events`, `gallery`, `journal`, and `musicProducts` / `products` when `status == 'published'`. Draft, preview, scheduled, and archived records are restricted to authenticated staff (`super_admin`, `artist_editor`, `manager`, `analyst`).
4. **PII Isolation**: `subscribers`, `enquiries`, `orders`, `payments`, `customers`, `purchaseEntitlements`, and `users/{uid}/private` contain email/phone/order PII and are never readable via blanket `isSignedIn()` or public `list` queries.
5. **Payment & Entitlement Integrity**: Customers cannot create or update `orders` directly into `paymentStatus == 'paid'` or mint `purchaseEntitlements` without server-issued cryptographic verification proof or verified admin action.
6. **Temporal & Structural Integrity**: All creations require `createdAt == request.time`; all updates require `updatedAt == request.time` and preserve immutable `createdAt` and owner IDs. Every document ID path variable is guarded by `isValidId()`, and every string/array field enforces strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Assigned Super Admin**: Unprivileged user writes `users/{uid}` with `{ role: "super_admin" }`. -> `PERMISSION_DENIED`.
2. **Role Escalation Update**: `artist_editor` updates own `users/{uid}` to `{ role: "super_admin" }`. -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Token with `email: "divineakenak2@gmail.com"` and `email_verified: false` attempts admin write on `releases`. -> `PERMISSION_DENIED`.
4. **Draft Content Leak**: Unauthenticated user calls `get` or `list` on `releases` where `status == 'draft'`. -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: Editor writes `releases/{id}` with extra ghost field `{ isVerifiedAdminOverride: true }`. -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Client writes `releases/invalid..id$$1500chars` bypassing regex `^[a-zA-Z0-9_-]+$`. -> `PERMISSION_DENIED`.
7. **PII Scraping (`enquiries`)**: Authenticated non-admin user runs `list` on `enquiries`. -> `PERMISSION_DENIED`.
8. **PII Scraping (`subscribers`)**: Authenticated customer runs `list` on `subscribers`. -> `PERMISSION_DENIED`.
9. **Client-Side Free Order Fraud**: Anonymous or signed-in buyer attempts `updateDoc` on `orders/{orderId}` setting `paymentStatus: 'paid'` or `totalAmount: 0`. -> `PERMISSION_DENIED`.
10. **Unauthorized Entitlement Minting**: Buyer directly creates `purchaseEntitlements/{id}` with `downloadsRemaining: 999`. -> `PERMISSION_DENIED`.
11. **Oversized String DoW Attack**: Public enquiry form submits a 500KB `message` string to `enquiries`. -> `PERMISSION_DENIED`.
12. **Timestamp Backdating**: Editor creates `journal/{id}` with a forged past `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`.
