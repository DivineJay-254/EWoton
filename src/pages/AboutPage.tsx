import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { EditorialMedia } from '../components/EditorialMedia';
import { SilkHairline, SilkReveal } from '../components/EditorialMotion';
import { HERO_IMAGE, STUDIO_PHOTO } from '../data/initialCatalog';

export const AboutPage: React.FC = () => {
  const { artistProfile } = usePlatform();

  const timeline = [
    { year: '2020', title: 'Early Solo Release', detail: "Released debut single \"TMTYM (Tell Me That You're Mine)\"." },
    { year: '2022', title: 'Continued Songwriting', detail: 'Released single "You".' },
    { year: '2025', title: 'GROUND ZERO & Singles', detail: 'Released 17-track Afro-Beat album GROUND ZERO (March 31, 2025) alongside singles including "Wishes" (March 19), "Love Reel (feat. Bey T)" (April 2), "Mapenzi Moto" (April 14), "Rombosa (feat. Njerae)" (July 18), "Slow Motion (feat. The Most Creative)" (October 16), and "Siko Poa".' },
    { year: '2026', title: 'EWOTIONS Chapter', detail: 'Released EWOTIONS (October 30, 2026) anchored by focus track "Patikana" (September 12 single) and "Kiss and Tell" (July 21 lyric video), plus "Usiniache".' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20 space-y-24">
      {/* Intro Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <SilkReveal className="lg:col-span-6 space-y-6">
          <SilkHairline />
          <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">
            Official Biography · {artistProfile.country}
          </p>
          <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8] leading-[1.08]">
            {artistProfile.shortIntro}
          </h1>
          <p className="font-serif italic text-xl text-[#A88B62]">{artistProfile.tagline}</p>
          <div className="pt-2 flex flex-wrap gap-4">
            {artistProfile.pressKitUrl ? (
              <a
                href={artistProfile.pressKitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Press Kit</span>
              </a>
            ) : (
              <Link
                to="/contact?category=press"
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#A88B62] text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors"
              >
                <span>Request Official Press Kit</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </SilkReveal>

        <SilkReveal delay={0.14} className="lg:col-span-6">
          <div className="overflow-hidden border border-[#57504A]/25 max-w-lg lg:ml-auto group">
            <EditorialMedia
              src={artistProfile.heroImageUrl || HERO_IMAGE}
              alt="EWOTON portrait"
              title="EWOTON"
              aspectClass="aspect-square"
              className="transition-transform duration-700 group-hover:scale-[1.03]"
            />
          </div>
        </SilkReveal>
      </section>

      {/* Biography & Artistic Philosophy */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 border-t border-[#57504A]/25 pt-16">
        <SilkReveal className="lg:col-span-7 space-y-5">
          <SilkHairline />
          <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">Biography</p>
          <div className="text-base text-[#F1EEE8]/80 leading-relaxed whitespace-pre-line space-y-4">
            {artistProfile.biography}
          </div>
        </SilkReveal>

        <SilkReveal delay={0.12} className="lg:col-span-5 space-y-8">
          <div className="border border-[#57504A]/35 bg-[#171717]/60 p-8 space-y-4">
            <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">Musical Identity</p>
            <p className="font-serif text-2xl text-[#F1EEE8]">{artistProfile.genres.join(' · ')}</p>
            <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">{artistProfile.philosophy}</p>
          </div>

          <div className="overflow-hidden border border-[#57504A]/25 group">
            <EditorialMedia
              src={STUDIO_PHOTO}
              alt="EWOTIONS Official Visual Cover"
              title="EWOTIONS"
              aspectClass="aspect-video"
              className="transition-transform duration-700 group-hover:scale-[1.03]"
            />
          </div>
        </SilkReveal>
      </section>

      {/* Confirmed Catalogue Timeline */}
      <section className="border-t border-[#57504A]/25 pt-16 space-y-10">
        <SilkReveal className="space-y-2">
          <SilkHairline />
          <p className="text-xs uppercase tracking-[0.22em] text-[#A88B62]">Chronology</p>
          <h2 className="font-serif text-4xl text-[#F1EEE8]">Confirmed Release Timeline</h2>
        </SilkReveal>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {timeline.map((item, idx) => (
            <SilkReveal key={item.year} delay={idx * 0.09}>
              <div className="border-t border-[#A88B62]/50 pt-5 space-y-2 transition-colors duration-300 hover:border-[#A88B62]">
                <p className="font-mono text-sm tabular-nums text-[#A88B62]">{item.year}</p>
                <h3 className="font-serif text-2xl text-[#F1EEE8]">{item.title}</h3>
                <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">{item.detail}</p>
              </div>
            </SilkReveal>
          ))}
        </div>
      </section>
    </div>
  );
};
