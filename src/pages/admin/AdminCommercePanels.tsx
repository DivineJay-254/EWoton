import React, { useEffect, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Download, RefreshCw, Shield, Trash2, Upload } from 'lucide-react';
import { auth, handleFirestoreError, OperationType, requireDb } from '../../lib/firebase';
import {
  CurrencyCode,
  DiscountCodeRecord,
  EnquiryRecord,
  MerchProductRecord,
  MusicEditionType,
  MusicProductRecord,
  PublicationStatus,
  SiteSettingsRecord,
  StaffRole,
  SubscriberRecord,
} from '../../types/ewoton';

interface CommerceOrder {
  id: string;
  orderCode: string;
  customerEmail: string;
  customerName: string;
  currency: CurrencyCode;
  totalAmount: number;
  feeAmount: number;
  netAmount: number;
  paymentMethod: string;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  isTestOrder: boolean;
  items: Array<{ productId: string; title: string; quantity: number }>;
  createdAt: string;
}

interface CommerceSummary {
  orders: CommerceOrder[];
  uploadedAssets: Record<string, Array<{ filename: string; format: 'mp3' | 'wav'; sizeBytes: number }>>;
  gateways: { mpesa: boolean; stripe: boolean; paystack: boolean; paypal: boolean; youtube: boolean };
}

interface CommercePanelsProps {
  section: string;
  staffRole: StaffRole;
  isSuperAdmin: boolean;
  canManageOps: boolean;
  siteSettings: SiteSettingsRecord;
  musicProducts: MusicProductRecord[];
  merchProducts: MerchProductRecord[];
  discountCodes: DiscountCodeRecord[];
  subscribers: SubscriberRecord[];
  enquiries: EnquiryRecord[];
  analyticsCounts: Record<string, number>;
  staffUsers: Array<{ uid: string; email: string; role: StaffRole }>;
  releaseCount: number;
  onReload: () => Promise<void>;
  onConfirmDelete: (label: string, action: () => Promise<void>) => void;
}

export const AdminCommercePanels: React.FC<CommercePanelsProps> = ({
  section,
  isSuperAdmin,
  canManageOps,
  siteSettings,
  musicProducts,
  merchProducts,
  discountCodes,
  subscribers,
  enquiries,
  analyticsCounts,
  staffUsers,
  releaseCount,
  onReload,
  onConfirmDelete,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const [summary, setSummary] = useState<CommerceSummary | null>(null);

  // Music Product pricing edit / creation
  const [mpTitle, setMpTitle] = useState('');
  const [mpEdition, setMpEdition] = useState<MusicEditionType>('single_mp3');
  const [mpAssetKey, setMpAssetKey] = useState('');
  const [mpKes, setMpKes] = useState(100);
  const [mpUsd, setMpUsd] = useState(1);
  const [mpGbp, setMpGbp] = useState(0.8);
  const [mpEur, setMpEur] = useState(0.9);
  const [mpLimit, setMpLimit] = useState(5);
  const [mpEditingId, setMpEditingId] = useState<string | null>(null);

  // Audio upload state
  const [uploadAssetKey, setUploadAssetKey] = useState('patikana-single-mp3');
  const [uploadFormat, setUploadFormat] = useState<'mp3' | 'wav'>('mp3');
  const [uploadingAudio, setUploadingAudio] = useState(false);

  // Discount code state
  const [dcCode, setDcCode] = useState('');
  const [dcPct, setDcPct] = useState(15);

  // Merch state
  const [merchTitle, setMerchTitle] = useState('');
  const [merchPrice, setMerchPrice] = useState(2500);
  const [merchStock, setMerchStock] = useState(20);
  const [merchDesc, setMerchDesc] = useState('');

  // Settings state
  const [settingsForm, setSettingsForm] = useState<SiteSettingsRecord>(siteSettings);

  // Role assignment state
  const [roleUid, setRoleUid] = useState('');
  const [roleEmail, setRoleEmail] = useState('');
  const [roleName, setRoleName] = useState<StaffRole>('artist_editor');

  const showSaved = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4500);
  };

  const fetchCommerceSummary = async () => {
    try {
      const token = await auth?.currentUser?.getIdToken();
      if (!token) return;
      const resp = await fetch('/api/admin/commerce-summary', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        setSummary((await resp.json()) as CommerceSummary);
      }
    } catch {
      // Ignore network errors
    }
  };

  useEffect(() => {
    void fetchCommerceSummary();
  }, [section]);

  const handleSaveMusicProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const id =
      mpEditingId ||
      `mp-${mpTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}`;
    const existing = musicProducts.find((m) => m.id === id);
    try {
      await setDoc(doc(requireDb(), 'musicProducts', id), {
        releaseId: existing?.releaseId || '',
        title: mpTitle.trim(),
        editionType: mpEdition,
        description: existing?.description || 'Official digital music download edition.',
        artworkUrl: existing?.artworkUrl || '',
        formats: mpEdition === 'premium_single' || mpEdition === 'premium_bundle' || mpEdition === 'exclusive_collection' ? ['MP3', 'WAV'] : ['MP3'],
        prices: {
          KES: Number(mpKes),
          USD: Number(mpUsd),
          GBP: Number(mpGbp),
          EUR: Number(mpEur),
        },
        isSuggestedPrice: false,
        downloadLimit: Number(mpLimit) || 5,
        previewTrackTitle: existing?.previewTrackTitle || mpTitle.trim(),
        assetKey: mpAssetKey.trim() || id,
        status: 'published' as PublicationStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMpEditingId(null);
      setMpTitle('');
      setMpAssetKey('');
      await onReload();
      showSaved('Digital music product pricing saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `musicProducts/${id}`);
    }
  };

  const handleUploadMasterAudio = async (file: File) => {
    setUploadingAudio(true);
    try {
      const token = await auth?.currentUser?.getIdToken();
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const resp = await fetch('/api/admin/upload-audio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token || ''}`,
        },
        body: JSON.stringify({
          assetKey: uploadAssetKey,
          format: uploadFormat,
          base64Data,
        }),
      });
      const data = (await resp.json()) as { error?: string; sizeBytes?: number };
      if (!resp.ok) throw new Error(data.error || 'Upload failed');
      await fetchCommerceSummary();
      showSaved(`Master ${uploadFormat.toUpperCase()} uploaded to private vault (${data.sizeBytes} bytes).`);
    } catch (err) {
      showSaved(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleSaveDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = dcCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 2) return;
    try {
      await setDoc(doc(requireDb(), 'discountCodes', code), {
        code,
        percentOff: Number(dcPct),
        active: true,
        redemptions: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDcCode('');
      await onReload();
      showSaved(`Discount code ${code} created.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `discountCodes/${code}`);
    }
  };

  const handleSaveMerch = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `merch-${merchTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}`;
    try {
      await setDoc(doc(requireDb(), 'products', id), {
        title: merchTitle.trim(),
        description: merchDesc.trim(),
        priceKes: Number(merchPrice),
        stockCount: Number(merchStock),
        variants: ['Standard'],
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMerchTitle('');
      setMerchDesc('');
      await onReload();
      showSaved('Merchandise item saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    }
  };

  const handleRefundOrder = async (orderCode: string) => {
    try {
      const token = await auth?.currentUser?.getIdToken();
      const resp = await fetch('/api/admin/refund', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token || ''}`,
        },
        body: JSON.stringify({ orderCode }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Refund failed');
      await fetchCommerceSummary();
      showSaved(`Order ${orderCode} refunded and download entitlements revoked.`);
    } catch (err) {
      showSaved(err instanceof Error ? err.message : 'Refund error');
    }
  };

  const handleExportOrdersCsv = async () => {
    const token = await auth?.currentUser?.getIdToken();
    const resp = await fetch('/api/admin/orders/export', {
      headers: { Authorization: `Bearer ${token || ''}` },
    });
    if (!resp.ok) return;
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ewoton-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(requireDb(), 'siteSettings', 'public'), {
        ...settingsForm,
        updatedAt: serverTimestamp(),
      });
      await onReload();
      showSaved('Site settings & SEO defaults saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteSettings/public');
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = roleUid.trim();
    const email = roleEmail.trim().toLowerCase();
    if (!uid || !email || roleName === 'customer') return;
    try {
      await setDoc(doc(requireDb(), 'admins', uid), {
        uid,
        email,
        role: roleName,
        assignedBy: auth?.currentUser?.email || 'super_admin',
        createdAt: serverTimestamp(),
      });
      setRoleUid('');
      setRoleEmail('');
      await onReload();
      showSaved(`Assigned ${roleName} role to ${email}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
    }
  };

  // Compute honest sales analytics distinguishing live vs test vs pending vs refunded
  const orders = summary?.orders || [];
  const livePaidOrders = orders.filter((o) => o.paymentStatus === 'paid' && !o.isTestOrder);
  const testPaidOrders = orders.filter((o) => o.paymentStatus === 'paid' && o.isTestOrder);
  const pendingOrders = orders.filter((o) => o.paymentStatus === 'pending');
  const refundedOrders = orders.filter((o) => o.paymentStatus === 'refunded');

  const liveRevenueByCurrency = livePaidOrders.reduce<Record<string, number>>((acc, o) => {
    acc[o.currency] = (acc[o.currency] || 0) + o.totalAmount;
    return acc;
  }, {});

  const testRevenueByCurrency = testPaidOrders.reduce<Record<string, number>>((acc, o) => {
    acc[o.currency] = (acc[o.currency] || 0) + o.totalAmount;
    return acc;
  }, {});

  return (
    <div className="space-y-8">
      {notice && (
        <div className="border border-[#A88B62]/60 bg-[#171717] px-5 py-3 text-xs text-[#A88B62]">
          {notice}
        </div>
      )}

      {/* OVERVIEW & ANALYTICS */}
      {section === 'overview' && (
        <div className="space-y-10">
          <div className="border-b border-[#57504A]/30 pb-4 flex items-center justify-between">
            <div>
              <h2 className="font-serif text-3xl text-[#F1EEE8]">Overview & Sales Analytics</h2>
              <p className="text-xs text-[#F1EEE8]/55">
                Live Firestore counts and payment-verified revenue separation (Actual Receipts vs Staging Tests vs Pending vs Refunds).
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchCommerceSummary()}
              className="inline-flex items-center gap-2 px-3 py-2 border border-[#57504A]/45 text-xs uppercase text-[#F1EEE8]/80"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {/* Real KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="border border-[#57504A]/35 bg-[#171717]/60 p-5 space-y-1">
              <p className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/55">Releases</p>
              <p className="font-mono text-3xl tabular-nums text-[#F1EEE8]">{releaseCount}</p>
            </div>
            <div className="border border-[#57504A]/35 bg-[#171717]/60 p-5 space-y-1">
              <p className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/55">Subscribers</p>
              <p className="font-mono text-3xl tabular-nums text-[#F1EEE8]">
                {subscribers.filter((s) => s.status === 'subscribed').length}
              </p>
            </div>
            <div className="border border-[#57504A]/35 bg-[#171717]/60 p-5 space-y-1">
              <p className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/55">Open Enquiries</p>
              <p className="font-mono text-3xl tabular-nums text-[#A88B62]">
                {enquiries.filter((e) => e.status === 'new').length}
              </p>
            </div>
            <div className="border border-[#57504A]/35 bg-[#171717]/60 p-5 space-y-1">
              <p className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/55">Verified Orders</p>
              <p className="font-mono text-3xl tabular-nums text-[#F1EEE8]">
                {livePaidOrders.length + testPaidOrders.length}
              </p>
            </div>
          </div>

          {/* Financial Separation Table */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-[#57504A]/35 bg-[#171717]/45 p-6 space-y-3">
              <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                Revenue Breakdown by Settlement Type
              </p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-2 border-b border-[#57504A]/20">
                  <span className="text-[#F1EEE8]/75">Actual Live Gateway Receipts ({livePaidOrders.length})</span>
                  <span className="font-mono tabular-nums text-[#F1EEE8]">
                    {Object.keys(liveRevenueByCurrency).length === 0
                      ? '0'
                      : Object.entries(liveRevenueByCurrency).map(([c, v]) => `${c} ${v}`).join(' · ')}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#57504A]/20">
                  <span className="text-[#F1EEE8]/75">Staging Test Receipts ({testPaidOrders.length})</span>
                  <span className="font-mono tabular-nums text-[#A88B62]">
                    {Object.keys(testRevenueByCurrency).length === 0
                      ? '0'
                      : Object.entries(testRevenueByCurrency).map(([c, v]) => `${c} ${v}`).join(' · ')}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#57504A]/20">
                  <span className="text-[#F1EEE8]/75">Pending Checkouts</span>
                  <span className="font-mono tabular-nums text-[#F1EEE8]/70">{pendingOrders.length}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#F1EEE8]/75">Refunded Orders</span>
                  <span className="font-mono tabular-nums text-[#F1EEE8]/70">{refundedOrders.length}</span>
                </div>
              </div>
            </div>

            <div className="border border-[#57504A]/35 bg-[#171717]/45 p-6 space-y-3">
              <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                Gateway & API Integration Readiness
              </p>
              <div className="space-y-2 text-sm">
                {summary ? (
                  Object.entries(summary.gateways).map(([key, ok]) => (
                    <div key={key} className="flex justify-between py-1.5 border-b border-[#57504A]/20">
                      <span className="uppercase text-xs tracking-[0.14em] text-[#F1EEE8]/75">{key}</span>
                      <span className={`text-xs font-mono ${ok ? 'text-[#A88B62]' : 'text-[#F1EEE8]/45'}`}>
                        {ok ? 'Configured' : 'Awaiting Env Keys'}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#F1EEE8]/55">Loading gateway status...</p>
                )}
              </div>
            </div>
          </div>

          {/* First-Party Funnel Analytics */}
          <div className="border border-[#57504A]/35 bg-[#171717]/45 p-6 space-y-3">
            <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
              Recent Platform Activity (Firestore Events)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 pt-2">
              {Object.entries(analyticsCounts).map(([evt, count]) => (
                <div key={evt} className="border border-[#57504A]/25 p-3">
                  <p className="text-[11px] uppercase text-[#F1EEE8]/50 truncate">{evt.replace(/_/g, ' ')}</p>
                  <p className="font-mono text-xl tabular-nums text-[#F1EEE8] mt-1">{count}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DIGITAL MUSIC STORE & PRIVATE AUDIO VAULT */}
      {section === 'music_store' && (
        <div className="space-y-10">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Digital Music Store & Audio Vault</h2>
            <p className="text-xs text-[#F1EEE8]/55">
              Edit multi-currency pricing (KES, USD, GBP, EUR), upload protected MP3/WAV masters, and configure discount codes.
            </p>
          </div>

          {/* Upload Master Audio to Private Vault */}
          {canManageOps && (
            <div className="border border-[#A88B62]/40 bg-[#171717]/70 p-6 space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                Upload Protected Master Audio (Private Server Storage)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <select
                  value={uploadAssetKey}
                  onChange={(e) => setUploadAssetKey(e.target.value)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2.5 text-sm text-[#F1EEE8]"
                >
                  {musicProducts.map((mp) => (
                    <option key={mp.id} value={mp.assetKey}>
                      {mp.title} ({mp.assetKey})
                    </option>
                  ))}
                </select>
                <select
                  value={uploadFormat}
                  onChange={(e) => setUploadFormat(e.target.value as 'mp3' | 'wav')}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2.5 text-sm uppercase text-[#F1EEE8]"
                >
                  <option value="mp3">MP3 Master</option>
                  <option value="wav">WAV Lossless Master</option>
                </select>
                <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.16em] font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingAudio ? 'Uploading...' : 'Select Audio File'}</span>
                  <input
                    type="file"
                    accept=".mp3,.wav,audio/mpeg,audio/wav"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadMasterAudio(f);
                    }}
                  />
                </label>
              </div>
              {summary && Object.keys(summary.uploadedAssets).length > 0 && (
                <p className="text-xs text-[#F1EEE8]/65 font-mono">
                  Active Vault Masters: {Object.entries(summary.uploadedAssets).map(([k, v]) => `${k} [${v.map((x) => x.format.toUpperCase()).join('+')}]`).join(' · ')}
                </p>
              )}
            </div>
          )}

          {/* Create / Edit Music Product Pricing */}
          {canManageOps && (
            <form onSubmit={handleSaveMusicProduct} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                {mpEditingId ? `Updating Pricing: ${mpEditingId}` : 'Create or Update Digital Music Edition'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input required placeholder="Product Title" value={mpTitle} onChange={(e) => setMpTitle(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
                <select value={mpEdition} onChange={(e) => setMpEdition(e.target.value as MusicEditionType)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]">
                  <option value="single_mp3">Single MP3</option>
                  <option value="premium_single">Premium Single</option>
                  <option value="ep">EP</option>
                  <option value="full_album">Full Album</option>
                  <option value="premium_bundle">Premium Album Bundle</option>
                  <option value="exclusive_collection">Exclusive Collection</option>
                </select>
                <input placeholder="Asset Key (e.g. patikana-single-mp3)" value={mpAssetKey} onChange={(e) => setMpAssetKey(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div>
                  <label className="text-[11px] text-[#F1EEE8]/55">KES</label>
                  <input type="number" step="1" value={mpKes} onChange={(e) => setMpKes(Number(e.target.value))} className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
                </div>
                <div>
                  <label className="text-[11px] text-[#F1EEE8]/55">USD</label>
                  <input type="number" step="0.1" value={mpUsd} onChange={(e) => setMpUsd(Number(e.target.value))} className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
                </div>
                <div>
                  <label className="text-[11px] text-[#F1EEE8]/55">GBP</label>
                  <input type="number" step="0.1" value={mpGbp} onChange={(e) => setMpGbp(Number(e.target.value))} className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
                </div>
                <div>
                  <label className="text-[11px] text-[#F1EEE8]/55">EUR</label>
                  <input type="number" step="0.1" value={mpEur} onChange={(e) => setMpEur(Number(e.target.value))} className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
                </div>
                <div>
                  <label className="text-[11px] text-[#F1EEE8]/55">DL Limit</label>
                  <input type="number" min={1} max={50} value={mpLimit} onChange={(e) => setMpLimit(Number(e.target.value))} className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold">
                Save Music Product
              </button>
            </form>
          )}

          <div className="border border-[#57504A]/35 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#57504A]/30 bg-[#171717] text-xs uppercase tracking-[0.16em] text-[#A88B62]">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">KES</th>
                  <th className="p-4">USD</th>
                  <th className="p-4">GBP / EUR</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#57504A]/20">
                {musicProducts.map((mp) => (
                  <tr key={mp.id}>
                    <td className="p-4 text-[#F1EEE8]">{mp.title}</td>
                    <td className="p-4 font-mono tabular-nums">KSh {mp.prices.KES}</td>
                    <td className="p-4 font-mono tabular-nums">${mp.prices.USD}</td>
                    <td className="p-4 font-mono tabular-nums">£{mp.prices.GBP} / €{mp.prices.EUR}</td>
                    <td className="p-4 text-right space-x-3">
                      {canManageOps && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setMpEditingId(mp.id);
                              setMpTitle(mp.title);
                              setMpEdition(mp.editionType);
                              setMpAssetKey(mp.assetKey);
                              setMpKes(mp.prices.KES);
                              setMpUsd(mp.prices.USD);
                              setMpGbp(mp.prices.GBP);
                              setMpEur(mp.prices.EUR);
                              setMpLimit(mp.downloadLimit);
                            }}
                            className="text-xs text-[#A88B62] hover:underline"
                          >
                            Edit Pricing
                          </button>
                          <button
                            type="button"
                            onClick={() => onConfirmDelete(mp.title, async () => { await deleteDoc(doc(requireDb(), 'musicProducts', mp.id)); await onReload(); })}
                            className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Discount Codes */}
          <div className="border-t border-[#57504A]/30 pt-8 space-y-4">
            <h3 className="font-serif text-2xl text-[#F1EEE8]">Discount Codes</h3>
            {canManageOps && (
              <form onSubmit={handleSaveDiscount} className="flex flex-wrap gap-3">
                <input required placeholder="CODE (e.g. EWOTIONS20)" value={dcCode} onChange={(e) => setDcCode(e.target.value)} className="bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm uppercase font-mono text-[#F1EEE8]" />
                <input type="number" min={1} max={90} value={dcPct} onChange={(e) => setDcPct(Number(e.target.value))} className="w-24 bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
                <button type="submit" className="px-4 py-2 bg-[#A88B62] text-[#090909] text-xs uppercase font-semibold">
                  Create Code
                </button>
              </form>
            )}
            <div className="flex flex-wrap gap-3">
              {discountCodes.map((dc) => (
                <div key={dc.id} className="border border-[#57504A]/40 bg-[#171717] px-4 py-2 flex items-center gap-4 text-xs font-mono">
                  <span className="text-[#A88B62]">{dc.code} ({dc.percentOff}% off)</span>
                  {canManageOps && (
                    <button type="button" onClick={() => onConfirmDelete(dc.code, async () => { await deleteDoc(doc(requireDb(), 'discountCodes', dc.id)); await onReload(); })} className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MERCHANDISE */}
      {section === 'merch' && (
        <div className="space-y-8">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Merchandise Catalogue</h2>
          </div>
          {canManageOps && (
            <form onSubmit={handleSaveMerch} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input required placeholder="Merch Item Name" value={merchTitle} onChange={(e) => setMerchTitle(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <input type="number" required placeholder="Price (KES)" value={merchPrice} onChange={(e) => setMerchPrice(Number(e.target.value))} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
              <input type="number" required placeholder="Stock Count" value={merchStock} onChange={(e) => setMerchStock(Number(e.target.value))} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
              <input placeholder="Description" value={merchDesc} onChange={(e) => setMerchDesc(e.target.value)} className="sm:col-span-2 bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <button type="submit" className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold">
                Save Merch Item
              </button>
            </form>
          )}
          <div className="divide-y divide-[#57504A]/25 border border-[#57504A]/35">
            {merchProducts.length === 0 ? (
              <p className="p-6 text-sm text-[#F1EEE8]/55">No physical merchandise items published. Store displays tasteful Coming Soon state.</p>
            ) : (
              merchProducts.map((m) => (
                <div key={m.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[#F1EEE8]">{m.title}</p>
                    <p className="text-xs font-mono text-[#F1EEE8]/60">KSh {m.priceKes} · Stock: {m.stockCount}</p>
                  </div>
                  {canManageOps && (
                    <button type="button" onClick={() => onConfirmDelete(m.title, async () => { await deleteDoc(doc(requireDb(), 'products', m.id)); await onReload(); })} className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ORDERS & REFUNDS */}
      {section === 'orders' && (
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#57504A]/30 pb-4">
            <div>
              <h2 className="font-serif text-3xl text-[#F1EEE8]">Orders & Fulfillment</h2>
              <p className="text-xs text-[#F1EEE8]/55">
                Inspect payments, issue refunds via gateway APIs, and export order ledgers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleExportOrdersCsv()}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#A88B62] text-xs uppercase tracking-[0.16em] text-[#A88B62]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Orders CSV</span>
            </button>
          </div>

          <div className="border border-[#57504A]/35 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#57504A]/30 bg-[#171717] text-xs uppercase tracking-[0.16em] text-[#A88B62]">
                <tr>
                  <th className="p-4">Order</th>
                  <th className="p-4">Customer</th>
                  <th className="p-4">Method</th>
                  <th className="p-4">Total</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#57504A]/20">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-sm text-[#F1EEE8]/55">
                      No orders recorded yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-4 font-mono text-xs text-[#F1EEE8]">
                        {o.orderCode}
                        {o.isTestOrder && <span className="block text-[10px] text-[#A88B62]">STAGING TEST</span>}
                      </td>
                      <td className="p-4">
                        <p className="text-[#F1EEE8]">{o.customerName}</p>
                        <p className="text-xs text-[#F1EEE8]/55">{o.customerEmail}</p>
                      </td>
                      <td className="p-4 text-xs uppercase text-[#F1EEE8]/70">{o.paymentMethod}</td>
                      <td className="p-4 font-mono tabular-nums">{o.currency} {o.totalAmount}</td>
                      <td className="p-4 text-xs uppercase text-[#A88B62]">{o.paymentStatus}</td>
                      <td className="p-4 text-right">
                        {canManageOps && o.paymentStatus === 'paid' && (
                          <button
                            type="button"
                            onClick={() => void handleRefundOrder(o.orderCode)}
                            className="text-xs text-[#A88B62] hover:underline"
                          >
                            Issue Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* NEWSLETTER SUBSCRIBERS */}
      {section === 'subscribers' && (
        <div className="space-y-6">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Mailing List Subscribers</h2>
          </div>
          <div className="border border-[#57504A]/35 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#57504A]/30 bg-[#171717] text-xs uppercase tracking-[0.16em] text-[#A88B62]">
                <tr>
                  <th className="p-4">Email</th>
                  <th className="p-4">Consent</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#57504A]/20">
                {subscribers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-sm text-[#F1EEE8]/55">No subscribers recorded yet.</td>
                  </tr>
                ) : (
                  subscribers.map((s) => (
                    <tr key={s.id}>
                      <td className="p-4 text-[#F1EEE8]">{s.email}</td>
                      <td className="p-4 text-xs text-[#F1EEE8]/65">{s.consent ? 'Confirmed' : 'No'}</td>
                      <td className="p-4 text-xs uppercase text-[#A88B62]">{s.status}</td>
                      <td className="p-4 text-right">
                        {isSuperAdmin && (
                          <button type="button" onClick={() => onConfirmDelete(s.email, async () => { await deleteDoc(doc(requireDb(), 'subscribers', s.id)); await onReload(); })} className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BOOKING & CONTACT ENQUIRIES */}
      {section === 'enquiries' && (
        <div className="space-y-6">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Bookings & Enquiries</h2>
          </div>
          <div className="space-y-4">
            {enquiries.length === 0 ? (
              <p className="text-sm text-[#F1EEE8]/55">No enquiries received yet.</p>
            ) : (
              enquiries.map((enq) => (
                <div key={enq.id} className="border border-[#57504A]/35 bg-[#171717]/50 p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-[#A88B62]">
                        {enq.category.replace(/_/g, ' ')} · {enq.name} ({enq.email})
                      </p>
                      {(enq.organization || enq.location || enq.eventDate) && (
                        <p className="text-xs text-[#F1EEE8]/55 mt-0.5">
                          {[enq.organization, enq.location, enq.eventDate].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    {canManageOps && (
                      <select
                        value={enq.status}
                        onChange={async (e) => {
                          await updateDoc(doc(requireDb(), 'enquiries', enq.id), {
                            status: e.target.value,
                            updatedAt: serverTimestamp(),
                          });
                          await onReload();
                        }}
                        className="bg-[#090909] border border-[#57504A]/45 px-3 py-1.5 text-xs uppercase text-[#F1EEE8]"
                      >
                        <option value="new">New</option>
                        <option value="in_review">In Review</option>
                        <option value="responded">Responded</option>
                        <option value="archived">Archived</option>
                      </select>
                    )}
                  </div>
                  <p className="text-sm text-[#F1EEE8]/80 whitespace-pre-line">{enq.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SETTINGS & SEO */}
      {section === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-6 max-w-4xl">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Website Settings & SEO</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">Brand Wordmark</label>
              <input disabled={!isSuperAdmin} value={settingsForm.brandName} onChange={(e) => setSettingsForm({ ...settingsForm, brandName: e.target.value })} className="w-full bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">Default Store Currency</label>
              <select disabled={!isSuperAdmin} value={settingsForm.defaultCurrency} onChange={(e) => setSettingsForm({ ...settingsForm, defaultCurrency: e.target.value as CurrencyCode })} className="w-full bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]">
                <option value="KES">KES</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">SEO Meta Title</label>
            <input disabled={!isSuperAdmin} value={settingsForm.seoTitle} onChange={(e) => setSettingsForm({ ...settingsForm, seoTitle: e.target.value })} className="w-full bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">SEO Meta Description</label>
            <textarea disabled={!isSuperAdmin} rows={3} value={settingsForm.seoDescription} onChange={(e) => setSettingsForm({ ...settingsForm, seoDescription: e.target.value })} className="w-full bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input disabled={!isSuperAdmin} placeholder="YouTube URL" value={settingsForm.youtubeUrl} onChange={(e) => setSettingsForm({ ...settingsForm, youtubeUrl: e.target.value })} className="bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
            <input disabled={!isSuperAdmin} placeholder="Spotify URL" value={settingsForm.spotifyUrl} onChange={(e) => setSettingsForm({ ...settingsForm, spotifyUrl: e.target.value })} className="bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
            <input disabled={!isSuperAdmin} placeholder="Apple Music URL" value={settingsForm.appleMusicUrl} onChange={(e) => setSettingsForm({ ...settingsForm, appleMusicUrl: e.target.value })} className="bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
            <input disabled={!isSuperAdmin} placeholder="Audiomack URL" value={settingsForm.audiomackUrl} onChange={(e) => setSettingsForm({ ...settingsForm, audiomackUrl: e.target.value })} className="bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-[#F1EEE8]/75">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={settingsForm.storeComingSoonMerch}
              onChange={(e) => setSettingsForm({ ...settingsForm, storeComingSoonMerch: e.target.checked })}
              className="accent-[#A88B62]"
            />
            <span>Display Coming-Soon state for physical merchandise section</span>
          </label>
          {isSuperAdmin && (
            <button type="submit" className="px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold">
              Save Website Settings
            </button>
          )}
        </form>
      )}

      {/* USERS & ROLE MANAGEMENT */}
      {section === 'users' && (
        <div className="space-y-8">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Users & RBAC Permissions</h2>
            <p className="text-xs text-[#F1EEE8]/55">
              Roles: Super Admin (full), Artist/Editor (catalog, videos, gallery, journal), Manager (events, enquiries, store), Analyst (read-only).
            </p>
          </div>
          {isSuperAdmin && (
            <form onSubmit={handleAssignRole} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 grid grid-cols-1 sm:grid-cols-4 gap-4">
              <input required placeholder="Firebase User UID" value={roleUid} onChange={(e) => setRoleUid(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]" />
              <input required type="email" placeholder="User Email" value={roleEmail} onChange={(e) => setRoleEmail(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <select value={roleName} onChange={(e) => setRoleName(e.target.value as StaffRole)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]">
                <option value="artist_editor">Artist / Editor</option>
                <option value="manager">Manager</option>
                <option value="analyst">Analyst (Read-Only)</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <button type="submit" className="px-4 py-2 bg-[#A88B62] text-[#090909] text-xs uppercase font-semibold">
                Grant Role
              </button>
            </form>
          )}
          <div className="divide-y divide-[#57504A]/25 border border-[#57504A]/35">
            {staffUsers.map((st) => (
              <div key={st.uid} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Shield className="w-4 h-4 text-[#A88B62]" />
                  <div>
                    <p className="text-sm text-[#F1EEE8]">{st.email}</p>
                    <p className="text-xs font-mono text-[#F1EEE8]/50">{st.uid} · {st.role}</p>
                  </div>
                </div>
                {isSuperAdmin && (
                  <button type="button" onClick={() => onConfirmDelete(st.email, async () => { await deleteDoc(doc(requireDb(), 'admins', st.uid)); await onReload(); })} className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
