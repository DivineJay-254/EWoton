import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check, Download, Lock, Play, ShieldCheck, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { db } from '../lib/firebase';
import { usePlatform } from '../context/PlatformContext';
import { usePlayer } from '../context/PlayerContext';
import { CurrencyCode, MusicEditionType, MusicProductRecord } from '../types/ewoton';
import { EditorialMedia } from '../components/EditorialMedia';
import { SILK_EASE, SilkHairline, SilkReveal } from '../components/EditorialMotion';

const EDITION_LABELS: { id: 'all' | MusicEditionType; label: string }[] = [
  { id: 'all', label: 'All Digital Editions' },
  { id: 'single_mp3', label: 'Singles (MP3)' },
  { id: 'premium_single', label: 'Premium Singles' },
  { id: 'ep', label: 'EPs' },
  { id: 'full_album', label: 'Full Albums' },
  { id: 'premium_bundle', label: 'Bundles' },
  { id: 'exclusive_collection', label: 'Collections' },
];

export const StorePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    musicProducts,
    merchProducts,
    siteSettings,
    releases,
    tracks,
    currency,
    setCurrency,
    formatPrice,
    cart,
    addToCart,
    clearCart,
    trackEvent,
  } = usePlatform();
  const { playTrack } = usePlayer();

  const [editionFilter, setEditionFilter] = useState<'all' | MusicEditionType>('all');
  const [selectedProduct, setSelectedProduct] = useState<MusicProductRecord | null>(null);
  const [gateways, setGateways] = useState({
    mpesa: false,
    stripe: false,
    paystack: false,
    paypal: false,
  });
  const [availableAudioAssets, setAvailableAudioAssets] = useState<string[]>([]);

  // Checkout state
  const showCheckout = searchParams.get('checkout') === '1';
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [paymentMethod, setPaymentMethod] = useState<'mpesa' | 'card_paystack' | 'card_stripe' | 'paypal'>('mpesa');
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [discountInput, setDiscountInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; percentOff: number } | null>(null);
  const [discountMsg, setDiscountMsg] = useState<string | null>(null);

  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [pendingInit, setPendingInit] = useState<{
    orderCode: string;
    initiationSig: string;
    mode: string;
    totalAmount: number;
    currency: CurrencyCode;
    paymentMethod: string;
  } | null>(null);

  useEffect(() => {
    fetch('/api/store/config')
      .then((r) => r.json())
      .then((d: { gateways?: typeof gateways; availableAudioAssets?: string[] }) => {
        if (d.gateways) setGateways(d.gateways);
        if (d.availableAudioAssets) setAvailableAudioAssets(d.availableAudioAssets);
      })
      .catch(() => {});
  }, []);

  const filteredMusic = musicProducts.filter(
    (p) => editionFilter === 'all' || p.editionType === editionFilter
  );

  const subtotal = cart.reduce(
    (sum, item) => sum + (item.product.prices[currency] ?? item.product.prices.KES) * item.quantity,
    0
  );
  const discountAmount = appliedDiscount
    ? Math.round((subtotal * appliedDiscount.percentOff) / 100)
    : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount);

  const formatNum = (amount: number) =>
    currency === 'KES'
      ? `KSh ${amount.toLocaleString()}`
      : currency === 'USD'
        ? `$${amount.toFixed(2)}`
        : currency === 'GBP'
          ? `£${amount.toFixed(2)}`
          : `€${amount.toFixed(2)}`;

  const handleApplyDiscount = async () => {
    const code = discountInput.trim().toUpperCase();
    if (!code) return;
    if (!db) {
      setDiscountMsg('Discount code lookup requires Firebase configuration.');
      return;
    }
    setDiscountMsg(null);
    try {
      const snap = await getDoc(doc(db, 'discountCodes', code));
      if (snap.exists() && snap.data().active === true) {
        const pct = Number(snap.data().percentOff) || 0;
        setAppliedDiscount({ code, percentOff: pct });
        setDiscountMsg(`Applied ${code} (${pct}% off).`);
      } else {
        setAppliedDiscount(null);
        setDiscountMsg('Discount code is invalid or inactive.');
      }
    } catch {
      setDiscountMsg('Unable to validate discount code right now.');
    }
  };

  const handleInitiateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setCheckoutBusy(true);
    setCheckoutError(null);
    trackEvent('checkout_start', '/store');

    try {
      const resp = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerEmail,
          currency,
          paymentMethod,
          mpesaPhone: paymentMethod === 'mpesa' ? mpesaPhone : undefined,
          discountCode: appliedDiscount?.code,
          items: cart.map((c) => ({
            productId: c.product.id,
            title: c.product.title,
            editionType: c.product.editionType,
            assetKey: c.product.assetKey,
            unitPrice: c.product.prices[currency] ?? c.product.prices.KES,
            quantity: c.quantity,
            downloadLimit: c.product.downloadLimit,
          })),
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        orderCode?: string;
        initiationSig?: string;
        mode?: string;
        checkoutUrl?: string | null;
        totalAmount?: number;
        currency?: CurrencyCode;
        paymentMethod?: string;
      };
      if (!resp.ok || !data.orderCode) {
        throw new Error(data.error || 'Checkout initiation failed');
      }

      // Mirror pending order in Firestore for authenticated tracking when signed in
      if (db) {
        try {
          await setDoc(doc(db, 'orders', data.orderCode), {
          orderCode: data.orderCode,
          customerEmail: customerEmail.trim().toLowerCase(),
          customerName: customerName.trim(),
          ...(user?.uid ? { customerUid: user.uid } : {}),
          currency,
          subtotal,
          discountAmount,
          totalAmount: data.totalAmount ?? finalTotal,
          ...(appliedDiscount?.code ? { discountCode: appliedDiscount.code } : {}),
          items: cart.map((c) => ({
            productId: c.product.id,
            title: c.product.title,
            quantity: c.quantity,
            unitPrice: c.product.prices[currency] ?? c.product.prices.KES,
          })),
          paymentMethod,
          paymentStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        } catch {
          // Guest order already stored securely on server ledger
        }
      }

      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      setPendingInit({
        orderCode: data.orderCode,
        initiationSig: data.initiationSig || '',
        mode: data.mode || 'gateway_not_configured',
        totalAmount: data.totalAmount ?? finalTotal,
        currency: data.currency || currency,
        paymentMethod: data.paymentMethod || paymentMethod,
      });
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to initiate payment');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleConfirmVerify = async (isTestConfirmation: boolean) => {
    if (!pendingInit) return;
    setCheckoutBusy(true);
    setCheckoutError(null);
    try {
      const resp = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: pendingInit.orderCode,
          initiationSig: pendingInit.initiationSig,
          confirmTestOrder: isTestConfirmation,
        }),
      });
      const data = (await resp.json()) as { verified?: boolean; error?: string };
      if (!resp.ok || !data.verified) {
        throw new Error(data.error || 'Payment verification pending');
      }
      trackEvent('purchase_complete', '/store', pendingInit.orderCode);
      clearCart();
      navigate(
        `/downloads/${pendingInit.orderCode}?email=${encodeURIComponent(
          customerEmail.trim().toLowerCase()
        )}`
      );
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setCheckoutBusy(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20 space-y-20">
      {/* Store Header & Currency Bar */}
      <SilkReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 border-b border-[#57504A]/30 pb-10">
        <div className="space-y-4 max-w-2xl">
          <SilkHairline />
          <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">
            Official Digital Commerce
          </p>
          <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8]">
            EWOTON Digital Music Store
          </h1>
          <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
            Purchase official digital singles, full-length albums, lossless WAV editions, and bundles directly from EWOTON. No account required—orders are delivered instantly via email-verified download links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1 border border-[#57504A]/45 p-1">
            {(['KES', 'USD', 'GBP', 'EUR'] as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCurrency(code)}
                className={`px-3 py-1.5 text-xs font-mono transition-colors ${
                  currency === code
                    ? 'bg-[#A88B62] text-[#090909] font-semibold'
                    : 'text-[#F1EEE8]/70 hover:text-[#F1EEE8]'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <Link
            to="/downloads"
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#57504A]/50 text-xs uppercase tracking-[0.18em] text-[#F1EEE8] hover:border-[#A88B62]"
          >
            <Download className="w-3.5 h-3.5 text-[#A88B62]" />
            <span>Retrieve Purchases</span>
          </Link>
        </div>
      </SilkReveal>

      {/* Checkout View if active */}
      {showCheckout && (
        <section className="border border-[#A88B62]/45 bg-[#171717] p-8 md:p-10 space-y-8">
          <div className="flex items-center justify-between border-b border-[#57504A]/30 pb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">
                Checkout · {currency}
              </p>
              <h2 className="font-serif text-3xl text-[#F1EEE8]">Complete Digital Purchase</h2>
            </div>
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="text-xs uppercase tracking-[0.18em] text-[#F1EEE8]/60 hover:text-[#F1EEE8]"
            >
              Continue Browsing
            </button>
          </div>

          {cart.length === 0 && !pendingInit ? (
            <p className="text-sm text-[#F1EEE8]/70">
              Your bag is currently empty. Add a release below to proceed to checkout.
            </p>
          ) : pendingInit ? (
            <div className="space-y-6 max-w-2xl">
              <div className="border border-[#A88B62]/40 bg-[#090909] p-6 space-y-3">
                <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">
                  Order Created · {pendingInit.orderCode}
                </p>
                <h3 className="font-serif text-2xl text-[#F1EEE8]">
                  Awaiting Payment Verification ({formatNum(pendingInit.totalAmount)})
                </h3>
                {pendingInit.mode === 'gateway_not_configured' ? (
                  <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
                    Live payment-provider keys for <span className="uppercase font-mono">{pendingInit.paymentMethod}</span> are not yet configured in server environment variables. You may complete this order as a <span className="text-[#A88B62]">Staging Test Receipt</span> to verify end-to-end download entitlement delivery, or configure live keys in <code className="font-mono text-xs">.env</code> for real settlement.
                  </p>
                ) : (
                  <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
                    Complete the payment prompt on your device or gateway window, then verify settlement below.
                  </p>
                )}
              </div>

              {checkoutError && <p className="text-xs text-[#A88B62]">{checkoutError}</p>}

              <div className="flex flex-wrap gap-4">
                {pendingInit.mode === 'gateway_not_configured' ? (
                  <button
                    type="button"
                    disabled={checkoutBusy}
                    onClick={() => void handleConfirmVerify(true)}
                    className="px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors disabled:opacity-50"
                  >
                    {checkoutBusy ? 'Verifying...' : 'Confirm Staging Test Order & Unlock Downloads'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={checkoutBusy}
                    onClick={() => void handleConfirmVerify(false)}
                    className="px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors disabled:opacity-50"
                  >
                    {checkoutBusy ? 'Checking Gateway...' : 'Verify Payment & Unlock Downloads'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleInitiateCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-7 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                      Delivery Email (No Account Required) *
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="receipt@domain.com"
                      className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                    />
                  </div>
                </div>

                {/* Payment Methods */}
                <div className="space-y-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                    Payment Method
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        id: 'mpesa' as const,
                        label: 'M-Pesa (Kenya)',
                        note: currency === 'KES' ? (gateways.mpesa ? 'Daraja Live' : 'Requires KES · Gateway ready for keys') : 'Switch currency to KES',
                        disabled: currency !== 'KES',
                      },
                      {
                        id: 'card_paystack' as const,
                        label: 'Visa / Mastercard (Paystack)',
                        note: gateways.paystack ? 'Paystack Live' : 'Ready for Paystack secret key',
                        disabled: false,
                      },
                      {
                        id: 'card_stripe' as const,
                        label: 'Visa / Mastercard (Stripe)',
                        note: gateways.stripe ? 'Stripe Live' : 'Ready for Stripe secret key',
                        disabled: false,
                      },
                      {
                        id: 'paypal' as const,
                        label: 'PayPal',
                        note: gateways.paypal ? 'PayPal Live' : 'Subject to merchant configuration',
                        disabled: false,
                      },
                    ].map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        disabled={pm.disabled}
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`text-left p-4 border transition-colors ${
                          paymentMethod === pm.id
                            ? 'border-[#A88B62] bg-[#090909]'
                            : 'border-[#57504A]/40 bg-[#090909]/40'
                        } disabled:opacity-40`}
                      >
                        <p className="text-sm text-[#F1EEE8] font-medium">{pm.label}</p>
                        <p className="text-xs text-[#F1EEE8]/55 mt-0.5">{pm.note}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'mpesa' && (
                  <div className="space-y-2">
                    <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                      M-Pesa Phone Number (Kenya) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={mpesaPhone}
                      onChange={(e) => setMpesaPhone(e.target.value)}
                      placeholder="07XXXXXXXX or 2547XXXXXXXX"
                      className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] font-mono focus:outline-none focus:border-[#A88B62]"
                    />
                  </div>
                )}
              </div>

              {/* Order Summary */}
              <div className="lg:col-span-5 border border-[#57504A]/35 bg-[#090909] p-6 space-y-5">
                <h3 className="font-serif text-2xl text-[#F1EEE8]">Order Summary</h3>
                <div className="divide-y divide-[#57504A]/25">
                  {cart.map(({ product, quantity }) => (
                    <div key={product.id} className="py-3 flex justify-between text-sm">
                      <span className="text-[#F1EEE8]/85">
                        {product.title} × {quantity}
                      </span>
                      <span className="font-mono tabular-nums text-[#F1EEE8]">
                        {formatNum((product.prices[currency] ?? product.prices.KES) * quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Discount Code */}
                <div className="flex gap-2 pt-2">
                  <input
                    type="text"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="Discount code"
                    className="flex-1 bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleApplyDiscount()}
                    className="px-4 py-2 border border-[#57504A]/50 text-xs uppercase tracking-[0.16em] text-[#F1EEE8] hover:border-[#A88B62]"
                  >
                    Apply
                  </button>
                </div>
                {discountMsg && <p className="text-xs text-[#A88B62]">{discountMsg}</p>}

                <div className="border-t border-[#57504A]/30 pt-4 space-y-2 text-sm">
                  <div className="flex justify-between text-[#F1EEE8]/65">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatNum(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[#A88B62]">
                      <span>Discount ({appliedDiscount?.code})</span>
                      <span className="font-mono tabular-nums">-{formatNum(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg text-[#F1EEE8] pt-2 border-t border-[#57504A]/25">
                    <span>Total ({currency})</span>
                    <span className="font-mono tabular-nums font-semibold">{formatNum(finalTotal)}</span>
                  </div>
                </div>

                {checkoutError && <p className="text-xs text-[#A88B62]">{checkoutError}</p>}

                <button
                  type="submit"
                  disabled={checkoutBusy}
                  className="w-full py-3.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#F1EEE8] transition-colors disabled:opacity-50"
                >
                  {checkoutBusy ? 'Initiating Payment...' : `Pay ${formatNum(finalTotal)}`}
                </button>

                <div className="flex items-center gap-2 text-[11px] text-[#F1EEE8]/50">
                  <ShieldCheck className="w-4 h-4 text-[#A88B62] shrink-0" />
                  <span>
                    Server-verified payment & expiring download entitlement. No card details are stored.
                  </span>
                </div>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Edition Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 border-y border-[#57504A]/30 py-4">
        {EDITION_LABELS.map((ed) => {
          const active = editionFilter === ed.id;
          return (
            <button
              key={ed.id}
              type="button"
              onClick={() => setEditionFilter(ed.id)}
              className={`relative px-4 py-2 text-xs uppercase tracking-[0.16em] transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'text-[#090909] font-medium'
                  : 'border border-[#57504A]/35 text-[#F1EEE8]/70 hover:text-[#F1EEE8]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="store-tab-silk"
                  transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                  className="absolute inset-0 bg-[#A88B62]"
                />
              )}
              <span className="relative z-10">{ed.label}</span>
            </button>
          );
        })}
      </div>

      {/* Digital Music Products Grid */}
      <section className="space-y-8">
        {filteredMusic.length === 0 ? (
          <div className="border border-[#57504A]/30 bg-[#171717]/40 p-10 text-center space-y-2">
            <p className="font-serif text-2xl text-[#F1EEE8]">No Editions Listed in This Category</p>
            <p className="text-sm text-[#F1EEE8]/60">
              Future digital editions added by EWOTON management will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            {filteredMusic.map((prod, idx) => {
              const masterReady = availableAudioAssets.includes(prod.assetKey);
              return (
                <SilkReveal key={prod.id} delay={(idx % 3) * 0.08}>
                  <article className="h-full border border-[#57504A]/35 hover:border-[#A88B62]/60 bg-[#171717]/45 flex flex-col justify-between transition-all duration-500 hover:-translate-y-1 group">
                    <div>
                      <div
                        className="cursor-pointer overflow-hidden"
                        onClick={() => setSelectedProduct(prod)}
                      >
                        <EditorialMedia
                          src={prod.artworkUrl}
                          alt={prod.title}
                          title={prod.title}
                          subtitle={prod.formats.join(' / ')}
                          aspectClass="aspect-square"
                          className="transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                      </div>
                    <div className="p-6 space-y-3">
                      <p className="text-xs text-[#F1EEE8]/55">
                        <span className="uppercase tracking-[0.16em] text-[#A88B62]">
                          {prod.editionType.replace(/_/g, ' ')}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{prod.formats.join(' + ')}</span>
                        {prod.isSuggestedPrice && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>Proposed Price</span>
                          </>
                        )}
                      </p>
                      <h2
                        onClick={() => setSelectedProduct(prod)}
                        className="font-serif text-2xl text-[#F1EEE8] cursor-pointer hover:text-[#A88B62] transition-colors"
                      >
                        {prod.title}
                      </h2>
                      <p className="text-sm text-[#F1EEE8]/65 leading-relaxed">
                        {prod.description}
                      </p>
                      <p className="text-[11px] text-[#F1EEE8]/45 flex items-center gap-1.5">
                        {masterReady ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#A88B62]" />
                            <span>Master audio ready in private vault</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Awaiting master audio upload by management</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-4 border-t border-[#57504A]/25 flex items-center justify-between gap-4">
                    <span className="font-mono text-lg tabular-nums text-[#F1EEE8]">
                      {formatPrice(prod.prices)}
                    </span>
                    <div className="flex items-center gap-2">
                      {prod.previewTrackTitle && (
                        <button
                          type="button"
                          onClick={() => {
                            const matchedTrack = tracks.find(
                              (t) =>
                                t.title.toLowerCase() === prod.previewTrackTitle?.toLowerCase()
                            );
                            playTrack({
                              id: matchedTrack?.id || prod.id,
                              title: prod.previewTrackTitle || prod.title,
                              subtitle: `EWOTON · ${prod.title}`,
                              artworkUrl: prod.artworkUrl,
                              previewAudioUrl: matchedTrack?.previewAudioUrl,
                              releaseSlug: prod.releaseId,
                            });
                          }}
                          aria-label={`Preview ${prod.title}`}
                          className="p-2.5 border border-[#57504A]/50 text-[#F1EEE8] hover:border-[#A88B62]"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => addToCart(prod)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.16em] font-semibold hover:bg-[#F1EEE8] transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Add to Bag</span>
                      </button>
                    </div>
                    </div>
                  </article>
                </SilkReveal>
              );
            })}
          </div>
        )}
      </section>

      {/* Product Detail Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: SILK_EASE }}
            className="fixed inset-0 z-50 bg-[#090909]/92 backdrop-blur-md flex items-center justify-center p-6 overflow-y-auto"
            role="dialog"
            aria-label={selectedProduct.title}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.36, ease: SILK_EASE }}
              className="max-w-3xl w-full bg-[#171717] border border-[#57504A]/45 p-8 grid grid-cols-1 md:grid-cols-12 gap-8"
            >
              <div className="md:col-span-5">
                <EditorialMedia
                  src={selectedProduct.artworkUrl}
                  alt={selectedProduct.title}
                  title={selectedProduct.title}
                  aspectClass="aspect-square"
                />
              </div>
              <div className="md:col-span-7 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                      {selectedProduct.editionType.replace(/_/g, ' ')}
                    </p>
                    <h2 className="font-serif text-3xl text-[#F1EEE8] mt-1">
                      {selectedProduct.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/60 hover:text-[#F1EEE8]"
                  >
                    Close
                  </button>
                </div>
                <p className="text-sm text-[#F1EEE8]/75 leading-relaxed">
                  {selectedProduct.description}
                </p>
                {selectedProduct.releaseId && (
                  <div className="text-xs text-[#F1EEE8]/60 space-y-1">
                    <p className="uppercase tracking-[0.16em] text-[#A88B62]">Included Release</p>
                    <p>
                      {releases.find((r) => r.id === selectedProduct.releaseId)?.title ||
                        selectedProduct.releaseId}{' '}
                      · Up to {selectedProduct.downloadLimit} secure downloads
                    </p>
                  </div>
                )}
                <div className="pt-4 border-t border-[#57504A]/30 flex items-center justify-between">
                  <span className="font-mono text-2xl tabular-nums text-[#F1EEE8]">
                    {formatPrice(selectedProduct.prices)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(selectedProduct);
                      setSelectedProduct(null);
                    }}
                    className="px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors"
                  >
                    Add to Bag
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Physical Merchandise Storefront (Honest Coming-Soon State until Admin Publishes Merch) */}
      <SilkReveal className="border-t border-[#57504A]/30 pt-16 space-y-8">
        <div className="space-y-2">
          <SilkHairline />
          <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">Merchandise</p>
          <h2 className="font-serif text-3xl lg:text-4xl text-[#F1EEE8]">Official Apparel & Objects</h2>
        </div>

        {merchProducts.length === 0 || siteSettings.storeComingSoonMerch ? (
          <div className="border border-[#57504A]/35 bg-[#171717]/40 p-10 md:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">Coming Soon</p>
              <h3 className="font-serif text-2xl text-[#F1EEE8]">
                Official EWOTON Merchandise Capsule in Preparation
              </h3>
              <p className="text-sm text-[#F1EEE8]/65">
                Physical editions and limited apparel are not yet announced. Subscribe to the mailing list in the footer to receive the first release dispatch.
              </p>
            </div>
            <Link
              to="/contact?category=brand_partnership"
              className="px-5 py-2.5 border border-[#A88B62]/60 text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors shrink-0"
            >
              Merch & Brand Enquiries
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {merchProducts.map((item) => (
              <div key={item.id} className="border border-[#57504A]/35 bg-[#171717]/45 p-5 space-y-4">
                <EditorialMedia
                  src={item.imageUrl}
                  alt={item.title}
                  title={item.title}
                  aspectClass="aspect-[4/3]"
                />
                <h3 className="font-serif text-2xl text-[#F1EEE8]">{item.title}</h3>
                <p className="text-sm text-[#F1EEE8]/65">{item.description}</p>
                <div className="flex justify-between items-center pt-2">
                  <span className="font-mono tabular-nums text-[#F1EEE8]">
                    KSh {item.priceKes.toLocaleString()}
                  </span>
                  <span className="text-xs text-[#F1EEE8]/55">
                    {item.stockCount > 0 ? `${item.stockCount} in stock` : 'Sold out'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </SilkReveal>
    </div>
  );
};
