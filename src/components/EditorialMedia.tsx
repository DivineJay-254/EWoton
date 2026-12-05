import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface EditorialMediaProps {
  src?: string;
  alt: string;
  title?: string;
  subtitle?: string;
  className?: string;
  aspectClass?: string;
}

export const EditorialMedia: React.FC<EditorialMediaProps> = ({
  src,
  alt,
  title = 'EWOTON',
  subtitle = 'Artwork Pending Verification',
  className = '',
  aspectClass = 'aspect-square',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#171717] border border-[#57504A]/30 flex flex-col justify-between p-6 ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex items-center justify-between text-[#A88B62]/80">
          <span className="text-[11px] uppercase tracking-[0.24em]">EWOTON</span>
          <Disc3 className="w-4 h-4 opacity-70" />
        </div>
        <div className="my-auto py-4">
          <svg
            viewBox="0 0 120 120"
            className="w-20 h-20 mx-auto text-[#A88B62]/25"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="1" />
            <circle cx="60" cy="60" r="34" stroke="currentColor" strokeWidth="0.75" />
            <circle cx="60" cy="60" r="8" stroke="currentColor" strokeWidth="1" />
          </svg>
        </div>
        <div className="space-y-1">
          <p className="font-serif text-xl text-[#F1EEE8] leading-tight line-clamp-2">{title}</p>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#F1EEE8]/50">{subtitle}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#171717] ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-500 ease-out"
      />
    </div>
  );
};
