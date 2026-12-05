import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, RefreshCw, Youtube } from 'lucide-react';
import { motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { VideoCategory } from '../types/ewoton';
import { SilkHairline, SilkReveal } from '../components/EditorialMotion';

interface ChannelApiResponse {
  configured: boolean;
  source?: string;
  channelHandle: string;
  channelTitle?: string;
  channelDescription?: string;
  channelUrl: string;
  videos: Array<{
    youtubeVideoId: string;
    title: string;
    description: string;
    publishedAt: string;
    thumbnailUrl: string;
  }>;
  playlists: Array<{ id: string; title: string; itemCount: number }>;
  message?: string;
}

const CATEGORY_LABELS: { id: 'all' | VideoCategory; label: string }[] = [
  { id: 'all', label: 'All Videos' },
  { id: 'music_video', label: 'Music Videos' },
  { id: 'lyric_video', label: 'Lyric Videos' },
  { id: 'visualizer', label: 'Official Audio & Visualizers' },
  { id: 'live_performance', label: 'Live Performances' },
  { id: 'behind_the_scenes', label: 'Promo & Behind the Scenes' },
  { id: 'interview', label: 'Interviews' },
];

function formatVideoDate(raw?: string): string {
  if (!raw) return '';
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed) && raw.includes('-')) {
    return new Date(parsed).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
  return raw;
}

export const VideosPage: React.FC = () => {
  const { videos, siteSettings, trackEvent } = usePlatform();
  const [filter, setFilter] = useState<'all' | VideoCategory>('all');
  const [channelData, setChannelData] = useState<ChannelApiResponse | null>(null);
  const [loadingChannel, setLoadingChannel] = useState(false);

  const loadYouTubeChannel = async (forceRefresh = false) => {
    setLoadingChannel(true);
    try {
      const resp = await fetch(`/api/youtube/channel${forceRefresh ? '?refresh=1' : ''}`);
      if (resp.ok) {
        const data = (await resp.json()) as ChannelApiResponse;
        setChannelData(data);
      }
    } catch {
      // Ignore network error and rely on curated channel catalog
    } finally {
      setLoadingChannel(false);
    }
  };

  useEffect(() => {
    void loadYouTubeChannel(false);
  }, []);

  const curatedFiltered = useMemo(
    () => videos.filter((v) => filter === 'all' || v.category === filter),
    [filter, videos]
  );

  // Show only brand-new live YouTube feed entries not already curated in Firestore/initial catalog
  const uncuratedFeedVideos = useMemo(() => {
    if (!channelData?.configured || filter !== 'all') return [];
    const curatedIds = new Set(videos.map((v) => v.youtubeVideoId));
    return (channelData.videos || []).filter((v) => !curatedIds.has(v.youtubeVideoId));
  }, [channelData, filter, videos]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20 space-y-14">
      <SilkReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 border-b border-[#57504A]/30 pb-10">
        <div className="space-y-4 max-w-2xl">
          <SilkHairline />
          <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">
            Official Channel · {channelData?.channelHandle || '@ewoton'}
          </p>
          <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8]">Videos</h1>
          <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
            {channelData?.channelDescription
              ? channelData.channelDescription
              : 'Official music videos, lyric visualizers, official audio releases, and promo reels from EWOTON’s official YouTube channel.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={siteSettings.youtubeUrl || 'https://www.youtube.com/@ewoton'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors whitespace-nowrap"
          >
            <Youtube className="w-4 h-4" />
            <span>Subscribe on YouTube (@ewoton)</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => void loadYouTubeChannel(true)}
            disabled={loadingChannel}
            className="inline-flex items-center gap-2 px-4 py-3 border border-[#57504A]/50 text-xs uppercase tracking-[0.18em] text-[#F1EEE8] hover:border-[#A88B62] whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingChannel ? 'animate-spin' : ''}`} />
            <span>Sync Channel Feed</span>
          </button>
        </div>
      </SilkReveal>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {CATEGORY_LABELS.map((cat) => {
          const active = filter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`relative px-4 py-2 text-xs uppercase tracking-[0.16em] transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'text-[#090909] font-medium'
                  : 'border border-[#57504A]/35 text-[#F1EEE8]/70 hover:text-[#F1EEE8]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="video-tab-silk"
                  transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                  className="absolute inset-0 bg-[#A88B62]"
                />
              )}
              <span className="relative z-10">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Curated Official @ewoton Videos */}
      {curatedFiltered.length > 0 && (
        <section className="space-y-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Official @ewoton Visual Archive</h2>
            <span className="text-xs font-mono tabular-nums text-[#F1EEE8]/50">
              {curatedFiltered.length} {curatedFiltered.length === 1 ? 'video' : 'videos'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {curatedFiltered.map((video, idx) => (
              <SilkReveal key={video.id} delay={(idx % 2) * 0.08}>
                <article className="h-full space-y-4 border border-[#57504A]/30 hover:border-[#A88B62]/60 bg-[#171717]/40 p-5 transition-all duration-500 hover:-translate-y-1">
                  <div className="aspect-video bg-[#090909] overflow-hidden">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${video.youtubeVideoId}`}
                      title={video.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs text-[#A88B62] uppercase tracking-[0.16em]">
                      {video.category.replace(/_/g, ' ')}
                      {video.publishedAt ? ` · ${formatVideoDate(video.publishedAt)}` : ''}
                      {video.isOfficialRelease === false ? ' · Promotional Clip' : ''}
                    </p>
                    <h3 className="font-serif text-2xl text-[#F1EEE8]">{video.title}</h3>
                    {video.description && (
                      <p className="text-sm text-[#F1EEE8]/65 line-clamp-2">{video.description}</p>
                    )}
                    <a
                      href={`https://www.youtube.com/watch?v=${video.youtubeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('video_open', '/videos', video.youtubeVideoId)}
                      className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/80 hover:text-[#A88B62] pt-1"
                    >
                      <span>Watch on YouTube</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              </SilkReveal>
            ))}
          </div>
        </section>
      )}

      {/* Newly Published @ewoton Channel Uploads not yet categorized */}
      {uncuratedFeedVideos.length > 0 && (
        <section className="space-y-8 border-t border-[#57504A]/25 pt-12">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
              Live Feed · {channelData?.channelTitle || '@ewoton'}
            </p>
            <h2 className="font-serif text-3xl text-[#F1EEE8]">Recent Channel Uploads</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {uncuratedFeedVideos.map((vid) => (
              <div key={vid.youtubeVideoId} className="space-y-3 border border-[#57504A]/30 bg-[#171717]/40 p-4">
                <div className="aspect-video bg-[#090909]">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${vid.youtubeVideoId}`}
                    title={vid.title}
                    className="w-full h-full"
                    allowFullScreen
                  />
                </div>
                <p className="text-xs text-[#F1EEE8]/50 font-mono tabular-nums">
                  {formatVideoDate(vid.publishedAt)}
                </p>
                <h3 className="font-serif text-xl text-[#F1EEE8] line-clamp-2">{vid.title}</h3>
                {vid.description && (
                  <p className="text-xs text-[#F1EEE8]/60 line-clamp-2">{vid.description}</p>
                )}
                <a
                  href={`https://www.youtube.com/watch?v=${vid.youtubeVideoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('video_open', '/videos', vid.youtubeVideoId)}
                  className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.16em] text-[#A88B62]"
                >
                  <span>Original on YouTube</span>
                  <ArrowUpRight className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Honest Empty Filter State */}
      {curatedFiltered.length === 0 && uncuratedFeedVideos.length === 0 && (
        <div className="border border-[#57504A]/35 bg-[#171717]/50 p-10 md:p-14 space-y-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">
            Official Channel · @ewoton
          </p>
          <h2 className="font-serif text-3xl text-[#F1EEE8]">
            No Videos in This Category Yet
          </h2>
          <p className="text-sm text-[#F1EEE8]/70 max-w-2xl leading-relaxed">
            No {CATEGORY_LABELS.find((c) => c.id === filter)?.label.toLowerCase()} have been published yet. Switch to All Videos or visit EWOTON’s official YouTube channel for all uploads.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#A88B62] text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors"
          >
            View All Videos
          </button>
        </div>
      )}
    </div>
  );
};
