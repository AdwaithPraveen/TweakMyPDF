/**
 * Color sensitivity modes for printout classification:
 * - 'strict':   Requires substantial colorful area (>= 4.5%) — ignores headers, logos, links, highlights.
 * - 'balanced': Default — requires meaningful color (>= 2.2%) with high chromaticity, ignoring small links/watermarks/anti-aliasing.
 * - 'sensitive': Catches smaller color charts/diagrams (>= 0.8%) while still ignoring dark-text anti-aliasing and off-white paper.
 */
export type ColorSensitivity = 'strict' | 'balanced' | 'sensitive';

export interface ColorAnalysisResult {
  isColor: boolean;
  /** Percentage of page area containing significant color (0..100) */
  colorPercentage: number;
}

const SENSITIVITY_CONFIG: Record<
  ColorSensitivity,
  { minChroma: number; minSaturation: number; minAreaRatio: number }
> = {
  strict: { minChroma: 42, minSaturation: 0.34, minAreaRatio: 0.045 },
  balanced: { minChroma: 34, minSaturation: 0.30, minAreaRatio: 0.022 },
  sensitive: { minChroma: 28, minSaturation: 0.26, minAreaRatio: 0.008 },
};

/**
 * Converts RGB values [0, 255] to HSV (s in [0,1], v in [0,1]).
 */
function rgbToSv(r: number, g: number, b: number): { s: number; v: number; chroma: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  const s = max === 0 ? 0 : chroma / max;
  const v = max / 255;
  return { s, v, chroma };
}

/**
 * Analyzes a canvas to classify whether a page requires a Color printout vs B&W printout.
 * Uses a 2-pass spatial noise filter (3x3 block / stride sampling) + chroma + HSV thresholds
 * so tiny hyperlinks, JPEG compression artifacts, subpixel text anti-aliasing,
 * or cream/tinted scanned paper do NOT falsely trigger Color classification.
 */
export function analyzeCanvasColor(
  canvas: HTMLCanvasElement,
  sensitivity: ColorSensitivity = 'balanced'
): ColorAnalysisResult {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Could not get 2d context for color detection');
  }

  const width = canvas.width;
  const height = canvas.height;
  if (width === 0 || height === 0) {
    return { isColor: false, colorPercentage: 0 };
  }

  const { data } = context.getImageData(0, 0, width, height);
  const { minChroma, minSaturation, minAreaRatio } = SENSITIVITY_CONFIG[sensitivity];

  // Filter out near-black text anti-aliasing and near-white background tint
  const VALUE_MIN_THRESHOLD = 0.20;
  const VALUE_MAX_THRESHOLD = 0.96;

  // Build a compact bitmask of candidate color pixels so we can reject isolated 1px anti-aliasing fringes
  const totalPixels = width * height;
  const isCandidate = new Uint8Array(totalPixels);

  for (let idx = 0, p = 0; idx < data.length; idx += 4, p++) {
    const a = data[idx + 3];
    if (a < 128) continue;

    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];

    const { s, v, chroma } = rgbToSv(r, g, b);

    // Must have strong absolute RGB channel separation (chroma), sufficient saturation, and mid-range brightness
    if (
      chroma >= minChroma &&
      s >= minSaturation &&
      v >= VALUE_MIN_THRESHOLD &&
      v <= VALUE_MAX_THRESHOLD
    ) {
      isCandidate[p] = 1;
    }
  }

  // Spatial cluster check: count only pixels that have at least 2 colored neighbors in a 3x3 window
  // This eliminates single-pixel subpixel anti-aliasing fringes around black text & scan speckles.
  let clusteredColorPixels = 0;
  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = rowOffset + x;
      if (!isCandidate[p]) continue;

      const neighbors =
        isCandidate[p - width - 1] +
        isCandidate[p - width] +
        isCandidate[p - width + 1] +
        isCandidate[p - 1] +
        isCandidate[p + 1] +
        isCandidate[p + width - 1] +
        isCandidate[p + width] +
        isCandidate[p + width + 1];

      if (neighbors >= 2) {
        clusteredColorPixels++;
      }
    }
  }

  const colorAreaRatio = clusteredColorPixels / totalPixels;
  return {
    isColor: colorAreaRatio >= minAreaRatio,
    colorPercentage: Math.round(colorAreaRatio * 1000) / 10,
  };
}

/**
 * Backward-compatible boolean helper.
 */
export function detectCanvasColor(
  canvas: HTMLCanvasElement,
  sensitivity: ColorSensitivity = 'balanced'
): boolean {
  return analyzeCanvasColor(canvas, sensitivity).isColor;
}
