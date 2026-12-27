import React, { useEffect, useState } from 'react';
import {
  Compass,
  Cpu,
  Film,
  Gamepad2,
  Gauge,
  Moon,
  Puzzle,
  Rocket,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { isSafeImageUrl } from '../lib/utils';

interface SafeImageProps {
  src?: string;
  alt: string;
  fallbackTheme?: string;
  className?: string;
  imgClassName?: string;
  title?: string;
  lazy?: boolean;
}

const THEME_MAP: Record<string, { bg: string; icon: React.ReactNode; accent: string }> = {
  nova: {
    bg: 'from-[#1E1B4B] via-[#312E81] to-[#0284C7]',
    icon: <Rocket className="h-9 w-9 text-white/90" />,
    accent: 'rgba(56,189,248,0.28)',
  },
  cyber: {
    bg: 'from-[#0F172A] via-[#3730A3] to-[#2563EB]',
    icon: <Gauge className="h-9 w-9 text-white/90" />,
    accent: 'rgba(129,140,248,0.28)',
  },
  labyrinth: {
    bg: 'from-[#4C1D95] via-[#6D28D9] to-[#0EA5E9]',
    icon: <Puzzle className="h-9 w-9 text-white/90" />,
    accent: 'rgba(255,255,255,0.22)',
  },
  starbound: {
    bg: 'from-[#1D4ED8] via-[#4F46E5] to-[#06B6D4]',
    icon: <Compass className="h-9 w-9 text-white/90" />,
    accent: 'rgba(255,255,255,0.24)',
  },
  emerald: {
    bg: 'from-[#047857] via-[#0D9488] to-[#0284C7]',
    icon: <Sparkles className="h-9 w-9 text-white/90" />,
    accent: 'rgba(255,255,255,0.22)',
  },
  islamic: {
    bg: 'from-[#064E3B] via-[#0F766E] to-[#1D4ED8]',
    icon: <Moon className="h-9 w-9 text-amber-100" />,
    accent: 'rgba(251,191,36,0.24)',
  },
  utility: {
    bg: 'from-[#3730A3] via-[#4F46E5] to-[#0EA5E9]',
    icon: <Wrench className="h-9 w-9 text-white/90" />,
    accent: 'rgba(255,255,255,0.22)',
  },
  entertainment: {
    bg: 'from-[#5B21B6] via-[#7C3AED] to-[#2563EB]',
    icon: <Film className="h-9 w-9 text-white/90" />,
    accent: 'rgba(255,255,255,0.22)',
  },
  ai_studio: {
    bg: 'from-[#312E81] via-[#6D28D9] to-[#0284C7]',
    icon: <Cpu className="h-9 w-9 text-white/90" />,
    accent: 'rgba(56,189,248,0.28)',
  },
};

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  fallbackTheme = 'nova',
  className = '',
  imgClassName = '',
  title,
  lazy = true,
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  const valid = Boolean(src && src.trim() && isSafeImageUrl(src) && !failed);
  const style = THEME_MAP[fallbackTheme] ?? {
    bg: 'from-[#4F46E5] via-[#6D28D9] to-[#0EA5E9]',
    icon: <Gamepad2 className="h-9 w-9 text-white/90" />,
    accent: 'rgba(255,255,255,0.22)',
  };

  if (!valid) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${style.bg} flex flex-col items-center justify-center p-4 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          className="absolute inset-0 h-full w-full opacity-25 pointer-events-none"
          viewBox="0 0 400 300"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="340" cy="40" r="110" fill={style.accent} />
          <circle cx="50" cy="260" r="95" fill={style.accent} />
          <path d="M0 190 L140 120 L260 210 L400 90" stroke="rgba(255,255,255,0.22)" strokeWidth="2" fill="none" />
        </svg>
        <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25">
          {style.icon}
        </div>
        {title && (
          <p className="relative z-10 mt-3 text-sm font-display font-bold text-white line-clamp-1 max-w-[90%]">
            {title}
          </p>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? 'lazy' : 'eager'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className} ${imgClassName}`}
    />
  );
};
