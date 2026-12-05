import React from 'react';
import { motion, useScroll, useSpring } from 'motion/react';

export const SILK_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Delicate champagne-gold scroll thread pinned cleanly along the top edge.
 */
export const SilkScrollThread: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2px] origin-left bg-gradient-to-r from-[#A88B62]/60 via-[#F1EEE8]/85 to-[#A88B62] z-50 pointer-events-none"
    />
  );
};

const LUMINOUS_MOTES = [
  { id: 'm1', left: '8%', top: '78%', size: 4, duration: 16, delay: 0 },
  { id: 'm2', left: '19%', top: '62%', size: 3, duration: 20, delay: 2.5 },
  { id: 'm3', left: '34%', top: '84%', size: 5, duration: 18, delay: 1.2 },
  { id: 'm4', left: '49%', top: '70%', size: 3, duration: 22, delay: 4.1 },
  { id: 'm5', left: '64%', top: '88%', size: 4, duration: 17, delay: 0.8 },
  { id: 'm6', left: '78%', top: '66%', size: 3, duration: 21, delay: 3.4 },
  { id: 'm7', left: '89%', top: '80%', size: 5, duration: 19, delay: 1.9 },
  { id: 'm8', left: '93%', top: '42%', size: 3, duration: 23, delay: 5.0 },
];

/**
 * Global ambient layer: breathing champagne light aura, fine silk curves,
 * and floating luminous dust motes across public pages.
 */
export const SilkAmbientLayer: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
    >
      {/* Breathing warm champagne-rose bloom top-right */}
      <motion.div
        animate={{
          opacity: [0.16, 0.28, 0.16],
          scale: [1, 1.08, 1],
          x: [0, -20, 0],
          y: [0, 14, 0],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-40 -right-32 w-[42rem] h-[42rem] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(168, 139, 98, 0.16) 0%, rgba(168, 139, 98, 0.04) 48%, transparent 74%)',
        }}
      />

      {/* Soft lower-left ivory-gold shimmer */}
      <motion.div
        animate={{
          opacity: [0.12, 0.22, 0.12],
          scale: [1, 1.06, 1],
          x: [0, 24, 0],
          y: [0, -18, 0],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        className="absolute -bottom-48 -left-32 w-[38rem] h-[38rem] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(241, 238, 232, 0.09) 0%, rgba(168, 139, 98, 0.06) 45%, transparent 72%)',
        }}
      />

      {/* Gentle swaying silk curves */}
      <motion.svg
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="none"
        animate={{ y: [0, -14, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute inset-0 w-full h-full opacity-[0.07]"
      >
        <motion.path
          d="M-120 640 C 260 520, 560 760, 960 580 C 1220 460, 1380 510, 1560 410"
          stroke="#A88B62"
          strokeWidth="1.2"
          animate={{
            d: [
              'M-120 640 C 260 520, 560 760, 960 580 C 1220 460, 1380 510, 1560 410',
              'M-120 600 C 280 570, 590 710, 940 620 C 1200 520, 1380 460, 1560 450',
              'M-120 640 C 260 520, 560 760, 960 580 C 1220 460, 1380 510, 1560 410',
            ],
          }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M-100 280 C 280 390, 660 160, 1040 310 C 1260 390, 1400 290, 1560 240"
          stroke="#F1EEE8"
          strokeWidth="0.8"
          animate={{
            d: [
              'M-100 280 C 280 390, 660 160, 1040 310 C 1260 390, 1400 290, 1560 240',
              'M-100 320 C 310 340, 630 210, 1010 270 C 1250 320, 1390 340, 1560 290',
              'M-100 280 C 280 390, 660 160, 1040 310 C 1260 390, 1400 290, 1560 240',
            ],
          }}
          transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.svg>

      {/* Whisper-soft ascending luminous motes */}
      {LUMINOUS_MOTES.map((mote) => (
        <motion.span
          key={mote.id}
          style={{
            left: mote.left,
            top: mote.top,
            width: mote.size,
            height: mote.size,
          }}
          animate={{
            y: [0, -140, 0],
            x: [0, 16, -10, 0],
            opacity: [0, 0.45, 0.15, 0],
            scale: [0.8, 1.25, 0.9, 0.8],
          }}
          transition={{
            duration: mote.duration,
            delay: mote.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute rounded-full bg-[#A88B62]/60 blur-[1px]"
        />
      ))}
    </div>
  );
};

/**
 * Unspooling gold satin hairline accent for section headers.
 */
export const SilkHairline: React.FC<{ className?: string; delay?: number }> = ({
  className = '',
  delay = 0,
}) => (
  <motion.div
    initial={{ scaleX: 0, opacity: 0 }}
    whileInView={{ scaleX: 1, opacity: 1 }}
    viewport={{ once: true, amount: 0.2 }}
    transition={{ duration: 0.9, delay, ease: SILK_EASE }}
    className={`origin-left h-px w-14 bg-[#A88B62] ${className}`}
  />
);

/**
 * Graceful scroll-triggered silk glide reveal.
 */
export const SilkReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}> = ({ children, className = '', delay = 0, yOffset = 22 }) => (
  <motion.div
    initial={{ opacity: 0, y: yOffset }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.08 }}
    transition={{ duration: 0.78, delay, ease: SILK_EASE }}
    className={className}
  >
    {children}
  </motion.div>
);

/**
 * Flowing fine SVG silk ribbons tailored for the Hero backdrop.
 */
export const SilkHeroRibbons: React.FC = () => (
  <motion.svg
    aria-hidden="true"
    viewBox="0 0 1440 800"
    fill="none"
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
  >
    <motion.path
      d="M-80 560 Q 360 390 760 540 T 1520 380"
      stroke="#A88B62"
      strokeWidth="1"
      initial={{ pathLength: 0, opacity: 0 }}
      animate={{
        pathLength: 1,
        opacity: [0.35, 0.75, 0.35],
        d: [
          'M-80 560 Q 360 390 760 540 T 1520 380',
          'M-80 530 Q 380 430 780 510 T 1520 420',
          'M-80 560 Q 360 390 760 540 T 1520 380',
        ],
      }}
      transition={{
        pathLength: { duration: 1.8, ease: SILK_EASE },
        opacity: { duration: 10, repeat: Infinity, ease: 'easeInOut' },
        d: { duration: 14, repeat: Infinity, ease: 'easeInOut' },
      }}
    />
    <motion.path
      d="M-60 610 Q 420 470 840 600 T 1520 460"
      stroke="#F1EEE8"
      strokeOpacity="0.45"
      strokeWidth="0.7"
      initial={{ pathLength: 0 }}
      animate={{
        pathLength: 1,
        d: [
          'M-60 610 Q 420 470 840 600 T 1520 460',
          'M-60 640 Q 400 440 820 630 T 1520 430',
          'M-60 610 Q 420 470 840 600 T 1520 460',
        ],
      }}
      transition={{
        pathLength: { duration: 2.2, delay: 0.25, ease: SILK_EASE },
        d: { duration: 18, repeat: Infinity, ease: 'easeInOut' },
      }}
    />
  </motion.svg>
);
