# Security Summary

## Overview

Reviewed the EWOTON website and digital commerce backend to eliminate secret-scanning alerts when pushing to GitHub, verify that no private API keys or credentials appear in client code or tracked repository files, and enforce server-side authorization and payment integrity checks.

## Reviewed Files

- `/.gitignore`
- `/.env.example`
- `/firebase-applet-config.example.json`
- `/src/lib/firebase.ts`
- `/src/pages/StorePage.tsx`
- `/server.ts`
- `/firestore.rules`

## Issues Resolved

| Issue | Resolution | Status |
| --- | --- | --- |
| Firebase config file (`firebase-applet-config.json`) containing Google API key (`AIza...`) and local `storage/` ledger were not ignored by Git | Added `firebase-applet-config.json`, `firebase-applet-config.local.json`, debug logs, and `storage/` to `/.gitignore`; added sanitized `firebase-applet-config.example.json` and `VITE_FIREBASE_*` / `FIREBASE_*` variables in `/.env.example`. Note: commits already pushed to GitHub before this change still require cache/history removal (`Needs Follow-Up` below). | Fixed |
| Static import of `firebase-applet-config.json` in `src/lib/firebase.ts` and unconditional `fs.readFileSync` in `server.ts` would break builds/boot without the ignored JSON file | Updated `src/lib/firebase.ts` to read `VITE_FIREBASE_*` environment variables with an optional local glob fallback, and updated `server.ts` to read `FIREBASE_PROJECT_ID` / `FIRESTORE_DATABASE_ID` env vars first with an existence-checked fallback. | Fixed |
| Admin API endpoints (`/api/admin/*`) verified Firebase ID tokens and verified-email status but did not verify that the caller held an EWOTON staff role | Added `requireStaffRoles` middleware in `server.ts` that verifies `admins/{uid}` role membership via Firestore REST API (using the caller's Firebase ID token) or matches `BOOTSTRAP_ADMIN_EMAIL`, enforcing least-privilege roles per admin endpoint (`403` for regular signed-in users). | Fixed |
| Checkout initiation (`/api/payments/initiate`) accepted `discountPercent` directly from the client request body | Removed `discountPercent` trust from `server.ts` and `src/pages/StorePage.tsx`; `server.ts` now validates `discountCode` and authoritative catalog prices/download limits directly against Firestore before computing totals. | Fixed |
| M-Pesa callback endpoint did not verify gateway activation, live order status, or shared callback token, and CSV order export did not neutralize formula-prefixed cells | Added timing-safe `MPESA_WEBHOOK_SECRET` verification (when set), enforced live `mpesa` gateway/order matching on `/api/payments/webhook/mpesa`, increased order code entropy, and escaped leading formula characters in `/api/admin/orders/export`. | Fixed |

## Safeguards Verified

| Area | Safeguard | Status |
| --- | --- | --- |
| Tracked Repository Files & Client Bundle | All private credentials (`GEMINI_API_KEY`, `YOUTUBE_API_KEY`, `STRIPE_SECRET_KEY`, `PAYSTACK_SECRET_KEY`, `MPESA_*`, `PAYPAL_CLIENT_SECRET`, `DOWNLOAD_TOKEN_SECRET`, `MPESA_WEBHOOK_SECRET`) remain strictly in server-side `process.env`; zero `AIza...`, `sk_*`, or private keys exist in tracked files (`grep` verified). | Verified |
| Digital Download Fulfillment | Expiring HMAC-SHA256 tokens (`15 min`), timing-safe signature checks, paid-order email verification, download-count caps, and `safeId` + `path.resolve` directory confinement protect private audio files. | Verified |
| Payment Webhooks | Stripe (`stripe-signature`), Paystack (`x-paystack-signature`), and M-Pesa callbacks verify authenticity with `crypto.timingSafeEqual` on server secrets. | Verified |
| Firestore Access Control | `firestore.rules` enforces strict owner/staff RBAC, verified email checks, and schema validation on all collections. | Verified |

---

## PoC Verification

### 1. Eliminated Secret Key & Config Exposure in Tracked Git Files
- **Precondition**: `firebase-applet-config.json` (containing `"apiKey": "AIza..."`) and `storage/` (local ledger and private assets) were unignored, triggering GitHub secret alerts on push.
- **Verification**: Updated `/.gitignore` and ran a workspace-wide scan excluding `node_modules`, `dist`, and the gitignored `firebase-applet-config.json`. Zero API keys, Stripe/Paystack secret keys, or private credentials appeared in tracked files.
- **Follow-Up Action Needed for Existing Git History**: **Needs Follow-Up** — Because GitHub alerts on commits already pushed to your remote repository, run `git rm --cached firebase-applet-config.json` (plus `git rm -r --cached storage` if pushed), push a new commit, and restrict/rotate the flagged Firebase browser API key in Google Cloud Console (HTTP referrer restrictions to your domain) and close the GitHub Secret Scanning alert.

### 2. Server-Side Staff RBAC Enforcement on `/api/admin/*`
- **Precondition**: Previously, any signed-in Google account with `email_verified: true` received a `200 OK` from `/api/admin/commerce-summary` because `requireStaffAuth` did not check `admins/{uid}`.
- **Fix & Verification**: `requireStaffRoles` in `server.ts` checks `BOOTSTRAP_ADMIN_EMAIL` or queries `admins/{uid}` in Firestore using the verified bearer token and confirms membership in the route's allowed roles (`super_admin`, `artist_editor`, `manager`, `analyst`). Unauthenticated requests receive `401`; verified non-staff Firebase accounts receive `403`.

### 3. Authoritative Server-Side Discount & Price Verification on `/api/payments/initiate`
- **Precondition**: Submitting `{ "discountPercent": 90 }` in `POST /api/payments/initiate` without a valid discount code previously discounted the server-calculated order total.
- **Fix & Verification**: `POST /api/payments/initiate` rejects requests supplying `discountPercent > 0` without a valid `discountCode` (`400 Bad Request`), validates submitted `discountCode` directly against Firestore `discountCodes/{code}` (`active === true` and within `maxRedemptions`), and overrides client-supplied item pricing when matching `musicProducts/{id}` records exist in Firestore.
