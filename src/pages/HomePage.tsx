import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Youtube,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { usePlayer } from '../context/PlayerContext';
import { EditorialMedia } from '../components/EditorialMedia';
import { SilkHairline, SilkHeroRibbons, SilkReveal } from '../components/EditorialMotion';
import { HERO_IMAGE, STUDIO_PHOTO } from '../data/initialCatalog';

const HERO_EASE = [0.16, 1, 0.3, 1] as const;
const VIDEO_ROTATE_MS = 7000;

export const HomePage: React.FC = () => {
  const {
    artistProfile,
    siteSettings,
    releases,
    tracks,
    videos,
    events,
    gallery,
    journal,
    musicProducts,
    formatPrice,
    addToCart,
    trackEvent,
  } = usePlatform();
  const { playTrack, isPlaying: isAudioPlaying } = usePlayer();

  const albums = releases.filter((r) => r.releaseType === 'album');
  const latestAlbum = albums[0] || releases[0];
  const featuredSingle =
    releases.find((r) => r.releaseType === 'single' && r.slug === 'single-patikana') ||
    releases.find((r) => r.releaseType === 'single');
  const upcomingEvents = events.filter((e) => e.eventPhase === 'upcoming');
  const latestAlbumProduct = musicProducts.find((p) => p.releaseId === latestAlbum?.id);
  const featuredSingleProduct = musicProducts.find((p) => p.releaseId === featuredSingle?.id);

  // Rotating official YouTube showcase list (featured video first)
  const rotatingVideos = useMemo(() => {
    const official = videos.filter((v) => v.isOfficialRelease !== false);
    const pool = official.length > 0 ? official : videos;
    const featured = pool.find((v) => v.featured);
    if (!featured) return pool;
    return [featured, ...pool.filter((v) => v.id !== featured.id)];
  }, [videos]);

  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [rotationPaused, setRotationPaused] = useState(false);
  const [ytPlaying, setYtPlaying] = useState(false);
  const [ytApiReady, setYtApiReady] = useState(false);
  const [iframeFocused, setIframeFocused] = useState(false);
  const [isHoveringEmbed, setIsHoveringEmbed] = useState(false);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (activeVideoIdx >= rotatingVideos.length) {
      setActiveVideoIdx(0);
    }
  }, [activeVideoIdx, rotatingVideos.length]);

  const subscribeToYouTubeEvents = useCallback((videoId: string) => {
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: 'listening', id: videoId }),
        'https://www.youtube-nocookie.com'
      );
      win.postMessage(
        JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }),
        'https://www.youtube-nocookie.com'
      );
    } catch {
      // Ignore cross-origin postMessage startup errors
    }
  }, []);

  // Track real-time YouTube playback state via postMessage API (playing stops rotation; pause/end resumes)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.youtube-nocookie.com' &&
        event.origin !== 'https://www.youtube.com'
      ) {
        return;
      }
      if (typeof event.data !== 'string') return;
      try {
        const payload = JSON.parse(event.data) as {
          event?: string;
          info?: number | { playerState?: number };
        };
        if (
          payload.event === 'onReady' ||
          payload.event === 'initialDelivery' ||
          payload.event === 'infoDelivery'
        ) {
          setYtApiReady(true);
        }
        const rawState =
          payload.event === 'onStateChange'
            ? payload.info
            : typeof payload.info === 'object' && payload.info !== null
              ? payload.info.playerState
              : undefined;

        if (typeof rawState === 'number') {
          setYtApiReady(true);
          setIframeFocused(false);
          if (rawState === 1 || rawState === 3) {
            setYtPlaying(true);
          } else if (rawState === 0 || rawState === 2 || rawState === -1 || rawState === 5) {
            setYtPlaying(false);
          }
        }
      } catch {
        // Ignore unrelated postMessage frames
      }
    };

    const onWindowBlur = () => {
      if (isHoveringEmbed && !ytApiReady && document.activeElement === ytIframeRef.current) {
        setIframeFocused(true);
      }
    };

    window.addEventListener('message', onMessage);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [isHoveringEmbed, ytApiReady]);

  const isSongPlaying = isAudioPlaying || ytPlaying || (!ytApiReady && iframeFocused);
  const isAutoRotating = rotatingVideos.length > 1 && !rotationPaused && !isSongPlaying;

  useEffect(() => {
    if (!isAutoRotating) return;
    const timer = window.setInterval(() => {
      setActiveVideoIdx((prev) => (prev + 1) % rotatingVideos.length);
    }, VIDEO_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [isAutoRotating, rotatingVideos.length]);

  const currentVideo = rotatingVideos[activeVideoIdx] || rotatingVideos[0];

  const handleSelectVideo = (idx: number) => {
    setYtPlaying(false);
    setYtApiReady(false);
    setIframeFocused(false);
    setActiveVideoIdx((idx + rotatingVideos.length) % rotatingVideos.length);
  };

  const handlePlayRelease = (relId: string, title: string, artwork?: string, slug?: string) => {
    const releaseTracks = tracks.filter((t) => t.releaseIds.includes(relId));
    const queue =
      releaseTracks.length > 0
        ? releaseTracks.map((t) => ({
            id: t.id,
            title: t.title,
            subtitle: `EWOTON · ${title}`,
            artworkUrl: artwork,
            previewAudioUrl: t.previewAudioUrl,
            youtubeVideoId: t.youtubeVideoId,
            releaseSlug: slug,
          }))
        : [
            {
              id: relId,
              title,
              subtitle: 'EWOTON',
              artworkUrl: artwork,
              releaseSlug: slug,
            },
          ];
    playTrack(queue[0], queue);
    trackEvent('preview_play', '/', relId);
  };

  return (
    <div className="bg-[#090909] text-[#F1EEE8]">
      {/* 1. Full-Screen Animated Editorial Hero with EWOTON Photo Behind Copy */}
      <section className="relative min-h-[90vh] flex items-end overflow-hidden border-b border-[#57504A]/25">
        <motion.img
          src={artistProfile.heroImageUrl || HERO_IMAGE}
          alt="EWOTON — Official Artist Portrait"
          referrerPolicy="no-referrer"
          initial={{ scale: 1.08, opacity: 0.6 }}
          animate={{
            scale: [1.02, 1.07, 1.02],
            opacity: 1,
          }}
          transition={{
            scale: { duration: 22, repeat: Infinity, ease: 'easeInOut' },
            opacity: { duration: 1.1, ease: HERO_EASE },
          }}
          className="absolute inset-0 w-full h-full object-cover object-[center_18%]"
        />

        {/* Editorial Scrims for Portrait Depth & Text Contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-[#090909]/60 to-[#090909]/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090909]/85 via-[#090909]/40 to-transparent" />

        {/* Flowing Silk Ribbons & Ambient Editorial Glow */}
        <SilkHeroRibbons />
        <motion.div
          aria-hidden="true"
          animate={{ opacity: [0.18, 0.3, 0.18], x: [0, 24, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 -left-24 w-[36rem] h-[36rem] rounded-full bg-[#A88B62]/15 blur-3xl"
        />

        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-6 lg:px-12 pb-16 pt-36 flex items-end justify-between gap-8">
          <div className="max-w-3xl space-y-6">
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.9, ease: HERO_EASE }}
              className="origin-left w-16 h-px bg-[#A88B62]"
            />

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.12, ease: HERO_EASE }}
              className="text-xs uppercase tracking-[0.26em] text-[#A88B62]"
            >
              Kenya · Afro-Fusion · Afro-Pop · Soul
            </motion.p>

            <div className="overflow-hidden">
              <motion.h1
                initial={{ opacity: 0, y: 48, letterSpacing: '0.14em' }}
                animate={{ opacity: 1, y: 0, letterSpacing: '0.06em' }}
                transition={{ duration: 0.95, delay: 0.22, ease: HERO_EASE }}
                className="font-serif text-6xl sm:text-7xl lg:text-8xl font-normal leading-[0.95] text-[#F1EEE8]"
              >
                EWOTON
              </motion.h1>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.36, ease: HERO_EASE }}
              className="font-serif italic text-xl sm:text-2xl text-[#F1EEE8]/90 max-w-xl"
            >
              {siteSettings.tagline}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.5, ease: HERO_EASE }}
              className="pt-2 flex flex-wrap items-center gap-4"
            >
              <Link
                to="/music"
                className="group inline-flex items-center gap-3 px-7 py-3.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#F1EEE8] transition-colors whitespace-nowrap"
              >
                <span>Explore Music</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/store"
                className="inline-flex items-center gap-3 px-7 py-3.5 border border-[#F1EEE8]/40 bg-[#090909]/35 backdrop-blur-xs text-[#F1EEE8] text-xs uppercase tracking-[0.2em] hover:border-[#A88B62] hover:text-[#A88B62] transition-colors whitespace-nowrap"
              >
                <span>Digital Music Store</span>
              </Link>
            </motion.div>
          </div>

          {/* Editorial Scroll Cue */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9, duration: 0.8 }}
            className="hidden md:flex flex-col items-center gap-3 pb-2 shrink-0"
          >
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#F1EEE8]/55 [writing-mode:vertical-rl]">
              Scroll
            </span>
            <div className="w-px h-12 bg-[#57504A]/40 overflow-hidden relative">
              <motion.div
                animate={{ y: ['-100%', '100%'] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className="w-full h-1/2 bg-[#A88B62]"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Latest Album Feature & Featured Single Split */}
      {latestAlbum && (
        <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-24 border-b border-[#57504A]/25">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            {/* Latest Album */}
            <SilkReveal className="lg:col-span-7 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-6 overflow-hidden group">
                <EditorialMedia
                  src={latestAlbum.artworkUrl}
                  alt={`${latestAlbum.title} album cover`}
                  title={latestAlbum.title}
                  subtitle={`${latestAlbum.releaseYear}`}
                  aspectClass="aspect-square"
                  className="transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <div className="md:col-span-6 space-y-5">
                <SilkHairline />
                <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">
                  Latest Album · {latestAlbum.releaseYear}
                </p>
                <h2 className="font-serif text-4xl lg:text-5xl text-[#F1EEE8] leading-tight">
                  {latestAlbum.title}
                </h2>
                <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
                  {latestAlbum.description}
                </p>
                {latestAlbum.focusTrack && (
                  <p className="text-xs text-[#F1EEE8]/60">
                    Focus Track: <span className="text-[#F1EEE8]">{latestAlbum.focusTrack}</span>
                    {latestAlbum.trackCountListed ? ` · ${latestAlbum.trackCountListed} Tracks` : ''}
                  </p>
                )}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      handlePlayRelease(
                        latestAlbum.id,
                        latestAlbum.title,
                        latestAlbum.artworkUrl,
                        latestAlbum.slug
                      )
                    }
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F1EEE8] text-[#090909] text-xs uppercase tracking-[0.18em] font-medium hover:bg-[#A88B62] transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Listen</span>
                  </button>
                  <Link
                    to={`/music/${latestAlbum.slug}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#57504A]/60 text-xs uppercase tracking-[0.18em] text-[#F1EEE8] hover:border-[#A88B62] transition-colors"
                  >
                    <span>Tracklist & Details</span>
                  </Link>
                  {latestAlbumProduct && (
                    <button
                      type="button"
                      onClick={() => addToCart(latestAlbumProduct)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#A88B62]/60 text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors"
                    >
                      <span>Own Digital · {formatPrice(latestAlbumProduct.prices)}</span>
                    </button>
                  )}
                </div>
              </div>
            </SilkReveal>

            {/* Featured Single */}
            {featuredSingle && (
              <SilkReveal
                delay={0.14}
                className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#57504A]/25 pt-10 lg:pt-0 lg:pl-12 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-4">
                  <SilkHairline delay={0.12} />
                  <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">
                    Featured Single · {featuredSingle.releaseYear}
                  </p>
                  <div className="flex items-start gap-5 group">
                    <div className="overflow-hidden shrink-0">
                      <EditorialMedia
                        src={featuredSingle.artworkUrl}
                        alt={featuredSingle.title}
                        title={featuredSingle.title}
                        aspectClass="w-28 h-28 shrink-0"
                        className="transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-serif text-3xl text-[#F1EEE8]">{featuredSingle.title}</h3>
                      <p className="text-sm text-[#F1EEE8]/65">{featuredSingle.description}</p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    to={`/music/${featuredSingle.slug}`}
                    className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#F1EEE8] hover:text-[#A88B62] transition-colors"
                  >
                    <span>Open Release</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  {featuredSingleProduct && (
                    <button
                      type="button"
                      onClick={() => addToCart(featuredSingleProduct)}
                      className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:text-[#F1EEE8] transition-colors ml-auto"
                    >
                      <span>Buy Single ({formatPrice(featuredSingleProduct.prices)})</span>
                    </button>
                  )}
                </div>
              </SilkReveal>
            )}
          </div>
        </section>
      )}

      {/* 3. Rotating Official YouTube Video Showcase */}
      <section className="bg-[#171717]/45 border-b border-[#57504A]/25 py-24">
        <SilkReveal className="max-w-[1440px] mx-auto px-6 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">
                Visual Archive · Official YouTube
              </p>
              {rotatingVideos.length > 1 && (
                <span className="text-xs font-mono tabular-nums text-[#F1EEE8]/55">
                  {String(activeVideoIdx + 1).padStart(2, '0')} /{' '}
                  {String(rotatingVideos.length).padStart(2, '0')}
                </span>
              )}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentVideo ? currentVideo.id : 'empty-yt'}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.45, ease: HERO_EASE }}
                className="space-y-4 min-h-[168px]"
              >
                <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#F1EEE8] leading-tight">
                  {currentVideo ? currentVideo.title : 'EWOTON on YouTube'}
                </h2>
                {currentVideo?.publishedAt && (
                  <p className="text-xs uppercase tracking-[0.18em] text-[#F1EEE8]/50">
                    {currentVideo.category.replace(/_/g, ' ')} · {currentVideo.publishedAt}
                  </p>
                )}
                <p className="text-sm text-[#F1EEE8]/70 leading-relaxed line-clamp-3">
                  {currentVideo
                    ? currentVideo.description ||
                      'Watch official music videos, visualizers, and live sessions from EWOTON.'
                    : 'Official music videos, lyric visualizers, studio sessions, and live performances curated directly from @ewoton.'}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Rotation Controls & Progress Indicators */}
            {rotatingVideos.length > 1 && (
              <div className="space-y-4 pt-1">
                <div className="flex items-center gap-1.5" aria-label="Video showcase selector">
                  {rotatingVideos.map((vid, idx) => {
                    const active = idx === activeVideoIdx;
                    return (
                      <button
                        key={vid.id}
                        type="button"
                        onClick={() => handleSelectVideo(idx)}
                        aria-label={`Play ${vid.title}`}
                        className={`h-1 transition-all duration-300 ${
                          active
                            ? 'flex-1 bg-[#A88B62]'
                            : 'w-4 bg-[#57504A]/45 hover:bg-[#F1EEE8]/50'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectVideo(activeVideoIdx - 1)}
                    aria-label="Previous video"
                    className="p-2 border border-[#57504A]/50 text-[#F1EEE8]/80 hover:border-[#A88B62] hover:text-[#A88B62] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectVideo(activeVideoIdx + 1)}
                    aria-label="Next video"
                    className="p-2 border border-[#57504A]/50 text-[#F1EEE8]/80 hover:border-[#A88B62] hover:text-[#A88B62] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isSongPlaying && !ytApiReady && iframeFocused) {
                        setIframeFocused(false);
                      } else {
                        setRotationPaused((p) => !p);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#57504A]/50 text-[11px] uppercase tracking-[0.16em] text-[#F1EEE8]/75 hover:border-[#A88B62] hover:text-[#A88B62] transition-colors whitespace-nowrap"
                  >
                    {isSongPlaying ? (
                      <>
                        <Pause className="w-3 h-3 text-[#A88B62]" />
                        <span>Paused While Playing</span>
                      </>
                    ) : rotationPaused ? (
                      <>
                        <Play className="w-3 h-3" />
                        <span>Resume Rotation</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3 h-3" />
                        <span>Pause Rotation</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                to="/videos"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors whitespace-nowrap"
              >
                <span>Explore Video Archive</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <a
                href={siteSettings.youtubeUrl || 'https://www.youtube.com/@ewoton'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#57504A]/50 text-xs uppercase tracking-[0.18em] text-[#F1EEE8] hover:border-[#A88B62] transition-colors whitespace-nowrap"
              >
                <Youtube className="w-4 h-4 text-[#A88B62]" />
                <span>youtube.com/@ewoton</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            {currentVideo ? (
              <div
                onMouseEnter={() => setIsHoveringEmbed(true)}
                onMouseLeave={() => setIsHoveringEmbed(false)}
                className="relative border border-[#57504A]/35 bg-[#090909] overflow-hidden"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentVideo.youtubeVideoId}
                    initial={{ opacity: 0.25 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0.25 }}
                    transition={{ duration: 0.45, ease: HERO_EASE }}
                    className="aspect-video w-full"
                  >
                    <iframe
                      ref={ytIframeRef}
                      onLoad={() => {
                        subscribeToYouTubeEvents(currentVideo.youtubeVideoId);
                        window.setTimeout(
                          () => subscribeToYouTubeEvents(currentVideo.youtubeVideoId),
                          400
                        );
                      }}
                      src={`https://www.youtube-nocookie.com/embed/${currentVideo.youtubeVideoId}?enablejsapi=1&rel=0${
                        typeof window !== 'undefined'
                          ? `&origin=${encodeURIComponent(window.location.origin)}`
                          : ''
                      }`}
                      title={currentVideo.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </motion.div>
                </AnimatePresence>

                {isAutoRotating && (
                  <motion.div
                    key={`bar-${activeVideoIdx}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: VIDEO_ROTATE_MS / 1000, ease: 'linear' }}
                    className="origin-left h-0.5 bg-[#A88B62]"
                  />
                )}
              </div>
            ) : (
              <div className="relative aspect-video w-full border border-[#57504A]/35 overflow-hidden bg-[#090909]">
                <img
                  src={STUDIO_PHOTO}
                  alt="EWOTON Visual Studio"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-[#090909]/35 to-transparent flex flex-col justify-end p-8">
                  <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">@ewoton</p>
                  <p className="font-serif text-2xl sm:text-3xl text-[#F1EEE8] mt-1">
                    Official Visual Releases & Live Sessions
                  </p>
                  <a
                    href="https://www.youtube.com/@ewoton"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#F1EEE8] hover:text-[#A88B62]"
                  >
                    <span>Visit Official Channel</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </SilkReveal>
      </section>

      {/* 4. Selected Discography */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-24 border-b border-[#57504A]/25">
        <SilkReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div className="space-y-2">
            <SilkHairline />
            <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">Catalogue</p>
            <h2 className="font-serif text-4xl lg:text-5xl text-[#F1EEE8]">Selected Discography</h2>
          </div>
          <Link
            to="/music"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#A88B62] hover:text-[#F1EEE8] transition-colors"
          >
            <span>Full Discography</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </SilkReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {releases.slice(0, 4).map((rel, idx) => (
            <SilkReveal key={rel.id} delay={idx * 0.08}>
              <Link
                to={`/music/${rel.slug}`}
                className="group block space-y-4 transition-transform duration-500 hover:-translate-y-1"
              >
                <div className="overflow-hidden border border-[#57504A]/25 group-hover:border-[#A88B62]/60 transition-colors duration-500">
                  <EditorialMedia
                    src={rel.artworkUrl}
                    alt={rel.title}
                    title={rel.title}
                    subtitle={`${rel.releaseType.toUpperCase()} · ${rel.releaseYear}`}
                    aspectClass="aspect-square"
                    className="group-hover:scale-[1.03] transition-transform duration-700"
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[#F1EEE8]/55">
                    <span className="uppercase tracking-[0.15em]">{rel.releaseType}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">{rel.releaseYear}</span>
                  </p>
                  <h3 className="font-serif text-2xl text-[#F1EEE8] group-hover:text-[#A88B62] transition-colors duration-300">
                    {rel.title}
                  </h3>
                </div>
              </Link>
            </SilkReveal>
          ))}
        </div>
      </section>

      {/* 5. About Ewoton Introduction & Editorial Gallery Asymmetric Spread */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-24 border-b border-[#57504A]/25">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <SilkReveal className="lg:col-span-5 space-y-6">
            <SilkHairline />
            <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">The Artist</p>
            <h2 className="font-serif text-4xl lg:text-5xl text-[#F1EEE8] leading-tight">
              {artistProfile.shortIntro}
            </h2>
            <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
              {artistProfile.philosophy}
            </p>
            <p className="text-xs text-[#F1EEE8]/55">
              {artistProfile.genres.join(' · ')}
            </p>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#A88B62] hover:text-[#F1EEE8] transition-colors pt-2"
            >
              <span>Read Biography</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </SilkReveal>

          <div className="lg:col-span-7 grid grid-cols-2 gap-6">
            {gallery.slice(1, 3).map((item, idx) => (
              <SilkReveal key={item.id} delay={0.12 + idx * 0.12}>
                <Link
                  to="/gallery"
                  className={`group block space-y-2 transition-transform duration-500 hover:-translate-y-1 ${idx === 1 ? 'mt-8' : ''}`}
                >
                  <div className="overflow-hidden border border-[#57504A]/25 group-hover:border-[#A88B62]/60 transition-colors duration-500">
                    <EditorialMedia
                      src={item.imageUrl}
                      alt={item.title}
                      title={item.title}
                      aspectClass="aspect-[4/3]"
                      className="transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </div>
                  <p className="text-xs text-[#F1EEE8]/55 group-hover:text-[#A88B62] transition-colors">
                    {item.title}
                  </p>
                </Link>
              </SilkReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Upcoming Performances & Latest Journal */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
          {/* Upcoming Performances */}
          <SilkReveal className="lg:col-span-6 space-y-6">
            <div className="flex items-end justify-between border-b border-[#57504A]/30 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">Stage</p>
                <h2 className="font-serif text-3xl text-[#F1EEE8]">Live Performances</h2>
              </div>
              <Link
                to="/events"
                className="text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:text-[#F1EEE8]"
              >
                All Dates
              </Link>
            </div>

            {upcomingEvents.length === 0 ? (
              <div className="py-8 space-y-4">
                <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
                  New live performance dates and festival appearances will be announced here once confirmed by EWOTON management.
                </p>
                <Link
                  to="/contact?category=booking"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:text-[#F1EEE8]"
                >
                  <span>Submit Booking Enquiry</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#57504A]/25">
                {upcomingEvents.slice(0, 4).map((ev) => (
                  <div key={ev.id} className="py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono tabular-nums text-[#A88B62]">{ev.date}</p>
                      <p className="font-serif text-xl text-[#F1EEE8]">{ev.title}</p>
                      <p className="text-xs text-[#F1EEE8]/60">
                        {ev.venue} · {ev.city}, {ev.country}
                      </p>
                    </div>
                    {ev.ticketUrl && (
                      <a
                        href={ev.ticketUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 border border-[#A88B62]/60 text-xs uppercase tracking-[0.16em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors shrink-0"
                      >
                        Tickets
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </SilkReveal>

          {/* Latest Journal */}
          <SilkReveal delay={0.14} className="lg:col-span-6 space-y-6">
            <div className="flex items-end justify-between border-b border-[#57504A]/30 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">Publication</p>
                <h2 className="font-serif text-3xl text-[#F1EEE8]">Journal</h2>
              </div>
              <Link
                to="/journal"
                className="text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:text-[#F1EEE8]"
              >
                Read All
              </Link>
            </div>

            <div className="divide-y divide-[#57504A]/25">
              {journal.slice(0, 3).map((post) => (
                <Link key={post.id} to={`/journal?article=${post.slug}`} className="block py-4 group">
                  <p className="text-xs text-[#F1EEE8]/50">
                    <span className="uppercase tracking-[0.15em]">{post.category}</span>
                    {post.publishedDate ? ` · ${post.publishedDate}` : ''}
                  </p>
                  <h3 className="font-serif text-2xl text-[#F1EEE8] group-hover:text-[#A88B62] transition-colors mt-1">
                    {post.title}
                  </h3>
                  <p className="text-sm text-[#F1EEE8]/65 mt-1 line-clamp-2">{post.excerpt}</p>
                </Link>
              ))}
            </div>
          </SilkReveal>
        </div>
      </section>
    </div>
  );
};
