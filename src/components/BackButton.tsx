import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface BackButtonProps {
  label?: string;
  onClick?: () => void;
  className?: string;
  floating?: boolean;
}

export const BackButton: React.FC<BackButtonProps> = ({
  label,
  onClick,
  className = '',
  floating = false,
}) => {
  const { goBack, lang } = useApp();
  const text = label || (lang === 'bn' ? 'ফিরে যাও' : 'Back');

  const handlePress = () => {
    if (onClick) onClick();
    else goBack();
  };

  if (floating) {
    return (
      <button
        type="button"
        onClick={handlePress}
        aria-label={text}
        className={`xr-btn-press inline-flex items-center gap-1.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/25 px-3 py-1.5 text-xs font-bold text-white shadow-md transition ${className}`}
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{text}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handlePress}
      className={`xr-btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8F0] dark:border-[#2A3350] bg-white/90 dark:bg-[#141A2D] px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)] hover:text-[var(--xr-primary)] shadow-xs transition ${className}`}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" />
      <span>{text}</span>
    </button>
  );
};
