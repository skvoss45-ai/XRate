import React from 'react';
import {
  CYBER_DRIFT_IMAGE,
  EMERALD_QUEST_IMAGE,
  LOGIC_LABYRINTH_IMAGE,
  NOVA_STRIKER_IMAGE,
  STARBOUND_ARENA_IMAGE,
} from '../lib/catalogDefaults';

interface XRateLoadingScreenProps {
  progress: number;
  visible: boolean;
}

const LEFT_ICONS = [
  { src: NOVA_STRIKER_IMAGE, label: 'Nova Striker', top: '12%', left: '5%', rotate: '-10deg', delay: '0s', size: 'h-16 w-16 sm:h-20 sm:w-20 lg:h-24 lg:w-24' },
  { src: EMERALD_QUEST_IMAGE, label: 'Emerald Quest', top: '38%', left: '2%', rotate: '-6deg', delay: '0.7s', size: 'h-14 w-14 sm:h-20 sm:w-20 lg:h-24 lg:w-24' },
  { src: CYBER_DRIFT_IMAGE, label: 'Cyber Drift', top: '63%', left: '6%', rotate: '8deg', delay: '1.3s', size: 'h-16 w-16 sm:h-20 sm:w-20 lg:h-24 lg:w-24' },
];

const RIGHT_ICONS = [
  { src: STARBOUND_ARENA_IMAGE, label: 'Starbound Arena', top: '13%', right: '5%', rotate: '9deg', delay: '0.4s', size: 'h-16 w-16 sm:h-20 sm:w-20 lg:h-24 lg:w-24' },
  { src: LOGIC_LABYRINTH_IMAGE, label: 'Logic Labyrinth', top: '39%', right: '2%', rotate: '-7deg', delay: '1s', size: 'h-14 w-14 sm:h-20 sm:w-20 lg:h-24 lg:w-24' },
];

export const XRateLoadingScreen: React.FC<XRateLoadingScreenProps> = ({ progress, visible }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden px-4 py-6 sm:py-8 text-white transition-opacity duration-200 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        background:
          'radial-gradient(62% 52% at 50% 42%, rgba(124, 58, 237, 0.48) 0%, rgba(30, 27, 75, 0.92) 52%, #07051A 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-label={`Loading X Rate ${clamped}%`}
    >
      {/* Subtle Neon Cosmic Grid & Skyline Glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute left-1/2 top-[34%] h-[300px] w-[300px] sm:h-[430px] sm:w-[430px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-75"
          style={{
            background:
              'radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(168,85,247,0.25) 45%, transparent 72%)',
            boxShadow: '0 0 80px rgba(168,85,247,0.35), inset 0 0 60px rgba(56,189,248,0.28)',
          }}
        />
        {/* Crisp orbital portal ring matching reference */}
        <div
          className="absolute left-1/2 top-[34%] h-[250px] w-[250px] sm:h-[360px] sm:w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#C084FC]/55"
          style={{
            boxShadow: '0 0 28px rgba(192,132,252,0.55), inset 0 0 24px rgba(56,189,248,0.35)',
          }}
        />

        {/* Cyberpunk skyline horizon glow */}
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1E1048] via-[#120A33]/75 to-transparent" />
        <div
          className="absolute inset-x-0 bottom-0 h-20 opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(90deg, rgba(168,85,247,0.32) 1px, transparent 1px), linear-gradient(0deg, rgba(56,189,248,0.32) 1px, transparent 1px)',
            backgroundSize: '36px 20px',
            transform: 'perspective(260px) rotateX(62deg)',
            transformOrigin: 'bottom center',
          }}
        />

        {/* Subtle geometric confetti sparks */}
        <span className="xr-loader-spark absolute left-[18%] top-[24%] h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#E879F9]" />
        <span className="xr-loader-spark absolute right-[20%] top-[22%] h-2 w-2 rounded-full bg-[#38BDF8]" style={{ animationDelay: '0.6s' }} />
        <span className="xr-loader-spark absolute left-[24%] bottom-[34%] h-2 w-2 rounded-full bg-[#A855F7]" style={{ animationDelay: '1.1s' }} />
        <span className="xr-loader-spark absolute right-[22%] bottom-[32%] h-2.5 w-2.5 rotate-12 rounded-[2px] bg-[#22D3EE]" style={{ animationDelay: '0.9s' }} />
      </div>

      {/* Floating Game & App Icons (Left & Right) */}
      <div className="pointer-events-none hidden sm:block absolute inset-0" aria-hidden="true">
        {LEFT_ICONS.map((ic) => (
          <div
            key={ic.label}
            className={`xr-loader-icon absolute overflow-hidden rounded-2xl border-2 border-cyan-300/60 shadow-[0_0_24px_rgba(56,189,248,0.35)] ${ic.size}`}
            style={{
              top: ic.top,
              left: ic.left,
              animationDelay: ic.delay,
              transform: `rotate(${ic.rotate})`,
            }}
          >
            <img src={ic.src} alt="" className="h-full w-full object-cover" />
          </div>
        ))}
        {RIGHT_ICONS.map((ic) => (
          <div
            key={ic.label}
            className={`xr-loader-icon absolute overflow-hidden rounded-2xl border-2 border-fuchsia-300/60 shadow-[0_0_24px_rgba(232,121,249,0.35)] ${ic.size}`}
            style={{
              top: ic.top,
              right: ic.right,
              animationDelay: ic.delay,
              transform: `rotate(${ic.rotate})`,
            }}
          >
            <img src={ic.src} alt="" className="h-full w-full object-cover" />
          </div>
        ))}
        {/* Floating Mini Arcade Pad Icon bottom-right */}
        <div
          className="xr-loader-icon absolute right-[6%] top-[63%] flex h-16 w-16 sm:h-20 sm:w-20 lg:h-24 lg:w-24 items-center justify-center rounded-2xl border-2 border-amber-300/65 bg-gradient-to-br from-[#311A6B] to-[#0C4A6E] shadow-[0_0_26px_rgba(251,191,36,0.28)]"
          style={{ animationDelay: '1.5s', transform: 'rotate(7deg)' }}
        >
          <svg viewBox="0 0 64 64" className="h-10 w-10 sm:h-12 sm:w-12" fill="none">
            <rect x="8" y="18" width="48" height="30" rx="14" fill="url(#padGrad)" stroke="#E0F2FE" strokeWidth="2.5" />
            <path d="M22 27v12M16 33h12" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="43" cy="29" r="3" fill="#38BDF8" />
            <circle cx="49" cy="34" r="3" fill="#F472B6" />
            <defs>
              <linearGradient id="padGrad" x1="8" y1="18" x2="56" y2="48">
                <stop stopColor="#8B5CF6" />
                <stop offset="1" stopColor="#2563EB" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      {/* Top spacer */}
      <div className="h-2 shrink-0" />

      {/* Center Hero: Cute Robot Mascot + Sculpted 3D X RATE Logo + Tagline + Progress Bar */}
      <div className="relative z-10 flex w-full max-w-xl flex-col items-center">
        {/* Cute Animated X RATE Robot Mascot (headphones + thumbs-up + X emblem) */}
        <div className="xr-bot-float -mb-5 sm:-mb-7 relative z-10">
          <svg
            viewBox="0 0 240 190"
            className="h-36 w-48 sm:h-48 sm:w-64 drop-shadow-[0_14px_30px_rgba(56,189,248,0.35)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="xrBody" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#E0E7FF" />
                <stop offset="100%" stopColor="#A5B4FC" />
              </linearGradient>
              <linearGradient id="xrBand" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="50%" stopColor="#4F46E5" />
                <stop offset="100%" stopColor="#A855F7" />
              </linearGradient>
              <linearGradient id="xrVisor" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#1E1B4B" />
              </linearGradient>
              <linearGradient id="xrCyan" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#67E8F9" />
                <stop offset="100%" stopColor="#3B82F6" />
              </linearGradient>
            </defs>

            {/* Headphone arch */}
            <path d="M68 82 C68 24, 172 24, 172 82" stroke="url(#xrBand)" strokeWidth="14" fill="none" strokeLinecap="round" />

            {/* Left ear cup */}
            <rect x="49" y="64" width="22" height="44" rx="11" fill="#312E81" stroke="#38BDF8" strokeWidth="3" />
            <circle cx="59" cy="86" r="5" fill="#67E8F9" />
            {/* Right ear cup */}
            <rect x="169" y="64" width="22" height="44" rx="11" fill="#312E81" stroke="#E879F9" strokeWidth="3" />
            <circle cx="181" cy="86" r="5" fill="#F0ABFC" />

            {/* Robot Head */}
            <rect x="66" y="42" width="108" height="84" rx="34" fill="url(#xrBody)" stroke="#C7D2FE" strokeWidth="2.5" />
            {/* Glossy Dark Visor */}
            <rect x="78" y="57" width="84" height="54" rx="22" fill="url(#xrVisor)" stroke="#38BDF8" strokeWidth="2" />
            {/* Happy Glowing Eyes */}
            <path
              className="xr-bot-eye"
              d="M95 85 C98 73, 111 73, 114 85"
              stroke="#67E8F9"
              strokeWidth="6.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              className="xr-bot-eye"
              d="M126 85 C129 73, 142 73, 145 85"
              stroke="#67E8F9"
              strokeWidth="6.5"
              strokeLinecap="round"
              fill="none"
            />
            {/* Smile */}
            <path d="M112 96 Q120 103 128 96" stroke="#60A5FA" strokeWidth="3.5" strokeLinecap="round" fill="none" />

            {/* Shoulders & Torso */}
            <rect x="84" y="128" width="72" height="56" rx="24" fill="url(#xrBody)" stroke="#C7D2FE" strokeWidth="2" />
            <rect x="101" y="140" width="38" height="32" rx="10" fill="#1E1B4B" stroke="#38BDF8" strokeWidth="2.5" />
            <path d="M111 148 L129 164 M129 148 L111 164" stroke="url(#xrCyan)" strokeWidth="4.5" strokeLinecap="round" />

            {/* Thumbs-Up Arm */}
            <g className="origin-[66px_142px]">
              <path d="M84 148 C64 150, 56 142, 54 128" stroke="#CBD5E1" strokeWidth="14" strokeLinecap="round" fill="none" />
              {/* Hand + Thumb */}
              <rect x="38" y="114" width="26" height="24" rx="9" fill="#FFFFFF" stroke="#A5B4FC" strokeWidth="2" />
              <rect x="46" y="96" width="11" height="20" rx="5.5" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="2" />
            </g>

            {/* Right Waving Arm */}
            <path d="M156 148 C176 150, 184 144, 188 134" stroke="#CBD5E1" strokeWidth="14" strokeLinecap="round" fill="none" />
          </svg>
        </div>

        {/* Large Sculpted 3D X RATE Logo */}
        <div className="relative z-20 flex flex-col items-center">
          <svg
            viewBox="0 0 640 165"
            className="w-[310px] sm:w-[460px] lg:w-[540px] h-auto drop-shadow-[0_14px_34px_rgba(124,58,237,0.65)]"
            aria-label="X RATE"
          >
            <defs>
              <linearGradient id="xrXGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E879F9" />
                <stop offset="48%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
              <linearGradient id="xrSwoosh" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="50%" stopColor="#A855F7" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
              <linearGradient id="xrRateGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#94A3B8" />
              </linearGradient>
            </defs>

            {/* Top dynamic swoosh */}
            <path
              d="M365 24 C455 4, 520 34, 512 72 C486 42, 430 28, 365 24 Z"
              fill="url(#xrSwoosh)"
              opacity="0.9"
            />
            {/* Bottom left electric arc */}
            <path
              d="M46 142 C108 122, 168 96, 224 68 C178 106, 120 132, 46 142 Z"
              fill="url(#xrSwoosh)"
              opacity="0.88"
            />

            {/* 3D Stylized X */}
            <g transform="translate(86, 14) skewX(-11)">
              <path
                d="M16 14 L58 14 L88 58 L120 14 L162 14 L108 78 L162 138 L120 138 L88 94 L56 138 L14 138 L68 78 Z"
                fill="#1E1B4B"
                transform="translate(7,7)"
              />
              <path
                d="M16 14 L58 14 L88 58 L120 14 L162 14 L108 78 L162 138 L120 138 L88 94 L56 138 L14 138 L68 78 Z"
                fill="url(#xrXGrad)"
                stroke="#FFFFFF"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </g>

            {/* 3D RATE Wordmark */}
            <text
              x="266"
              y="117"
              fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="106"
              letterSpacing="2"
              fill="#1E1B4B"
              transform="translate(5,6)"
            >
              RATE
            </text>
            <text
              x="266"
              y="117"
              fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="106"
              letterSpacing="2"
              fill="url(#xrRateGrad)"
              stroke="#4C1D95"
              strokeWidth="3"
            >
              RATE
            </text>

            {/* Small glowing controller accent */}
            <g transform="translate(542, 102) rotate(12)">
              <rect x="0" y="0" width="54" height="34" rx="14" fill="#6D28D9" stroke="#C4B5FD" strokeWidth="2.5" />
              <path d="M16 11v12M10 17h12" stroke="#E0F2FE" strokeWidth="3" strokeLinecap="round" />
              <circle cx="38" cy="14" r="2.6" fill="#38BDF8" />
              <circle cx="44" cy="19" r="2.6" fill="#F472B6" />
            </g>
          </svg>

          {/* Tagline */}
          <p className="mt-1 font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.34em] text-slate-100 drop-shadow">
            PLAY BEYOND LIMITS
          </p>
        </div>

        {/* Real Progress Bar + Live Percentage */}
        <div className="mt-8 w-full max-w-md px-2">
          <div className="flex items-center gap-3">
            <div className="relative h-3.5 flex-1 overflow-hidden rounded-full border border-cyan-300/60 bg-[#140E33]/90 shadow-[0_0_20px_rgba(56,189,248,0.28)]">
              <div
                className="h-full rounded-full transition-[width] duration-300 ease-out"
                style={{
                  width: `${clamped}%`,
                  background: 'linear-gradient(90deg, #E879F9 0%, #8B5CF6 48%, #22D3EE 100%)',
                  boxShadow: '0 0 18px rgba(34,211,238,0.8)',
                }}
              />
              {/* Subtle moving shine */}
              <div className="xr-loader-shimmer pointer-events-none absolute inset-0" />
            </div>
            <span className="font-mono-num min-w-[44px] text-right text-sm sm:text-base font-extrabold text-white">
              {clamped}%
            </span>
          </div>

          <div className="mt-3.5 text-center">
            <p className="font-display text-sm sm:text-base font-bold text-cyan-300 drop-shadow">
              Loading X Rate...
            </p>
            <p className="mt-1 text-xs font-medium tracking-wide text-slate-300">
              Games <span className="mx-1.5 text-fuchsia-300">•</span> Tournaments <span className="mx-1.5 text-cyan-300">•</span> Endless Fun
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 flex items-center justify-center gap-3 w-full max-w-md">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent via-purple-400/50 to-purple-400/50" />
        <p className="inline-flex items-center gap-1.5 rounded-full border border-purple-300/30 bg-[#140D33]/75 px-4 py-1.5 text-xs font-medium text-slate-200 shadow-sm whitespace-nowrap">
          Made with <span aria-label="love">❤️</span> by X Rate Team
        </p>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent via-purple-400/50 to-purple-400/50" />
      </footer>
    </div>
  );
};
