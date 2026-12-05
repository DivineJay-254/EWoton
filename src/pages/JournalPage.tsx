import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { JournalCategory, JournalPostRecord } from '../types/ewoton';
import { EditorialMedia } from '../components/EditorialMedia';
import { SILK_EASE, SilkHairline, SilkReveal } from '../components/EditorialMotion';

const JOURNAL_CATS: { id: 'all' | JournalCategory; label: string }[] = [
  { id: 'all', label: 'All Entries' },
  { id: 'announcement', label: 'Announcements' },
  { id: 'release', label: 'New Releases' },
  { id: 'story', label: 'Music Stories' },
  { id: 'interview', label: 'Interviews' },
  { id: 'collaboration', label: 'Collaborations' },
  { id: 'career', label: 'Career Updates' },
];

export const JournalPage: React.FC = () => {
  const { journal } = usePlatform();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState<'all' | JournalCategory>('all');
  const [activePost, setActivePost] = useState<JournalPostRecord | null>(null);

  useEffect(() => {
    const slug = searchParams.get('article');
    if (slug) {
      const match = journal.find((p) => p.slug === slug);
      if (match) setActivePost(match);
    }
  }, [journal, searchParams]);

  const filtered = journal.filter((j) => filter === 'all' || j.category === filter);

  const openPost = (post: JournalPostRecord) => {
    setActivePost(post);
    setSearchParams({ article: post.slug });
  };

  const closePost = () => {
    setActivePost(null);
    setSearchParams({});
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20 space-y-12">
      <SilkReveal className="space-y-4 max-w-2xl">
        <SilkHairline />
        <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Editorial Dispatches</p>
        <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8]">Journal</h1>
        <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
          Official announcements, release essays, creative notes, and press dispatches from EWOTON.
        </p>
      </SilkReveal>

      <div className="flex flex-wrap gap-2 border-y border-[#57504A]/30 py-4">
        {JOURNAL_CATS.map((cat) => {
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
                  layoutId="journal-tab-silk"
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
          <p className="font-serif text-2xl text-[#F1EEE8]">No journal entries in this category yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
          {filtered.map((post, idx) => (
            <SilkReveal key={post.id} delay={(idx % 3) * 0.08}>
              <article
                onClick={() => openPost(post)}
                className="h-full cursor-pointer group border border-[#57504A]/30 hover:border-[#A88B62]/60 bg-[#171717]/35 flex flex-col justify-between transition-all duration-500 hover:-translate-y-1"
              >
                <div>
                  <div className="overflow-hidden">
                    <EditorialMedia
                      src={post.coverImageUrl}
                      alt={post.title}
                      title={post.title}
                      subtitle={post.category}
                      aspectClass="aspect-[4/3]"
                      className="transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-6 space-y-3">
                    <p className="text-xs text-[#A88B62] uppercase tracking-[0.16em]">
                      {post.category}
                      {post.publishedDate ? ` · ${post.publishedDate}` : ''}
                    </p>
                    <h2 className="font-serif text-2xl text-[#F1EEE8] group-hover:text-[#A88B62] transition-colors">
                      {post.title}
                    </h2>
                    <p className="text-sm text-[#F1EEE8]/65 line-clamp-3 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>
                </div>
                <div className="px-6 pb-6 pt-2">
                  <span className="text-xs uppercase tracking-[0.18em] text-[#F1EEE8]/80 group-hover:text-[#A88B62] transition-colors">
                    Read Dispatch →
                  </span>
                </div>
              </article>
            </SilkReveal>
          ))}
        </div>
      )}

      {/* Article Reader Modal */}
      <AnimatePresence>
        {activePost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: SILK_EASE }}
            className="fixed inset-0 z-50 bg-[#090909]/92 backdrop-blur-md overflow-y-auto p-6 lg:p-12"
            role="dialog"
            aria-label={activePost.title}
          >
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.4, ease: SILK_EASE }}
              className="max-w-3xl mx-auto bg-[#171717] border border-[#57504A]/40 p-8 md:p-12 space-y-8"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#57504A]/30 pb-6">
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">
                    {activePost.category}
                    {activePost.publishedDate ? ` · ${activePost.publishedDate}` : ''}
                  </p>
                  <h2 className="font-serif text-3xl md:text-4xl text-[#F1EEE8]">
                    {activePost.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closePost}
                  aria-label="Close article"
                  className="p-2 border border-[#57504A]/50 text-[#F1EEE8] hover:border-[#A88B62] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {activePost.coverImageUrl && (
                <EditorialMedia
                  src={activePost.coverImageUrl}
                  alt={activePost.title}
                  aspectClass="aspect-[16/9]"
                />
              )}

              <div className="text-base text-[#F1EEE8]/85 leading-relaxed whitespace-pre-line">
                {activePost.body}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
