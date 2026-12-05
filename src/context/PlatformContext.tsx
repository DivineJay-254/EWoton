import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  requireAuth,
  requireDb,
} from '../lib/firebase';
import {
  ArtistProfile,
  CollaborationRecord,
  CurrencyCode,
  EventRecord,
  GalleryItemRecord,
  JournalPostRecord,
  MerchProductRecord,
  MusicProductRecord,
  ReleaseRecord,
  SiteSettingsRecord,
  StaffRole,
  TrackRecord,
  VideoRecord,
} from '../types/ewoton';
import {
  INITIAL_ARTIST_PROFILE,
  INITIAL_COLLABORATIONS,
  INITIAL_EVENTS,
  INITIAL_GALLERY,
  INITIAL_JOURNAL,
  INITIAL_MUSIC_PRODUCTS,
  INITIAL_RELEASES,
  INITIAL_SITE_SETTINGS,
  INITIAL_TRACKS,
  INITIAL_VIDEOS,
} from '../data/initialCatalog';

export const BOOTSTRAP_ADMIN_EMAIL = 'divineakenak2@gmail.com';

export interface CartItem {
  product: MusicProductRecord;
  quantity: number;
}

interface PlatformContextValue {
  user: User | null;
  authReady: boolean;
  staffRole: StaffRole;
  isStaff: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;

  siteSettings: SiteSettingsRecord;
  artistProfile: ArtistProfile;
  releases: ReleaseRecord[];
  tracks: TrackRecord[];
  collaborations: CollaborationRecord[];
  videos: VideoRecord[];
  events: EventRecord[];
  gallery: GalleryItemRecord[];
  journal: JournalPostRecord[];
  musicProducts: MusicProductRecord[];
  merchProducts: MerchProductRecord[];
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;
  seedInitialCatalogToFirestore: () => Promise<{ seededCount: number }>;

  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  formatPrice: (prices: Record<CurrencyCode, number>) => string;
  cart: CartItem[];
  cartCount: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (product: MusicProductRecord) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  trackEvent: (
    eventType: 'page_view' | 'preview_play' | 'add_to_cart' | 'checkout_start' | 'purchase_complete' | 'video_open',
    path: string,
    itemId?: string
  ) => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffRole, setStaffRole] = useState<StaffRole>('customer');

  const [siteSettings, setSiteSettings] = useState<SiteSettingsRecord>(INITIAL_SITE_SETTINGS);
  const [artistProfile, setArtistProfile] = useState<ArtistProfile>(INITIAL_ARTIST_PROFILE);
  const [releases, setReleases] = useState<ReleaseRecord[]>(INITIAL_RELEASES);
  const [tracks, setTracks] = useState<TrackRecord[]>(INITIAL_TRACKS);
  const [collaborations, setCollaborations] = useState<CollaborationRecord[]>(INITIAL_COLLABORATIONS);
  const [videos, setVideos] = useState<VideoRecord[]>(INITIAL_VIDEOS);
  const [events, setEvents] = useState<EventRecord[]>(INITIAL_EVENTS);
  const [gallery, setGallery] = useState<GalleryItemRecord[]>(INITIAL_GALLERY);
  const [journal, setJournal] = useState<JournalPostRecord[]>(INITIAL_JOURNAL);
  const [musicProducts, setMusicProducts] = useState<MusicProductRecord[]>(INITIAL_MUSIC_PRODUCTS);
  const [merchProducts, setMerchProducts] = useState<MerchProductRecord[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [currency, setCurrency] = useState<CurrencyCode>('KES');
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = sessionStorage.getItem('ewoton_cart');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem('ewoton_cart', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Monitor Firebase Auth & resolve RBAC role
  useEffect(() => {
    if (!auth) {
      setUser(null);
      setStaffRole('customer');
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setStaffRole('customer');
        setAuthReady(true);
        return;
      }

      try {
        if (currentUser.email === BOOTSTRAP_ADMIN_EMAIL && currentUser.emailVerified) {
          setStaffRole('super_admin');
        } else if (db) {
          const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
          if (adminDoc.exists()) {
            const role = adminDoc.data().role as StaffRole;
            setStaffRole(role || 'customer');
          } else {
            setStaffRole('customer');
          }
        } else {
          setStaffRole('customer');
        }
      } catch {
        setStaffRole(
          currentUser.email === BOOTSTRAP_ADMIN_EMAIL && currentUser.emailVerified
            ? 'super_admin'
            : 'customer'
        );
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const refreshCatalog = useCallback(async () => {
    if (!db) {
      setCatalogLoading(false);
      return;
    }
    const firestore = db;
    setCatalogLoading(true);
    try {
      const [
        settingsSnap,
        profileSnap,
        releasesSnap,
        tracksSnap,
        collabsSnap,
        videosSnap,
        eventsSnap,
        gallerySnap,
        journalSnap,
        musicProductsSnap,
        merchSnap,
      ] = await Promise.all([
        getDoc(doc(firestore, 'siteSettings', 'public')).catch(() => null),
        getDocs(query(collection(firestore, 'artistProfile'), where('status', '==', 'published'), limit(5))).catch(() => null),
        getDocs(query(collection(firestore, 'releases'), where('status', '==', 'published'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'tracks'), where('status', '==', 'published'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'collaborations'), where('status', '==', 'published'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'videos'), where('status', '==', 'published'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'events'), where('status', '==', 'published'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'gallery'), where('status', '==', 'published'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'journal'), where('status', '==', 'published'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'musicProducts'), where('status', '==', 'published'), limit(50))).catch(() => null),
        getDocs(query(collection(firestore, 'products'), where('status', '==', 'published'), limit(50))).catch(() => null),
      ]);

      if (settingsSnap && settingsSnap.exists()) {
        setSiteSettings(settingsSnap.data() as SiteSettingsRecord);
      }
      if (profileSnap && !profileSnap.empty) {
        const d = profileSnap.docs[0];
        setArtistProfile({ id: d.id, ...(d.data() as Omit<ArtistProfile, 'id'>) });
      }
      if (releasesSnap && !releasesSnap.empty) {
        const list = releasesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReleaseRecord, 'id'>) }));
        list.sort((a, b) => b.releaseYear - a.releaseYear);
        setReleases(list);
      }
      if (tracksSnap && !tracksSnap.empty) {
        const list = tracksSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrackRecord, 'id'>) }));
        list.sort((a, b) => (a.trackNumber || 99) - (b.trackNumber || 99));
        setTracks(list);
      }
      if (collabsSnap && !collabsSnap.empty) {
        setCollaborations(
          collabsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CollaborationRecord, 'id'>) }))
        );
      }
      if (videosSnap && !videosSnap.empty) {
        setVideos(videosSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoRecord, 'id'>) })));
      }
      if (eventsSnap && !eventsSnap.empty) {
        setEvents(eventsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventRecord, 'id'>) })));
      }
      if (gallerySnap && !gallerySnap.empty) {
        setGallery(gallerySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItemRecord, 'id'>) })));
      }
      if (journalSnap && !journalSnap.empty) {
        setJournal(journalSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JournalPostRecord, 'id'>) })));
      }
      if (musicProductsSnap && !musicProductsSnap.empty) {
        setMusicProducts(
          musicProductsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MusicProductRecord, 'id'>) }))
        );
      }
      if (merchSnap && !merchSnap.empty) {
        setMerchProducts(
          merchSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MerchProductRecord, 'id'>) }))
        );
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const seedInitialCatalogToFirestore = useCallback(async () => {
    const firestore = requireDb();
    let seededCount = 0;
    try {
      await setDoc(doc(firestore, 'siteSettings', 'public'), {
        ...INITIAL_SITE_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      seededCount++;

      await setDoc(doc(firestore, 'artistProfile', INITIAL_ARTIST_PROFILE.id), {
        name: INITIAL_ARTIST_PROFILE.name,
        country: INITIAL_ARTIST_PROFILE.country,
        tagline: INITIAL_ARTIST_PROFILE.tagline,
        shortIntro: INITIAL_ARTIST_PROFILE.shortIntro,
        biography: INITIAL_ARTIST_PROFILE.biography,
        philosophy: INITIAL_ARTIST_PROFILE.philosophy,
        genres: INITIAL_ARTIST_PROFILE.genres,
        youtubeChannelUrl: INITIAL_ARTIST_PROFILE.youtubeChannelUrl,
        pressKitUrl: INITIAL_ARTIST_PROFILE.pressKitUrl || '',
        heroImageUrl: INITIAL_ARTIST_PROFILE.heroImageUrl,
        status: INITIAL_ARTIST_PROFILE.status,
        updatedAt: serverTimestamp(),
      });
      seededCount++;

      for (const rel of INITIAL_RELEASES) {
        const { id, ...rest } = rel;
        await setDoc(doc(firestore, 'releases', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        seededCount++;
      }

      for (const tr of INITIAL_TRACKS) {
        const { id, ...rest } = tr;
        await setDoc(doc(firestore, 'tracks', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        seededCount++;
      }

      for (const col of INITIAL_COLLABORATIONS) {
        const { id, ...rest } = col;
        await setDoc(doc(firestore, 'collaborations', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        seededCount++;
      }

      for (const vid of INITIAL_VIDEOS) {
        const { id, ...rest } = vid;
        await setDoc(doc(firestore, 'videos', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        seededCount++;
      }

      for (const item of INITIAL_GALLERY) {
        const { id, ...rest } = item;
        await setDoc(doc(firestore, 'gallery', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        seededCount++;
      }

      for (const post of INITIAL_JOURNAL) {
        const { id, ...rest } = post;
        await setDoc(doc(firestore, 'journal', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        seededCount++;
      }

      for (const prod of INITIAL_MUSIC_PRODUCTS) {
        const { id, ...rest } = prod;
        await setDoc(doc(firestore, 'musicProducts', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        seededCount++;
      }

      await refreshCatalog();
      return { seededCount };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'catalog_seed');
    }
  }, [refreshCatalog]);

  const signInWithGoogle = useCallback(async () => {
    const firebaseAuth = requireAuth();
    const cred = await signInWithPopup(firebaseAuth, googleProvider);
    const signedUser = cred.user;
    if (signedUser && db) {
      try {
        const userRef = doc(db, 'users', signedUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: signedUser.uid,
            displayName: (signedUser.displayName || 'EWOTON User').slice(0, 120),
            role: 'customer',
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (signedUser.email) {
          await setDoc(doc(db, 'users', signedUser.uid, 'private', 'info'), {
            uid: signedUser.uid,
            email: signedUser.email,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-fatal if user profile record creation is skipped
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    if (auth) {
      await signOut(auth);
    }
  }, []);

  const formatPrice = useCallback(
    (prices: Record<CurrencyCode, number>) => {
      const amount = prices[currency] ?? prices.KES;
      if (currency === 'KES') return `KSh ${amount.toLocaleString()}`;
      if (currency === 'USD') return `$${amount.toFixed(2)}`;
      if (currency === 'GBP') return `£${amount.toFixed(2)}`;
      return `€${amount.toFixed(2)}`;
    },
    [currency]
  );

  const trackEvent = useCallback(
    (
      eventType: 'page_view' | 'preview_play' | 'add_to_cart' | 'checkout_start' | 'purchase_complete' | 'video_open',
      path: string,
      itemId?: string
    ) => {
      if (!db) return;
      const id = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const payload: Record<string, unknown> = {
        eventType,
        path: path.slice(0, 200),
        createdAt: serverTimestamp(),
      };
      if (itemId) payload.itemId = itemId.slice(0, 128);
      void setDoc(doc(db, 'analyticsEvents', id), payload).catch(() => {});
    },
    []
  );

  const addToCart = useCallback(
    (product: MusicProductRecord) => {
      setCart((prev) => {
        const existing = prev.find((i) => i.product.id === product.id);
        if (existing) {
          return prev.map((i) =>
            i.product.id === product.id ? { ...i, quantity: Math.min(10, i.quantity + 1) } : i
          );
        }
        return [...prev, { product, quantity: 1 }];
      });
      setCartDrawerOpen(true);
      trackEvent('add_to_cart', '/store', product.id);
    },
    [trackEvent]
  );

  const updateCartQty = useCallback((productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, quantity: Math.min(10, qty) } : i))
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const isStaff = ['super_admin', 'artist_editor', 'manager', 'analyst'].includes(staffRole);

  return (
    <PlatformContext.Provider
      value={{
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
        catalogLoading,
        refreshCatalog,
        seedInitialCatalogToFirestore,
        currency,
        setCurrency,
        formatPrice,
        cart,
        cartCount,
        cartDrawerOpen,
        setCartDrawerOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        trackEvent,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
