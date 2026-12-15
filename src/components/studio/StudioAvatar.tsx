import React, { useState } from 'react';
import { UserRound } from 'lucide-react';

interface StudioAvatarProps {
  src?: string | null;
  alt: string;
  fallbackLabel?: string;
  className?: string;
}

/**
 * Plum-Violet & Lavender monogram avatar fallback renderer for Unified Creator Studio.
 * Guarantees zero broken images and zero external placeholder URLs.
 */
export const StudioAvatar: React.FC<StudioAvatarProps> = ({
  src,
  alt,
  fallbackLabel,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  if (!cleanSrc || failed) {
    const initial = (fallbackLabel || alt || 'M').trim().charAt(0).toUpperCase();
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-gradient-to-br from-[#F7F3FC] to-[#DFD2F2] text-[#1B0F29] select-none ${className}`}
      >
        {initial ? (
          <span className="font-extrabold text-[0.95em] leading-none">{initial}</span>
        ) : (
          <UserRound className="w-1/2 h-1/2 opacity-80" />
        )}
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
