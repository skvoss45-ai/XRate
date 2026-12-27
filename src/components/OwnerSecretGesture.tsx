import React, { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';

/**
 * Hidden Owner Panel trigger:
 * Tap the screen 3 times with 3 fingers simultaneously within 1 second (1000ms).
 * Also supports Ctrl+Shift+O (or Cmd+Shift+O) on desktop keyboards.
 */
export const OwnerSecretGesture: React.FC = () => {
  const { navigate, showToast, lang } = useApp();
  const tapTimesRef = useRef<number[]>([]);
  const lastThreeTouchAtRef = useRef<number>(0);

  useEffect(() => {
    const triggerOpen = () => {
      try {
        navigator.vibrate?.(35);
      } catch {
        // ignore if unsupported
      }
      navigate({ page: 'owner' });
      showToast(
        lang === 'bn'
          ? 'Owner Panel খোলা হয়েছে — পাসওয়ার্ড দিন।'
          : 'Owner Panel opened — enter passcode.',
        'info',
      );
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 3) return;
      const now = Date.now();
      // Ignore duplicate touchstart fires belonging to the exact same 3-finger placement
      if (now - lastThreeTouchAtRef.current < 90) return;
      lastThreeTouchAtRef.current = now;

      // Keep only 3-finger taps inside the last 1000ms window
      const recent = tapTimesRef.current.filter((ts) => now - ts <= 1000);
      recent.push(now);
      tapTimesRef.current = recent;

      if (recent.length >= 3) {
        tapTimesRef.current = [];
        triggerOpen();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        triggerOpen();
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [navigate, showToast, lang]);

  return null;
};
