import React from 'react';
import { SilkHairline, SilkReveal } from '../components/EditorialMotion';

export const LegalPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-6 lg:px-12 py-20 space-y-12">
      <SilkReveal className="space-y-3 border-b border-[#57504A]/30 pb-8">
        <SilkHairline />
        <p className="text-xs uppercase tracking-[0.24em] text-[#A88B62]">Governance & Consumer Terms</p>
        <h1 className="font-serif text-5xl text-[#F1EEE8]">Privacy, Digital Purchase & Copyright Policy</h1>
      </SilkReveal>

      <SilkReveal delay={0.06} className="space-y-3">
        <h2 className="font-serif text-3xl text-[#F1EEE8]">1. Digital Music Purchases & Delivery</h2>
        <p className="text-sm text-[#F1EEE8]/75 leading-relaxed">
          All digital music editions sold through the official EWOTON Digital Store are delivered electronically via expiring, signed download links only after server-side payment verification. Each purchase includes a configurable download allowance (standard 5–10 downloads per entitlement). Customers do not need an account to purchase; orders can be retrieved anytime using your Order Code and purchase email.
        </p>
      </SilkReveal>

      <SilkReveal delay={0.1} className="space-y-3">
        <h2 className="font-serif text-3xl text-[#F1EEE8]">2. Refund Policy</h2>
        <p className="text-sm text-[#F1EEE8]/75 leading-relaxed">
          Due to the irrevocable nature of digital audio downloads, completed digital purchases are generally non-refundable once files have been downloaded. If a duplicate charge occurs, a technical delivery failure prevents file access, or a master asset is unavailable, EWOTON management will review and process refunds through the original payment gateway (M-Pesa, Stripe, Paystack, or PayPal).
        </p>
      </SilkReveal>

      <SilkReveal delay={0.14} className="space-y-3">
        <h2 className="font-serif text-3xl text-[#F1EEE8]">3. Copyright & Distribution Rights</h2>
        <p className="text-sm text-[#F1EEE8]/75 leading-relaxed">
          All sound recordings, compositions, artwork, and visual works are protected under copyright and licensed strictly for personal, non-commercial listening. Redistribution, unauthorized re-uploading, or commercial synchronization without written licensing from EWOTON management is prohibited.
        </p>
      </SilkReveal>

      <SilkReveal delay={0.18} className="space-y-3">
        <h2 className="font-serif text-3xl text-[#F1EEE8]">4. Privacy & Mailing List Consent</h2>
        <p className="text-sm text-[#F1EEE8]/75 leading-relaxed">
          Email addresses collected during checkout are used solely for order receipts and download entitlement recovery. Newsletter subscriptions require explicit opt-in consent and include instant unsubscribe control in the site footer. No payment card numbers are stored on EWOTON servers.
        </p>
      </SilkReveal>
    </div>
  );
};
