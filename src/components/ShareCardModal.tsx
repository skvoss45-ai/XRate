import React, { useState } from 'react';
import { Check, Copy, Share2, Star, Trophy, X } from 'lucide-react';
import { formatCompact } from '../lib/utils';
import type { CatalogItem } from '../types';
import { SafeImage } from './SafeImage';

interface ShareCardModalProps {
  item: CatalogItem;
  lang: 'bn' | 'en';
  onClose: () => void;
  onCopied: (msg: string) => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  item,
  lang,
  onClose,
  onCopied,
}) => {
  const [copied, setCopied] = useState(false);

  const shareUrl = `${window.location.origin}/?page=details&id=${encodeURIComponent(item.id)}`;
  const challengeText =
    lang === 'bn'
      ? `চ্যালেঞ্জ! X Rate-এ "${item.title}" খেলে আমার রেকর্ড ভাঙতে পারবে? ফ্রি খেলো এখানে:`
      : `Challenge! Can you beat my score in "${item.title}" on X Rate? Play free here:`;

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(`${challengeText} ${shareUrl}`);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${challengeText} ${shareUrl}`);
      setCopied(true);
      onCopied(lang === 'bn' ? 'চ্যালেঞ্জ লিংক কপি হয়েছে!' : 'Challenge link copied!');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopied(shareUrl);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${item.title} · X Rate`,
          text: challengeText,
          url: shareUrl,
        });
        onClose();
        return;
      } catch {
        // user canceled or unsupported
      }
    }
    void handleCopy();
  };

  const openExternalShare = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'শেয়ার চ্যালেঞ্জ কার্ড' : 'Share Challenge Card'}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="xr-anim-pop w-full max-w-md rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] overflow-hidden shadow-2xl"
      >
        {/* Branded Preview Card */}
        <div className="relative h-48 w-full bg-[#0F1733]">
          <SafeImage
            src={item.coverUrl || item.thumbnailUrl}
            alt={item.title}
            fallbackTheme={item.fallbackTheme}
            lazy={false}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E1E] via-[#0B0E1E]/45 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 h-8 w-8 rounded-full bg-black/55 text-white inline-flex items-center justify-center hover:bg-black/75"
            aria-label="Close share dialog"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full xr-gradient px-3 py-1 text-[11px] font-extrabold text-white shadow">
            <Trophy className="h-3.5 w-3.5" />
            X RATE CHALLENGE
          </span>
          <div className="absolute inset-x-4 bottom-3 text-white">
            <h3 className="font-display text-xl font-extrabold truncate">{item.title}</h3>
            <p className="mt-0.5 flex items-center gap-3 text-xs text-slate-200">
              <span>{item.categoryName}</span>
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3 text-amber-400 fill-amber-400" />
                {item.ratingCount > 0 ? item.avgRating.toFixed(1) : 'New'}
              </span>
              <span>{formatCompact(item.totalPlays)} plays</span>
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-[#F4F6FA] dark:bg-[#182035] p-3 text-xs leading-relaxed text-[#334155] dark:text-slate-200">
            {challengeText}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => openExternalShare(`https://wa.me/?text=${encodedText}`)}
              className="xr-btn-press h-11 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition"
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => openExternalShare(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`)}
              className="xr-btn-press h-11 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold transition"
            >
              Facebook
            </button>
            <button
              type="button"
              onClick={() => openExternalShare(`https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(challengeText)}`)}
              className="xr-btn-press h-11 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold transition"
            >
              Telegram
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="xr-btn-press h-11 rounded-xl border border-[#E5E8F0] dark:border-[#2A3350] bg-white dark:bg-[#182035] text-[#101323] dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              {copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="xr-btn-press w-full h-11 rounded-xl xr-gradient text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm"
          >
            <Share2 className="h-4 w-4" />
            {lang === 'bn' ? 'বন্ধুদের চ্যালেঞ্জ পাঠাও' : 'Share Challenge'}
          </button>
        </div>
      </div>
    </div>
  );
};
