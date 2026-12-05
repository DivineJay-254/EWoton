import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { SILK_EASE } from './EditorialMotion';

export const Navbar: React.FC = () => {
  const { pathname } = useLocation();
  const { cartCount, setCartDrawerOpen } = usePlatform();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryLinks = [
    { label: 'Music', to: '/music' },
    { label: 'Videos', to: '/videos' },
    { label: 'About', to: '/about' },
    { label: 'Store', to: '/store' },
    { label: 'Contact', to: '/contact' },
  ];

  const allDrawerLinks = [
    { label: 'Home', to: '/' },
    { label: 'Music & Discography', to: '/music' },
    { label: 'Videos', to: '/videos' },
    { label: 'About Ewoton', to: '/about' },
    { label: 'Events & Tours', to: '/events' },
    { label: 'Editorial Gallery', to: '/gallery' },
    { label: 'Journal', to: '/journal' },
    { label: 'Digital Music Store', to: '/store' },
    { label: 'Retrieve Downloads', to: '/downloads' },
    { label: 'Contact & Bookings', to: '/contact' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#090909]/92 backdrop-blur-md border-b border-[#57504A]/25">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.28em] text-[#F1EEE8] hover:text-[#A88B62] transition-colors duration-300 whitespace-nowrap shrink-0"
        >
          EWOTON
        </Link>

        {/* Zone 2: 5 concise single-line nav links with gliding silk underline */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
          {primaryLinks.map((item) => {
            const active = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to));
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative text-xs uppercase tracking-[0.2em] transition-colors duration-300 whitespace-nowrap shrink-0 py-1.5 ${
                  active ? 'text-[#A88B62]' : 'text-[#F1EEE8]/80 hover:text-[#F1EEE8]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <motion.span
                    layoutId="nav-silk-underline"
                    transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                    className="absolute left-0 right-0 bottom-0 h-px bg-[#A88B62]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onClick={() => setCartDrawerOpen(true)}
            aria-label={`Open shopping bag with ${cartCount} items`}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#A88B62]/50 text-[#F1EEE8] hover:bg-[#A88B62] hover:text-[#090909] transition-colors duration-300 text-xs uppercase tracking-[0.18em] whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag</span>
            <span className="tabular-nums">({cartCount})</span>
          </motion.button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 text-[#F1EEE8] hover:text-[#A88B62] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Animated Menu Drawer for Mobile & Full Editorial Index */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.34, ease: SILK_EASE }}
            className="md:hidden overflow-hidden border-t border-[#57504A]/25 bg-[#090909]"
          >
            <div className="px-6 py-6">
              <nav className="grid grid-cols-1 gap-2" aria-label="Mobile Navigation">
                {allDrawerLinks.map((item, idx) => (
                  <motion.div
                    key={item.to}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.03, ease: SILK_EASE }}
                  >
                    <Link
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className="block py-2 text-sm uppercase tracking-[0.18em] text-[#F1EEE8]/85 hover:text-[#A88B62] border-b border-[#57504A]/15 transition-colors"
                    >
                      {item.label}
                    </Link>
                  </motion.div>
                ))}
              </nav>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
