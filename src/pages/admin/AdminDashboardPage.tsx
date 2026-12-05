import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { Database, LogOut, ShieldCheck } from 'lucide-react';
import { db, isFirebaseConfigured } from '../../lib/firebase';
import { usePlatform } from '../../context/PlatformContext';
import {
  DiscountCodeRecord,
  EnquiryRecord,
  StaffRole,
  SubscriberRecord,
} from '../../types/ewoton';
import { AdminCatalogPanels } from './AdminCatalogPanels';
import { AdminCommercePanels } from './AdminCommercePanels';

type AdminSection =
  | 'overview'
  | 'profile'
  | 'releases'
  | 'tracks'
  | 'collaborations'
  | 'videos'
  | 'events'
  | 'gallery'
  | 'journal'
  | 'music_store'
  | 'merch'
  | 'orders'
  | 'subscribers'
  | 'enquiries'
  | 'settings'
  | 'users';

export const AdminDashboardPage: React.FC = () => {
  const {
    user,
    authReady,
    staffRole,
    isStaff,
    signInWithGoogle,
    signOutUser,
    siteSettings,
    artistProfile,
    releases,
    tracks,
    collaborations,
    videos,
    events,
    gallery,
    journal,
    musicProducts,
    merchProducts,
    refreshCatalog,
    seedInitialCatalogToFirestore,
  } = usePlatform();

  const [section, setSection] = useState<AdminSection>('overview');
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  const [discountCodes, setDiscountCodes] = useState<DiscountCodeRecord[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [analyticsCounts, setAnalyticsCounts] = useState<Record<string, number>>({});
  const [staffUsers, setStaffUsers] = useState<Array<{ uid: string; email: string; role: StaffRole }>>([]);

  // Confirmation modal for destructive deletes
  const [deleteTarget, setDeleteTarget] = useState<{ label: string; action: () => Promise<void> } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProtectedAdminData = useCallback(async () => {
    if (!isStaff || !db) return;
    const firestore = db;
    try {
      const [dcSnap, subSnap, enqSnap, evtSnap, admSnap] = await Promise.all([
        getDocs(query(collection(firestore, 'discountCodes'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'subscribers'), limit(100))).catch(() => null),
        getDocs(query(collection(firestore, 'enquiries'), limit(100))).catch(() => null),
        getDocs(query(collection(firestore, 'analyticsEvents'), limit(100))).catch(() => null),
        getDocs(query(collection(firestore, 'admins'), limit(50))).catch(() => null),
      ]);

      if (dcSnap) {
        setDiscountCodes(
          dcSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiscountCodeRecord, 'id'>) }))
        );
      }
      if (subSnap) {
        setSubscribers(
          subSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriberRecord, 'id'>) }))
        );
      }
      if (enqSnap) {
        setEnquiries(
          enqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EnquiryRecord, 'id'>) }))
        );
      }
      if (evtSnap) {
        const counts: Record<string, number> = {};
        evtSnap.docs.forEach((d) => {
          const t = String(d.data().eventType || 'page_view');
          counts[t] = (counts[t] || 0) + 1;
        });
        setAnalyticsCounts(counts);
      }
      if (admSnap) {
        setStaffUsers(
          admSnap.docs.map((d) => ({
            uid: d.id,
            email: String(d.data().email || ''),
            role: (d.data().role as StaffRole) || 'analyst',
          }))
        );
      }
    } catch {
      // Handled gracefully
    }
  }, [isStaff]);

  useEffect(() => {
    void loadProtectedAdminData();
  }, [loadProtectedAdminData]);

  const reloadAll = async () => {
    await Promise.all([refreshCatalog(), loadProtectedAdminData()]);
  };

  if (!authReady) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center text-sm text-[#F1EEE8]/65">
        Verifying session...
      </div>
    );
  }

  if (!isFirebaseConfigured) {
    return (
      <div className="max-w-lg mx-auto px-6 py-28">
        <div className="border border-[#57504A]/40 bg-[#171717] p-10 space-y-6">
          <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Configuration Needed</p>
          <h1 className="font-serif text-3xl text-[#F1EEE8]">Firebase Setup Not Loaded</h1>
          <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
            The public website is active, but the management portal requires Firebase environment variables (<code className="font-mono text-xs text-[#A88B62]">VITE_FIREBASE_*</code>) or a local <code className="font-mono text-xs text-[#A88B62]">firebase-applet-config.json</code> file.
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold"
          >
            Return to Public Website
          </Link>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-6 py-28">
        <div className="border border-[#57504A]/40 bg-[#171717] p-10 space-y-6">
          <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Private Management Portal</p>
          <h1 className="font-serif text-4xl text-[#F1EEE8]">EWOTON Admin</h1>
          <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
            Sign in with an authorized Google account to manage EWOTON’s discography, YouTube showcase, digital music store, bookings, and mailing list.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-3.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#F1EEE8] transition-colors"
          >
            Sign In with Google
          </button>
          <Link to="/" className="block text-center text-xs text-[#F1EEE8]/55 hover:text-[#A88B62]">
            Return to Public Website
          </Link>
        </div>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="max-w-lg mx-auto px-6 py-28">
        <div className="border border-[#57504A]/40 bg-[#171717] p-10 space-y-6">
          <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Access Restricted</p>
          <h1 className="font-serif text-3xl text-[#F1EEE8]">Staff Permission Required</h1>
          <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
            Signed in as <span className="text-[#F1EEE8]">{user.email}</span> (Role: {staffRole}). Your UID (<code className="font-mono text-xs text-[#A88B62]">{user.uid}</code>) has not been assigned an administrative role yet. Ask the Super Admin to grant access in Users & Roles.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="px-5 py-2.5 border border-[#57504A]/50 text-xs uppercase tracking-[0.18em] text-[#F1EEE8]"
            >
              Sign Out
            </button>
            <Link
              to="/"
              className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold"
            >
              Public Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = staffRole === 'super_admin';
  const canEditCatalog = ['super_admin', 'artist_editor'].includes(staffRole);
  const canManageOps = ['super_admin', 'artist_editor', 'manager'].includes(staffRole);

  const navGroups: { group: string; items: { id: AdminSection; label: string }[] }[] = [
    {
      group: 'Operations',
      items: [
        { id: 'overview', label: 'Overview & Analytics' },
        { id: 'enquiries', label: 'Booking Enquiries' },
        { id: 'subscribers', label: 'Subscribers' },
        { id: 'events', label: 'Events & Tours' },
      ],
    },
    {
      group: 'Artist & Catalogue',
      items: [
        { id: 'profile', label: 'Profile & Biography' },
        { id: 'releases', label: 'Albums, EPs & Singles' },
        { id: 'tracks', label: 'Tracks' },
        { id: 'collaborations', label: 'Collaborations' },
        { id: 'videos', label: 'YouTube Videos' },
        { id: 'gallery', label: 'Gallery & Media' },
        { id: 'journal', label: 'Journal & News' },
      ],
    },
    {
      group: 'Commerce & System',
      items: [
        { id: 'music_store', label: 'Digital Music Store' },
        { id: 'merch', label: 'Merchandise' },
        { id: 'orders', label: 'Orders & Refunds' },
        { id: 'settings', label: 'Settings & SEO' },
        { id: 'users', label: 'Users & Roles' },
      ],
    },
  ];

  const handleSeedFirestore = async () => {
    setSeeding(true);
    setSeedMessage(null);
    try {
      const res = await seedInitialCatalogToFirestore();
      setSeedMessage(`Synchronized ${res.seededCount} initial records to Cloud Firestore.`);
      await loadProtectedAdminData();
    } catch (err) {
      setSeedMessage(err instanceof Error ? err.message : 'Seed failed');
    } finally {
      setSeeding(false);
    }
  };

  const catalogSections = new Set([
    'profile',
    'releases',
    'tracks',
    'collaborations',
    'videos',
    'events',
    'gallery',
    'journal',
  ]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12">
      {/* Top Admin Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#57504A]/30 pb-6 mb-8">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62] flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>EWOTON Management Console · {staffRole.replace(/_/g, ' ')}</span>
          </p>
          <h1 className="font-serif text-4xl text-[#F1EEE8] mt-1">Dashboard</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canEditCatalog && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedFirestore()}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#A88B62]/60 text-xs uppercase tracking-[0.16em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Syncing Dataset...' : 'Sync Initial Dataset to Firestore'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#57504A]/45 text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/80 hover:border-[#A88B62]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {seedMessage && (
        <div className="mb-6 border border-[#A88B62]/50 bg-[#171717] px-5 py-3 text-xs text-[#A88B62]">
          {seedMessage}
        </div>
      )}

      {/* Workspace Grid: Sidebar + Main Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <aside className="lg:col-span-3 space-y-7 border-b lg:border-b-0 lg:border-r border-[#57504A]/25 pb-6 lg:pb-0 lg:pr-6">
          {navGroups.map((grp) => (
            <div key={grp.group} className="space-y-2">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#A88B62] px-2">
                {grp.group}
              </p>
              <nav className="space-y-1">
                {grp.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                      section === item.id
                        ? 'bg-[#171717] text-[#A88B62] border border-[#A88B62]/40'
                        : 'text-[#F1EEE8]/75 hover:text-[#F1EEE8] hover:bg-[#171717]/45'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
          ))}
        </aside>

        <main className="lg:col-span-9 min-w-0">
          {catalogSections.has(section) ? (
            <AdminCatalogPanels
              section={section}
              canEditCatalog={canEditCatalog}
              canManageOps={canManageOps}
              artistProfile={artistProfile}
              releases={releases}
              tracks={tracks}
              collaborations={collaborations}
              videos={videos}
              events={events}
              gallery={gallery}
              journal={journal}
              onReload={reloadAll}
              onConfirmDelete={(label, action) => setDeleteTarget({ label, action })}
            />
          ) : (
            <AdminCommercePanels
              section={section}
              staffRole={staffRole}
              isSuperAdmin={isSuperAdmin}
              canManageOps={canManageOps}
              siteSettings={siteSettings}
              musicProducts={musicProducts}
              merchProducts={merchProducts}
              discountCodes={discountCodes}
              subscribers={subscribers}
              enquiries={enquiries}
              analyticsCounts={analyticsCounts}
              staffUsers={staffUsers}
              releaseCount={releases.length}
              onReload={reloadAll}
              onConfirmDelete={(label, action) => setDeleteTarget({ label, action })}
            />
          )}
        </main>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" role="dialog" aria-label="Confirm Deletion">
          <div className="max-w-md w-full bg-[#171717] border border-[#A88B62]/50 p-8 space-y-5">
            <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">Confirm Removal</p>
            <h2 className="font-serif text-2xl text-[#F1EEE8]">Delete “{deleteTarget.label}”?</h2>
            <p className="text-sm text-[#F1EEE8]/65">
              This permanently removes the record from Cloud Firestore. Consider changing status to Archived instead if you want to retain history.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-[#57504A]/50 text-xs uppercase text-[#F1EEE8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await deleteTarget.action();
                    setDeleteTarget(null);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="px-4 py-2 bg-[#A88B62] text-[#090909] text-xs uppercase font-semibold"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
