import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Combines tailwind classes.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Parses a page range string into a sorted array of unique page numbers.
 * @param rangeStr The range string (e.g., "1-4, 8, 11-15", "odd", "even")
 * @param totalPages The total number of pages in the document.
 * @returns Sorted array of unique page numbers (1-indexed).
 */
export function parsePageRange(rangeStr: string, totalPages: number): number[] {
  const normalized = rangeStr.trim().toLowerCase();
  if (!normalized) return [];

  const pageNumbers = new Set<number>();

  if (normalized === 'odd') {
    for (let i = 1; i <= totalPages; i += 2) {
      pageNumbers.add(i);
    }
    return Array.from(pageNumbers).sort((a, b) => a - b);
  }

  if (normalized === 'even') {
    for (let i = 2; i <= totalPages; i += 2) {
      pageNumbers.add(i);
    }
    return Array.from(pageNumbers).sort((a, b) => a - b);
  }

  const parts = normalized.split(',').map((p) => p.trim());

  for (const part of parts) {
    if (!part) continue;

    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);

      if (!isNaN(start) && !isNaN(end) && start <= end) {
        for (let i = Math.max(1, start); i <= Math.min(end, totalPages); i++) {
          pageNumbers.add(i);
        }
      }
    } else {
      const num = parseInt(part, 10);
      if (!isNaN(num) && num >= 1 && num <= totalPages) {
        pageNumbers.add(num);
      }
    }
  }

  return Array.from(pageNumbers).sort((a, b) => a - b);
}

/**
 * Generates custom filenames based on the original filename and suffix.
 */
export function generateFilename(originalFilename: string, suffix: string, ext = 'pdf'): string {
  const baseName = originalFilename.replace(/\.[^.]+$/i, '');
  return `${baseName}_${suffix}.${ext}`;
}

/**
 * Triggers a browser download from a Uint8Array or Blob cleanly.
 */
export function triggerFileDownload(
  data: Uint8Array | Blob,
  filename: string,
  mimeType = 'application/pdf'
): void {
  const blob =
    data instanceof Blob
      ? data
      : new Blob([new Uint8Array(data)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Human-readable byte size formatting.
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
