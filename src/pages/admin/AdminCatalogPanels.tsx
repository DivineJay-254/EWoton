import React, { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Plus, RefreshCw, Search, Trash2, Upload, Youtube } from 'lucide-react';
import { auth, handleFirestoreError, OperationType, requireDb } from '../../lib/firebase';
import {
  ArtistProfile,
  CollaborationRecord,
  EventRecord,
  GalleryCategory,
  GalleryItemRecord,
  JournalCategory,
  JournalPostRecord,
  PublicationStatus,
  ReleaseRecord,
  TrackRecord,
  VideoCategory,
  VideoRecord,
} from '../../types/ewoton';

const STATUS_OPTIONS: PublicationStatus[] = ['draft', 'preview', 'scheduled', 'published', 'archived'];

interface CatalogPanelsProps {
  section: string;
  canEditCatalog: boolean;
  canManageOps: boolean;
  artistProfile: ArtistProfile;
  releases: ReleaseRecord[];
  tracks: TrackRecord[];
  collaborations: CollaborationRecord[];
  videos: VideoRecord[];
  events: EventRecord[];
  gallery: GalleryItemRecord[];
  journal: JournalPostRecord[];
  onReload: () => Promise<void>;
  onConfirmDelete: (label: string, action: () => Promise<void>) => void;
}

function slugify(val: string): string {
  return (
    val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || `item-${Date.now()}`
  );
}

export const AdminCatalogPanels: React.FC<CatalogPanelsProps> = ({
  section,
  canEditCatalog,
  canManageOps,
  artistProfile,
  releases,
  tracks,
  collaborations,
  videos,
  events,
  gallery,
  journal,
  onReload,
  onConfirmDelete,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Artist Profile & Bio state
  const [profileForm, setProfileForm] = useState<ArtistProfile>(artistProfile);

  // Release form state
  const [relTitle, setRelTitle] = useState('');
  const [relType, setRelType] = useState<'album' | 'ep' | 'single'>('album');
  const [relYear, setRelYear] = useState(2026);
  const [relDate, setRelDate] = useState('');
  const [relGenre, setRelGenre] = useState('');
  const [relStatus, setRelStatus] = useState<PublicationStatus>('published');
  const [relDesc, setRelDesc] = useState('');
  const [relFlag, setRelFlag] = useState('');
  const [editingReleaseId, setEditingReleaseId] = useState<string | null>(null);

  // Track form state
  const [trTitle, setTrTitle] = useState('');
  const [trFeatured, setTrFeatured] = useState('');
  const [trDuration, setTrDuration] = useState('');
  const [trNum, setTrNum] = useState<number>(1);
  const [trReleaseIds, setTrReleaseIds] = useState<string[]>([]);
  const [trStatus, setTrStatus] = useState<PublicationStatus>('published');

  // Collaboration form state
  const [colTitle, setColTitle] = useState('');
  const [colPrimary, setColPrimary] = useState('');
  const [colCredit, setColCredit] = useState('');
  const [colYear, setColYear] = useState<number>(2026);
  const [colYt, setColYt] = useState('');
  const [colStatus, setColStatus] = useState<PublicationStatus>('published');

  // Video form & YouTube sync state
  const [vidId, setVidId] = useState('');
  const [vidTitle, setVidTitle] = useState('');
  const [vidCat, setVidCat] = useState<VideoCategory>('music_video');
  const [vidDesc, setVidDesc] = useState('');
  const [vidStatus, setVidStatus] = useState<PublicationStatus>('published');
  const [ytSyncBusy, setYtSyncBusy] = useState(false);
  const [ytSyncedVideos, setYtSyncedVideos] = useState<
    Array<{ youtubeVideoId: string; title: string; description: string; publishedAt: string; thumbnailUrl: string }>
  >([]);

  // Event form state
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evVenue, setEvVenue] = useState('');
  const [evCity, setEvCity] = useState('');
  const [evCountry, setEvCountry] = useState('Kenya');
  const [evTicket, setEvTicket] = useState('');
  const [evPhase, setEvPhase] = useState<'upcoming' | 'past'>('upcoming');
  const [evStatus, setEvStatus] = useState<PublicationStatus>('published');

  // Gallery form state
  const [galTitle, setGalTitle] = useState('');
  const [galCat, setGalCat] = useState<GalleryCategory>('editorial');
  const [galUrl, setGalUrl] = useState('');
  const [galCaption, setGalCaption] = useState('');
  const [galCredit, setGalCredit] = useState('');
  const [galStatus, setGalStatus] = useState<PublicationStatus>('published');
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Journal form state
  const [jTitle, setJTitle] = useState('');
  const [jCat, setJCat] = useState<JournalCategory>('announcement');
  const [jDate, setJDate] = useState('');
  const [jExcerpt, setJExcerpt] = useState('');
  const [jBody, setJBody] = useState('');
  const [jStatus, setJStatus] = useState<PublicationStatus>('published');

  const showSaved = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  // Save Artist Profile & Bio
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(requireDb(), 'artistProfile', profileForm.id || 'main'), {
        name: profileForm.name,
        country: profileForm.country,
        tagline: profileForm.tagline,
        shortIntro: profileForm.shortIntro,
        biography: profileForm.biography,
        philosophy: profileForm.philosophy,
        genres: profileForm.genres,
        youtubeChannelUrl: profileForm.youtubeChannelUrl,
        pressKitUrl: profileForm.pressKitUrl || '',
        heroImageUrl: profileForm.heroImageUrl,
        status: profileForm.status,
        updatedAt: serverTimestamp(),
      });
      await onReload();
      showSaved('Artist profile and biography saved to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'artistProfile');
    }
  };

  // Save Release
  const handleSaveRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingReleaseId || slugify(relTitle);
    const existing = releases.find((r) => r.id === id);
    try {
      await setDoc(doc(requireDb(), 'releases', id), {
        slug: id,
        title: relTitle.trim(),
        releaseType: relType,
        releaseYear: Number(relYear) || 2026,
        releaseDate: relDate.trim(),
        genre: relGenre.trim(),
        description: relDesc.trim(),
        artworkUrl: existing?.artworkUrl || '',
        trackIds: existing?.trackIds || [],
        streamingLinks: existing?.streamingLinks || {},
        verificationFlag: relFlag.trim(),
        needsVerification: Boolean(relFlag.trim()),
        status: relStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRelTitle('');
      setRelDate('');
      setRelGenre('');
      setRelDesc('');
      setRelFlag('');
      setEditingReleaseId(null);
      await onReload();
      showSaved(`Release "${relTitle}" saved.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `releases/${id}`);
    }
  };

  // Save Track
  const handleSaveTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = slugify(trTitle);
    try {
      await setDoc(doc(requireDb(), 'tracks', id), {
        slug: id,
        title: trTitle.trim(),
        featuredArtists: trFeatured.trim(),
        duration: trDuration.trim(),
        trackNumber: Number(trNum) || 1,
        releaseIds: trReleaseIds.length > 0 ? trReleaseIds : ['ewotions'],
        status: trStatus,
        needsVerification: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTrTitle('');
      setTrFeatured('');
      setTrDuration('');
      await onReload();
      showSaved(`Track "${trTitle}" saved.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tracks/${id}`);
    }
  };

  // Save Collaboration
  const handleSaveCollab = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `collab-${slugify(colTitle)}`;
    try {
      await setDoc(doc(requireDb(), 'collaborations', id), {
        title: colTitle.trim(),
        primaryArtist: colPrimary.trim(),
        creditLine: colCredit.trim() || `${colPrimary.trim()} feat. Ewoton`,
        releaseYear: Number(colYear) || 2026,
        youtubeVideoId: colYt.trim(),
        streamingLinks: {},
        needsVerification: false,
        status: colStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setColTitle('');
      setColPrimary('');
      setColCredit('');
      setColYt('');
      await onReload();
      showSaved('Collaboration record saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `collaborations/${id}`);
    }
  };

  // Sync YouTube Channel
  const handleSyncYouTube = async () => {
    setYtSyncBusy(true);
    try {
      const resp = await fetch('/api/youtube/channel?refresh=1');
      const data = (await resp.json()) as {
        configured?: boolean;
        videos?: typeof ytSyncedVideos;
        message?: string;
      };
      if (!data.configured) {
        showSaved(data.message || 'YOUTUBE_API_KEY not configured on server.');
      } else {
        setYtSyncedVideos(data.videos || []);
        showSaved(`Fetched ${(data.videos || []).length} videos from @ewoton.`);
      }
    } catch {
      showSaved('Failed to query YouTube API proxy.');
    } finally {
      setYtSyncBusy(false);
    }
  };

  // Save Video
  const handleSaveVideo = async (
    e?: React.FormEvent,
    preset?: { youtubeVideoId: string; title: string; description: string; thumbnailUrl: string; publishedAt: string }
  ) => {
    if (e) e.preventDefault();
    const yid = (preset?.youtubeVideoId || vidId).trim();
    const title = (preset?.title || vidTitle).trim();
    if (!yid || !title) return;
    const id = `vid-${slugify(yid)}`;
    try {
      await setDoc(doc(requireDb(), 'videos', id), {
        youtubeVideoId: yid,
        title,
        category: vidCat,
        description: (preset?.description || vidDesc).slice(0, 2900),
        thumbnailUrl: preset?.thumbnailUrl || `https://i.ytimg.com/vi/${yid}/hqdefault.jpg`,
        publishedAt: preset?.publishedAt || '',
        isOfficialRelease: vidCat === 'music_video',
        featured: false,
        status: preset ? 'published' : vidStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (!preset) {
        setVidId('');
        setVidTitle('');
        setVidDesc('');
      }
      await onReload();
      showSaved(`Video "${title}" saved.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `videos/${id}`);
    }
  };

  // Save Event
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `evt-${slugify(`${evTitle}-${evDate}`)}`;
    try {
      await setDoc(doc(requireDb(), 'events', id), {
        title: evTitle.trim(),
        date: evDate.trim(),
        venue: evVenue.trim(),
        city: evCity.trim(),
        country: evCountry.trim(),
        ticketUrl: evTicket.trim(),
        eventPhase: evPhase,
        status: evStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setEvTitle('');
      setEvDate('');
      setEvVenue('');
      setEvCity('');
      setEvTicket('');
      await onReload();
      showSaved('Event saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `events/${id}`);
    }
  };

  // Upload image to /api/admin/upload-media
  const handleMediaFileUpload = async (file: File) => {
    setUploadingMedia(true);
    try {
      const token = await auth?.currentUser?.getIdToken();
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const resp = await fetch('/api/admin/upload-media', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token || ''}`,
        },
        body: JSON.stringify({
          slug: slugify(galTitle || file.name),
          mimeType: file.type,
          base64Data,
        }),
      });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) throw new Error(data.error || 'Upload failed');
      setGalUrl(data.url);
      showSaved('Image uploaded securely.');
    } catch (err) {
      showSaved(err instanceof Error ? err.message : 'Media upload error');
    } finally {
      setUploadingMedia(false);
    }
  };

  // Save Gallery Item
  const handleSaveGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `gal-${slugify(galTitle)}`;
    try {
      await setDoc(doc(requireDb(), 'gallery', id), {
        title: galTitle.trim(),
        category: galCat,
        imageUrl: galUrl.trim(),
        caption: galCaption.trim(),
        photographerCredit: galCredit.trim(),
        status: galStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setGalTitle('');
      setGalUrl('');
      setGalCaption('');
      setGalCredit('');
      await onReload();
      showSaved('Gallery item saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `gallery/${id}`);
    }
  };

  // Save Journal Post
  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = slugify(jTitle);
    try {
      await setDoc(doc(requireDb(), 'journal', id), {
        slug: id,
        title: jTitle.trim(),
        category: jCat,
        publishedDate: jDate.trim() || new Date().toISOString().slice(0, 10),
        excerpt: jExcerpt.trim(),
        body: jBody.trim(),
        status: jStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setJTitle('');
      setJDate('');
      setJExcerpt('');
      setJBody('');
      await onReload();
      showSaved('Journal article saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `journal/${id}`);
    }
  };

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-8">
      {notice && (
        <div className="border border-[#A88B62]/60 bg-[#171717] px-5 py-3 text-xs text-[#A88B62]">
          {notice}
        </div>
      )}

      {/* ARTIST PROFILE & BIOGRAPHY */}
      {section === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-6 max-w-4xl">
          <div className="flex items-center justify-between border-b border-[#57504A]/30 pb-4">
            <div>
              <h2 className="font-serif text-3xl text-[#F1EEE8]">Artist Profile & Biography</h2>
              <p className="text-xs text-[#F1EEE8]/55">
                Edit tagline, confirmed intro, biography, philosophy, and press kit URL.
              </p>
            </div>
            <select
              disabled={!canEditCatalog}
              value={profileForm.status}
              onChange={(e) =>
                setProfileForm({ ...profileForm, status: e.target.value as PublicationStatus })
              }
              className="bg-[#171717] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8]"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">Artist Name</label>
              <input
                disabled={!canEditCatalog}
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full bg-[#171717] border border-[#57504A]/45 px-4 py-2.5 text-sm text-[#F1EEE8]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">Country</label>
              <input
                disabled={!canEditCatalog}
                value={profileForm.country}
                onChange={(e) => setProfileForm({ ...profileForm, country: e.target.value })}
                className="w-full bg-[#171717] border border-[#57504A]/45 px-4 py-2.5 text-sm text-[#F1EEE8]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">
              Editable Brand Statement / Tagline
            </label>
            <input
              disabled={!canEditCatalog}
              value={profileForm.tagline}
              onChange={(e) => setProfileForm({ ...profileForm, tagline: e.target.value })}
              className="w-full bg-[#171717] border border-[#57504A]/45 px-4 py-2.5 text-sm text-[#F1EEE8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">Short Intro</label>
            <input
              disabled={!canEditCatalog}
              value={profileForm.shortIntro}
              onChange={(e) => setProfileForm({ ...profileForm, shortIntro: e.target.value })}
              className="w-full bg-[#171717] border border-[#57504A]/45 px-4 py-2.5 text-sm text-[#F1EEE8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">Approved Biography</label>
            <textarea
              disabled={!canEditCatalog}
              rows={7}
              value={profileForm.biography}
              onChange={(e) => setProfileForm({ ...profileForm, biography: e.target.value })}
              className="w-full bg-[#171717] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">Artistic Philosophy</label>
              <textarea
                disabled={!canEditCatalog}
                rows={3}
                value={profileForm.philosophy}
                onChange={(e) => setProfileForm({ ...profileForm, philosophy: e.target.value })}
                className="w-full bg-[#171717] border border-[#57504A]/45 px-4 py-2.5 text-sm text-[#F1EEE8]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">Press Kit PDF / Archive URL</label>
              <input
                disabled={!canEditCatalog}
                value={profileForm.pressKitUrl || ''}
                onChange={(e) => setProfileForm({ ...profileForm, pressKitUrl: e.target.value })}
                placeholder="https://..."
                className="w-full bg-[#171717] border border-[#57504A]/45 px-4 py-2.5 text-sm text-[#F1EEE8]"
              />
            </div>
          </div>

          {canEditCatalog && (
            <button
              type="submit"
              className="px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors"
            >
              Save Profile & Publish Changes
            </button>
          )}
        </form>
      )}

      {/* RELEASES (ALBUMS, EPs, SINGLES) */}
      {section === 'releases' && (
        <div className="space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#57504A]/30 pb-4">
            <div>
              <h2 className="font-serif text-3xl text-[#F1EEE8]">Albums, EPs & Singles</h2>
              <p className="text-xs text-[#F1EEE8]/55">
                Includes EP category for future releases and verification flags for incomplete public metadata.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#F1EEE8]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter releases..."
                className="w-full bg-[#171717] border border-[#57504A]/40 pl-9 pr-3 py-2 text-xs text-[#F1EEE8]"
              />
            </div>
          </div>

          {canEditCatalog && (
            <form onSubmit={handleSaveRelease} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                {editingReleaseId ? `Editing ${editingReleaseId}` : 'Add / Update Release'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <input
                  required
                  placeholder="Release Title"
                  value={relTitle}
                  onChange={(e) => setRelTitle(e.target.value)}
                  className="sm:col-span-2 bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
                />
                <select
                  value={relType}
                  onChange={(e) => setRelType(e.target.value as 'album' | 'ep' | 'single')}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
                >
                  <option value="album">Album</option>
                  <option value="ep">EP</option>
                  <option value="single">Single</option>
                </select>
                <input
                  type="number"
                  required
                  value={relYear}
                  onChange={(e) => setRelYear(Number(e.target.value))}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  placeholder="Release Date (e.g. March 31, 2025)"
                  value={relDate}
                  onChange={(e) => setRelDate(e.target.value)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
                />
                <input
                  placeholder="Genre"
                  value={relGenre}
                  onChange={(e) => setRelGenre(e.target.value)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
                />
                <select
                  value={relStatus}
                  onChange={(e) => setRelStatus(e.target.value as PublicationStatus)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8]"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Release description..."
                value={relDesc}
                onChange={(e) => setRelDesc(e.target.value)}
                className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
              />
              <input
                placeholder="Verification Note (leave empty once verified)"
                value={relFlag}
                onChange={(e) => setRelFlag(e.target.value)}
                className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-xs text-[#F1EEE8]"
              />
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Release</span>
                </button>
                {editingReleaseId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReleaseId(null);
                      setRelTitle('');
                    }}
                    className="px-4 py-2 border border-[#57504A]/45 text-xs uppercase text-[#F1EEE8]/70"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="border border-[#57504A]/35 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#57504A]/30 bg-[#171717] text-xs uppercase tracking-[0.16em] text-[#A88B62]">
                <tr>
                  <th className="p-4">Title</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Year</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Verification</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#57504A]/20">
                {releases
                  .filter((r) => !q || r.title.toLowerCase().includes(q))
                  .map((r) => (
                    <tr key={r.id} className="hover:bg-[#171717]/45">
                      <td className="p-4 font-medium text-[#F1EEE8]">{r.title}</td>
                      <td className="p-4 uppercase text-xs text-[#F1EEE8]/65">{r.releaseType}</td>
                      <td className="p-4 font-mono tabular-nums text-[#F1EEE8]/75">{r.releaseYear}</td>
                      <td className="p-4 text-xs uppercase text-[#A88B62]">{r.status}</td>
                      <td className="p-4 text-xs text-[#F1EEE8]/55">
                        {r.needsVerification ? 'Needs verification' : 'Verified'}
                      </td>
                      <td className="p-4 text-right space-x-3 whitespace-nowrap">
                        {canEditCatalog && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReleaseId(r.id);
                                setRelTitle(r.title);
                                setRelType(r.releaseType);
                                setRelYear(r.releaseYear);
                                setRelDate(r.releaseDate || '');
                                setRelGenre(r.genre || '');
                                setRelDesc(r.description || '');
                                setRelFlag(r.verificationFlag || '');
                                setRelStatus(r.status);
                              }}
                              className="text-xs text-[#A88B62] hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onConfirmDelete(r.title, async () => {
                                  await deleteDoc(doc(requireDb(), 'releases', r.id));
                                  await onReload();
                                })
                              }
                              aria-label={`Delete ${r.title}`}
                              className="text-[#F1EEE8]/50 hover:text-[#F1EEE8] inline-flex"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TRACKS */}
      {section === 'tracks' && (
        <div className="space-y-8">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Canonical Tracks</h2>
            <p className="text-xs text-[#F1EEE8]/55">
              Single song records can link to multiple releases (e.g. Patikana as both a Single and on EWOTIONS) without duplicating music records.
            </p>
          </div>

          {canEditCatalog && (
            <form onSubmit={handleSaveTrack} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <input
                  required
                  placeholder="Track Title"
                  value={trTitle}
                  onChange={(e) => setTrTitle(e.target.value)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
                />
                <input
                  placeholder="Featured Artists (optional)"
                  value={trFeatured}
                  onChange={(e) => setTrFeatured(e.target.value)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
                />
                <input
                  placeholder="Duration (e.g. 3:12)"
                  value={trDuration}
                  onChange={(e) => setTrDuration(e.target.value)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Track #"
                  value={trNum}
                  onChange={(e) => setTrNum(Number(e.target.value))}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]"
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/65">
                  Link to Releases (Multiple Contexts)
                </p>
                <div className="flex flex-wrap gap-2">
                  {releases.map((r) => {
                    const checked = trReleaseIds.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() =>
                          setTrReleaseIds((prev) =>
                            checked ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                          )
                        }
                        className={`px-3 py-1.5 text-xs border ${
                          checked
                            ? 'border-[#A88B62] bg-[#A88B62]/20 text-[#A88B62]'
                            : 'border-[#57504A]/40 text-[#F1EEE8]/65'
                        }`}
                      >
                        {r.title}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <select
                  value={trStatus}
                  onChange={(e) => setTrStatus(e.target.value as PublicationStatus)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8]"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold"
                >
                  Save Track
                </button>
              </div>
            </form>
          )}

          <div className="border border-[#57504A]/35 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#57504A]/30 bg-[#171717] text-xs uppercase tracking-[0.16em] text-[#A88B62]">
                <tr>
                  <th className="p-4">#</th>
                  <th className="p-4">Title</th>
                  <th className="p-4">Linked Releases</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#57504A]/20">
                {tracks.map((tr) => (
                  <tr key={tr.id}>
                    <td className="p-4 font-mono tabular-nums text-[#F1EEE8]/55">{tr.trackNumber || '—'}</td>
                    <td className="p-4 text-[#F1EEE8]">
                      {tr.title} {tr.featuredArtists && <span className="text-[#F1EEE8]/60">{tr.featuredArtists}</span>}
                    </td>
                    <td className="p-4 text-xs text-[#F1EEE8]/65">{tr.releaseIds.join(', ')}</td>
                    <td className="p-4 text-xs uppercase text-[#A88B62]">{tr.status}</td>
                    <td className="p-4 text-right">
                      {canEditCatalog && (
                        <button
                          type="button"
                          onClick={() =>
                            onConfirmDelete(tr.title, async () => {
                              await deleteDoc(doc(requireDb(), 'tracks', tr.id));
                              await onReload();
                            })
                          }
                          className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COLLABORATIONS */}
      {section === 'collaborations' && (
        <div className="space-y-8">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Collaborations</h2>
            <p className="text-xs text-[#F1EEE8]/55">
              External artist features kept separate from EWOTON’s solo catalogue.
            </p>
          </div>
          {canEditCatalog && (
            <form onSubmit={handleSaveCollab} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                required
                placeholder="Track Title"
                value={colTitle}
                onChange={(e) => setColTitle(e.target.value)}
                className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
              />
              <input
                required
                placeholder="Primary Artist"
                value={colPrimary}
                onChange={(e) => setColPrimary(e.target.value)}
                className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
              />
              <input
                placeholder="Credit Line (e.g. Artist feat. Ewoton)"
                value={colCredit}
                onChange={(e) => setColCredit(e.target.value)}
                className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
              />
              <input
                type="number"
                value={colYear}
                onChange={(e) => setColYear(Number(e.target.value))}
                className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]"
              />
              <input
                placeholder="YouTube Video ID (optional)"
                value={colYt}
                onChange={(e) => setColYt(e.target.value)}
                className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
              />
              <select
                value={colStatus}
                onChange={(e) => setColStatus(e.target.value as PublicationStatus)}
                className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8]"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-3 w-fit px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold"
              >
                Save Collaboration
              </button>
            </form>
          )}
          <div className="divide-y divide-[#57504A]/25 border border-[#57504A]/35">
            {collaborations.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#F1EEE8]">{c.title}</p>
                  <p className="text-xs text-[#F1EEE8]/60">{c.creditLine}</p>
                </div>
                {canEditCatalog && (
                  <button
                    type="button"
                    onClick={() =>
                      onConfirmDelete(c.title, async () => {
                        await deleteDoc(doc(requireDb(), 'collaborations', c.id));
                        await onReload();
                      })
                    }
                    className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* YOUTUBE VIDEOS */}
      {section === 'videos' && (
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#57504A]/30 pb-4">
            <div>
              <h2 className="font-serif text-3xl text-[#F1EEE8]">YouTube Video Curation & Sync</h2>
              <p className="text-xs text-[#F1EEE8]/55">
                Sync live uploads from https://www.youtube.com/@ewoton or curate manually by YouTube ID.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSyncYouTube()}
              disabled={ytSyncBusy}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#A88B62] text-xs uppercase tracking-[0.16em] text-[#A88B62]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ytSyncBusy ? 'animate-spin' : ''}`} />
              <span>Sync @ewoton Channel</span>
            </button>
          </div>

          {ytSyncedVideos.length > 0 && (
            <div className="border border-[#A88B62]/40 bg-[#171717] p-5 space-y-3">
              <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                Channel Feed Ready to Import
              </p>
              <div className="divide-y divide-[#57504A]/25">
                {ytSyncedVideos.map((v) => (
                  <div key={v.youtubeVideoId} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm text-[#F1EEE8] truncate">{v.title}</p>
                      <p className="text-xs font-mono text-[#F1EEE8]/50">{v.youtubeVideoId}</p>
                    </div>
                    {canEditCatalog && (
                      <button
                        type="button"
                        onClick={() => void handleSaveVideo(undefined, v)}
                        className="px-3 py-1.5 bg-[#A88B62] text-[#090909] text-xs uppercase font-medium shrink-0"
                      >
                        Import Video
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {canEditCatalog && (
            <form onSubmit={(e) => void handleSaveVideo(e)} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62] flex items-center gap-2">
                <Youtube className="w-4 h-4" />
                <span>Manual Video Entry</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  required
                  placeholder="YouTube Video ID (e.g. dQw4w9WgXcQ)"
                  value={vidId}
                  onChange={(e) => setVidId(e.target.value)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm font-mono text-[#F1EEE8]"
                />
                <input
                  required
                  placeholder="Video Title"
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
                />
                <select
                  value={vidCat}
                  onChange={(e) => setVidCat(e.target.value as VideoCategory)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
                >
                  <option value="music_video">Music Video</option>
                  <option value="lyric_video">Lyric Video</option>
                  <option value="visualizer">Visualizer</option>
                  <option value="live_performance">Live Performance</option>
                  <option value="behind_the_scenes">Behind the Scenes</option>
                  <option value="interview">Interview</option>
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Video description..."
                value={vidDesc}
                onChange={(e) => setVidDesc(e.target.value)}
                className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]"
              />
              <div className="flex items-center gap-4">
                <select
                  value={vidStatus}
                  onChange={(e) => setVidStatus(e.target.value as PublicationStatus)}
                  className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8]"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold"
                >
                  Save Curated Video
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-[#57504A]/25 border border-[#57504A]/35">
            {videos.length === 0 ? (
              <p className="p-6 text-sm text-[#F1EEE8]/55">No videos curated yet.</p>
            ) : (
              videos.map((v) => (
                <div key={v.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[#F1EEE8]">{v.title}</p>
                    <p className="text-xs font-mono text-[#F1EEE8]/55">
                      {v.youtubeVideoId} · {v.category} · {v.status}
                    </p>
                  </div>
                  {canEditCatalog && (
                    <button
                      type="button"
                      onClick={() =>
                        onConfirmDelete(v.title, async () => {
                          await deleteDoc(doc(requireDb(), 'videos', v.id));
                          await onReload();
                        })
                      }
                      className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* EVENTS */}
      {section === 'events' && (
        <div className="space-y-8">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Events & Tours</h2>
          </div>
          {canManageOps && (
            <form onSubmit={handleSaveEvent} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input required placeholder="Event Title" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <input required placeholder="Date (e.g. Oct 18, 2026)" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <input required placeholder="Venue" value={evVenue} onChange={(e) => setEvVenue(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <input required placeholder="City" value={evCity} onChange={(e) => setEvCity(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <input required placeholder="Country" value={evCountry} onChange={(e) => setEvCountry(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <input placeholder="Ticket Purchase URL" value={evTicket} onChange={(e) => setEvTicket(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <select value={evPhase} onChange={(e) => setEvPhase(e.target.value as 'upcoming' | 'past')} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]">
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
              </select>
              <select value={evStatus} onChange={(e) => setEvStatus(e.target.value as PublicationStatus)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8]">
                {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              <button type="submit" className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold">
                Save Event
              </button>
            </form>
          )}
          <div className="divide-y divide-[#57504A]/25 border border-[#57504A]/35">
            {events.length === 0 ? (
              <p className="p-6 text-sm text-[#F1EEE8]/55">No events added yet.</p>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[#F1EEE8]">{ev.title} · {ev.date}</p>
                    <p className="text-xs text-[#F1EEE8]/55">{ev.venue} · {ev.city}, {ev.country} · {ev.eventPhase} · {ev.status}</p>
                  </div>
                  {canManageOps && (
                    <button type="button" onClick={() => onConfirmDelete(ev.title, async () => { await deleteDoc(doc(requireDb(), 'events', ev.id)); await onReload(); })} className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* GALLERY */}
      {section === 'gallery' && (
        <div className="space-y-8">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Gallery & Media Uploads</h2>
          </div>
          {canEditCatalog && (
            <form onSubmit={handleSaveGallery} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input required placeholder="Image Title" value={galTitle} onChange={(e) => setGalTitle(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
                <select value={galCat} onChange={(e) => setGalCat(e.target.value as GalleryCategory)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]">
                  <option value="portraits">Portraits</option>
                  <option value="editorial">Editorial</option>
                  <option value="studio">Studio Sessions</option>
                  <option value="live">Live Performances</option>
                  <option value="stills">Music Video Stills</option>
                  <option value="bts">Behind the Scenes</option>
                </select>
                <input placeholder="Photographer Credit" value={galCredit} onChange={(e) => setGalCredit(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              </div>
              <div className="flex flex-col sm:flex-row gap-4 items-center">
                <input required placeholder="Image URL (/media/... or uploaded path)" value={galUrl} onChange={(e) => setGalUrl(e.target.value)} className="flex-1 w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
                <label className="inline-flex items-center gap-2 px-4 py-2 border border-[#A88B62]/60 text-xs uppercase tracking-[0.16em] text-[#A88B62] cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingMedia ? 'Uploading...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleMediaFileUpload(f);
                    }}
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input placeholder="Caption" value={galCaption} onChange={(e) => setGalCaption(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
                <select value={galStatus} onChange={(e) => setGalStatus(e.target.value as PublicationStatus)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8]">
                  {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <button type="submit" className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold">
                Save Gallery Item
              </button>
            </form>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {gallery.map((g) => (
              <div key={g.id} className="border border-[#57504A]/35 bg-[#171717]/40 p-4 space-y-2">
                <img src={g.imageUrl} alt={g.title} className="aspect-[4/3] w-full object-cover" />
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[#F1EEE8] truncate">{g.title}</p>
                  {canEditCatalog && (
                    <button type="button" onClick={() => onConfirmDelete(g.title, async () => { await deleteDoc(doc(requireDb(), 'gallery', g.id)); await onReload(); })} className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* JOURNAL */}
      {section === 'journal' && (
        <div className="space-y-8">
          <div className="border-b border-[#57504A]/30 pb-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Journal & News Publishing</h2>
          </div>
          {canEditCatalog && (
            <form onSubmit={handleSaveJournal} className="border border-[#57504A]/35 bg-[#171717]/60 p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input required placeholder="Headline" value={jTitle} onChange={(e) => setJTitle(e.target.value)} className="sm:col-span-2 bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
                <select value={jCat} onChange={(e) => setJCat(e.target.value as JournalCategory)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]">
                  <option value="announcement">Announcement</option>
                  <option value="release">New Release</option>
                  <option value="story">Music Story</option>
                  <option value="interview">Interview</option>
                  <option value="collaboration">Collaboration</option>
                  <option value="career">Career Update</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input placeholder="Display Date (e.g. April 2026)" value={jDate} onChange={(e) => setJDate(e.target.value)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
                <select value={jStatus} onChange={(e) => setJStatus(e.target.value as PublicationStatus)} className="bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-xs uppercase text-[#F1EEE8]">
                  {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <input required placeholder="Excerpt (1-2 sentences)" value={jExcerpt} onChange={(e) => setJExcerpt(e.target.value)} className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <textarea required rows={5} placeholder="Article body..." value={jBody} onChange={(e) => setJBody(e.target.value)} className="w-full bg-[#090909] border border-[#57504A]/45 px-3 py-2 text-sm text-[#F1EEE8]" />
              <button type="submit" className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold">
                Save Journal Post
              </button>
            </form>
          )}
          <div className="divide-y divide-[#57504A]/25 border border-[#57504A]/35">
            {journal.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#F1EEE8]">{p.title}</p>
                  <p className="text-xs text-[#F1EEE8]/55">{p.category} · {p.publishedDate} · {p.status}</p>
                </div>
                {canEditCatalog && (
                  <button type="button" onClick={() => onConfirmDelete(p.title, async () => { await deleteDoc(doc(requireDb(), 'journal', p.id)); await onReload(); })} className="text-[#F1EEE8]/50 hover:text-[#F1EEE8]">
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
