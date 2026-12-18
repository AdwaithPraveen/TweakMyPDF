import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Contrast,
  Palette,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '../lib/utils';
import type { PageData } from '../types';

interface LightboxModalProps {
  pages: PageData[];
  initialPageNum: number;
  onClose: () => void;
  onRotate: (pageNum: number) => void;
  onDelete: (pageNum: number) => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  pages,
  initialPageNum,
  onClose,
  onRotate,
  onDelete,
}) => {
  const [currentIdx, setCurrentIdx] = useState(
    pages.findIndex((p) => p.pageNum === initialPageNum)
  );
  const overlayRef = useRef<HTMLDivElement>(null);

  const currentPage = pages[currentIdx];

  const goNext = useCallback(() => {
    setCurrentIdx((i) => Math.min(i + 1, pages.length - 1));
  }, [pages.length]);

  const goPrev = useCallback(() => {
    setCurrentIdx((i) => Math.max(i - 1, 0));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, goNext, goPrev]);

  // Focus trap
  useEffect(() => {
    overlayRef.current?.focus();
  }, []);

  if (!currentPage) return null;

  const colorBadge =
    currentPage.colorTag === 'color' ? (
      <span className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-400 backdrop-blur-sm">
        <Palette className="h-3 w-3" aria-hidden="true" />
        Color
      </span>
    ) : currentPage.colorTag === 'bw' ? (
      <span className="flex items-center gap-1 rounded-full border border-zinc-500/30 bg-zinc-500/15 px-2 py-0.5 text-xs font-medium text-zinc-300 backdrop-blur-sm">
        <Contrast className="h-3 w-3" aria-hidden="true" />
        B&amp;W
      </span>
    ) : null;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Page ${currentPage.pageNum} preview`}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 outline-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top bar */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-3 bg-zinc-950/80 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-zinc-200">
            Page {currentPage.pageNum} of {pages.length}
          </span>
          {colorBadge}
        </div>
        <button
          type="button"
          aria-label="Close preview"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Page image */}
      <div className="flex max-h-[80vh] max-w-[85vw] items-center justify-center">
        {currentPage.thumbnailUri ? (
          <img
            src={currentPage.thumbnailUri}
            alt={`Page ${currentPage.pageNum}`}
            className="max-h-[80vh] max-w-[85vw] rounded-xl object-contain shadow-2xl shadow-black/60"
            style={{ transform: `rotate(${currentPage.angle}deg)`, transition: 'transform 0.2s ease' }}
          />
        ) : (
          <div className="h-[60vh] w-[40vw] animate-pulse rounded-xl bg-zinc-900" />
        )}
      </div>

      {/* Prev/Next arrows */}
      {currentIdx > 0 && (
        <button
          type="button"
          aria-label="Previous page"
          onClick={goPrev}
          className="absolute left-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900/90 border border-white/10 text-zinc-200 backdrop-blur-sm hover:bg-zinc-800 transition-colors"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
      {currentIdx < pages.length - 1 && (
        <button
          type="button"
          aria-label="Next page"
          onClick={goNext}
          className="absolute right-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900/90 border border-white/10 text-zinc-200 backdrop-blur-sm hover:bg-zinc-800 transition-colors"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      {/* Bottom action bar */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center gap-3 px-4 py-3 bg-zinc-950/80 backdrop-blur-xl border-t border-white/10">
        <button
          type="button"
          aria-label={`Rotate page ${currentPage.pageNum}`}
          onClick={() => onRotate(currentPage.pageNum)}
          className="flex items-center gap-2 rounded-lg border border-white/15 bg-zinc-900 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          Rotate
        </button>
        <button
          type="button"
          aria-label={`Delete page ${currentPage.pageNum}`}
          onClick={() => {
            onDelete(currentPage.pageNum);
            // Move to previous page or close if last
            if (pages.length <= 1) {
              onClose();
            } else if (currentIdx >= pages.length - 1) {
              setCurrentIdx((i) => i - 1);
            }
          }}
          className={cn(
            'flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-400',
            'hover:bg-rose-500/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60'
          )}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete
        </button>
      </div>
    </div>
  );
};
