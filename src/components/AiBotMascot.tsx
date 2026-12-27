import React from 'react';

export type BotMood = 'idle' | 'happy' | 'wave' | 'peek' | 'run' | 'talking';

interface AiBotMascotProps {
  size?: number;
  mood?: BotMood;
  className?: string;
}

/**
 * Expressive animated X Rate AI companion mascot with arms/hands, mouth expressions,
 * headphones, blinking eyes, waving, peeking, and running animations.
 */
export const AiBotMascot: React.FC<AiBotMascotProps> = ({
  size = 48,
  mood = 'idle',
  className = '',
}) => {
  const isHappy = mood === 'happy' || mood === 'wave';
  const isWave = mood === 'wave';
  const isRun = mood === 'run';
  const isPeek = mood === 'peek';
  const isTalking = mood === 'talking';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="xrBotBodyGrad2" cx="35%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="46%" stopColor="#EDE9FE" />
          <stop offset="80%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#6D28D9" />
        </radialGradient>
        <linearGradient id="xrBotVisorGrad2" x1="20" y1="24" x2="60" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0B1120" />
        </linearGradient>
        <linearGradient id="xrBotAccent2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>

      {/* Cute bouncing feet (swing when running!) */}
      <g className={isRun ? 'xr-bot-leg-l' : ''}>
        <ellipse cx="32" cy="70" rx="6.5" ry="4.2" fill="#4C1D95" />
        <ellipse cx="32" cy="69" rx="4.5" ry="2.4" fill="#38BDF8" opacity="0.55" />
      </g>
      <g className={isRun ? 'xr-bot-leg-r' : ''}>
        <ellipse cx="48" cy="70" rx="6.5" ry="4.2" fill="#4C1D95" />
        <ellipse cx="48" cy="69" rx="4.5" ry="2.4" fill="#EC4899" opacity="0.55" />
      </g>

      {/* Left Arm / Hand */}
      <g
        className={
          isRun
            ? 'xr-bot-arm-run-l'
            : isHappy
            ? 'xr-bot-arm-cheer'
            : isPeek
            ? 'xr-bot-arm-peek'
            : 'xr-bot-arm-idle'
        }
        style={{ transformOrigin: '20px 52px' }}
      >
        <path
          d="M21 52C15 51 11 46 11 41"
          stroke="url(#xrBotAccent2)"
          strokeWidth="4.8"
          strokeLinecap="round"
        />
        <circle cx="11" cy="39" r="5" fill="#F5F3FF" stroke="#A78BFA" strokeWidth="1.5" />
      </g>

      {/* Right Arm / Hand (Waves "HI!" enthusiastically!) */}
      <g
        className={
          isWave
            ? 'xr-bot-arm-wave'
            : isRun
            ? 'xr-bot-arm-run-r'
            : isPeek
            ? 'xr-bot-arm-peek'
            : 'xr-bot-arm-idle'
        }
        style={{ transformOrigin: '60px 52px' }}
      >
        <path
          d={isWave ? 'M59 52C67 48 71 38 69 29' : 'M59 52C65 51 69 46 69 41'}
          stroke="url(#xrBotAccent2)"
          strokeWidth="4.8"
          strokeLinecap="round"
        />
        <circle
          cx={isWave ? 68.5 : 69}
          cy={isWave ? 26.5 : 39}
          r="5.2"
          fill="#F5F3FF"
          stroke="#7DD3FC"
          strokeWidth="1.6"
        />
        {isWave && (
          <>
            <path d="M62 20L59 17" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M74 22L77 19" stroke="#F472B6" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
      </g>

      {/* Antennae */}
      <path d="M31 19L26 9" stroke="url(#xrBotAccent2)" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="25.5" cy="8.5" r="3.6" fill="#38BDF8" />
      <path d="M49 19L54 9" stroke="url(#xrBotAccent2)" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="54.5" cy="8.5" r="3.6" fill="#EC4899" />

      {/* Headphones / Ears */}
      <path d="M17 34C17 14 63 14 63 34" stroke="url(#xrBotAccent2)" strokeWidth="3.6" strokeLinecap="round" fill="none" />
      <rect x="12" y="29" width="7" height="14" rx="3.5" fill="#38BDF8" />
      <rect x="61" y="29" width="7" height="14" rx="3.5" fill="#A855F7" />

      {/* Rounded Cute Body/Torso */}
      <rect
        x="24"
        y="48"
        width="32"
        height="20"
        rx="10"
        fill="url(#xrBotBodyGrad2)"
        stroke="#DDD6FE"
        strokeWidth="1.5"
      />
      {/* X emblem on chest */}
      <rect x="33.5" y="53" width="13" height="10" rx="4" fill="#1E1B4B" />
      <path
        d="M37.5 55.6L42.5 60.4M42.5 55.6L37.5 60.4"
        stroke="#7DD3FC"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Glossy Head */}
      <rect
        x="17"
        y="16"
        width="46"
        height="36"
        rx="18"
        fill="url(#xrBotBodyGrad2)"
        stroke="#DDD6FE"
        strokeWidth="1.6"
      />
      <ellipse cx="33" cy="22" rx="9.5" ry="3" fill="#FFFFFF" opacity="0.78" />

      {/* Glowing Face Visor */}
      <rect x="23.5" y="25.5" width="33" height="20.5" rx="10" fill="url(#xrBotVisorGrad2)" />

      {/* Expressive Eyes */}
      {isHappy ? (
        <>
          <path
            d="M29 34.5C30.4 31 34.6 31 36 34.5"
            stroke="#7DD3FC"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M44 34.5C45.4 31 49.6 31 51 34.5"
            stroke="#C4B5FD"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <g className="xr-bot-eye">
            <ellipse cx="32.5" cy="34" rx={isPeek ? 4 : 3.4} ry={isPeek ? 4.8 : 4.2} fill="#7DD3FC" />
            <circle cx="31.5" cy="32.2" r="1.35" fill="#FFFFFF" />
          </g>
          <g className="xr-bot-eye" style={{ animationDelay: '0.05s' }}>
            <ellipse cx="47.5" cy="34" rx={isPeek ? 4 : 3.4} ry={isPeek ? 4.8 : 4.2} fill="#C4B5FD" />
            <circle cx="46.5" cy="32.2" r="1.35" fill="#FFFFFF" />
          </g>
        </>
      )}

      {/* Rosy Blush Cheeks */}
      <ellipse cx="27.5" cy="39.8" rx="2.7" ry="1.4" fill="#F472B6" opacity={isHappy ? 0.85 : 0.55} />
      <ellipse cx="52.5" cy="39.8" rx="2.7" ry="1.4" fill="#F472B6" opacity={isHappy ? 0.85 : 0.55} />

      {/* Expressive Mouth */}
      {isTalking ? (
        <ellipse className="xr-bot-mouth-talk" cx="40" cy="40.5" rx="3.4" ry="2.4" fill="#7DD3FC" />
      ) : isHappy ? (
        <path
          d="M35.5 39.2C36.8 43.2 43.2 43.2 44.5 39.2Z"
          fill="#7DD3FC"
          stroke="#E0F2FE"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      ) : isPeek ? (
        <circle cx="40" cy="40.8" r="1.9" stroke="#7DD3FC" strokeWidth="1.7" fill="none" />
      ) : (
        <path
          d="M36 39.8C37.8 41.9 42.2 41.9 44 39.8"
          stroke="#E0F2FE"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
};
