import React from 'react';

export type BotMood = 'idle' | 'happy' | 'wave' | 'peek' | 'run' | 'talking';

interface AiBotMascotProps {
  size?: number;
  mood?: BotMood;
  className?: string;
}

const AI_AVATAR_SRC = '/assets/aistudio/file_000000003bf49211ad86aea174242fd6_338cf3d7.png';

/**
 * X Rate AI assistant avatar using the transparent 3D character PNG
 * with natural aspect fit, soft contour drop-shadow, and subtle float animation.
 */
export const AiBotMascot: React.FC<AiBotMascotProps> = ({
  size = 48,
  className = '',
}) => {
  // Remove xr-bot-float if passed by a caller so it doesn't override xr-ai-avatar-img's gentler animation
  const wrapperClass = className
    .split(/\s+/)
    .filter((token) => token && token !== 'xr-bot-float')
    .join(' ');

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 pointer-events-none select-none overflow-visible ${wrapperClass}`}
      aria-hidden="true"
    >
      <img
        src={AI_AVATAR_SRC}
        alt=""
        width={size}
        height={size}
        draggable={false}
        decoding="async"
        className="w-full h-full object-contain bg-transparent xr-ai-avatar-img"
      />
    </span>
  );
};
