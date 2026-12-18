import React, { useState } from 'react';
import { Download, PiggyBank, Scissors, Sliders, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';
import type { PageData, PrintRates } from '../types';

interface ActionDrawerProps {
  mode: 'split' | 'organize';
  pages: PageData[];
  selectedPages: Set<number>;
  printRates: PrintRates;
  onRatesChange: (rates: PrintRates) => void;
  onDeleteSelected: () => void;
  onSplitPDF: () => void;
  onSaveOrganizedPDF?: () => void;
}

export const ActionDrawer: React.FC<ActionDrawerProps> = ({
  mode,
  pages,
  selectedPages,
  printRates,
  onRatesChange,
  onDeleteSelected,
  onSplitPDF,
  onSaveOrganizedPDF,
}) => {
  const [ratesOpen, setRatesOpen] = useState(false);

  const totalPages = pages.length;
  const selectedCount = selectedPages.size;
  const remainingCount = totalPages - selectedCount;

  const scannedColorCount = pages.filter((p) => p.colorTag === 'color').length;
  const scannedBwCount = pages.filter((p) => p.colorTag === 'bw').length;
  const hasScanned = scannedColorCount + scannedBwCount > 0;

  const effectiveColorCount = selectedCount > 0 ? selectedCount : scannedColorCount;
  const effectiveBwCount = selectedCount > 0 ? remainingCount : scannedBwCount;

  const allColorCost = totalPages * printRates.colorRate;
  const splitCost =
    effectiveColorCount * printRates.colorRate +
    effectiveBwCount * printRates.bwRate;
  const savings = totalPages > 0 ? Math.max(0, allColorCost - splitCost) : 0;

  const hasPages = totalPages > 0;
  const hasSelection = selectedCount > 0;

  if (!hasPages) return null;

  const rotatedCount = pages.filter((p) => p.angle % 360 !== 0).length;

  return (
    <div
      id="action-drawer"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-zinc-950/90 backdrop-blur-xl shadow-[0_-8px_32px_rgba(0,0,0,0.7)]"
    >
      {/* Print Rate Settings Popover (₹) */}
      {mode === 'split' && ratesOpen && (
        <div className="absolute bottom-full left-6 mb-2 w-72 rounded-xl border border-white/15 bg-zinc-950 p-4 shadow-2xl shadow-black/80">
          <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-zinc-400">
            Print shop rates (₹)
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="rate-color" className="text-sm text-zinc-300">
                Color page (₹)
              </label>
              <input
                id="rate-color"
                type="number"
                min="0"
                step="0.5"
                value={printRates.colorRate}
                onChange={(e) =>
                  onRatesChange({
                    ...printRates,
                    colorRate: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-24 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-right text-sm text-zinc-100 outline-none focus:border-white/40 tabular-nums"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="rate-bw" className="text-sm text-zinc-300">
                B&amp;W page (₹)
              </label>
              <input
                id="rate-bw"
                type="number"
                min="0"
                step="0.5"
                value={printRates.bwRate}
                onChange={(e) =>
                  onRatesChange({
                    ...printRates,
                    bwRate: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-24 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-right text-sm text-zinc-100 outline-none focus:border-white/40 tabular-nums"
              />
            </div>
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Default: ₹1/page B&amp;W vs ₹5/page Color.
          </p>
        </div>
      )}

      {mode === 'split' ? (
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6">
          {/* Savings */}
          <button
            type="button"
            aria-label="Edit print rates in Rupees"
            onClick={() => setRatesOpen((o) => !o)}
            className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/[0.04] transition-colors text-left"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-900">
              <PiggyBank className="h-5 w-5 text-emerald-400" aria-hidden="true" />
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                <span>Estimated savings</span>
                <Sliders className="h-3 w-3 text-zinc-500" aria-hidden="true" />
              </p>
              <div className="flex items-baseline gap-2">
                <p className="text-xl font-bold tabular-nums text-emerald-400">
                  ₹{savings.toFixed(2)} saved
                </p>
                <span className="hidden text-xs tabular-nums text-zinc-500 sm:inline">
                  (Split ₹{splitCost.toFixed(0)} vs All-Color ₹{allColorCost.toFixed(0)})
                </span>
              </div>
            </div>
          </button>

          {/* Breakdown */}
          <div className="hidden flex-1 justify-center text-sm text-zinc-400 lg:flex">
            <span>
              <span className="tabular-nums text-zinc-100 font-medium">
                {effectiveColorCount}
              </span>{' '}
              Color (₹{printRates.colorRate})
              {' · '}
              <span className="tabular-nums text-zinc-200 font-medium">
                {effectiveBwCount}
              </span>{' '}
              B&amp;W (₹{printRates.bwRate})
              {hasScanned && (
                <span className="text-zinc-500"> · {totalPages} total</span>
              )}
            </span>
          </div>

          {/* Actions */}
          <div className="flex w-full items-center gap-3 sm:w-auto sm:ml-auto">
            <button
              id="btn-delete-selected"
              type="button"
              disabled={!hasSelection}
              aria-label="Delete selected pages"
              onClick={onDeleteSelected}
              className={cn(
                'flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg border border-rose-500/30 px-4 py-2.5 text-sm font-medium text-rose-400 transition-all duration-150',
                hasSelection
                  ? 'bg-rose-500/10 hover:bg-rose-500/20 active:scale-[0.98]'
                  : 'cursor-not-allowed opacity-40'
              )}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete ({selectedCount})
            </button>

            <button
              id="btn-split-pdf"
              type="button"
              disabled={!hasSelection || selectedCount === totalPages}
              title={
                !hasSelection
                  ? 'Select color pages (or click Auto-Detect Color) to split'
                  : selectedCount === totalPages
                  ? 'All pages are selected — unselect B&W pages to split into 2 PDFs'
                  : 'Split selected Color pages and remaining B&W pages into 2 PDFs'
              }
              onClick={onSplitPDF}
              className={cn(
                'flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-all duration-150',
                hasSelection && selectedCount < totalPages
                  ? 'bg-white text-zinc-950 hover:bg-zinc-200 active:scale-[0.98]'
                  : 'cursor-not-allowed bg-zinc-800 text-zinc-500 opacity-50'
              )}
            >
              <Scissors className="h-4 w-4" aria-hidden="true" />
              Split into 2 PDFs
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="text-sm text-zinc-300">
            <span className="font-semibold tabular-nums text-white">{totalPages}</span> pages
            {selectedCount > 0 && (
              <span className="ml-2 text-zinc-400">
                · <span className="tabular-nums text-zinc-100">{selectedCount}</span> selected
              </span>
            )}
            {rotatedCount > 0 && (
              <span className="ml-2 text-xs text-zinc-400">
                · {rotatedCount} rotated
              </span>
            )}
          </div>

          <div className="flex w-full items-center gap-3 sm:w-auto">
            <button
              id="btn-delete-selected"
              type="button"
              disabled={!hasSelection}
              onClick={onDeleteSelected}
              className={cn(
                'flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg border border-rose-500/30 px-4 py-2.5 text-sm font-medium text-rose-400 transition-all duration-150',
                hasSelection
                  ? 'bg-rose-500/10 hover:bg-rose-500/20 active:scale-[0.98]'
                  : 'cursor-not-allowed opacity-40'
              )}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete Selected ({selectedCount})
            </button>

            <button
              id="btn-save-organized"
              type="button"
              onClick={onSaveOrganizedPDF}
              className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-all duration-150 hover:bg-zinc-200 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Save Modified PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
