import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { EditorialMedia } from '../components/EditorialMedia';
import { SilkHairline, SilkReveal } from '../components/EditorialMotion';

type FilterTab = 'all' | 'album' | 'ep' | 'single' | 'collaborations';

export const MusicPage: React.FC = () => {
  const { releases, collaborations } = usePlatform();
  const [tab, setTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const q = searchQuery.trim().toLowerCase();

  const filteredReleases = useMemo(() => {
    if (tab === 'collaborations') return [];
    return releases.filter((r) => {
      const matchesTab = tab === 'all' || r.releaseType === tab;
      const matchesSearch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        (r.genre || '').toLowerCase().includes(q) ||
        String(r.releaseYear).includes(q);
      return matchesTab && matchesSearch;
    });
  }, [q, releases, tab]);

  const filteredCollabs = useMemo(() => {
    if (tab !== 'all' && tab !== 'collaborations') return [];
    return collaborations.filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.primaryArtist.toLowerCase().includes(q) ||
        c.creditLine.toLowerCase().includes(q)
    );
  }, [collaborations, q, tab]);

  const tabs: { id: FilterTab; label: string }[] = [
    { id: 'all', label: 'All Catalogue' },
    { id: 'album', label: 'Albums' },
    { id: 'ep', label: 'EPs' },
    { id: 'single', label: 'Singles' },
    { id: 'collaborations', label: 'Collaborations' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20 space-y-16">
      <SilkReveal className="space-y-4 max-w-2xl">
        <SilkHairline />
        <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Official Catalogue</p>
        <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8]">Music & Discography</h1>
        <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
          Complete discography of EWOTON solo albums, singles, and featured artist collaborations. Incomplete public metadata is explicitly marked for administrator verification.
        </p>
      </SilkReveal>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-y border-[#57504A]/30 py-4">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative px-4 py-2 text-xs uppercase tracking-[0.16em] transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#090909] font-medium'
                    : 'text-[#F1EEE8]/70 hover:text-[#F1EEE8] border border-[#57504A]/35'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="music-tab-silk"
                    transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                    className="absolute inset-0 bg-[#A88B62]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#F1EEE8]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title, year, artist..."
            aria-label="Search discography"
            className="w-full bg-[#171717] border border-[#57504A]/40 pl-10 pr-4 py-2 text-sm text-[#F1EEE8] placeholder:text-[#F1EEE8]/40 focus:outline-none focus:border-[#A88B62]"
          />
        </div>
      </div>

      {/* Solo Releases Grid */}
      {tab !== 'collaborations' && (
        <section className="space-y-8">
          {filteredReleases.length === 0 ? (
            <div className="py-16 border border-[#57504A]/30 bg-[#171717]/40 p-10 text-center space-y-3">
              <p className="font-serif text-2xl text-[#F1EEE8]">
                {tab === 'ep' ? 'No EPs Published Yet' : 'No matching releases found'}
              </p>
              <p className="text-sm text-[#F1EEE8]/60 max-w-md mx-auto">
                {tab === 'ep'
                  ? 'EWOTON has not yet published an EP record. The EP category is ready in the Admin Dashboard for future additions.'
                  : 'Adjust your search query or explore another catalogue category.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
              {filteredReleases.map((rel, idx) => (
                <SilkReveal key={rel.id} delay={(idx % 3) * 0.08}>
                  <Link
                    to={`/music/${rel.slug}`}
                    className="group block space-y-4 transition-transform duration-500 hover:-translate-y-1"
                  >
                    <div className="border border-[#57504A]/30 group-hover:border-[#A88B62]/60 transition-colors duration-500 overflow-hidden">
                      <EditorialMedia
                        src={rel.artworkUrl}
                        alt={rel.title}
                        title={rel.title}
                        subtitle={`${rel.releaseType.toUpperCase()} · ${rel.releaseYear}`}
                        aspectClass="aspect-square"
                        className="group-hover:scale-[1.03] transition-transform duration-700"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-[#F1EEE8]/55">
                        <span className="uppercase tracking-[0.15em] text-[#A88B62]">
                          {rel.releaseType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{rel.releaseDate || rel.releaseYear}</span>
                        {rel.genre && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{rel.genre}</span>
                          </>
                        )}
                      </div>
                      <h2 className="font-serif text-2xl text-[#F1EEE8] group-hover:text-[#A88B62] transition-colors duration-300">
                        {rel.title}
                      </h2>
                      {rel.needsVerification && (
                        <p className="text-[11px] text-[#F1EEE8]/45">
                          Metadata verification pending in Admin
                        </p>
                      )}
                    </div>
                  </Link>
                </SilkReveal>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Collaborations Section (Kept Distinct from EWOTON Solo Releases) */}
      {(tab === 'all' || tab === 'collaborations') && (
        <section className="pt-8 border-t border-[#57504A]/30 space-y-8">
          <SilkReveal className="space-y-2">
            <SilkHairline />
            <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">
              Featured Appearances
            </p>
            <h2 className="font-serif text-3xl lg:text-4xl text-[#F1EEE8]">Collaborations</h2>
            <p className="text-sm text-[#F1EEE8]/65">
              External collaborations featuring EWOTON, archived separately from her solo discography.
            </p>
          </SilkReveal>

          {filteredCollabs.length === 0 ? (
            <p className="text-sm text-[#F1EEE8]/55">No collaborations match your search.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {filteredCollabs.map((collab, idx) => (
                <SilkReveal key={collab.id} delay={(idx % 3) * 0.08}>
                  <div className="h-full bg-[#171717]/60 border border-[#57504A]/35 hover:border-[#A88B62]/60 transition-all duration-500 hover:-translate-y-1 p-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                        Collaboration
                      </p>
                      <h3 className="font-serif text-2xl text-[#F1EEE8]">{collab.title}</h3>
                      <p className="text-sm text-[#F1EEE8]/75">{collab.creditLine}</p>
                    </div>
                    <div className="pt-3 border-t border-[#57504A]/25 flex items-center justify-between text-xs text-[#F1EEE8]/55">
                      <span>{collab.releaseYear || 'Year unverified'}</span>
                      {collab.youtubeVideoId ? (
                        <a
                          href={`https://www.youtube.com/watch?v=${collab.youtubeVideoId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#A88B62] hover:text-[#F1EEE8]"
                        >
                          <span>Watch</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span>Links pending verification</span>
                      )}
                    </div>
                  </div>
                </SilkReveal>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
