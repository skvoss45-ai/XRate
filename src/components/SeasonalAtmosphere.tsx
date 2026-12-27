import React, { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { startSeasonAmbience, stopSeasonAmbience } from '../lib/sounds';
import type { SeasonEffect } from '../types';

interface Particle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  driftPhase: number;
  driftSpeed: number;
  driftAmp: number;
  alpha: number;
  rotation: number;
  rotSpeed: number;
  color: string;
  shape: 'flake' | 'dot' | 'rain' | 'leaf' | 'petal' | 'firefly';
}

const SEASON_WASH: Record<Exclude<SeasonEffect, 'none'>, string> = {
  winter:
    'radial-gradient(85% 42% at 50% 0%, rgba(186,230,253,0.22) 0%, rgba(224,242,254,0.08) 52%, transparent 100%)',
  monsoon:
    'linear-gradient(180deg, rgba(15,23,42,0.20) 0%, rgba(30,58,138,0.08) 38%, rgba(15,23,42,0.04) 100%)',
  autumn:
    'radial-gradient(85% 40% at 50% 0%, rgba(251,146,60,0.16) 0%, rgba(217,119,6,0.05) 55%, transparent 100%)',
  spring:
    'radial-gradient(85% 40% at 50% 0%, rgba(244,114,182,0.16) 0%, rgba(251,207,232,0.06) 55%, transparent 100%)',
  summer:
    'radial-gradient(80% 42% at 50% 0%, rgba(250,204,21,0.14) 0%, rgba(253,224,71,0.04) 55%, transparent 100%)',
};

const AUTUMN_COLORS = ['#EA580C', '#D97706', '#F59E0B', '#DC2626', '#B45309'];
const SPRING_COLORS = ['#F9A8D4', '#FBCFE8', '#FCE7F3', '#F472B6', '#FFFFFF'];

function createParticles(season: Exclude<SeasonEffect, 'none'>, w: number, h: number, reduced: boolean): Particle[] {
  const isMobile = w < 640;
  const scale = reduced ? 0.4 : isMobile ? 0.65 : 1;
  const list: Particle[] = [];

  if (season === 'winter') {
    const count = Math.max(18, Math.round(58 * scale));
    for (let i = 0; i < count; i++) {
      const size = 2.2 + Math.random() * 5.2;
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size,
        speedY: (0.45 + Math.random() * 1.15) * (reduced ? 0.5 : 1),
        speedX: -0.2 + Math.random() * 0.4,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.008 + Math.random() * 0.018,
        driftAmp: 0.25 + Math.random() * 0.55,
        alpha: 0.45 + Math.random() * 0.5,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.025,
        color: '#FFFFFF',
        shape: i % 4 === 0 ? 'flake' : 'dot',
      });
    }
  } else if (season === 'monsoon') {
    const count = Math.max(26, Math.round(76 * scale));
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 11 + Math.random() * 14,
        speedY: (7.5 + Math.random() * 6.5) * (reduced ? 0.55 : 1),
        speedX: -1.6 - Math.random() * 1.0,
        driftPhase: 0,
        driftSpeed: 0,
        driftAmp: 0,
        alpha: 0.24 + Math.random() * 0.34,
        rotation: 0.22,
        rotSpeed: 0,
        color: i % 2 === 0 ? 'rgba(186,230,253,0.9)' : 'rgba(147,197,253,0.85)',
        shape: 'rain',
      });
    }
  } else if (season === 'autumn') {
    const count = Math.max(12, Math.round(28 * scale));
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 6 + Math.random() * 7,
        speedY: (0.7 + Math.random() * 1.1) * (reduced ? 0.5 : 1),
        speedX: 0.25 + Math.random() * 0.5,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.015 + Math.random() * 0.022,
        driftAmp: 0.8 + Math.random() * 1.0,
        alpha: 0.65 + Math.random() * 0.3,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.045,
        color: AUTUMN_COLORS[i % AUTUMN_COLORS.length],
        shape: 'leaf',
      });
    }
  } else if (season === 'spring') {
    const count = Math.max(14, Math.round(34 * scale));
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 5 + Math.random() * 6,
        speedY: (0.55 + Math.random() * 0.95) * (reduced ? 0.5 : 1),
        speedX: 0.15 + Math.random() * 0.45,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.014 + Math.random() * 0.02,
        driftAmp: 0.65 + Math.random() * 0.85,
        alpha: 0.6 + Math.random() * 0.32,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.04,
        color: SPRING_COLORS[i % SPRING_COLORS.length],
        shape: 'petal',
      });
    }
  } else {
    // summer fireflies
    const count = Math.max(14, Math.round(30 * scale));
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 2.2 + Math.random() * 3.2,
        speedY: (Math.random() - 0.5) * 0.42,
        speedX: (Math.random() - 0.5) * 0.42,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.025 + Math.random() * 0.035,
        driftAmp: 0.35 + Math.random() * 0.45,
        alpha: 0.35 + Math.random() * 0.6,
        rotation: 0,
        rotSpeed: 0,
        color: i % 3 === 0 ? '#FEF08A' : '#FACC15',
        shape: 'firefly',
      });
    }
  }

  return list;
}

function drawSnowflake(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
}

export const SeasonalAtmosphere: React.FC = () => {
  const { route, siteSettings, soundEnabled, previewSeason, previewSeasonSound } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const rawSeason: SeasonEffect = previewSeason ?? siteSettings.seasonEffect ?? 'none';
  const rawSeasonSound =
    previewSeasonSound !== null ? previewSeasonSound : siteSettings.seasonSoundEnabled !== false;

  // NEVER show seasonal atmosphere or play ambient audio while playing a game!
  const isPlayingGame = route.page === 'play';
  const activeSeason: SeasonEffect = isPlayingGame ? 'none' : rawSeason;

  // Sync procedural seasonal ambient sound
  useEffect(() => {
    if (activeSeason === 'none' || !rawSeasonSound || !soundEnabled) {
      stopSeasonAmbience();
      return;
    }

    startSeasonAmbience(activeSeason);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stopSeasonAmbience();
      } else {
        startSeasonAmbience(activeSeason);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopSeasonAmbience();
    };
  }, [activeSeason, rawSeasonSound, soundEnabled]);

  // 60fps Canvas particle renderer
  useEffect(() => {
    if (activeSeason === 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    let particles = createParticles(activeSeason, width, height, Boolean(reduced));

    const handleResize = () => {
      resize();
      particles = createParticles(activeSeason, width, height, Boolean(reduced));
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let hidden = document.visibilityState === 'hidden';
    const onVisibility = () => {
      hidden = document.visibilityState === 'hidden';
    };
    document.addEventListener('visibilitychange', onVisibility);

    const render = () => {
      if (!hidden) {
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.driftPhase += p.driftSpeed;
          p.rotation += p.rotSpeed;

          if (p.shape === 'firefly') {
            p.x += p.speedX + Math.sin(p.driftPhase) * 0.28;
            p.y += p.speedY + Math.cos(p.driftPhase * 0.8) * 0.22;
            if (p.x < -12) p.x = width + 12;
            if (p.x > width + 12) p.x = -12;
            if (p.y < -12) p.y = height + 12;
            if (p.y > height + 12) p.y = -12;

            const pulse = 0.45 + 0.55 * Math.sin(p.driftPhase * 1.4);
            ctx.save();
            ctx.globalAlpha = p.alpha * pulse;
            const g = ctx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, p.size * 3.8);
            g.addColorStop(0, p.color);
            g.addColorStop(1, 'rgba(250,204,21,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            continue;
          }

          p.x += p.speedX + Math.sin(p.driftPhase) * p.driftAmp;
          p.y += p.speedY;

          if (p.y > height + 24) {
            p.y = -20 - Math.random() * 40;
            p.x = Math.random() * (width + 80) - 40;
          }
          if (p.x > width + 40) p.x = -30;
          if (p.x < -40) p.x = width + 30;

          ctx.save();
          ctx.globalAlpha = p.alpha;

          if (p.shape === 'dot') {
            ctx.fillStyle = p.color;
            ctx.shadowColor = 'rgba(255,255,255,0.85)';
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.shape === 'flake') {
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 1.15;
            ctx.shadowColor = 'rgba(186,230,253,0.9)';
            ctx.shadowBlur = 5;
            drawSnowflake(ctx, p.size * 0.95);
          } else if (p.shape === 'rain') {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 1.3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.size * 0.22, p.y + p.size);
            ctx.stroke();
          } else if (p.shape === 'leaf') {
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(120,53,15,0.35)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(-p.size * 0.85, 0);
            ctx.lineTo(p.size * 0.85, 0);
            ctx.stroke();
          } else if (p.shape === 'petal') {
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 0.82, p.size * 0.48, 0.35, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeSeason]);

  if (activeSeason === 'none') return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[35] overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{ backgroundImage: SEASON_WASH[activeSeason] }}
      />
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
};
