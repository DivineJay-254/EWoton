import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ArrowUpRight, Check } from 'lucide-react';
import { db } from '../lib/firebase';
import { usePlatform } from '../context/PlatformContext';
import { SilkHairline, SilkReveal } from './EditorialMotion';

export const Footer: React.FC = () => {
  const { siteSettings } = usePlatform();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [mode, setMode] = useState<'subscribe' | 'unsubscribe'>('subscribe');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleMailingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setStatusMessage('Please enter a valid email address.');
      return;
    }
    if (mode === 'subscribe' && !consent) {
      setStatusMessage('Please confirm mailing list consent before subscribing.');
      return;
    }

    if (!db) {
      setStatusMessage('Mailing list persistence requires Firebase environment configuration.');
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);
    const subId = cleanEmail.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 120);

    try {
      if (mode === 'subscribe') {
        await setDoc(doc(db, 'subscribers', subId), {
          email: cleanEmail,
          consent: true,
          source: 'footer_newsletter',
          status: 'subscribed',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setStatusMessage('Subscribed to official EWOTON release and event dispatches.');
        setEmail('');
        setConsent(false);
      } else {
        await updateDoc(doc(db, 'subscribers', subId), {
          status: 'unsubscribed',
          updatedAt: serverTimestamp(),
        });
        setStatusMessage('Your email has been unsubscribed from EWOTON updates.');
        setEmail('');
      }
    } catch {
      setStatusMessage(
        mode === 'unsubscribe'
          ? 'Unable to locate an active subscription for that email, or permission denied.'
          : 'Unable to complete subscription right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const socialLinks = [
    { label: 'YouTube (@ewoton)', url: siteSettings.youtubeUrl || 'https://www.youtube.com/@ewoton' },
    siteSettings.spotifyUrl ? { label: 'Spotify', url: siteSettings.spotifyUrl } : null,
    siteSettings.appleMusicUrl ? { label: 'Apple Music', url: siteSettings.appleMusicUrl } : null,
    siteSettings.audiomackUrl ? { label: 'Audiomack', url: siteSettings.audiomackUrl } : null,
    siteSettings.deezerUrl ? { label: 'Deezer', url: siteSettings.deezerUrl } : null,
    siteSettings.instagramUrl ? { label: 'Instagram', url: siteSettings.instagramUrl } : null,
  ].filter(Boolean) as { label: string; url: string }[];

  return (
    <footer className="relative z-10 bg-[#090909]/95 border-t border-[#57504A]/30 pt-20 pb-24">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
        <SilkReveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-16 border-b border-[#57504A]/25">
            {/* Artist Wordmark & Tagline */}
            <div className="lg:col-span-4 space-y-4">
              <SilkHairline />
              <p className="font-serif text-3xl tracking-[0.26em] text-[#F1EEE8]">EWOTON</p>
              <p className="text-sm text-[#F1EEE8]/70 max-w-sm leading-relaxed">
                {siteSettings.tagline}
              </p>
              <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">
                Independent Singer & Songwriter · Kenya
              </p>
            </div>

            {/* Navigation Matrix */}
            <div className="lg:col-span-4 grid grid-cols-2 gap-8">
              <div className="space-y-3">
                <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">Catalogue & World</p>
                <ul className="space-y-2.5 text-sm text-[#F1EEE8]/75">
                  <li><Link to="/music" className="hover:text-[#F1EEE8] transition-colors">Discography</Link></li>
                  <li><Link to="/videos" className="hover:text-[#F1EEE8] transition-colors">Videos</Link></li>
                  <li><Link to="/about" className="hover:text-[#F1EEE8] transition-colors">Biography</Link></li>
                  <li><Link to="/events" className="hover:text-[#F1EEE8] transition-colors">Events & Tours</Link></li>
                  <li><Link to="/gallery" className="hover:text-[#F1EEE8] transition-colors">Gallery</Link></li>
                  <li><Link to="/journal" className="hover:text-[#F1EEE8] transition-colors">Journal</Link></li>
                </ul>
              </div>
              <div className="space-y-3">
                <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">Store & Management</p>
                <ul className="space-y-2.5 text-sm text-[#F1EEE8]/75">
                  <li><Link to="/store" className="hover:text-[#F1EEE8] transition-colors">Digital Music Store</Link></li>
                  <li><Link to="/downloads" className="hover:text-[#F1EEE8] transition-colors">Retrieve Purchases</Link></li>
                  <li><Link to="/contact" className="hover:text-[#F1EEE8] transition-colors">Bookings & Press</Link></li>
                  <li><Link to="/legal" className="hover:text-[#F1EEE8] transition-colors">Privacy & Consumer Terms</Link></li>
                  <li><Link to="/admin" className="hover:text-[#A88B62] transition-colors">Management Portal</Link></li>
                </ul>
              </div>
            </div>

            {/* Newsletter Subscription with Consent & Unsubscribe */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">Official Dispatches</p>
                <button
                  type="button"
                  onClick={() => {
                    setMode((m) => (m === 'subscribe' ? 'unsubscribe' : 'subscribe'));
                    setStatusMessage(null);
                  }}
                  className="text-xs text-[#F1EEE8]/55 hover:text-[#A88B62] underline underline-offset-4"
                >
                  {mode === 'subscribe' ? 'Unsubscribe instead' : 'Back to subscribe'}
                </button>
              </div>
              <p className="text-sm text-[#F1EEE8]/70">
                {mode === 'subscribe'
                  ? 'Receive verified release announcements, live concert dates, and store editions.'
                  : 'Enter your email address to opt out of EWOTON mailing updates.'}
              </p>
              <form onSubmit={handleMailingSubmit} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    aria-label="Email address for EWOTON updates"
                    className="flex-1 bg-[#171717] border border-[#57504A]/40 px-4 py-2.5 text-sm text-[#F1EEE8] placeholder:text-[#F1EEE8]/35 focus:outline-none focus:border-[#A88B62]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-medium hover:bg-[#F1EEE8] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {submitting ? 'Saving' : mode === 'subscribe' ? 'Subscribe' : 'Unsubscribe'}
                  </button>
                </div>
                {mode === 'subscribe' && (
                  <label className="flex items-start gap-2.5 text-xs text-[#F1EEE8]/60 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 accent-[#A88B62]"
                    />
                    <span>
                      I consent to receive official email updates from EWOTON and acknowledge the{' '}
                      <Link to="/legal" className="underline hover:text-[#F1EEE8]">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                )}
                {statusMessage && (
                  <p className="text-xs text-[#A88B62] flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{statusMessage}</span>
                  </p>
                )}
              </form>
            </div>
          </div>
        </SilkReveal>

        {/* Bottom Official Links & Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F1EEE8]/50">
          <p>© {new Date().getFullYear()} EWOTON. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-5">
            {socialLinks.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#A88B62] transition-colors"
              >
                <span>{link.label}</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};
