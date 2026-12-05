import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { SilkHairline, SilkReveal } from '../components/EditorialMotion';

export const EventsPage: React.FC = () => {
  const { events } = usePlatform();
  const upcoming = events.filter((e) => e.eventPhase === 'upcoming');
  const past = events.filter((e) => e.eventPhase === 'past');

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20 space-y-20">
      <SilkReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#57504A]/30 pb-10">
        <div className="space-y-4 max-w-2xl">
          <SilkHairline />
          <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Live & Tours</p>
          <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8]">Events & Performances</h1>
          <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
            Confirmed concert engagements, festival appearances, and live showcases featuring EWOTON.
          </p>
        </div>

        <Link
          to="/contact?category=booking"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F1EEE8] transition-colors shrink-0"
        >
          <span>Booking Enquiries</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </SilkReveal>

      {/* Upcoming Concerts */}
      <SilkReveal delay={0.08} className="space-y-8">
        <h2 className="font-serif text-3xl text-[#F1EEE8]">Upcoming Dates</h2>
        {upcoming.length === 0 ? (
          <div className="border border-[#57504A]/35 bg-[#171717]/45 p-10 space-y-4">
            <p className="font-serif text-2xl text-[#F1EEE8]">No Upcoming Public Dates Announced</p>
            <p className="text-sm text-[#F1EEE8]/65 max-w-xl">
              Confirmed tour stops and live concert tickets will appear here as soon as they are published by EWOTON management. Promoters and festival directors may submit direct booking proposals.
            </p>
            <Link
              to="/contact?category=booking"
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:text-[#F1EEE8]"
            >
              <span>Request Availability</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#57504A]/30 border-y border-[#57504A]/30">
            {upcoming.map((ev) => (
              <div key={ev.id} className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-mono tabular-nums text-[#A88B62]">{ev.date}</p>
                  <h3 className="font-serif text-2xl text-[#F1EEE8]">{ev.title}</h3>
                  <p className="text-sm text-[#F1EEE8]/65">
                    {ev.venue} · {ev.city}, {ev.country}
                  </p>
                  {ev.notes && <p className="text-xs text-[#F1EEE8]/50 pt-1">{ev.notes}</p>}
                </div>
                {ev.ticketUrl ? (
                  <a
                    href={ev.ticketUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#A88B62] text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors shrink-0"
                  >
                    <span>Tickets</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/45">
                    Ticket details TBA
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </SilkReveal>

      {/* Past Performances */}
      <SilkReveal delay={0.12} className="space-y-8 border-t border-[#57504A]/25 pt-14">
        <h2 className="font-serif text-3xl text-[#F1EEE8]">Past Performances Archive</h2>
        {past.length === 0 ? (
          <p className="text-sm text-[#F1EEE8]/55">
            Past concert records can be archived here by EWOTON management via the Events module.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {past.map((ev, idx) => (
              <SilkReveal key={ev.id} delay={(idx % 3) * 0.08}>
                <div className="h-full border border-[#57504A]/30 hover:border-[#A88B62]/60 bg-[#171717]/40 p-6 space-y-2 transition-all duration-500 hover:-translate-y-1">
                  <p className="text-xs font-mono tabular-nums text-[#A88B62]">{ev.date}</p>
                  <h3 className="font-serif text-2xl text-[#F1EEE8]">{ev.title}</h3>
                  <p className="text-sm text-[#F1EEE8]/65">
                    {ev.venue} · {ev.city}, {ev.country}
                  </p>
                </div>
              </SilkReveal>
            ))}
          </div>
        )}
      </SilkReveal>
    </div>
  );
};
