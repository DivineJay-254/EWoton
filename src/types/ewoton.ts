export type PublicationStatus = 'draft' | 'preview' | 'scheduled' | 'published' | 'archived';

export type StaffRole = 'super_admin' | 'artist_editor' | 'manager' | 'analyst' | 'customer';

export type CurrencyCode = 'KES' | 'USD' | 'GBP' | 'EUR';

export interface StreamingLinks {
  spotify?: string;
  appleMusic?: string;
  youtubeMusic?: string;
  audiomack?: string;
  deezer?: string;
}

export interface ArtistProfile {
  id: string;
  name: string;
  country: string;
  tagline: string;
  shortIntro: string;
  biography: string;
  philosophy: string;
  genres: string[];
  youtubeChannelUrl: string;
  pressKitUrl?: string;
  heroImageUrl: string;
  status: PublicationStatus;
  updatedAt?: unknown;
}

export interface ReleaseRecord {
  id: string;
  slug: string;
  title: string;
  releaseType: 'album' | 'ep' | 'single';
  releaseDate?: string;
  releaseYear: number;
  description?: string;
  artworkUrl?: string;
  genre?: string;
  trackCountListed?: number;
  durationText?: string;
  focusTrack?: string;
  trackIds: string[];
  credits?: string;
  streamingLinks?: StreamingLinks;
  youtubeVideoId?: string;
  verificationFlag?: string;
  needsVerification?: boolean;
  status: PublicationStatus;
  scheduledFor?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface TrackRecord {
  id: string;
  slug: string;
  title: string;
  featuredArtists?: string;
  duration?: string;
  trackNumber?: number;
  releaseIds: string[];
  previewAudioUrl?: string;
  youtubeVideoId?: string;
  credits?: string;
  needsVerification?: boolean;
  status: PublicationStatus;
}

export interface CollaborationRecord {
  id: string;
  title: string;
  primaryArtist: string;
  creditLine: string;
  releaseYear?: number;
  youtubeVideoId?: string;
  streamingLinks?: StreamingLinks;
  needsVerification?: boolean;
  status: PublicationStatus;
}

export type VideoCategory =
  | 'music_video'
  | 'lyric_video'
  | 'visualizer'
  | 'live_performance'
  | 'behind_the_scenes'
  | 'interview';

export interface VideoRecord {
  id: string;
  youtubeVideoId: string;
  title: string;
  category: VideoCategory;
  description?: string;
  thumbnailUrl?: string;
  publishedAt?: string;
  isOfficialRelease?: boolean;
  linkedReleaseId?: string;
  featured?: boolean;
  status: PublicationStatus;
}

export interface EventRecord {
  id: string;
  title: string;
  date: string;
  venue: string;
  city: string;
  country: string;
  ticketUrl?: string;
  eventPhase: 'upcoming' | 'past';
  notes?: string;
  status: PublicationStatus;
}

export type GalleryCategory = 'portraits' | 'editorial' | 'studio' | 'stills' | 'live' | 'bts';

export interface GalleryItemRecord {
  id: string;
  title: string;
  category: GalleryCategory;
  imageUrl: string;
  caption?: string;
  photographerCredit?: string;
  aspectRatio?: string;
  status: PublicationStatus;
}

export type JournalCategory =
  | 'announcement'
  | 'release'
  | 'story'
  | 'interview'
  | 'collaboration'
  | 'career';

export interface JournalPostRecord {
  id: string;
  slug: string;
  title: string;
  category: JournalCategory;
  excerpt: string;
  body: string;
  coverImageUrl?: string;
  publishedDate?: string;
  status: PublicationStatus;
}

export type MusicEditionType =
  | 'single_mp3'
  | 'premium_single'
  | 'ep'
  | 'full_album'
  | 'premium_bundle'
  | 'exclusive_collection';

export interface MusicProductRecord {
  id: string;
  releaseId?: string;
  title: string;
  editionType: MusicEditionType;
  description?: string;
  artworkUrl?: string;
  formats: ('MP3' | 'WAV')[];
  prices: Record<CurrencyCode, number>;
  isSuggestedPrice: boolean;
  downloadLimit: number;
  previewTrackTitle?: string;
  assetKey: string;
  status: PublicationStatus;
}

export interface MerchProductRecord {
  id: string;
  title: string;
  description?: string;
  priceKes: number;
  stockCount: number;
  variants: string[];
  imageUrl?: string;
  status: PublicationStatus;
}

export interface DiscountCodeRecord {
  id: string;
  code: string;
  percentOff: number;
  active: boolean;
  redemptions: number;
  maxRedemptions?: number;
}

export interface SubscriberRecord {
  id: string;
  email: string;
  consent: boolean;
  source?: string;
  status: 'subscribed' | 'unsubscribed';
  createdAt?: unknown;
}

export interface EnquiryRecord {
  id: string;
  category: 'booking' | 'management' | 'brand_partnership' | 'press' | 'general';
  name: string;
  email: string;
  organization?: string;
  eventDate?: string;
  location?: string;
  message: string;
  status: 'new' | 'in_review' | 'responded' | 'archived';
  createdAt?: unknown;
}

export interface SiteSettingsRecord {
  brandName: string;
  tagline: string;
  seoTitle: string;
  seoDescription: string;
  youtubeUrl: string;
  spotifyUrl: string;
  appleMusicUrl: string;
  audiomackUrl: string;
  deezerUrl: string;
  instagramUrl: string;
  storeComingSoonMerch: boolean;
  defaultCurrency: CurrencyCode;
}
