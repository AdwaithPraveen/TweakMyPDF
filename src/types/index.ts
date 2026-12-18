import type { ColorSensitivity } from '../lib/color-detector';

// ─── Navigation / Workspace Modes ────────────────────────────────────────────

export type AppTool =
  | 'home'
  | 'converter'
  | 'split'
  | 'organize'
  | 'merge'
  | 'compress'
  | 'images'
  | 'page-numbers';

// ─── Page Data ───────────────────────────────────────────────────────────────

export type PageColorTag = 'color' | 'bw' | 'scanning' | 'error' | 'unscanned';

export interface PageData {
  /** 1-indexed original page number inside the loaded pdfBytes buffer */
  originalPageNum: number;
  /** 1-indexed current display position (updates on reorder/delete) */
  pageNum: number;
  /** data-URL of the rendered thumbnail (empty string while loading) */
  thumbnailUri: string;
  /** Color classification result */
  colorTag: PageColorTag;
  /** Detected colorful pixel percentage (0..100) */
  colorPercentage?: number;
  /** Whether this page is in the current selection */
  selected: boolean;
  /** Cumulative rotation added by the user, in degrees (multiples of 90) */
  angle: number;
  /** Whether the thumbnail canvas has been rendered yet */
  rendered: boolean;
}

// ─── App State ────────────────────────────────────────────────────────────────

export type GridSize = 'sm' | 'md' | 'lg';

export type AppPhase =
  | 'idle'        // No file loaded — show dropzone
  | 'loading'     // File picked, parsing PDF / rendering pages
  | 'ready';      // Grid visible, all interactions enabled

export interface LoadingProgress {
  stage: 'reading' | 'rendering' | 'analyzing';
  current: number;
  total: number;
}

// ─── Modal State ──────────────────────────────────────────────────────────────

export type ModalMode = 'split' | 'delete' | 'save';

export interface FilenameModalState {
  open: boolean;
  mode: ModalMode;
  selectedCount: number;
  remainingCount: number;
  defaultName1: string;
  defaultName2: string;
}

// ─── Print Savings (INR ₹) ────────────────────────────────────────────────────

export interface PrintRates {
  colorRate: number;   // cost per color page in ₹ (default ₹5)
  bwRate: number;      // cost per B&W page in ₹ (default ₹1)
}

export type { ColorSensitivity };
