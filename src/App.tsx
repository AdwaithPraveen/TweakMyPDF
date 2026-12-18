import { useCallback, useRef, useState } from 'react';
import { ArrowLeft, FileText, X } from 'lucide-react';
import { LandingPage, type ConverterDirection } from './components/LandingPage';
import { ConverterWorkspace } from './components/ConverterWorkspace';
import { StudentToolsWorkspace } from './components/StudentToolsWorkspace';
import { Dropzone } from './components/Dropzone';
import { LoadingScreen } from './components/LoadingScreen';
import { ControlBar } from './components/ControlBar';
import { ThumbnailGrid } from './components/ThumbnailGrid';
import { ActionDrawer } from './components/ActionDrawer';
import { LightboxModal } from './components/LightboxModal';
import { FilenameModal, DeleteConfirmModal } from './components/FilenameModal';
import {
  buildPdfFromPageSpecs,
  getPageCount,
  renderPageThumbnail,
  splitPdfFromSpecs,
} from './lib/pdf-engine';
import { analyzeCanvasColor } from './lib/color-detector';
import { generateFilename, parsePageRange, triggerFileDownload } from './lib/utils';
import type {
  AppPhase,
  AppTool,
  ColorSensitivity,
  GridSize,
  LoadingProgress,
  ModalMode,
  PageData,
  PrintRates,
} from './types';
import './index.css';

// ─── Toast ────────────────────────────────────────────────────────────────────

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

let toastCounter = 0;

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  // ─── Navigation state ────────────────────────────────────────────────────
  const [activeTool, setActiveTool] = useState<AppTool>('home');
  const [converterDir, setConverterDir] = useState<ConverterDirection>('pdf-to-docx');

  // ─── Core PDF editor state (Split & Organize) ────────────────────────────
  const [phase, setPhase] = useState<AppPhase>('idle');
  const [pages, setPages] = useState<PageData[]>([]);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [filename, setFilename] = useState('document.pdf');
  const [fileSizeMB, setFileSizeMB] = useState('0');
  const [loadingProgress, setLoadingProgress] = useState<LoadingProgress>({
    stage: 'reading',
    current: 0,
    total: 1,
  });

  // ─── Selection & UI state ────────────────────────────────────────────────
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [gridSize, setGridSize] = useState<GridSize>('md');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [sensitivity, setSensitivity] = useState<ColorSensitivity>('balanced');

  // ─── Modal state ─────────────────────────────────────────────────────────
  const [lightboxPage, setLightboxPage] = useState<number | null>(null);
  const [showFilenameModal, setShowFilenameModal] = useState(false);
  const [filenameModalMode, setFilenameModalMode] = useState<ModalMode>('split');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // ─── Savings state (INR ₹: ₹1 B&W, ₹5 Color) ─────────────────────────────
  const [printRates, setPrintRates] = useState<PrintRates>({
    colorRate: 5,
    bwRate: 1,
  });

  // ─── Toast state ─────────────────────────────────────────────────────────
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pendingOutputRef = useRef<Uint8Array | null>(null);

  const addToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = ++toastCounter;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resetWorkspaceFile = useCallback(() => {
    setPhase('idle');
    setPages([]);
    setPdfBytes(null);
    setSelectedPages(new Set());
    setScanProgress(0);
    setIsScanning(false);
    pendingOutputRef.current = null;
  }, []);

  const handleSelectTool = useCallback(
    (tool: AppTool, direction?: ConverterDirection) => {
      if (direction) setConverterDir(direction);
      if (tool !== activeTool) {
        resetWorkspaceFile();
      }
      setActiveTool(tool);
    },
    [activeTool, resetWorkspaceFile]
  );

  // ─── File load ────────────────────────────────────────────────────────────

  const handleFileDrop = useCallback(
    async (file: File) => {
      setPhase('loading');
      setLoadingProgress({ stage: 'reading', current: 0, total: 1 });
      setSelectedPages(new Set());
      setPages([]);
      pendingOutputRef.current = null;

      let bytes: Uint8Array;
      try {
        const buffer = await file.arrayBuffer();
        bytes = new Uint8Array(buffer);
      } catch {
        addToast("Couldn't read this file — it may be corrupted.", 'error');
        setPhase('idle');
        return;
      }

      setFilename(file.name);
      setFileSizeMB((file.size / 1_048_576).toFixed(1));
      setPdfBytes(bytes);

      if (file.size > 50 * 1_048_576) {
        addToast('Large file — rendering may take a moment.', 'info');
      }

      let totalPages = 1;
      try {
        totalPages = await getPageCount(bytes);
      } catch {
        addToast("Couldn't read this PDF — it may be corrupted or password-protected.", 'error');
        setPhase('idle');
        return;
      }

      const skeletonPages: PageData[] = Array.from({ length: totalPages }, (_, i) => ({
        originalPageNum: i + 1,
        pageNum: i + 1,
        thumbnailUri: '',
        colorTag: 'unscanned',
        selected: false,
        angle: 0,
        rendered: false,
      }));
      setPages(skeletonPages);
      setPhase('ready');
      setLoadingProgress({ stage: 'rendering', current: 0, total: totalPages });

      for (let i = 0; i < totalPages; i++) {
        const pageNum = i + 1;
        try {
          const canvas = await renderPageThumbnail(bytes, pageNum, 0.45);
          const uri = canvas.toDataURL('image/jpeg', 0.8);
          setPages((prev) =>
            prev.map((p) =>
              p.originalPageNum === pageNum
                ? { ...p, thumbnailUri: uri, rendered: true }
                : p
            )
          );
        } catch {
          setPages((prev) =>
            prev.map((p) =>
              p.originalPageNum === pageNum
                ? { ...p, rendered: true, colorTag: 'error' }
                : p
            )
          );
        }
        setLoadingProgress({ stage: 'rendering', current: i + 1, total: totalPages });
      }
    },
    [addToast]
  );

  // ─── Color scanning ───────────────────────────────────────────────────────

  const runColorScan = useCallback(
    async (overrideSensitivity?: ColorSensitivity) => {
      if (isScanning || !pdfBytes) return;
      const activeSensitivity = overrideSensitivity ?? sensitivity;
      setIsScanning(true);
      setScanProgress(0);

      const snapshotPages = [...pages];
      const total = snapshotPages.length;
      const colorPageNums: number[] = [];

      for (let i = 0; i < total; i++) {
        const page = snapshotPages[i];
        setPages((prev) =>
          prev.map((p) =>
            p.originalPageNum === page.originalPageNum
              ? { ...p, colorTag: 'scanning' }
              : p
          )
        );

        try {
          const canvas = await renderPageThumbnail(pdfBytes, page.originalPageNum, 0.6);
          const { isColor, colorPercentage } = analyzeCanvasColor(canvas, activeSensitivity);
          const tag = isColor ? 'color' : 'bw';
          if (isColor) colorPageNums.push(page.pageNum);
          setPages((prev) =>
            prev.map((p) =>
              p.originalPageNum === page.originalPageNum
                ? { ...p, colorTag: tag, colorPercentage }
                : p
            )
          );
        } catch {
          setPages((prev) =>
            prev.map((p) =>
              p.originalPageNum === page.originalPageNum
                ? { ...p, colorTag: 'error' }
                : p
            )
          );
        }

        setScanProgress((i + 1) / total);
      }

      setSelectedPages(new Set(colorPageNums));
      if (colorPageNums.length > 0) {
        addToast(
          `Color scan (${activeSensitivity}) — ${colorPageNums.length} color page${
            colorPageNums.length !== 1 ? 's' : ''
          } detected.`,
          'success'
        );
      } else {
        addToast(
          `No color pages detected (${activeSensitivity} mode) — all pages tagged B&W.`,
          'info'
        );
      }

      setIsScanning(false);
      setScanProgress(1);
    },
    [isScanning, pdfBytes, sensitivity, pages, addToast]
  );

  // ─── Selection helpers ────────────────────────────────────────────────────

  const togglePage = useCallback((pageNum: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelectedPages(new Set(pages.map((p) => p.pageNum)));
  }, [pages]);

  const selectNone = useCallback(() => {
    setSelectedPages(new Set());
  }, []);

  const selectOdd = useCallback(() => {
    setSelectedPages(
      new Set(pages.filter((p) => p.pageNum % 2 !== 0).map((p) => p.pageNum))
    );
  }, [pages]);

  const selectEven = useCallback(() => {
    setSelectedPages(
      new Set(pages.filter((p) => p.pageNum % 2 === 0).map((p) => p.pageNum))
    );
  }, [pages]);

  const applyRange = useCallback(
    (rangeStr: string) => {
      const nums = parsePageRange(rangeStr, pages.length);
      if (nums.length > 0) {
        setSelectedPages(new Set(nums));
      }
    },
    [pages.length]
  );

  // ─── Page actions (Rotate, Delete, Reorder) ───────────────────────────────

  const handleRotate = useCallback((pageNum: number) => {
    setPages((prev) =>
      prev.map((p) =>
        p.pageNum === pageNum ? { ...p, angle: (p.angle + 90) % 360 } : p
      )
    );
  }, []);

  const handleDeleteSinglePage = useCallback((pageNum: number) => {
    setPages((prev) => {
      const kept = prev.filter((p) => p.pageNum !== pageNum);
      return kept.map((p, idx) => ({ ...p, pageNum: idx + 1 }));
    });
    setSelectedPages((prev) => {
      const next = new Set<number>();
      prev.forEach((n) => {
        if (n < pageNum) next.add(n);
        else if (n > pageNum) next.add(n - 1);
      });
      return next;
    });
  }, []);

  const handleMovePage = useCallback((pageNum: number, direction: -1 | 1) => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.pageNum === pageNum);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
      return copy.map((p, i) => ({ ...p, pageNum: i + 1 }));
    });
    setSelectedPages((prev) => {
      const next = new Set(prev);
      const target = pageNum + direction;
      const aSel = prev.has(pageNum);
      const bSel = prev.has(target);
      if (aSel) next.add(target);
      else next.delete(target);
      if (bSel) next.add(pageNum);
      else next.delete(pageNum);
      return next;
    });
  }, []);

  // ─── Delete selected / Save / Split actions ───────────────────────────────

  const handleDeleteSelected = useCallback(() => {
    setShowDeleteConfirm(true);
  }, []);

  const confirmDelete = useCallback(async () => {
    setShowDeleteConfirm(false);
    if (!pdfBytes || selectedPages.size === 0) return;

    const remaining = pages.filter((p) => !selectedPages.has(p.pageNum));
    if (remaining.length === 0) {
      addToast('Cannot delete all pages from the document.', 'error');
      return;
    }

    setIsGenerating(true);
    try {
      const newBytes = await buildPdfFromPageSpecs(
        pdfBytes,
        remaining.map((p) => ({ originalPageNum: p.originalPageNum, angle: p.angle }))
      );
      pendingOutputRef.current = newBytes;
      setFilenameModalMode('delete');
      setShowFilenameModal(true);
    } catch {
      addToast('Failed to process PDF. The file may be corrupted.', 'error');
    }
    setIsGenerating(false);
  }, [pdfBytes, pages, selectedPages, addToast]);

  const handleSaveOrganizedPDF = useCallback(async () => {
    if (!pdfBytes || pages.length === 0) return;
    setIsGenerating(true);
    try {
      const newBytes = await buildPdfFromPageSpecs(
        pdfBytes,
        pages.map((p) => ({ originalPageNum: p.originalPageNum, angle: p.angle }))
      );
      pendingOutputRef.current = newBytes;
      setFilenameModalMode('save');
      setShowFilenameModal(true);
    } catch {
      addToast('Failed to prepare PDF.', 'error');
    }
    setIsGenerating(false);
  }, [pdfBytes, pages, addToast]);

  const handleSplitPDF = useCallback(() => {
    setFilenameModalMode('split');
    setShowFilenameModal(true);
  }, []);

  const handleFilenameConfirm = useCallback(
    async (name1: string, name2: string) => {
      if (!pdfBytes) return;
      setIsGenerating(true);

      try {
        if (filenameModalMode === 'split') {
          const [selectedBytes, remainingBytes] = await splitPdfFromSpecs(
            pdfBytes,
            pages.map((p) => ({
              originalPageNum: p.originalPageNum,
              angle: p.angle,
              selected: selectedPages.has(p.pageNum),
            }))
          );

          if (selectedBytes.length > 0) triggerFileDownload(selectedBytes, name1);
          if (remainingBytes.length > 0) triggerFileDownload(remainingBytes, name2);
          addToast('Split complete — Color & B&W PDFs downloaded.', 'success');
        } else {
          const result = pendingOutputRef.current;
          if (result) {
            triggerFileDownload(result, name1);
            if (filenameModalMode === 'delete') {
              setPages((prev) =>
                prev
                  .filter((p) => !selectedPages.has(p.pageNum))
                  .map((p, idx) => ({ ...p, pageNum: idx + 1 }))
              );
              setSelectedPages(new Set());
            }
          }
          addToast('PDF saved — file downloaded.', 'success');
        }
      } catch {
        addToast('Failed to generate PDF. Please try again.', 'error');
      }

      setIsGenerating(false);
      setShowFilenameModal(false);
    },
    [pdfBytes, filenameModalMode, pages, selectedPages, addToast]
  );

  // ─── Route to Front Page or Dedicated Tools ───────────────────────────────

  if (activeTool === 'home') {
    return <LandingPage onSelectTool={handleSelectTool} />;
  }

  if (activeTool === 'converter') {
    return (
      <ConverterWorkspace
        initialDirection={converterDir}
        onBackHome={() => handleSelectTool('home')}
      />
    );
  }

  if (
    activeTool === 'merge' ||
    activeTool === 'compress' ||
    activeTool === 'images' ||
    activeTool === 'page-numbers'
  ) {
    return (
      <StudentToolsWorkspace
        tool={activeTool}
        onBackHome={() => handleSelectTool('home')}
      />
    );
  }

  // ─── Split / Organize PDF Workspace ───────────────────────────────────────

  const editorMode: 'split' | 'organize' = activeTool === 'organize' ? 'organize' : 'split';
  const selectedCount = selectedPages.size;
  const remainingCount = pages.length - selectedCount;
  const colorPdfName = generateFilename(filename, 'Color');
  const bwPdfName = generateFilename(filename, 'BW');
  const editedPdfName = generateFilename(filename, 'edited');

  const loadProgress =
    loadingProgress.total > 0 ? loadingProgress.current / loadingProgress.total : 0;

  if (phase === 'idle') {
    return (
      <Dropzone
        title={
          editorMode === 'split'
            ? 'Drop a PDF to separate Color & B&W pages'
            : 'Drop a PDF to delete, rotate & reorder pages'
        }
        subtitle="Processed locally in your browser"
        onFileDrop={handleFileDrop}
        onBackHome={() => handleSelectTool('home')}
      />
    );
  }

  if (phase === 'loading') {
    return (
      <LoadingScreen
        filename={filename}
        fileSizeMB={fileSizeMB}
        stage={loadingProgress.stage}
        progress={loadProgress}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#050505]">
      {/* ── App Header ── */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleSelectTool('home')}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </button>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-zinc-900">
              <FileText className="h-4 w-4 text-white" aria-hidden="true" />
            </div>
            <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
              {editorMode === 'split' ? 'Color & B&W Splitter' : 'Delete & Organize Pages'}
            </h1>
          </div>
        </div>

        {/* Filename + close file */}
        <div className="flex items-center gap-3">
          <span className="hidden max-w-[220px] truncate text-sm text-zinc-400 sm:block">
            {filename}
          </span>
          <button
            id="btn-close-file"
            type="button"
            aria-label="Close file and upload another"
            onClick={resetWorkspaceFile}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* ── Control Bar ── */}
      <ControlBar
        mode={editorMode}
        pages={pages}
        selectedPages={selectedPages}
        totalPages={pages.length}
        gridSize={gridSize}
        isScanning={isScanning}
        scanProgress={scanProgress}
        sensitivity={sensitivity}
        onSensitivityChange={(nextSens) => {
          setSensitivity(nextSens);
          if (pages.some((p) => p.colorTag === 'color' || p.colorTag === 'bw')) {
            runColorScan(nextSens);
          }
        }}
        onSelectAll={selectAll}
        onSelectNone={selectNone}
        onSelectOdd={selectOdd}
        onSelectEven={selectEven}
        onRangeApply={applyRange}
        onAutoDetect={() => runColorScan()}
        onGridSizeChange={setGridSize}
      />

      {/* ── Thumbnail Grid ── */}
      <main className="flex-1 overflow-y-auto" id="main-grid-area">
        <ThumbnailGrid
          pages={pages}
          selectedPages={selectedPages}
          gridSize={gridSize}
          showColorTags={editorMode === 'split'}
          allowReorder={editorMode === 'organize'}
          onSelect={togglePage}
          onRotate={handleRotate}
          onDelete={handleDeleteSinglePage}
          onPreview={(pageNum) => setLightboxPage(pageNum)}
          onMove={handleMovePage}
        />
      </main>

      {/* ── Action Drawer ── */}
      <ActionDrawer
        mode={editorMode}
        pages={pages}
        selectedPages={selectedPages}
        printRates={printRates}
        onRatesChange={setPrintRates}
        onDeleteSelected={handleDeleteSelected}
        onSplitPDF={handleSplitPDF}
        onSaveOrganizedPDF={handleSaveOrganizedPDF}
      />

      {/* ── Lightbox Modal ── */}
      {lightboxPage !== null && (
        <LightboxModal
          pages={pages}
          initialPageNum={lightboxPage}
          onClose={() => setLightboxPage(null)}
          onRotate={handleRotate}
          onDelete={(pageNum) => {
            handleDeleteSinglePage(pageNum);
            if (pages.length <= 1) setLightboxPage(null);
          }}
        />
      )}

      {/* ── Delete Confirm Modal ── */}
      {showDeleteConfirm && (
        <DeleteConfirmModal
          pageCount={selectedCount}
          onConfirm={confirmDelete}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}

      {/* ── Filename Modal ── */}
      {showFilenameModal && (
        <FilenameModal
          mode={filenameModalMode}
          defaultName1={filenameModalMode === 'split' ? colorPdfName : editedPdfName}
          defaultName2={bwPdfName}
          selectedCount={
            filenameModalMode === 'split'
              ? selectedCount
              : filenameModalMode === 'save'
              ? pages.length
              : pages.length - selectedCount
          }
          remainingCount={remainingCount}
          isGenerating={isGenerating}
          onConfirm={handleFilenameConfirm}
          onCancel={() => {
            setShowFilenameModal(false);
            setIsGenerating(false);
          }}
        />
      )}

      {/* ── Toasts ── */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-28 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm shadow-xl backdrop-blur-sm animate-[toastIn_0.2s_ease-out] ${
              toast.type === 'success'
                ? 'border-emerald-500/30 bg-slate-800 text-slate-200'
                : toast.type === 'error'
                ? 'border-rose-500/30 bg-slate-800 text-slate-200'
                : 'border-slate-700 bg-slate-800 text-slate-200'
            }`}
          >
            {toast.type === 'success' && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            )}
            {toast.type === 'error' && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-rose-400" aria-hidden="true" />
            )}
            {toast.type === 'info' && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400" aria-hidden="true" />
            )}
            {toast.message}
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => removeToast(toast.id)}
              className="ml-1 text-slate-500 hover:text-slate-300 transition-colors"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes toastIn {
          from { transform: translateY(8px); opacity: 0; }
          to   { transform: translateY(0);   opacity: 1; }
        }
      `}</style>
    </div>
  );
}
