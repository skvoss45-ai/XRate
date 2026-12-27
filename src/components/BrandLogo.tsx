import React, { useState } from 'react';
import { isSafeUrl } from '../lib/utils';

interface BrandLogoProps {
  logoText?: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoText = 'X RATE',
  logoUrl = '',
  size = 'md',
  showText = true,
  onClick,
}) => {
  const [imgErr, setImgErr] = useState(false);
  const iconDim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const validLogo = logoUrl && isSafeUrl(logoUrl) && !imgErr;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--xr-primary)] rounded-lg"
      aria-label={logoText}
    >
      {validLogo ? (
        <img
          src={logoUrl}
          alt={logoText}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className={`${iconDim} rounded-xl object-cover border border-[var(--xr-border)]`}
        />
      ) : (
        <span
          className={`${iconDim} rounded-xl xr-gradient inline-flex items-center justify-center shadow-sm shadow-indigo-500/20 transition-transform duration-150 group-hover:scale-[1.03]`}
        >
          <svg viewBox="0 0 64 64" className="h-[68%] w-[68%]" fill="none" aria-hidden="true">
            <path
              d="M11 10H23L32 26L41 10H53L38 32L54 54H41.5L32 38L22.5 54H10L26 32L11 10Z"
              fill="#FFFFFF"
            />
            <path d="M32 26.5L36.5 32L32 37.5L27.5 32L32 26.5Z" fill="#38BDF8" />
          </svg>
        </span>
      )}
      {showText && (
        <span
          className={`font-display font-extrabold tracking-tight ${textClass} text-[#101323] dark:text-white whitespace-nowrap shrink-0`}
        >
          {logoText}
        </span>
      )}
    </button>
  );
};
