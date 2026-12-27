import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';

/**
 * Mobile edge swipe-right-to-go-back gesture across every page.
 * Shows a smooth pill indicator tracking the user's finger before calling goBack().
 */
export const SwipeBackGesture: React.FC = () => {
  const { route, goBack } = useApp();
  const [pullX, setPullX] = useState(0);
  const startRef = useRef<{ x: number; y: number; active: boolean } | null>(null);

  useEffect(() => {
    if (route.page === 'home' || route.page === 'play') {
      setPullX(0);
      return;
    }

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      const target = e.target as HTMLElement | null;
      // Ignore drags starting inside form inputs, modals, or horizontal carousels
      if (
        target?.closest('input, textarea, select, [data-no-swipe-back], .snap-x, iframe')
      ) {
        return;
      }
      // Activate from left edge (most reliable & won't fight horizontal scroll)
      if (touch.clientX <= 36) {
        startRef.current = { x: touch.clientX, y: touch.clientY, active: true };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const st = startRef.current;
      if (!st || !st.active || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - st.x;
      const dy = Math.abs(touch.clientY - st.y);
      if (dy > 55 && dx < 45) {
        st.active = false;
        setPullX(0);
        return;
      }
      if (dx > 8) {
        setPullX(Math.min(115, dx));
      }
    };

    const onTouchEnd = () => {
      const st = startRef.current;
      startRef.current = null;
      if (st?.active && pullX >= 68) {
        setPullX(0);
        goBack();
      } else {
        setPullX(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [route.page, goBack, pullX]);

  if (pullX <= 6) return null;

  const ready = pullX >= 68;
  return (
    <div
      className="fixed left-0 top-1/2 -translate-y-1/2 z-[90] pointer-events-none"
      style={{
        transform: `translate3d(${Math.min(pullX - 34, 48)}px, -50%, 0)`,
        opacity: Math.min(1, pullX / 55),
      }}
    >
      <div
        className={`h-12 w-12 rounded-full flex items-center justify-center shadow-xl border transition-colors ${
          ready
            ? 'xr-gradient text-white border-white/40 scale-110'
            : 'bg-[#121726]/90 text-white border-white/20'
        }`}
      >
        <ArrowLeft className="h-5 w-5" />
      </div>
    </div>
  );
};
