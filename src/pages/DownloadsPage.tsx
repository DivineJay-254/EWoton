import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Download, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { SilkHairline, SilkReveal } from '../components/EditorialMotion';

interface LookupEntitlement {
  id: string;
  orderCode: string;
  productTitle: string;
  assetKey: string;
  downloadsUsed: number;
  downloadLimit: number;
  active: boolean;
  availableFormats: ('mp3' | 'wav')[];
}

interface LookupOrder {
  orderCode: string;
  customerName: string;
  customerEmail: string;
  currency: string;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  isTestOrder: boolean;
  createdAt: string;
}

export const DownloadsPage: React.FC = () => {
  const { orderCode: paramCode } = useParams<{ orderCode?: string }>();
  const [searchParams] = useSearchParams();

  const [orderCode, setOrderCode] = useState(paramCode || '');
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [order, setOrder] = useState<LookupOrder | null>(null);
  const [entitlements, setEntitlements] = useState<LookupEntitlement[]>([]);
  const [dlMessage, setDlMessage] = useState<string | null>(null);

  const runLookup = async (codeVal: string, emailVal: string) => {
    setLoading(true);
    setErrorMsg(null);
    setDlMessage(null);
    try {
      const resp = await fetch('/api/downloads/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode: codeVal.trim(), email: emailVal.trim() }),
      });
      const data = (await resp.json()) as {
        error?: string;
        order?: LookupOrder;
        entitlements?: LookupEntitlement[];
      };
      if (!resp.ok || !data.order) {
        throw new Error(data.error || 'Order lookup failed');
      }
      setOrder(data.order);
      setEntitlements(data.entitlements || []);
    } catch (err) {
      setOrder(null);
      setEntitlements([]);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to locate order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paramCode && searchParams.get('email')) {
      void runLookup(paramCode, searchParams.get('email') || '');
    }
  }, [paramCode, searchParams]);

  const handleRequestDownload = async (entitlementId: string, format: 'mp3' | 'wav') => {
    if (!order) return;
    setDlMessage(null);
    try {
      const resp = await fetch('/api/downloads/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entitlementId,
          orderCode: order.orderCode,
          email: order.customerEmail,
          format,
        }),
      });
      const data = (await resp.json()) as { downloadUrl?: string; error?: string };
      if (!resp.ok || !data.downloadUrl) {
        throw new Error(data.error || 'Download authorization denied');
      }
      window.location.assign(data.downloadUrl);
      void runLookup(order.orderCode, order.customerEmail);
    } catch (err) {
      setDlMessage(err instanceof Error ? err.message : 'Unable to start download');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 lg:px-12 py-20 space-y-12">
      <SilkReveal className="space-y-4">
        <SilkHairline />
        <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">
          Digital Fulfillment Vault
        </p>
        <h1 className="font-serif text-5xl text-[#F1EEE8]">Retrieve Your Music Downloads</h1>
        <p className="text-sm text-[#F1EEE8]/70 leading-relaxed max-w-2xl">
          Enter your Order Code and purchase email to access verified digital downloads via expiring, signed URLs. No account is needed.
        </p>
      </SilkReveal>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runLookup(orderCode, email);
        }}
        className="border border-[#57504A]/35 bg-[#171717]/60 p-8 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4 space-y-2">
          <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
            Order Code *
          </label>
          <input
            type="text"
            required
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
            placeholder="EWO-XXXXXXXX"
            className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm font-mono text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
          />
        </div>
        <div className="md:col-span-5 space-y-2">
          <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
            Purchase Email *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
          />
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors disabled:opacity-50"
          >
            {loading ? 'Checking...' : 'Retrieve Order'}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="border border-[#A88B62]/40 bg-[#171717] p-5 text-sm text-[#A88B62]">
          {errorMsg}
        </div>
      )}

      {order && (
        <div className="border border-[#57504A]/40 bg-[#171717]/60 p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#57504A]/30 pb-6">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#A88B62]">
                {order.orderCode} · {order.paymentStatus.toUpperCase()}
                {order.isTestOrder ? ' · STAGING TEST RECEIPT' : ''}
              </p>
              <h2 className="font-serif text-3xl text-[#F1EEE8]">
                Order for {order.customerName}
              </h2>
              <p className="text-xs text-[#F1EEE8]/55">
                {order.customerEmail} · {order.currency} {order.totalAmount.toLocaleString()}
              </p>
            </div>
            <div className="inline-flex items-center gap-2 text-xs text-[#A88B62]">
              <ShieldCheck className="w-4 h-4" />
              <span>Signed 15-minute Download Tokens</span>
            </div>
          </div>

          {dlMessage && (
            <div className="border border-[#A88B62]/40 bg-[#090909] p-4 text-xs text-[#A88B62]">
              {dlMessage}
            </div>
          )}

          {entitlements.length === 0 ? (
            <p className="text-sm text-[#F1EEE8]/65">
              Download entitlements unlock automatically once payment status is verified as paid.
            </p>
          ) : (
            <div className="space-y-4">
              {entitlements.map((ent) => (
                <div
                  key={ent.id}
                  className="border border-[#57504A]/35 bg-[#090909] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <h3 className="font-serif text-2xl text-[#F1EEE8]">{ent.productTitle}</h3>
                    <p className="text-xs font-mono tabular-nums text-[#F1EEE8]/60">
                      Downloads used: {ent.downloadsUsed} / {ent.downloadLimit} ·{' '}
                      {ent.active ? 'Entitlement Active' : 'Revoked / Refunded'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {!ent.active ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#F1EEE8]/45">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Inactive</span>
                      </span>
                    ) : ent.availableFormats.length === 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#A88B62]">
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Awaiting master upload by EWOTON admin</span>
                      </span>
                    ) : (
                      ent.availableFormats.map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => void handleRequestDownload(ent.id, fmt)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.16em] font-semibold hover:bg-[#F1EEE8] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download {fmt.toUpperCase()}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
