# DESIGN_SYSTEM.md
### PDF Splitter & Page Manager — Design System & Component Layout Guide

**Stack:** React + Vite + Tailwind CSS + Lucide Icons + pdf-lib + pdfjs-dist
**Processing:** 100% client-side, no network calls, no telemetry, no file leaves the browser.

---

## 1. Design Philosophy

A dark, focused "editing suite" feel — closer to a local desktop utility than a marketing-site web app. The obsidian backdrop makes rendered PDF pages (mostly white/light paper) the visual focus, while violet/indigo glow accents draw the eye to actionable elements (selection state, primary buttons, active tools). Glassmorphism is used sparingly and functionally — only on surfaces that float above content (toolbars, drawers, modals) — never as decoration on static content blocks.

**Principles:**
- **Content-first contrast.** Page thumbnails are the product. Chrome recedes; thumbnails pop.
- **Confidence through color coding.** Color vs. B&W tagging must be understandable at a glance, colorblind-safe (icon + label + color, never color alone).
- **Cost visibility as motivation.** The savings calculator is a persistent, glanceable element — not buried in a summary screen.
- **Zero ambiguity on destructive actions.** Delete operations always confirm; split operations always preview output.

---

## 2. Color System

### 2.1 Base Palette (Tailwind config tokens)

| Token | Tailwind Class | Hex | Usage |
|---|---|---|---|
| `bg-canvas` | `bg-slate-950` | `#020617` | App background (obsidian base) |
| `bg-surface` | `bg-slate-900` | `#0f172a` | Cards, panels, dropzone |
| `bg-surface-raised` | `bg-slate-800` | `#1e293b` | Hover states, nested panels |
| `bg-glass` | `bg-slate-900/60` + `backdrop-blur-xl` | rgba | Floating toolbar/drawer/modal surfaces |
| `border-subtle` | `border-slate-800` | `#1e293b` | Default borders |
| `border-strong` | `border-slate-700` | `#334155` | Emphasized dividers |
| `text-primary` | `text-slate-50` | `#f8fafc` | Headings, primary text |
| `text-secondary` | `text-slate-400` | `#94a3b8` | Body/meta text |
| `text-muted` | `text-slate-600` | `#475569` | Disabled/placeholder |

### 2.2 Accent — Violet/Indigo Glow

| Token | Tailwind Class | Hex | Usage |
|---|---|---|---|
| `accent-primary` | `indigo-500` | `#6366f1` | Primary buttons, active states, focus rings |
| `accent-primary-hover` | `indigo-400` | `#818cf8` | Hover on primary elements |
| `accent-secondary` | `violet-500` | `#8b5cf6` | Secondary highlights, gradients |
| `accent-glow` | custom shadow | `rgba(99,102,241,0.45)` | `box-shadow` glow on active/hovered primary elements |

**Glow utility (Tailwind arbitrary value):**
```
shadow-[0_0_24px_-4px_rgba(99,102,241,0.55)]
```
Applied to: primary CTA buttons on hover/focus, the active drag-and-drop dropzone border, selected page card rings, and the sticky toolbar's active filter pill.

**Gradient accent (for hero/empty states, progress bars, primary button fill):**
```
bg-gradient-to-r from-indigo-500 to-violet-500
```

### 2.3 Semantic / Page-Tag Colors

Page tags need to be distinguishable **without relying on color alone** — always pair color with an icon and text label.

| Tag | Color Token | Class | Icon (Lucide) | Badge Style |
|---|---|---|---|---|
| **Color page** | Amber/Orange | `bg-amber-500/15 text-amber-400 border-amber-500/30` | `Palette` | Pill badge, top-left of card |
| **B&W page** | Slate/Zinc | `bg-zinc-500/15 text-zinc-300 border-zinc-500/30` | `Circle` (filled, half-tone icon) or `Contrast` | Pill badge, top-left of card |
| **Selected** | Indigo | `ring-2 ring-indigo-500 bg-indigo-500/10` | `CheckCircle2` | Card-level ring + checkbox fill |
| **Scanning/analyzing** | Violet, pulsing | `bg-violet-500/15 text-violet-300 animate-pulse` | `Loader2` (spin) | Overlay badge |
| **Error/corrupt page** | Rose | `bg-rose-500/15 text-rose-400 border-rose-500/30` | `AlertTriangle` | Pill badge |

### 2.4 Status Colors

| Status | Class | Usage |
|---|---|---|
| Success | `text-emerald-400` / `bg-emerald-500/15` | Split complete, savings gained |
| Warning | `text-amber-400` / `bg-amber-500/15` | Large file, slow scan warning |
| Danger | `text-rose-400` / `bg-rose-500/15` | Delete confirmation, destructive buttons |
| Info | `text-sky-400` / `bg-sky-500/15` | Tooltips, hints |

---

## 3. Typography

**Font stack:** `Inter` (UI text) via `font-sans`, with `tabular-nums` on all numeric page counts/costs for stable alignment.

```css
font-family: 'Inter', ui-sans-serif, system-ui, sans-serif;
```

| Role | Class | Size/Weight |
|---|---|---|
| App title | `text-xl font-semibold tracking-tight text-slate-50` | 20px / 600 |
| Section heading | `text-sm font-medium text-slate-300 uppercase tracking-wide` | 13px / 500 |
| Body | `text-sm text-slate-300` | 14px / 400 |
| Meta / caption | `text-xs text-slate-500` | 12px / 400 |
| Numeric / cost display | `text-2xl font-bold tabular-nums text-emerald-400` | 24px / 700 |
| Button label | `text-sm font-medium` | 14px / 500 |

---

## 4. Spacing, Radius, Elevation

| Token | Value | Usage |
|---|---|---|
| Radius (cards) | `rounded-xl` (12px) | Page thumbnail cards, panels |
| Radius (buttons/badges) | `rounded-lg` (8px) / `rounded-full` (badges) | Buttons, pills |
| Radius (floating bars) | `rounded-2xl` (16px) | Sticky toolbar, bottom drawer, modals |
| Grid gutter | `gap-4` (16px), `gap-3` on mobile | Thumbnail grid |
| Page padding | `px-6 py-4` desktop, `px-4 py-3` mobile | Global container |
| Elevation | `shadow-xl shadow-black/40` | Cards over canvas background |
| Elevation (glass) | `shadow-2xl shadow-black/60` + `backdrop-blur-xl` | Floating toolbar/drawer |

**Border convention:** every floating glass surface gets a 1px `border-white/10` in addition to blur+shadow — this is what sells the "glass edge" against the near-black backdrop.

---

## 5. Layout Architecture

```
┌─────────────────────────────────────────────────────────┐
│  App Header (logo, filename, "100% offline" badge)       │
├─────────────────────────────────────────────────────────┤
│  Sticky Selection Toolbar (glass, floats on scroll)       │
├─────────────────────────────────────────────────────────┤
│                                                             │
│   Responsive Thumbnail Grid (scrollable main region)      │
│   — or —                                                   │
│   Dropzone (pre-upload empty state)                        │
│                                                             │
├─────────────────────────────────────────────────────────┤
│  Bottom Action & Savings Drawer (glass, fixed to viewport) │
└─────────────────────────────────────────────────────────┘
```

- Header: `h-16`, `border-b border-slate-800/60`, transparent over canvas (not glass — it doesn't float over content).
- Toolbar: `sticky top-0 z-30`, becomes glass (`bg-slate-900/70 backdrop-blur-xl`) only once page has scrolled past header — use an `IntersectionObserver` or scroll-threshold state (`isStuck`) to toggle the glass class, avoiding blur-on-blur with header.
- Grid: `flex-1 overflow-y-auto`, padded bottom (`pb-32`) to clear the fixed drawer.
- Drawer: `fixed bottom-0 left-0 right-0 z-40`, glass, always visible once a file is loaded (collapses to a slim bar when 0 pages selected).

---

## 6. Component Specs

### 6.1 Drag-and-Drop Dropzone (Pre-Upload State)

**Container:**
```
w-full max-w-2xl mx-auto mt-24
border-2 border-dashed border-slate-700
rounded-2xl
bg-slate-900/40
p-16
flex flex-col items-center justify-center gap-4
transition-all duration-200
```

**States:**

| State | Visual Change |
|---|---|
| Idle | `border-slate-700`, icon `text-slate-500` |
| Hover (mouse over, not dragging) | `border-slate-600 bg-slate-900/60`, subtle scale `hover:scale-[1.01]` |
| Drag-active (file over dropzone) | `border-indigo-500 bg-indigo-500/5`, glow: `shadow-[0_0_40px_-8px_rgba(99,102,241,0.5)]`, icon animates to `text-indigo-400`, icon component swaps to `FileUp` with a gentle bounce (`animate-bounce`, subtle, 1x amplitude) |
| Invalid file (non-PDF dropped) | Border flashes `border-rose-500`, shake animation (`animate-[shake_0.3s]`), toast: "Only PDF files are supported" |
| Uploading/Parsing | Dropzone morphs into a progress card (see 6.1.1) |

**Icon:** Lucide `UploadCloud` (idle) at `w-12 h-12 text-slate-500`, inside a soft circular backdrop `bg-slate-800/60 rounded-full p-5`.

**Copy:**
- Primary: `text-base font-medium text-slate-200` — "Drop your PDF here, or click to browse"
- Secondary: `text-xs text-slate-500` — "Processed entirely in your browser — nothing is uploaded"
- A small `ShieldCheck` icon + "100% offline" pill sits directly beneath, `bg-emerald-500/10 text-emerald-400 text-xs px-3 py-1 rounded-full`.

#### 6.1.1 Upload → Parsing Progress (transitional state)

Once a file is dropped/selected, the dropzone card cross-fades (200ms) into:
```
- File icon (Lucide FileText) + filename, text-slate-200 text-sm font-medium
- File size, text-slate-500 text-xs
- Progress bar: h-1.5 rounded-full bg-slate-800 overflow-hidden
    → inner fill: bg-gradient-to-r from-indigo-500 to-violet-500, animated width
- Status label beneath, text-xs text-slate-400, cycles through:
    "Reading file…" → "Rendering pages…" → "Analyzing colors…"
```
On completion, the whole dropzone unmounts (or collapses to `h-0`) and the grid + toolbar + drawer mount with a `fade-in + translate-y-2→0` (150ms).

---

### 6.2 Sticky Selection Toolbar

**Container (glass, floating):**
```
sticky top-0 z-30
bg-slate-900/70 backdrop-blur-xl
border-b border-white/10
px-6 py-3
flex flex-wrap items-center gap-3
```

**Layout (left to right, wraps on mobile):**

1. **Range Input**
   - `bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 w-40 focus:w-56 transition-all`
   - Placeholder: `"e.g. 1-4, 8, 10-12"`
   - Icon prefix: Lucide `Hash` at `w-3.5 h-3.5 text-slate-500`
   - Focus state: `focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 focus:shadow-[0_0_12px_-2px_rgba(99,102,241,0.4)]`
   - Live-validates on blur or Enter; invalid ranges get `border-rose-500` + inline error tooltip ("Page 45 doesn't exist — max is 32")

2. **Quick Select Button Group** (segmented pill group)
   ```
   inline-flex items-center bg-slate-800/60 rounded-full p-1 gap-0.5
   ```
   Each button: `px-3 py-1.5 rounded-full text-xs font-medium transition-colors`
   - Default: `text-slate-400 hover:text-slate-200 hover:bg-slate-700/60`
   - Active/toggled: `bg-indigo-500 text-white shadow-[0_0_12px_-2px_rgba(99,102,241,0.6)]`

   Buttons:
   | Label | Icon | Behavior |
   |---|---|---|
   | All | `CheckSquare` | Selects every page |
   | None | `Square` | Clears selection |
   | Odd | `AlignLeft` (rotated 90°, or custom) | Selects odd-numbered pages |
   | Even | `AlignRight` | Selects even-numbered pages |
   | Auto-Detect Color | `Sparkles` | Triggers color scan (see 6.5), then auto-selects all color-tagged pages |

3. **Divider** — `w-px h-6 bg-slate-700 mx-1` (hidden on mobile, stacks instead)

4. **Selection Count** (right-aligned, pushed with `ml-auto`)
   - `text-sm text-slate-300` — `"12 of 32 pages selected"` with the number in `text-indigo-400 font-semibold tabular-nums`

5. **View Toggle** (far right, optional)
   - Grid density toggle: Lucide `LayoutGrid` / `Rows3` icon buttons, `text-slate-500 hover:text-slate-200`

**Mobile behavior:** Toolbar collapses to two rows — row 1: range input + selection count; row 2: horizontally scrollable quick-select pills (`overflow-x-auto no-scrollbar`).

---

### 6.3 Thumbnail Grid

**Grid container:**
```
grid gap-4 p-6
grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6
```

**Page Card:**
```
relative group
aspect-[3/4]
bg-slate-900 rounded-xl overflow-hidden
border border-slate-800
transition-all duration-150
hover:border-slate-600 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/50
cursor-pointer
```

**Selected state:**
```
ring-2 ring-indigo-500 ring-offset-2 ring-offset-slate-950
shadow-[0_0_20px_-4px_rgba(99,102,241,0.5)]
```

**Anatomy (stacked, top → bottom):**

| Element | Position | Spec |
|---|---|---|
| **Canvas render** | Fills card | `<canvas>` from pdfjs-dist, rendered onto `bg-white` (so a light PDF page reads correctly against dark UI). Wrap canvas in `bg-white rounded-md m-1.5 shadow-inner overflow-hidden` so white paper doesn't bleed edge-to-edge into the dark card border. |
| **Selection checkbox** | `absolute top-2 left-2 z-10` | Custom checkbox: `w-5 h-5 rounded-md border-2 border-white/70 bg-black/30 backdrop-blur-sm`, checked state fills `bg-indigo-500 border-indigo-500` with Lucide `Check` icon, `w-3.5 h-3.5 text-white`. Always visible (not hover-only) once a file is loaded, since selection is the primary interaction. |
| **Page number badge** | `absolute bottom-2 left-2 z-10` | `bg-black/60 backdrop-blur-sm text-white text-xs font-medium px-2 py-0.5 rounded-md tabular-nums` — e.g. `"Pg 7"` |
| **Color/B&W tag** | `absolute top-2 right-2 z-10` | Pill badge per §2.3 — `flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border backdrop-blur-sm`. Shows a skeleton pulse (`bg-slate-700 animate-pulse w-14 h-4 rounded-full`) until color analysis completes for that page. |
| **Quick actions bar** | `absolute bottom-2 right-2 z-10`, hidden until hover/focus | `flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity` — three icon buttons, each `w-7 h-7 rounded-md bg-black/60 backdrop-blur-sm hover:bg-indigo-500 flex items-center justify-center text-white/80 hover:text-white` |

**Quick action icons:**
| Action | Icon | Notes |
|---|---|---|
| Rotate | `RotateCw` | Rotates 90° per click, updates canvas render with a `transition-transform duration-200` spin |
| Delete | `Trash2` | Removes page from working set; card animates out (`scale-95 opacity-0`, 150ms) then grid reflows |
| Fullscreen preview | `Maximize2` | Opens lightbox modal (see 6.6) |

**On mobile:** quick actions are always visible at reduced opacity (`opacity-60`) since hover doesn't exist — tap targets remain `w-7 h-7` minimum, bumped to `w-8 h-8` for touch comfort.

**Card loading skeleton (before canvas renders):**
```
bg-slate-800 animate-pulse rounded-xl aspect-[3/4]
```
Rendered progressively as pdfjs-dist processes pages — grid should populate incrementally, not block on full-document render.

---

### 6.4 Bottom Action & Savings Drawer

**Container:**
```
fixed bottom-0 inset-x-0 z-40
bg-slate-900/80 backdrop-blur-xl
border-t border-white/10
shadow-[0_-8px_32px_rgba(0,0,0,0.5)]
px-6 py-4
```

**Layout — three zones (flex row on desktop, stacked on mobile):**

**Zone 1 — Savings Calculator (left)**
```
flex items-center gap-3
```
- Icon: Lucide `PiggyBank` or `TrendingDown`, `w-8 h-8 text-emerald-400` inside `bg-emerald-500/10 rounded-full p-1.5`
- Label stack:
  - `text-xs text-slate-500` — "Estimated savings"
  - `text-xl font-bold tabular-nums text-emerald-400` — "$2.14 saved"
- Micro-breakdown on hover (tooltip): "18 B&W pages @ $0.08 vs $0.15 color rate"
- This figure recalculates live as selection/tags change, with a brief `scale-105` pulse animation on value change.

**Zone 2 — Selection Summary (center, hidden on small mobile)**
```
text-sm text-slate-400 hidden md:block
```
"12 selected · 8 color · 24 B&W · 32 total"

**Zone 3 — Action Buttons (right)**
```
flex items-center gap-3
```

| Button | Style | Notes |
|---|---|---|
| **Delete Selected** | Secondary/danger: `bg-rose-500/10 text-rose-400 border border-rose-500/30 hover:bg-rose-500/20 px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2` with `Trash2` icon | Disabled (`opacity-40 cursor-not-allowed`) when 0 pages selected |
| **Split PDF** | Primary: `bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 hover:shadow-[0_0_24px_-4px_rgba(99,102,241,0.6)] hover:brightness-110 active:scale-[0.98] transition-all` with `Scissors` or `SplitSquareHorizontal` icon | Disabled if no pages tagged/selected for split; opens filename modal on click |

**Collapsed state (0 pages loaded or 0 selected):** Drawer shrinks to a slim `py-2` bar showing only a muted prompt: `"Select pages to see savings and actions"` in `text-xs text-slate-500`, centered, no buttons rendered.

**Drawer entrance/exit:** `translate-y-full → translate-y-0`, 250ms ease-out, triggered on file load; reverses if file is cleared.

---

### 6.5 Color-Scan Loading State

Triggered by "Auto-Detect Color" or automatically on upload (implementation choice — spec covers both):

**Toolbar indicator (while scanning):**
- The "Auto-Detect Color" button itself shows a spinner in place of `Sparkles`: `Loader2` with `animate-spin`, label changes to "Scanning…"
- A thin progress line appears directly under the toolbar: `h-0.5 w-full bg-slate-800`, inner fill `bg-gradient-to-r from-indigo-500 to-violet-500` animating left→right based on `pagesScanned / totalPages`.

**Per-card indicator:**
- Until a page's color analysis resolves, its tag badge (top-right) shows the skeleton pulse described in §6.3.
- Optionally, a subtle scanning sweep overlay can pass over each card as it's analyzed: a thin `bg-gradient-to-b from-transparent via-indigo-500/10 to-transparent` bar animating top→bottom over ~400ms, once per card, non-blocking.

**Completion:** Toast/snackbar (bottom-center, above drawer): `bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-slate-200 flex items-center gap-2` with `CheckCircle2 text-emerald-400` — "Color scan complete — 8 color pages detected."

---

### 6.6 Modals & Dialogs

**Shared modal shell:**
```
Overlay: fixed inset-0 bg-black/70 backdrop-blur-sm z-50
Panel: bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl shadow-black/60
       w-full max-w-md mx-auto (centered, or bottom-sheet on mobile)
       p-6
Entrance: scale-95 opacity-0 → scale-100 opacity-100, 180ms ease-out
Mobile: slides up from bottom (translate-y-full → 0) instead of scaling, rounded-t-2xl only
```

#### 6.6.1 Split / Filename Prompt Modal

Opens when "Split PDF" is clicked. Handles naming for the resulting file set(s).

**Structure:**
```
Header:
  - Icon badge: w-10 h-10 rounded-full bg-indigo-500/15 flex items-center justify-center
      → Lucide FileOutput, text-indigo-400
  - Title: text-lg font-semibold text-slate-50 — "Name your files"
  - Close button: top-right, X icon, text-slate-500 hover:text-slate-200

Body:
  - If splitting into 2 groups (Color / B&W):
      Two stacked filename inputs, each with a small colored dot matching the tag color:
        [🟠] Color pages filename   [input: bg-slate-800 border-slate-700 rounded-lg px-3 py-2 text-sm]
             default value: "{original-name}_color.pdf"
        [⚪] B&W pages filename
             default value: "{original-name}_bw.pdf"
  - If deleting only (single output):
      One filename input, default: "{original-name}_edited.pdf"
  - Helper text beneath each input: text-xs text-slate-500 — page count going into that file
      e.g. "8 pages"

Footer:
  - flex justify-end gap-3
  - Cancel button: ghost style, text-slate-400 hover:text-slate-200 px-4 py-2 text-sm
  - Confirm button: primary gradient style (same as Split PDF button), label "Download Files",
      Lucide Download icon, shows inline spinner + "Generating…" while pdf-lib processes
```

**Validation:** empty filename reverts to default on blur; illegal filesystem characters stripped live with a subtle inline note ("Invalid characters removed").

**Post-generation state:** Modal content swaps to a success view — `CheckCircle2` large icon in `text-emerald-400`, "Your files are ready", with individual download buttons per file (in case the browser's multi-download prompt is blocked), each showing filename + file size. A "Done" button closes the modal and resets/returns to the grid.

#### 6.6.2 Delete Confirmation Modal

Smaller, focused dialog:
```
Icon badge: bg-rose-500/15, AlertTriangle icon, text-rose-400
Title: "Delete 5 pages?"
Body: text-sm text-slate-400 — "This can't be undone once you close this file."
Footer: Cancel (ghost) + Confirm Delete (bg-rose-500 hover:bg-rose-600 text-white)
```

#### 6.6.3 Fullscreen Page Preview (Lightbox)

Triggered by the `Maximize2` quick action.
```
Overlay: fixed inset-0 bg-black/90 z-50 flex items-center justify-center
Content: large rendered canvas, max-h-[85vh], centered, subtle drop-shadow
Top bar (floating, glass): page number, color tag badge, close (X) button
Bottom bar (floating, glass): prev/next arrows (ChevronLeft/ChevronRight), rotate, delete
Keyboard: Esc closes, ←/→ navigate pages
```

---

## 7. Micro-Interactions & States Reference

| Interaction | Spec |
|---|---|
| Button hover (primary) | `brightness-110` + glow shadow appears, 150ms |
| Button hover (secondary/ghost) | `bg-slate-800/60`, 100ms |
| Button active/pressed | `scale-[0.98]`, 80ms |
| Card hover | `-translate-y-0.5`, border lightens, shadow deepens — 150ms ease-out |
| Checkbox toggle | `scale-110 → scale-100` bounce on check, 200ms |
| Page delete (from grid) | Card: `scale-95 opacity-0`, 150ms, then grid `reflow` via CSS grid auto-placement (no manual FLIP needed for simple cases; use `framer-motion layout` if reflow animation is desired) |
| Toast enter/exit | Slide up + fade, `translate-y-2 opacity-0 → translate-y-0 opacity-100`, 200ms; auto-dismiss 4s |
| Focus rings (all interactive elements) | `focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950` — never remove focus outlines, only restyle |
| Drag reorder (optional, if supported) | Dragged card: `scale-105 shadow-2xl z-20 rotate-1`, others shift with `transition-transform` |
| Number count-up (savings, page counts) | Animate via `requestAnimationFrame` or a lightweight tween, ~400ms ease-out, on value change |

### Empty States

| Context | Copy | Visual |
|---|---|---|
| No file loaded | See §6.1 dropzone | — |
| File loaded, 0 pages match filter (e.g. searched range yields nothing) | "No pages match that range" | Centered, `SearchX` icon `text-slate-600`, `text-sm text-slate-500` |
| Color scan finds 0 color pages | Inline note near Auto-Detect button: "No color pages detected — this document appears fully black & white" `text-xs text-slate-500` | — |

### Error / Edge States

| Scenario | Treatment |
|---|---|
| Corrupt/unreadable PDF | Dropzone returns to idle with a red-bordered toast: "Couldn't read this file — it may be corrupted or password-protected" |
| Password-protected PDF | Inline modal prompting for password before rendering proceeds (Lucide `Lock` icon), or clear rejection message if decryption isn't supported |
| Very large file (e.g. >100MB or >300 pages) | Warning toast (amber): "Large file — rendering may take a moment" before processing begins, non-blocking |
| Browser tab backgrounded during processing | Processing continues via Web Worker (pdfjs-dist rendering should already be worker-based); no special UI needed beyond progress persisting correctly on refocus |

---

## 8. Tailwind Configuration Reference

```js
// tailwind.config.js (excerpt)
export default {
  darkMode: 'class', // default to dark; app forces 'dark' class on <html>
  theme: {
    extend: {
      colors: {
        canvas: '#020617',      // slate-950
        surface: '#0f172a',     // slate-900
        'surface-raised': '#1e293b', // slate-800
      },
      boxShadow: {
        glow: '0 0 24px -4px rgba(99,102,241,0.55)',
        'glow-lg': '0 0 40px -8px rgba(99,102,241,0.5)',
      },
      backdropBlur: {
        xs: '2px',
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-4px)' },
          '75%': { transform: 'translateX(4px)' },
        },
      },
      animation: {
        shake: 'shake 0.3s ease-in-out',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
};
```

**Global base styles (index.css):**
```css
html { @apply dark; }
body {
  @apply bg-slate-950 text-slate-50 antialiased;
}
::selection {
  @apply bg-indigo-500/40 text-white;
}
/* thin, unobtrusive scrollbars for the grid region */
.no-scrollbar::-webkit-scrollbar { display: none; }
```

---

## 9. Icon Reference (Lucide)

| Purpose | Icon |
|---|---|
| Upload | `UploadCloud`, `FileUp` |
| File | `FileText`, `FileOutput` |
| Selection | `CheckSquare`, `Square`, `CheckCircle2` |
| Color tag | `Palette` |
| B&W tag | `Contrast` or `Circle` |
| Scanning | `Sparkles`, `Loader2` (spin) |
| Rotate | `RotateCw` |
| Delete | `Trash2` |
| Preview | `Maximize2` |
| Navigation | `ChevronLeft`, `ChevronRight` |
| Split action | `SplitSquareHorizontal`, `Scissors` |
| Savings | `PiggyBank`, `TrendingDown` |
| Security/offline | `ShieldCheck`, `Lock` |
| Warnings | `AlertTriangle`, `SearchX` |
| Close | `X` |
| Grid density | `LayoutGrid`, `Rows3` |
| Download | `Download` |

---

## 10. Responsive Breakpoints

| Breakpoint | Width | Grid cols | Toolbar behavior | Drawer behavior |
|---|---|---|---|---|
| Mobile | `< 640px` | 2 | Stacks to 2 rows, pills scroll horizontally | Stacks vertically, savings on top, buttons full-width below |
| Tablet (`sm`) | `≥ 640px` | 3 | Single row | Row layout, tighter spacing |
| Laptop (`md`/`lg`) | `≥ 768–1024px` | 4–5 | Full row, all elements visible | Full three-zone layout |
| Desktop (`xl`) | `≥ 1280px` | 6 | Full row with room for view toggle | Full layout, max-width container centered |

---

## 11. Accessibility Notes

- All color-coded tags (Color/B&W) carry text + icon, never color alone.
- Checkboxes, rotate/delete/preview buttons are real `<button>`/`<input type="checkbox">` elements with `aria-label`s (e.g. `aria-label="Select page 7"`), not div-based fakes.
- Modals trap focus, restore focus to the triggering element on close, and close on `Escape`.
- Minimum touch target `44×44px` on mobile for all icon-only buttons (visual size may be smaller with padding making up the difference).
- Contrast: body text on `slate-950`/`slate-900` backgrounds meets WCAG AA (`slate-300`+ for body, `slate-50` for headings).
- Reduced motion: wrap non-essential animations (bounce, pulse sweep, count-up) in `@media (prefers-reduced-motion: reduce)` guards that fall back to instant state changes.
