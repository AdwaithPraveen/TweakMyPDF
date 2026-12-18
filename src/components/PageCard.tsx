import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Contrast,
  Loader2,
  Maximize2,
  Palette,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { cn } from '../lib/utils';
import type { PageData } from '../types';

interface PageCardProps {
  page: PageData;
  isSelected: boolean;
  showColorTag?: boolean;
  allowReorder?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onSelect: (pageNum: number) => void;
  onRotate: (pageNum: number) => void;
  onDelete: (pageNum: number) => void;
  onPreview: (pageNum: number) => void;
  onMove?: (pageNum: number, direction: -1 | 1) => void;
}

export const PageCard: React.FC<PageCardProps> = ({
  page,
  isSelected,
  showColorTag = true,
  allowReorder = false,
  isFirst = false,
  isLast = false,
  onSelect,
  onRotate,
  onDelete,
  onPreview,
  onMove,
}) => {
  const colorBadge = () => {
    if (!showColorTag) return null;
    switch (page.colorTag) {
      case 'color':
        return (
          <span
            title={
              page.colorPercentage !== undefined
                ? `${page.colorPercentage}% colorful area`
                : undefined
            }
            className="flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur-sm"
          >
            <Palette className="h-2.5 w-2.5" aria-hidden="true" />
            Color
          </span>
        );
      case 'bw':
        return (
          <span
            title={
              page.colorPercentage !== undefined
                ? `${page.colorPercentage}% colorful area`
                : undefined
            }
            className="flex items-center gap-1 rounded-full border border-zinc-500/40 bg-zinc-800/80 px-2 py-0.5 text-[10px] font-semibold text-zinc-200 backdrop-blur-sm"
          >
            <Contrast className="h-2.5 w-2.5" aria-hidden="true" />
            B&amp;W
          </span>
        );
      case 'scanning':
        return (
          <span className="flex items-center gap-1 rounded-full border border-white/25 bg-zinc-900/85 px-2 py-0.5 text-[10px] font-semibold text-zinc-200 backdrop-blur-sm animate-pulse">
            <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden="true" />
            Scanning
          </span>
        );
      default:
        return (
          <span className="rounded-full border border-white/10 bg-zinc-950/75 px-2 py-0.5 text-[10px] font-medium text-zinc-400 backdrop-blur-sm">
            Ready
          </span>
        );
    }
  };

  return (
    <div
      className={cn(
        'group relative aspect-[3/4] cursor-pointer rounded-xl overflow-hidden',
        'border bg-zinc-950 transition-all duration-150',
        'hover:-translate-y-0.5 hover:border-white/30 hover:shadow-lg hover:shadow-black/60',
        isSelected
          ? 'border-white ring-2 ring-white ring-offset-2 ring-offset-[#050505]'
          : 'border-white/[0.08]'
      )}
      onClick={() => onSelect(page.pageNum)}
    >
      {/* Thumbnail preview area */}
      <div className="absolute inset-1.5 overflow-hidden rounded-md bg-white shadow-inner flex items-center justify-center">
        {page.rendered && page.thumbnailUri ? (
          <img
            src={page.thumbnailUri}
            alt={`Page ${page.pageNum}`}
            draggable={false}
            className="h-full w-full object-contain select-none transition-transform duration-200"
            style={{ transform: `rotate(${page.angle}deg)` }}
          />
        ) : (
          <div className="h-full w-full animate-pulse bg-zinc-200" />
        )}
      </div>

      {/* Selection checkbox — top left corner */}
      <button
        type="button"
        aria-label={`${isSelected ? 'Deselect' : 'Select'} page ${page.pageNum}`}
        aria-pressed={isSelected}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(page.pageNum);
        }}
        className={cn(
          'absolute left-2.5 top-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-md border-2 transition-all duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70',
          isSelected
            ? 'border-zinc-950 bg-zinc-950 text-white scale-105 shadow-md'
            : 'border-zinc-500/80 bg-zinc-950/65 text-transparent hover:border-white hover:bg-zinc-900/90'
        )}
      >
        <Check
          className={cn(
            'h-3.5 w-3.5 transition-transform duration-150',
            isSelected ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
          )}
          strokeWidth={3}
          aria-hidden="true"
        />
      </button>

      {/* Color/B&W tag — top right */}
      <div className="absolute right-2.5 top-2.5 z-20">{colorBadge()}</div>

      {/* Page number badge — bottom left */}
      <div className="absolute bottom-2.5 left-2.5 z-20">
        <span className="rounded-md bg-black/75 px-2 py-0.5 text-xs font-medium tabular-nums text-white backdrop-blur-sm">
          Pg {page.pageNum}
        </span>
      </div>

      {/* Quick action buttons — bottom right */}
      <div
        className="absolute bottom-2.5 right-2.5 z-20 flex gap-1 opacity-90 transition-opacity duration-150 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
        onClick={(e) => e.stopPropagation()}
      >
        {allowReorder && onMove && (
          <>
            <button
              type="button"
              disabled={isFirst}
              aria-label={`Move page ${page.pageNum} earlier`}
              onClick={(e) => {
                e.stopPropagation();
                onMove(page.pageNum, -1);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-black/75 text-white/85 backdrop-blur-sm transition-colors hover:bg-white hover:text-black disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isLast}
              aria-label={`Move page ${page.pageNum} later`}
              onClick={(e) => {
                e.stopPropagation();
                onMove(page.pageNum, 1);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-black/75 text-white/85 backdrop-blur-sm transition-colors hover:bg-white hover:text-black disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        )}
        <button
          type="button"
          aria-label={`Rotate page ${page.pageNum}`}
          onClick={(e) => {
            e.stopPropagation();
            onRotate(page.pageNum);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-md bg-black/75 text-white/85 backdrop-blur-sm transition-colors hover:bg-white hover:text-black"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Delete page ${page.pageNum}`}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(page.pageNum);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-md bg-black/75 text-white/85 backdrop-blur-sm transition-colors hover:bg-rose-500 hover:text-white"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Fullscreen preview of page ${page.pageNum}`}
          onClick={(e) => {
            e.stopPropagation();
            onPreview(page.pageNum);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-md bg-black/75 text-white/85 backdrop-blur-sm transition-colors hover:bg-white hover:text-black"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
