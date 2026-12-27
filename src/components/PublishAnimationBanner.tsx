import React, { useEffect } from 'react';
import { Rocket } from 'lucide-react';
import { SafeImage } from './SafeImage';

export interface PublishedBannerData {
  id: string;
  title: string;
  itemType: 'game' | 'app';
  thumbnailUrl?: string;
  categoryName?: string;
  fallbackTheme?: string;
}

interface PublishAnimationBannerProps {
  data: PublishedBannerData | null;
  onDone: () => void;
}

export const PublishAnimationBanner: React.FC<PublishAnimationBannerProps> = ({ data, onDone }) => {
  useEffect(() => {
    if (!data) return;
    const t = window.setTimeout(onDone, 3500);
    return () => window.clearTimeout(t);
  }, [data, onDone]);

  if (!data) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-[70] flex justify-center px-4">
      <div className="xr-launch-glide flex items-center gap-3.5 rounded-2xl bg-white dark:bg-[#141A2B] border border-[var(--xr-primary)]/40 shadow-2xl shadow-purple-600/25 px-4 py-3 max-w-sm w-full">
        <div className="h-12 w-14 rounded-xl overflow-hidden shrink-0 border border-[#E5E8F0] dark:border-[#2A3350]">
          <SafeImage
            src={data.thumbnailUrl}
            alt={data.title}
            fallbackTheme={data.fallbackTheme || 'nova'}
            className="h-full w-full"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--xr-primary)] uppercase tracking-wide">
            <Rocket className="h-3.5 w-3.5" />
            New {data.itemType === 'app' ? 'App' : 'Game'} Published
          </p>
          <p className="font-display text-sm font-bold text-[#101323] dark:text-white truncate">
            {data.title}
          </p>
          {data.categoryName && (
            <p className="text-[11px] text-[#64748B] truncate">{data.categoryName} · Live on X Rate</p>
          )}
        </div>
      </div>
    </div>
  );
};
