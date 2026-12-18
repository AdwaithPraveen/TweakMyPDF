import React, { useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  CheckSquare,
  Hash,
  LayoutGrid,
  Loader2,
  Rows3,
  SlidersHorizontal,
  Sparkles,
  Square,
} from 'lucide-react';
import { cn, parsePageRange } from '../lib/utils';
import type { ColorSensitivity, GridSize, PageData } from '../types';

interface ControlBarProps {
  mode: 'split' | 'organize';
  pages: PageData[];
  selectedPages: Set<number>;
  totalPages: number;
  gridSize: GridSize;
  isScanning: boolean;
  scanProgress: number;
  sensitivity: ColorSensitivity;
  onSensitivityChange: (sensitivity: ColorSensitivity) => void;
  onSelectAll: () => void;
  onSelectNone: () => void;
  onSelectOdd: () => void;
  onSelectEven: () => void;
  onRangeApply: (rangeStr: string) => void;
  onAutoDetect: () => void;
  onGridSizeChange: (size: GridSize) => void;
}

const SENSITIVITY_OPTIONS: { value: ColorSensitivity; label: string; hint: string }[] = [
  { value: 'strict', label: 'Strict', hint: 'Ignores small badges, links & headers (>=4.5% color)' },
  { value: 'balanced', label: 'Balanced', hint: 'Recommended for notes & textbooks (>=2.2% color)' },
  { value: 'sensitive', label: 'Sensitive', hint: 'Catches small diagrams & highlights (>=0.8% color)' },
];

export const ControlBar: React.FC<ControlBarProps> = ({
  mode,
  pages,
  selectedPages,
  totalPages,
  gridSize,
  isScanning,
  scanProgress,
  sensitivity,
  onSensitivityChange,
  onSelectAll,
  onSelectNone,
  onSelectOdd,
  onSelectEven,
  onRangeApply,
  onAutoDetect,
  onGridSizeChange,
}) => {
  const [rangeInput, setRangeInput] = useState('');
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const applyRange = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setRangeError(null);
      return;
    }
    const parsed = parsePageRange(trimmed, totalPages);
    if (parsed.length === 0) {
      setRangeError(`Enter pages 1–${totalPages}`);
      return;
    }
    setRangeError(null);
    onRangeApply(trimmed);
  };

  const handleRangeChange = (val: string) => {
    setRangeInput(val);
    if (!val.trim()) {
      setRangeError(null);
      return;
    }
    const parsed = parsePageRange(val, totalPages);
    if (parsed.length > 0) {
      setRangeError(null);
      onRangeApply(val);
    }
  };

  useEffect(() => {
    if (!rangeInput.trim()) setRangeError(null);
  }, [rangeInput]);

  const colorCount = pages.filter((p) => p.colorTag === 'color').length;
  const bwCount = pages.filter((p) => p.colorTag === 'bw').length;

  const quickBtns = [
    { label: 'All', icon: <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />, onClick: onSelectAll, id: 'ctrl-select-all' },
    { label: 'None', icon: <Square className="h-3.5 w-3.5" aria-hidden="true" />, onClick: onSelectNone, id: 'ctrl-select-none' },
    { label: 'Odd', icon: <AlignLeft className="h-3.5 w-3.5" aria-hidden="true" />, onClick: onSelectOdd, id: 'ctrl-select-odd' },
    { label: 'Even', icon: <AlignLeft className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />, onClick: onSelectEven, id: 'ctrl-select-even' },
  ];

  const gridSizes: { size: GridSize; icon: React.ReactNode; label: string; id: string }[] = [
    { size: 'sm', icon: <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />, label: 'Small grid', id: 'grid-sm' },
    { size: 'md', icon: <LayoutGrid className="h-4 w-4" aria-hidden="true" />, label: 'Medium grid', id: 'grid-md' },
    { size: 'lg', icon: <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />, label: 'Large grid', id: 'grid-lg' },
  ];

  return (
    <div className="sticky top-0 z-30">
      <div className="border-b border-white/[0.08] bg-zinc-950/85 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          {/* Range input */}
          <div className="relative flex items-center">
            <Hash className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
            <input
              ref={inputRef}
              id="page-range-input"
              type="text"
              value={rangeInput}
              onChange={(e) => handleRangeChange(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setFocused(false);
                applyRange(rangeInput);
              }}
              onKeyDown={(e) => e.key === 'Enter' && applyRange(rangeInput)}
              placeholder="e.g. 1-4, 8, odd"
              aria-label="Page range input"
              className={cn(
                'h-8 rounded-lg border bg-zinc-900 pl-8 pr-3 text-sm text-zinc-100 outline-none',
                'transition-all duration-200 placeholder:text-zinc-600',
                focused ? 'w-52' : 'w-40',
                rangeError
                  ? 'border-rose-500'
                  : 'border-white/10 focus:border-white/40'
              )}
            />
            {rangeError && (
              <span className="absolute left-0 top-full z-30 mt-1 whitespace-nowrap rounded-md bg-rose-950 border border-rose-500/40 px-2 py-1 text-xs text-rose-300 shadow-md">
                {rangeError}
              </span>
            )}
          </div>

          {/* Quick select pills */}
          <div
            className="inline-flex items-center gap-0.5 rounded-full border border-white/[0.06] bg-zinc-900 p-1"
            role="group"
            aria-label="Quick selection options"
          >
            {quickBtns.map((btn) => (
              <button
                key={btn.id}
                id={btn.id}
                type="button"
                onClick={btn.onClick}
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
              >
                {btn.icon}
                {btn.label}
              </button>
            ))}
          </div>

          {/* Color detection controls */}
          {mode === 'split' && (
            <>
              <div className="hidden h-6 w-px bg-white/10 sm:block" aria-hidden="true" />

              <button
                id="ctrl-auto-detect"
                type="button"
                onClick={onAutoDetect}
                disabled={isScanning}
                aria-label="Auto-detect color pages"
                className={cn(
                  'flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-150',
                  isScanning
                    ? 'cursor-not-allowed border border-white/15 bg-zinc-800 text-zinc-400'
                    : 'bg-white text-zinc-950 hover:bg-zinc-200'
                )}
              >
                {isScanning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isScanning ? 'Scanning…' : 'Auto-Detect Color'}
              </button>

              <div
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-zinc-900 px-2 py-1"
                title="Adjust color threshold so tiny links or headers stay B&W"
              >
                <SlidersHorizontal className="h-3 w-3 text-zinc-500 mr-0.5" aria-hidden="true" />
                {SENSITIVITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isScanning}
                    title={opt.hint}
                    onClick={() => onSensitivityChange(opt.value)}
                    className={cn(
                      'rounded px-2 py-0.5 text-[11px] font-medium transition-colors',
                      sensitivity === opt.value
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Selection count + grid density */}
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-sm text-zinc-400 lg:block">
              <span className="font-semibold tabular-nums text-white">
                {selectedPages.size}
              </span>
              {' of '}
              <span className="tabular-nums">{totalPages}</span>
              {' selected'}
              {mode === 'split' && colorCount + bwCount > 0 && (
                <span className="ml-2 text-xs text-zinc-500">
                  · {colorCount} color · {bwCount} B&amp;W
                </span>
              )}
            </div>

            <div
              className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.06] bg-zinc-900 p-1"
              role="group"
              aria-label="Grid size"
            >
              {gridSizes.map(({ size, icon, label, id }) => (
                <button
                  key={id}
                  id={id}
                  type="button"
                  aria-label={label}
                  aria-pressed={gridSize === size}
                  onClick={() => onGridSizeChange(size)}
                  className={cn(
                    'flex items-center justify-center rounded-md p-1.5 transition-colors duration-100',
                    gridSize === size
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-500 hover:text-zinc-200'
                  )}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {isScanning && (
        <div className="h-0.5 w-full bg-zinc-800" aria-hidden="true">
          <div
            className="h-full bg-white transition-all duration-300"
            style={{ width: `${Math.round(scanProgress * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
};
