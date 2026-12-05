/**
 * Security Rules Verification Suite for EWOTON Platform.
 * Covers the Dirty Dozen adversarial payloads against Firestore rules.
 */
export interface AdversarialPayloadCase {
  name: string;
  path: string;
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  auth?: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
}

export const dirtyDozenCases: AdversarialPayloadCase[] = [
  { name: 'Self-assigned super_admin on user create', path: 'users/attacker-1', op: 'create', expected: 'PERMISSION_DENIED', payload: { uid: 'attacker-1', role: 'super_admin' } },
  { name: 'Role escalation on user update', path: 'users/editor-1', op: 'update', expected: 'PERMISSION_DENIED', payload: { role: 'super_admin' } },
  { name: 'Unverified admin email spoof', path: 'releases/ground-zero', op: 'update', expected: 'PERMISSION_DENIED', auth: { email: 'divineakenak2@gmail.com', email_verified: false } },
  { name: 'Unauthenticated read of draft release', path: 'releases/unreleased-draft', op: 'get', expected: 'PERMISSION_DENIED', auth: null },
  { name: 'Shadow field injection on release', path: 'releases/ewotions', op: 'create', expected: 'PERMISSION_DENIED', payload: { title: 'Test', ghostField: true } },
  { name: 'Path ID poisoning with special chars', path: 'releases/bad..id$99', op: 'create', expected: 'PERMISSION_DENIED', payload: { title: 'Test' } },
  { name: 'Non-admin list of enquiries PII', path: 'enquiries', op: 'list', expected: 'PERMISSION_DENIED', auth: { uid: 'customer-1' } },
  { name: 'Non-admin list of subscribers PII', path: 'subscribers', op: 'list', expected: 'PERMISSION_DENIED', auth: { uid: 'customer-1' } },
  { name: 'Buyer mutating order paymentStatus to paid', path: 'orders/order-1', op: 'update', expected: 'PERMISSION_DENIED', payload: { paymentStatus: 'paid' } },
  { name: 'Buyer minting purchaseEntitlement directly', path: 'purchaseEntitlements/ent-1', op: 'create', expected: 'PERMISSION_DENIED', payload: { downloadsRemaining: 999 } },
  { name: 'Oversized 100KB message in enquiry', path: 'enquiries/enq-1', op: 'create', expected: 'PERMISSION_DENIED', payload: { message: 'x'.repeat(100000) } },
  { name: 'Forged createdAt timestamp', path: 'journal/post-1', op: 'create', expected: 'PERMISSION_DENIED', payload: { createdAt: '2020-01-01T00:00:00Z' } },
];
