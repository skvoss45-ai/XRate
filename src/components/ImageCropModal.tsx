import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCcw, ZoomIn, ZoomOut, X, Move } from 'lucide-react';

export interface ImageCropModalProps {
  file: File;
  aspect: number; // e.g. 1 (logo), 4/3 (thumbnail), 16/9 (cover)
  outputWidth: number;
  outputHeight: number;
  title: string;
  maxBytes?: number; // target byte limit for base64 payload safety
  lang?: 'bn' | 'en';
  onCancel: () => void;
  onConfirm: (croppedBlob: Blob, dataUrl: string, croppedFile: File) => void;
}

const FRAME_MAX_W = 300;
const FRAME_MAX_H = 260;

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  file,
  aspect,
  outputWidth,
  outputHeight,
  title,
  maxBytes = 90_000,
  lang = 'bn',
  onCancel,
  onConfirm,
}) => {
  const [imgSrc, setImgSrc] = useState<string>('');
  const [natSize, setNatSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // Visual crop frame size matching target aspect ratio
  const frameW = aspect >= FRAME_MAX_W / FRAME_MAX_H ? FRAME_MAX_W : Math.round(FRAME_MAX_H * aspect);
  const frameH = aspect >= FRAME_MAX_W / FRAME_MAX_H ? Math.round(FRAME_MAX_W / aspect) : FRAME_MAX_H;

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setImgSrc(objectUrl);
    setError('');
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  // Compute cover base scale so the image always fills the crop box at zoom=1
  const baseScale = natSize
    ? Math.max(frameW / natSize.w, frameH / natSize.h)
    : 1;
  const renderScale = baseScale * zoom;
  const drawW = natSize ? natSize.w * renderScale : frameW;
  const drawH = natSize ? natSize.h * renderScale : frameH;

  const clampOffset = useCallback(
    (nextX: number, nextY: number, z: number) => {
      if (!natSize) return { x: 0, y: 0 };
      const s = baseScale * z;
      const w = natSize.w * s;
      const h = natSize.h * s;
      const maxX = Math.max(0, (w - frameW) / 2);
      const maxY = Math.max(0, (h - frameH) / 2);
      return {
        x: Math.min(Math.max(nextX, -maxX), maxX),
        y: Math.min(Math.max(nextY, -maxY), maxY),
      };
    },
    [natSize, baseScale, frameW, frameH],
  );

  const handleZoomChange = (nextZoom: number) => {
    const clampedZ = Math.min(4, Math.max(1, nextZoom));
    setZoom(clampedZ);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZ));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!natSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setOffset(clampOffset(drag.originX + dx, drag.originY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleConfirm = async () => {
    const img = imgRef.current;
    if (!img || !natSize) return;
    setExporting(true);
    setError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error(lang === 'bn' ? 'ব্রাউজারে ক্রপ সাপোর্ট নেই।' : 'Canvas unavailable.');
      }

      // Convert frame center + offset back into source image coordinates
      const viewLeftInScaled = drawW / 2 - frameW / 2 - offset.x;
      const viewTopInScaled = drawH / 2 - frameH / 2 - offset.y;
      const sx = Math.max(0, viewLeftInScaled / renderScale);
      const sy = Math.max(0, viewTopInScaled / renderScale);
      const sw = Math.min(natSize.w - sx, frameW / renderScale);
      const sh = Math.min(natSize.h - sy, frameH / renderScale);

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, outputWidth, outputHeight);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outputWidth, outputHeight);

      // Iteratively optimize JPEG quality so the cropped image stays tiny and fast to save
      let quality = 0.84;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);
      while (dataUrl.length * 0.75 > maxBytes && quality > 0.36) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Crop export failed.'))),
          'image/jpeg',
          quality,
        );
      });

      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'image';
      const croppedFile = new File([blob], `${baseName}_cropped.jpg`, { type: 'image/jpeg' });
      onConfirm(blob, dataUrl, croppedFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Crop failed.');
    } finally {
      setExporting(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E8F0] dark:border-[#232A40]">
          <div>
            <h3 className="font-display text-base font-extrabold text-[#101323] dark:text-white">
              {title}
            </h3>
            <p className="text-[11px] text-[#64748B] flex items-center gap-1 mt-0.5">
              <Move className="h-3 w-3" />
              {lang === 'bn'
                ? 'ছবিটি আঙুল দিয়ে টেনে পজিশন ঠিক করো ও জুম করো'
                : 'Drag to reposition and use the slider to zoom'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="h-8 w-8 rounded-full inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#64748B]"
            aria-label="Close cropper"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Crop Viewport */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col items-center gap-4">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: frameW, height: frameH }}
            className="relative overflow-hidden rounded-2xl bg-[#0B0E17] border-2 border-[var(--xr-primary)] shadow-inner cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
          >
            {imgSrc && (
              <img
                ref={imgRef}
                src={imgSrc}
                alt="Crop preview"
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    setNatSize({ w: el.naturalWidth, h: el.naturalHeight });
                  }
                }}
                style={{
                  width: drawW,
                  height: drawH,
                  left: frameW / 2 + offset.x - drawW / 2,
                  top: frameH / 2 + offset.y - drawH / 2,
                }}
                className="absolute max-w-none max-h-none pointer-events-none select-none"
              />
            )}
            {/* Rule-of-thirds crop grid */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-35">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="border border-white/50" />
              ))}
            </div>
          </div>

          <p className="text-[11px] font-semibold text-[#64748B] tabular-nums">
            {lang === 'bn'
              ? `আউটপুট সাইজ: ${outputWidth} × ${outputHeight} px`
              : `Output: ${outputWidth} × ${outputHeight} px`}
          </p>

          {/* Zoom Controls */}
          <div className="w-full flex items-center gap-2.5 bg-[#F4F6FA] dark:bg-[#182035] rounded-2xl px-3.5 py-2.5 border border-[#E5E8F0] dark:border-[#232A40]">
            <button
              type="button"
              onClick={() => handleZoomChange(zoom - 0.2)}
              className="h-7 w-7 rounded-full inline-flex items-center justify-center bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#262E48] text-[#334155] dark:text-slate-200"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={1}
              max={4}
              step={0.05}
              value={zoom}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              className="flex-1 accent-[var(--xr-primary)] cursor-pointer"
              aria-label="Zoom level"
            />
            <button
              type="button"
              onClick={() => handleZoomChange(zoom + 0.2)}
              className="h-7 w-7 rounded-full inline-flex items-center justify-center bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#262E48] text-[#334155] dark:text-slate-200"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-right font-mono-num text-[11px] font-bold text-[#475569] dark:text-slate-300">
              {zoom.toFixed(1)}×
            </span>
          </div>

          {error && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/30 rounded-xl px-3 py-2 w-full text-center">
              {error}
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-[#E5E8F0] dark:border-[#232A40] bg-[#F8F9FD] dark:bg-[#0E1323]">
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8F0] dark:border-[#262E48] bg-white dark:bg-[#182035] px-3 py-2 text-xs font-bold text-[#475569] dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'রিসেট' : 'Reset'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-[#E5E8F0] dark:border-[#262E48] px-3.5 py-2 text-xs font-bold text-[#64748B] hover:text-[#101323] dark:hover:text-white"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={!natSize || exporting}
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-1.5 rounded-xl xr-gradient px-4 py-2 text-xs font-extrabold text-white shadow-sm disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {exporting
                ? lang === 'bn'
                  ? 'ক্রপ হচ্ছে…'
                  : 'Cropping…'
                : lang === 'bn'
                ? 'ক্রপ ও সেভ'
                : 'Crop & Apply'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
