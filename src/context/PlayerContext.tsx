import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { StreamingLinks } from '../types/ewoton';

export interface PlayerTrackItem {
  id: string;
  title: string;
  subtitle: string;
  artworkUrl?: string;
  previewAudioUrl?: string;
  youtubeVideoId?: string;
  streamingLinks?: StreamingLinks;
  releaseSlug?: string;
}

interface PlayerContextValue {
  queue: PlayerTrackItem[];
  currentIndex: number;
  currentTrack: PlayerTrackItem | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  expanded: boolean;
  hasRealAudio: boolean;
  setExpanded: (open: boolean) => void;
  playTrack: (track: PlayerTrackItem, queueList?: PlayerTrackItem[]) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  closePlayer: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [queue, setQueue] = useState<PlayerTrackItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(30);
  const [volume, setVolumeState] = useState(0.8);
  const [expanded, setExpanded] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const currentTrack = queue[currentIndex] || null;
  const hasRealAudio = Boolean(currentTrack?.previewAudioUrl);

  // Stop simulation timer helper
  const clearSimTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    const onTimeUpdate = () => setProgress(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || 30);
    const onEnded = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);

    return () => {
      clearSimTimer();
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
    };
  }, [clearSimTimer]);

  const playTrack = useCallback(
    (track: PlayerTrackItem, queueList?: PlayerTrackItem[]) => {
      const nextQueue = queueList && queueList.length > 0 ? queueList : [track];
      const idx = Math.max(
        0,
        nextQueue.findIndex((t) => t.id === track.id)
      );
      setQueue(nextQueue);
      setCurrentIndex(idx);
      setProgress(0);
      clearSimTimer();

      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        if (track.previewAudioUrl) {
          audio.src = track.previewAudioUrl;
          audio.volume = volume;
          void audio.play().catch(() => {});
          setIsPlaying(true);
        } else {
          // No authorized audio file URL attached yet — display track cleanly without unauthorized audio
          audio.removeAttribute('src');
          setDuration(30);
          setIsPlaying(false);
        }
      }
    },
    [clearSimTimer, volume]
  );

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    const audio = audioRef.current;
    if (currentTrack.previewAudioUrl && audio) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        void audio.play().catch(() => {});
        setIsPlaying(true);
      }
    } else {
      // Gently toggle visual cue when awaiting official audio preview attachment
      setIsPlaying((prev) => !prev);
    }
  }, [currentTrack, isPlaying]);

  const nextTrack = useCallback(() => {
    if (queue.length === 0) return;
    const nextIdx = (currentIndex + 1) % queue.length;
    playTrack(queue[nextIdx], queue);
  }, [currentIndex, playTrack, queue]);

  const prevTrack = useCallback(() => {
    if (queue.length === 0) return;
    const prevIdx = (currentIndex - 1 + queue.length) % queue.length;
    playTrack(queue[prevIdx], queue);
  }, [currentIndex, playTrack, queue]);

  const seekTo = useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, Math.min(duration, seconds));
      setProgress(clamped);
      if (audioRef.current && currentTrack?.previewAudioUrl) {
        audioRef.current.currentTime = clamped;
      }
    },
    [currentTrack, duration]
  );

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const closePlayer = useCallback(() => {
    clearSimTimer();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setExpanded(false);
    setQueue([]);
  }, [clearSimTimer]);

  return (
    <PlayerContext.Provider
      value={{
        queue,
        currentIndex,
        currentTrack,
        isPlaying,
        progress,
        duration,
        volume,
        expanded,
        hasRealAudio,
        setExpanded,
        playTrack,
        togglePlayPause,
        nextTrack,
        prevTrack,
        seekTo,
        setVolume,
        closePlayer,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
