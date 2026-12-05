import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ExternalLink, Play, Share2, ShoppingBag } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { usePlayer } from '../context/PlayerContext';
import { EditorialMedia } from '../components/EditorialMedia';
import { SilkHairline, SilkReveal } from '../components/EditorialMotion';

export const ReleaseDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { releases, tracks, musicProducts, addToCart, formatPrice, trackEvent } = usePlatform();
  const { playTrack } = usePlayer();
  const [copied, setCopied] = useState(false);

  const release = releases.find((r) => r.slug === slug || r.id === slug);

  useEffect(() => {
    if (release) {
      document.title = `${release.seoTitle || release.title} — EWOTON`;
      trackEvent('page_view', `/music/${release.slug}`, release.id);
    }
  }, [release, trackEvent]);

  if (!release) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-6">
        <h1 className="font-serif text-4xl text-[#F1EEE8]">Release Not Found</h1>
        <p className="text-sm text-[#F1EEE8]/65">
          The requested release could not be located in the published catalogue.
        </p>
        <Link
          to="/music"
          className="inline-flex items-center gap-2 px-6 py-3 border border-[#A88B62] text-xs uppercase tracking-[0.18em] text-[#A88B62]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Discography</span>
        </Link>
      </div>
    );
  }

  const releaseTracks = tracks
    .filter((t) => t.releaseIds.includes(release.id) || release.trackIds.includes(t.id))
    .sort((a, b) => (a.trackNumber || 99) - (b.trackNumber || 99));

  const linkedEditions = musicProducts.filter((mp) => mp.releaseId === release.id);
  const relatedReleases = releases.filter((r) => r.id !== release.id).slice(0, 3);

  const streamingButtons = [
    release.streamingLinks?.spotify ? { label: 'Spotify', url: release.streamingLinks.spotify } : null,
    release.streamingLinks?.appleMusic ? { label: 'Apple Music', url: release.streamingLinks.appleMusic } : null,
    release.streamingLinks?.youtubeMusic ? { label: 'YouTube Music', url: release.streamingLinks.youtubeMusic } : null,
    release.streamingLinks?.audiomack ? { label: 'Audiomack', url: release.streamingLinks.audiomack } : null,
    release.streamingLinks?.deezer ? { label: 'Deezer', url: release.streamingLinks.deezer } : null,
  ].filter(Boolean) as { label: string; url: string }[];

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${release.title} — EWOTON`, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handlePlayAll = (startIndex = 0) => {
    const queue =
      releaseTracks.length > 0
        ? releaseTracks.map((t) => ({
            id: t.id,
            title: t.featuredArtists ? `${t.title} (${t.featuredArtists})` : t.title,
            subtitle: `EWOTON · ${release.title}`,
            artworkUrl: release.artworkUrl,
            previewAudioUrl: t.previewAudioUrl,
            youtubeVideoId: t.youtubeVideoId || release.youtubeVideoId,
            streamingLinks: release.streamingLinks,
            releaseSlug: release.slug,
          }))
        : [
            {
              id: release.id,
              title: release.title,
              subtitle: `EWOTON · ${release.releaseYear}`,
              artworkUrl: release.artworkUrl,
              youtubeVideoId: release.youtubeVideoId,
              streamingLinks: release.streamingLinks,
              releaseSlug: release.slug,
            },
          ];
    playTrack(queue[startIndex] || queue[0], queue);
    trackEvent('preview_play', `/music/${release.slug}`, release.id);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-16 space-y-20">
      <Link
        to="/music"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#F1EEE8]/65 hover:text-[#A88B62] transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Discography</span>
      </Link>

      {/* Main Split Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <SilkReveal className="lg:col-span-5 overflow-hidden border border-[#57504A]/30">
          <EditorialMedia
            src={release.artworkUrl}
            alt={`${release.title} cover art`}
            title={release.title}
            subtitle={`${release.releaseType.toUpperCase()} · ${release.releaseYear}`}
            aspectClass="aspect-square"
          />
        </SilkReveal>

        <SilkReveal delay={0.12} className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <SilkHairline delay={0.1} />
            <p className="text-xs text-[#F1EEE8]/60">
              <span className="uppercase tracking-[0.2em] text-[#A88B62]">{release.releaseType}</span>
              <span aria-hidden="true"> · </span>
              <span>{release.releaseDate || release.releaseYear}</span>
              {release.genre && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{release.genre}</span>
                </>
              )}
              {release.durationText && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{release.durationText}</span>
                </>
              )}
            </p>
            <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8]">{release.title}</h1>
          </div>

          {release.description && (
            <p className="text-base text-[#F1EEE8]/75 leading-relaxed max-w-2xl">
              {release.description}
            </p>
          )}

          {release.verificationFlag && (
            <div className="border border-[#A88B62]/35 bg-[#171717] px-5 py-4 text-xs text-[#F1EEE8]/75 leading-relaxed">
              <span className="uppercase tracking-[0.16em] text-[#A88B62] block mb-1">
                Metadata Verification Notice
              </span>
              {release.verificationFlag}
            </div>
          )}

          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => handlePlayAll(0)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>Open in Player</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-5 py-3 border border-[#57504A]/50 text-xs uppercase tracking-[0.18em] text-[#F1EEE8] hover:border-[#A88B62] transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-[#A88B62]" /> : <Share2 className="w-4 h-4" />}
              <span>{copied ? 'Link Copied' : 'Share Release'}</span>
            </button>

            {linkedEditions.map((ed) => (
              <button
                key={ed.id}
                type="button"
                onClick={() => addToCart(ed)}
                className="inline-flex items-center gap-2 px-5 py-3 border border-[#A88B62]/60 text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Buy {ed.formats.join('/')} · {formatPrice(ed.prices)}</span>
              </button>
            ))}
          </div>

          {/* Streaming Platforms */}
          <div className="pt-6 border-t border-[#57504A]/25 space-y-3">
            <p className="text-xs uppercase tracking-[0.18em] text-[#F1EEE8]/55">
              Streaming Platforms
            </p>
            {streamingButtons.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {streamingButtons.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#57504A]/45 text-xs uppercase tracking-[0.16em] text-[#F1EEE8] hover:border-[#A88B62] hover:text-[#A88B62]"
                  >
                    <span>{s.label}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#F1EEE8]/50">
                Official Spotify, Apple Music, YouTube Music, Audiomack, and Deezer URLs can be added in the Admin Dashboard once verified.
              </p>
            )}
          </div>
        </SilkReveal>
      </div>

      {/* Tracklist & Credits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 border-t border-[#57504A]/25 pt-14">
        <SilkReveal className="lg:col-span-7 space-y-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Tracklist</h2>
            {release.trackCountListed && (
              <span className="text-xs font-mono tabular-nums text-[#F1EEE8]/55">
                {releaseTracks.length > 0 ? `${releaseTracks.length} entries listed` : `${release.trackCountListed} tracks listed`}
              </span>
            )}
          </div>

          {releaseTracks.length > 0 ? (
            <div className="divide-y divide-[#57504A]/25 border-y border-[#57504A]/25">
              {releaseTracks.map((tr, idx) => (
                <div
                  key={tr.id}
                  className="py-3.5 flex items-center justify-between gap-4 hover:bg-[#171717]/60 px-2 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="w-6 text-xs font-mono tabular-nums text-[#A88B62]">
                      {String(tr.trackNumber || idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-[#F1EEE8] truncate">
                        {tr.title}{' '}
                        {tr.featuredArtists && (
                          <span className="text-[#F1EEE8]/60">{tr.featuredArtists}</span>
                        )}
                      </p>
                      {release.focusTrack &&
                        tr.title.toLowerCase() === release.focusTrack.toLowerCase() && (
                          <span className="text-[11px] uppercase tracking-[0.16em] text-[#A88B62]">
                            Focus Track
                          </span>
                        )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    {tr.duration && (
                      <span className="text-xs font-mono tabular-nums text-[#F1EEE8]/50">
                        {tr.duration}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handlePlayAll(idx)}
                      aria-label={`Play ${tr.title}`}
                      className="p-2 text-[#F1EEE8]/70 hover:text-[#A88B62]"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="border border-[#57504A]/30 bg-[#171717]/40 p-6 text-sm text-[#F1EEE8]/65">
              Individual track titles for {release.title} ({release.trackCountListed || '—'} tracks) have not been published yet and await administrator verification.
            </div>
          )}
        </SilkReveal>

        <SilkReveal delay={0.14} className="lg:col-span-5 space-y-8">
          <div className="space-y-3">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Credits</h2>
            <p className="text-sm text-[#F1EEE8]/70 leading-relaxed whitespace-pre-line">
              {release.credits || 'Credits awaiting administrator verification.'}
            </p>
          </div>

          {release.youtubeVideoId && (
            <div className="space-y-3">
              <h3 className="font-serif text-2xl text-[#F1EEE8]">Official Video</h3>
              <div className="aspect-video border border-[#57504A]/35 overflow-hidden">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${release.youtubeVideoId}`}
                  title={`${release.title} Official Video`}
                  className="w-full h-full"
                  allowFullScreen
                />
              </div>
            </div>
          )}
        </SilkReveal>
      </div>

      {/* Related Releases */}
      <section className="border-t border-[#57504A]/25 pt-14 space-y-8">
        <SilkReveal>
          <h2 className="font-serif text-3xl text-[#F1EEE8]">More from EWOTON</h2>
        </SilkReveal>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {relatedReleases.map((rel, idx) => (
            <SilkReveal key={rel.id} delay={idx * 0.08}>
              <Link
                to={`/music/${rel.slug}`}
                className="group block space-y-3 transition-transform duration-500 hover:-translate-y-1"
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
                <p className="text-xs text-[#F1EEE8]/55 uppercase tracking-[0.15em]">
                  {rel.releaseType} · {rel.releaseYear}
                </p>
                <h3 className="font-serif text-2xl text-[#F1EEE8] group-hover:text-[#A88B62] transition-colors">
                  {rel.title}
                </h3>
              </Link>
            </SilkReveal>
          ))}
        </div>
      </section>
    </div>
  );
};
