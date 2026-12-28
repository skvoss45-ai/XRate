export function isSafeUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) {
    return /^\/[a-zA-Z0-9_\-./]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeHref(url: string | undefined | null): string {
  if (!url || !isSafeUrl(url)) return '#';
  return url.trim();
}

const RASTER_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.length <= 180_000 && RASTER_DATA_URL_RE.test(trimmed)) {
    return true;
  }
  return isSafeUrl(trimmed);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64) || 'item';
}

export function makeSafeId(prefix: string): string {
  const clean = slugify(prefix).replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'id';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${clean}-${rand}`;
}

export function formatCompact(value: number): string {
  const n = Number.isFinite(value) ? Math.max(0, value) : 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.floor(n));
}

export function formatTimestamp(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
    const d = new Date((value as { seconds: number }).seconds * 1000);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
  return '—';
}

export function toMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof value === 'object' && value !== null && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
    return (value as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function formatDateTime(value: unknown, lang: 'bn' | 'en' = 'bn'): string {
  const ms = toMillis(value);
  if (!ms) return '—';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
  try {
    const datePart = d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
    const timePart = d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', hour12: true });
    return `${datePart} · ${timePart}`;
  } catch {
    return d.toLocaleString();
  }
}

export function formatTimeRemaining(expiresAtMs: number | undefined, nowMs: number, lang: 'bn' | 'en' = 'bn'): string {
  if (!expiresAtMs || expiresAtMs <= 0) {
    return lang === 'bn' ? 'স্থায়ী (কোনো সময়সীমা নেই)' : 'Permanent (no expiry)';
  }
  const diff = expiresAtMs - nowMs;
  if (diff <= 0) {
    return lang === 'bn' ? 'মেয়াদ শেষ হয়েছে' : 'Expired';
  }
  const totalMins = Math.ceil(diff / 60_000);
  if (totalMins < 60) {
    return lang === 'bn' ? `আর ${totalMins} মিনিট বাকি` : `${totalMins}m left`;
  }
  const totalHours = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  if (totalHours < 24) {
    return lang === 'bn'
      ? `আর ${totalHours} ঘণ্টা${remMins ? ` ${remMins} মিনিট` : ''} বাকি`
      : `${totalHours}h${remMins ? ` ${remMins}m` : ''} left`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return lang === 'bn'
    ? `আর ${days} দিন${remHours ? ` ${remHours} ঘণ্টা` : ''} বাকি`
    : `${days}d${remHours ? ` ${remHours}h` : ''} left`;
}

export function getPublishMethodLabel(method: string): string {
  switch (method) {
    case 'html5':
      return 'HTML5 Browser Game';
    case 'webgl':
      return 'WebGL Game';
    case 'hosted_url':
      return 'Hosted Game';
    case 'embed':
      return 'Embedded Game';
    case 'web_app':
      return 'Web App';
    case 'pwa':
      return 'Installable PWA';
    case 'apk':
      return 'Android APK';
    case 'external':
      return 'External App';
    default:
      return method;
  }
}

export function isHexColor(color: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(color);
}

/**
 * Compresses an uploaded image file to a resized data URL preview for local usage
 * (Note: Firestore documents should store short URLs, not multi-hundred-KB base64 blobs).
 */
export function readImageAsCompressedDataUrl(file: File, maxWidth = 800, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP, or SVG).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image data.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image compression is unavailable in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function shareLink(title: string, text: string, url: string): Promise<'shared' | 'copied'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch {
      // fall through to clipboard
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(url);
    return 'copied';
  }
  return 'copied';
}
