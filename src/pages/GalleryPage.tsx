import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { GalleryCategory, GalleryItemRecord } from '../types/ewoton';
import { EditorialMedia } from '../components/EditorialMedia';
import { SILK_EASE, SilkHairline, SilkReveal } from '../components/EditorialMotion';

const GALLERY_CATEGORIES: { id: 'all' | GalleryCategory; label: string }[] = [
  { id: 'all', label: 'All Plates' },
  { id: 'portraits', label: 'Portraits' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'studio', label: 'Studio Sessions' },
  { id: 'live', label: 'Live Performances' },
  { id: 'stills', label: 'Video Stills' },
  { id: 'bts', label: 'Behind the Scenes' },
];

export const GalleryPage: React.FC = () => {
  const { gallery } = usePlatform();
  const [filter, setFilter] = useState<'all' | GalleryCategory>('all');
  const [selected, setSelected] = useState<GalleryItemRecord | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = gallery.filter((g) => filter === 'all' || g.category === filter);

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20 space-y-12">
      <SilkReveal className="space-y-4 max-w-2xl">
        <SilkHairline />
        <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Visual Monograph</p>
        <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8]">Gallery</h1>
        <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
          Official artist portrait and release cover photography sourced from EWOTON’s @ewoton YouTube channel, curated and replaceable in Admin.
        </p>
      </SilkReveal>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 border-y border-[#57504A]/30 py-4">
        {GALLERY_CATEGORIES.map((cat) => {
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
                  layoutId="gallery-tab-silk"
                  transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                  className="absolute inset-0 bg-[#A88B62]"
                />
              )}
              <span className="relative z-10">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[#57504A]/30 bg-[#171717]/40 p-12 text-center">
          <p className="font-serif text-2xl text-[#F1EEE8]">No photographs in this category yet.</p>
        </div>
      ) : (
        <div className="columns-1 md:columns-2 lg:columns-3 gap-8 space-y-8">
          {filtered.map((item, idx) => (
            <SilkReveal key={item.id} delay={(idx % 3) * 0.08} className="break-inside-avoid">
              <button
                type="button"
                onClick={() => setSelected(item)}
                className="block w-full text-left group space-y-3 transition-transform duration-500 hover:-translate-y-1"
              >
                <div className="border border-[#57504A]/30 group-hover:border-[#A88B62]/60 transition-colors duration-500 overflow-hidden">
                  <EditorialMedia
                    src={item.imageUrl}
                    alt={item.title}
                    title={item.title}
                    aspectClass="aspect-[4/3]"
                    className="group-hover:scale-[1.03] transition-transform duration-700"
                  />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs uppercase tracking-[0.16em] text-[#A88B62]">
                    {item.category}
                    {item.photographerCredit ? ` · ${item.photographerCredit}` : ''}
                  </p>
                  <p className="font-serif text-xl text-[#F1EEE8] group-hover:text-[#A88B62] transition-colors">
                    {item.title}
                  </p>
                </div>
              </button>
            </SilkReveal>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: SILK_EASE }}
            className="fixed inset-0 z-50 bg-[#090909]/95 backdrop-blur-md flex flex-col justify-between p-6 lg:p-12"
            role="dialog"
            aria-label={selected.title}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">
                {selected.category} · EWOTON Visual Archive
              </p>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close lightbox"
                className="p-2 border border-[#57504A]/50 text-[#F1EEE8] hover:border-[#A88B62] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.4, ease: SILK_EASE }}
              className="my-auto max-w-4xl mx-auto w-full flex flex-col items-center gap-4"
            >
              <img
                src={selected.imageUrl}
                alt={selected.title}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-auto object-contain border border-[#57504A]/35"
              />
              <div className="text-center space-y-1">
                <h2 className="font-serif text-3xl text-[#F1EEE8]">{selected.title}</h2>
                {selected.caption && (
                  <p className="text-sm text-[#F1EEE8]/65">{selected.caption}</p>
                )}
              </div>
            </motion.div>
            <div className="text-center text-xs text-[#F1EEE8]/40">Press ESC to close</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
