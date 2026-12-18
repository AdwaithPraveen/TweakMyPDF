import React from 'react';
import { SearchX } from 'lucide-react';
import { cn } from '../lib/utils';
import { PageCard } from './PageCard';
import type { GridSize, PageData } from '../types';

interface ThumbnailGridProps {
  pages: PageData[];
  selectedPages: Set<number>;
  gridSize: GridSize;
  showColorTags?: boolean;
  allowReorder?: boolean;
  onSelect: (pageNum: number) => void;
  onRotate: (pageNum: number) => void;
  onDelete: (pageNum: number) => void;
  onPreview: (pageNum: number) => void;
  onMove?: (pageNum: number, direction: -1 | 1) => void;
}

const GRID_COLS: Record<GridSize, string> = {
  sm: 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8',
  md: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6',
  lg: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
};

export const ThumbnailGrid: React.FC<ThumbnailGridProps> = ({
  pages,
  selectedPages,
  gridSize,
  showColorTags = true,
  allowReorder = false,
  onSelect,
  onRotate,
  onDelete,
  onPreview,
  onMove,
}) => {
  if (pages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-24 text-center">
        <SearchX className="h-12 w-12 text-slate-600" aria-hidden="true" />
        <p className="text-sm text-slate-500">No pages remaining</p>
      </div>
    );
  }

  return (
    <div
      className={cn('grid gap-4 p-6 pb-36', GRID_COLS[gridSize])}
      role="list"
      aria-label="PDF pages"
    >
      {pages.map((page, index) => (
        <div key={`${page.originalPageNum}-${page.pageNum}`} role="listitem">
          <PageCard
            page={page}
            isSelected={selectedPages.has(page.pageNum)}
            showColorTag={showColorTags}
            allowReorder={allowReorder}
            isFirst={index === 0}
            isLast={index === pages.length - 1}
            onSelect={onSelect}
            onRotate={onRotate}
            onDelete={onDelete}
            onPreview={onPreview}
            onMove={onMove}
          />
        </div>
      ))}
    </div>
  );
};
