import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { db } from '../lib/firebase';
import { SILK_EASE, SilkHairline, SilkReveal } from '../components/EditorialMotion';

type EnquiryCategory = 'booking' | 'management' | 'brand_partnership' | 'press' | 'general';

export const ContactPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialCat = (searchParams.get('category') as EnquiryCategory) || 'booking';

  const [category, setCategory] = useState<EnquiryCategory>(
    ['booking', 'management', 'brand_partnership', 'press', 'general'].includes(initialCat)
      ? initialCat
      : 'booking'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [location, setLocation] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState(''); // Spam protection trap

  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot.trim() !== '') {
      setSubmittedRef('received');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (name.trim().length < 2) {
      setErrorMsg('Please provide your name.');
      return;
    }
    if (message.trim().length < 10) {
      setErrorMsg('Please include at least 10 characters describing your enquiry.');
      return;
    }

    if (!db) {
      setErrorMsg('Enquiry delivery requires Firebase configuration. Please configure environment variables.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    const id = `enq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const payload: Record<string, unknown> = {
        category,
        name: name.trim().slice(0, 160),
        email: cleanEmail.slice(0, 200),
        message: message.trim().slice(0, 4000),
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (organization.trim()) payload.organization = organization.trim().slice(0, 160);
      if (eventDate.trim()) payload.eventDate = eventDate.trim().slice(0, 64);
      if (location.trim()) payload.location = location.trim().slice(0, 160);

      await setDoc(doc(db, 'enquiries', id), payload);
      setSubmittedRef(id);
      setName('');
      setEmail('');
      setOrganization('');
      setEventDate('');
      setLocation('');
      setMessage('');
    } catch {
      setErrorMsg('Unable to submit enquiry at this moment. Please verify your details and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const categories: { id: EnquiryCategory; label: string; desc: string }[] = [
    { id: 'booking', label: 'Bookings', desc: 'Concerts, festivals, and live appearances' },
    { id: 'management', label: 'Management', desc: 'Representation, licensing, and sync' },
    { id: 'brand_partnership', label: 'Brand Partnerships', desc: 'Campaigns and creative collaborations' },
    { id: 'press', label: 'Press & Interviews', desc: 'Editorial features, radio, and press kit requests' },
    { id: 'general', label: 'General Enquiries', desc: 'All other official correspondence' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
        <SilkReveal className="lg:col-span-5 space-y-6">
          <SilkHairline />
          <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Official Correspondence</p>
          <h1 className="font-serif text-5xl lg:text-6xl text-[#F1EEE8]">Contact & Bookings</h1>
          <p className="text-sm text-[#F1EEE8]/70 leading-relaxed">
            Direct your enquiry to the appropriate EWOTON representation channel. All submissions are stored securely and reviewed by management in the private operations dashboard.
          </p>
          <p className="text-xs text-[#F1EEE8]/65">
            Direct Business &amp; Bookings:{' '}
            <a
              href="mailto:ewotonmusic@gmail.com"
              className="text-[#A88B62] hover:text-[#F1EEE8] underline underline-offset-4 transition-colors"
            >
              ewotonmusic@gmail.com
            </a>
          </p>

          <div className="pt-6 border-t border-[#57504A]/30 space-y-4">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`w-full text-left p-4 border transition-all duration-300 ${
                  category === c.id
                    ? 'border-[#A88B62] bg-[#171717]'
                    : 'border-[#57504A]/30 hover:border-[#57504A]'
                }`}
              >
                <p className="text-xs uppercase tracking-[0.18em] text-[#A88B62]">{c.label}</p>
                <p className="text-sm text-[#F1EEE8]/75 mt-1">{c.desc}</p>
              </button>
            ))}
          </div>
        </SilkReveal>

        <SilkReveal delay={0.12} className="lg:col-span-7">
          <AnimatePresence mode="wait">
            {submittedRef ? (
              <motion.div
                key="submitted"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: SILK_EASE }}
                className="border border-[#A88B62]/50 bg-[#171717] p-10 space-y-5"
              >
                <CheckCircle2 className="w-8 h-8 text-[#A88B62]" />
                <h2 className="font-serif text-3xl text-[#F1EEE8]">Enquiry Received</h2>
                <p className="text-sm text-[#F1EEE8]/75 leading-relaxed">
                  Thank you for contacting EWOTON management. Your enquiry reference{' '}
                  <span className="font-mono text-[#A88B62]">{submittedRef}</span> has been recorded securely.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="px-5 py-2.5 border border-[#A88B62] text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors"
                >
                  Send Another Enquiry
                </button>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: SILK_EASE }}
                onSubmit={handleSubmit}
                className="border border-[#57504A]/35 bg-[#171717]/60 p-8 md:p-10 space-y-6"
              >
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">
                    Selected Channel: {categories.find((c) => c.id === category)?.label}
                  </p>
                  <h2 className="font-serif text-3xl text-[#F1EEE8]">Submit Enquiry</h2>
                </div>

              {/* Honeypot field hidden from human users */}
              <input
                type="text"
                name="website_url"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                className="hidden"
                aria-hidden="true"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div className="space-y-2">
                  <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                    Organization / Publication
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                    Target Date
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. August 2026"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                    City / Country
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Nairobi, Kenya"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/70">
                  Enquiry Details *
                </label>
                <textarea
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share venue details, scope, timeline, or press brief..."
                  className="w-full bg-[#090909] border border-[#57504A]/45 px-4 py-3 text-sm text-[#F1EEE8] focus:outline-none focus:border-[#A88B62]"
                />
              </div>

              {errorMsg && <p className="text-xs text-[#A88B62]">{errorMsg}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="px-8 py-3.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#F1EEE8] transition-colors disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Official Enquiry'}
              </button>
              </motion.form>
            )}
          </AnimatePresence>
        </SilkReveal>
      </div>
    </div>
  );
};
