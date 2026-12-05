import React from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronUp,
  ChevronDown,
  ExternalLink,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { EditorialMedia } from './EditorialMedia';

function formatSecs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const MusicPlayerBar: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    progress,
    duration,
    volume,
    expanded,
    hasRealAudio,
    setExpanded,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    closePlayer,
  } = usePlayer();

  if (!currentTrack) return null;

  const links = currentTrack.streamingLinks || {};
  const availablePlatforms = [
    links.spotify ? { label: 'Spotify', url: links.spotify } : null,
    links.appleMusic ? { label: 'Apple Music', url: links.appleMusic } : null,
    links.youtubeMusic ? { label: 'YouTube Music', url: links.youtubeMusic } : null,
    links.audiomack ? { label: 'Audiomack', url: links.audiomack } : null,
    links.deezer ? { label: 'Deezer', url: links.deezer } : null,
    currentTrack.youtubeVideoId
      ? { label: 'YouTube Video', url: `https://www.youtube.com/watch?v=${currentTrack.youtubeVideoId}` }
      : { label: 'YouTube Channel', url: 'https://www.youtube.com/@ewoton' },
  ].filter(Boolean) as { label: string; url: string }[];

  return (
    <>
      {/* Expandable Full Listening Interface */}
      {expanded && (
        <div
          className="fixed inset-0 z-50 bg-[#090909]/98 backdrop-blur-xl flex flex-col justify-between p-6 lg:p-12 overflow-y-auto"
          role="dialog"
          aria-label="Expanded Music Player"
        >
          <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
            <span className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">
              EWOTON Listening Room
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Minimize player"
              className="p-2 text-[#F1EEE8]/75 hover:text-[#F1EEE8] border border-[#57504A]/40"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>

          <div className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
            <EditorialMedia
              src={currentTrack.artworkUrl}
              alt={currentTrack.title}
              title={currentTrack.title}
              subtitle="EWOTON"
              aspectClass="aspect-square max-w-md w-full mx-auto"
            />

            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">
                  {currentTrack.subtitle}
                </p>
                <h2 className="font-serif text-4xl lg:text-5xl text-[#F1EEE8]">
                  {currentTrack.title}
                </h2>
                {!hasRealAudio && (
                  <p className="text-xs text-[#F1EEE8]/60 pt-1">
                    Authorized audio preview stream awaits attachment by EWOTON management. Use official streaming platforms below.
                  </p>
                )}
              </div>

              {/* Scrubber */}
              <div className="space-y-2">
                <input
                  type="range"
                  min={0}
                  max={duration || 30}
                  value={progress}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  aria-label="Track progress"
                  className="w-full accent-[#A88B62] cursor-pointer"
                />
                <div className="flex justify-between text-xs font-mono tabular-nums text-[#F1EEE8]/55">
                  <span>{formatSecs(progress)}</span>
                  <span>{formatSecs(duration)}</span>
                </div>
              </div>

              {/* Transport & Volume */}
              <div className="flex items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={prevTrack}
                    aria-label="Previous track"
                    className="p-2.5 text-[#F1EEE8]/80 hover:text-[#A88B62]"
                  >
                    <SkipBack className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-12 h-12 flex items-center justify-center bg-[#A88B62] text-[#090909] hover:bg-[#F1EEE8] transition-colors"
                  >
                    {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={nextTrack}
                    aria-label="Next track"
                    className="p-2.5 text-[#F1EEE8]/80 hover:text-[#A88B62]"
                  >
                    <SkipForward className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-[#F1EEE8]/60" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Volume"
                    className="w-24 accent-[#A88B62]"
                  />
                </div>
              </div>

              {/* Official Streaming Links */}
              <div className="pt-4 border-t border-[#57504A]/30 space-y-3">
                <p className="text-xs uppercase tracking-[0.18em] text-[#F1EEE8]/55">
                  Official Listening Channels
                </p>
                <div className="flex flex-wrap gap-3">
                  {availablePlatforms.map((pl) => (
                    <a
                      key={pl.label}
                      href={pl.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#57504A]/45 text-xs uppercase tracking-[0.14em] text-[#F1EEE8] hover:border-[#A88B62] hover:text-[#A88B62] transition-colors"
                    >
                      <span>{pl.label}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                  {currentTrack.releaseSlug && (
                    <Link
                      to={`/music/${currentTrack.releaseSlug}`}
                      onClick={() => setExpanded(false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#A88B62]/60 text-xs uppercase tracking-[0.14em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors"
                    >
                      View Release
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-5xl w-full mx-auto text-xs text-[#F1EEE8]/45 flex justify-between">
            <span>EWOTON Official Audio Interface</span>
            <span>No unauthorized audio redistribution</span>
          </div>
        </div>
      )}

      {/* Compact Responsive Mini-Player */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-[#171717]/95 backdrop-blur-md border-t border-[#57504A]/40">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-10 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <EditorialMedia
              src={currentTrack.artworkUrl}
              alt={currentTrack.title}
              title={currentTrack.title}
              aspectClass="w-10 h-10 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm text-[#F1EEE8] font-medium truncate">{currentTrack.title}</p>
              <p className="text-xs text-[#F1EEE8]/55 truncate">{currentTrack.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous track"
              className="hidden sm:inline-flex p-1.5 text-[#F1EEE8]/70 hover:text-[#F1EEE8]"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 flex items-center justify-center bg-[#A88B62] text-[#090909] hover:bg-[#F1EEE8] transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next track"
              className="hidden sm:inline-flex p-1.5 text-[#F1EEE8]/70 hover:text-[#F1EEE8]"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label="Expand music player"
              className="p-1.5 text-[#F1EEE8]/70 hover:text-[#A88B62]"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={closePlayer}
              aria-label="Close music player"
              className="p-1.5 text-[#F1EEE8]/50 hover:text-[#F1EEE8]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
