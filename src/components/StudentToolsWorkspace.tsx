import React, { useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  FileStack,
  FileText,
  Hash,
  Image as ImageIcon,
  Loader2,
  Minimize2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  addPageNumbers,
  compressPdf,
  getPageCount,
  imagesToPdf,
  mergePdfs,
  pdfToImages,
  type CompressionPreset,
  type ImagePageFit,
  type PageNumberFormat,
  type PageNumberPosition,
} from '../lib/pdf-engine';
import { cn, formatBytes, generateFilename, triggerFileDownload } from '../lib/utils';
import type { AppTool } from '../types';

export type StudentToolMode = Extract<
  AppTool,
  'merge' | 'compress' | 'images' | 'page-numbers'
>;

interface StudentToolsWorkspaceProps {
  tool: StudentToolMode;
  onBackHome: () => void;
}

interface MergeFileEntry {
  id: string;
  file: File;
  bytes: Uint8Array;
  pageCount: number;
}

let idSeq = 0;

const TOOL_META: Record<
  StudentToolMode,
  { title: string; subtitle: string; icon: React.ReactNode }
> = {
  merge: {
    title: 'Merge PDFs',
    subtitle: 'Combine multiple PDFs into one ordered file.',
    icon: <FileStack className="h-4 w-4 text-white" aria-hidden="true" />,
  },
  compress: {
    title: 'Compress PDF',
    subtitle: 'Reduce PDF size for portal upload limits.',
    icon: <Minimize2 className="h-4 w-4 text-white" aria-hidden="true" />,
  },
  images: {
    title: 'Images ↔ PDF',
    subtitle: 'Combine scans into PDF or export pages as images.',
    icon: <ImageIcon className="h-4 w-4 text-white" aria-hidden="true" />,
  },
  'page-numbers': {
    title: 'Add Page Numbers',
    subtitle: 'Stamp page numbers onto assignments and reports.',
    icon: <Hash className="h-4 w-4 text-white" aria-hidden="true" />,
  },
};

export const StudentToolsWorkspace: React.FC<StudentToolsWorkspaceProps> = ({
  tool,
  onBackHome,
}) => {
  const meta = TOOL_META[tool];

  const [busy, setBusy] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [mergeList, setMergeList] = useState<MergeFileEntry[]>([]);
  const [mergeOutputName, setMergeOutputName] = useState('merged_document.pdf');

  const [compressFile, setCompressFile] = useState<{ file: File; bytes: Uint8Array } | null>(null);
  const [compressPreset, setCompressPreset] = useState<CompressionPreset>('balanced');
  const [compressedResult, setCompressedResult] = useState<Uint8Array | null>(null);

  const [imageMode, setImageMode] = useState<'img-to-pdf' | 'pdf-to-img'>('img-to-pdf');
  const [imageFiles, setImageFiles] = useState<Array<{ id: string; file: File; preview: string }>>([]);
  const [imageFit, setImageFit] = useState<ImagePageFit>('a4-fit');
  const [pdfForImages, setPdfForImages] = useState<{ file: File; bytes: Uint8Array } | null>(null);
  const [imgFormat, setImgFormat] = useState<'png' | 'jpeg'>('png');
  const [exportedImages, setExportedImages] = useState<
    Array<{ pageNum: number; blob: Blob; previewUrl: string }>
  >([]);

  const [numFile, setNumFile] = useState<{ file: File; bytes: Uint8Array; pages: number } | null>(null);
  const [numPos, setNumPos] = useState<PageNumberPosition>('bottom-center');
  const [numFormat, setNumFormat] = useState<PageNumberFormat>('page-1-of-n');
  const [numStart, setNumStart] = useState(1);
  const [skipFirst, setSkipFirst] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleMergeFiles = async (files: FileList | File[]) => {
    setErrorMsg(null);
    const pdfs = Array.from(files).filter((f) => f.name.toLowerCase().endsWith('.pdf'));
    if (pdfs.length === 0) {
      setErrorMsg('Please select valid PDF files.');
      return;
    }
    const entries: MergeFileEntry[] = [];
    for (const f of pdfs) {
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const pageCount = await getPageCount(bytes);
        entries.push({ id: `m-${++idSeq}`, file: f, bytes, pageCount });
      } catch {
        setErrorMsg(`Could not read "${f.name}" — it may be corrupted or encrypted.`);
      }
    }
    setMergeList((prev) => [...prev, ...entries]);
  };

  const runMerge = async () => {
    if (mergeList.length < 2) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const merged = await mergePdfs(mergeList.map((m) => m.bytes));
      const cleanName = (mergeOutputName.trim() || 'merged_document').replace(/\.pdf$/i, '') + '.pdf';
      triggerFileDownload(merged, cleanName);
    } catch {
      setErrorMsg('Failed to merge PDFs. Please check that none are encrypted.');
    }
    setBusy(false);
  };

  const handleCompressPick = async (file: File) => {
    setErrorMsg(null);
    setCompressedResult(null);
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Please drop a PDF file.');
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    setCompressFile({ file, bytes });
  };

  const runCompress = async () => {
    if (!compressFile) return;
    setBusy(true);
    setProgressPct(0);
    setErrorMsg(null);
    try {
      const result = await compressPdf(compressFile.bytes, compressPreset, (cur, tot) => {
        setProgressPct(Math.round((cur / tot) * 100));
      });
      setCompressedResult(result);
    } catch {
      setErrorMsg('Compression failed on this PDF.');
    }
    setBusy(false);
  };

  const handleImagesPick = async (files: FileList | File[]) => {
    setErrorMsg(null);
    if (imageMode === 'img-to-pdf') {
      const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (valid.length === 0) {
        setErrorMsg('Please select PNG, JPG, or WebP image files.');
        return;
      }
      const mapped = valid.map((f) => ({
        id: `img-${++idSeq}`,
        file: f,
        preview: URL.createObjectURL(f),
      }));
      setImageFiles((prev) => [...prev, ...mapped]);
    } else {
      const pdf = Array.from(files).find((f) => f.name.toLowerCase().endsWith('.pdf'));
      if (!pdf) {
        setErrorMsg('Please select a PDF file.');
        return;
      }
      const bytes = new Uint8Array(await pdf.arrayBuffer());
      setPdfForImages({ file: pdf, bytes });
      setExportedImages([]);
    }
  };

  const runImageTool = async () => {
    setBusy(true);
    setProgressPct(0);
    setErrorMsg(null);
    try {
      if (imageMode === 'img-to-pdf') {
        if (imageFiles.length === 0) return;
        const pdfBytes = await imagesToPdf(
          imageFiles.map((i) => i.file),
          imageFit,
          (cur, tot) => setProgressPct(Math.round((cur / tot) * 100))
        );
        triggerFileDownload(pdfBytes, 'scans_combined.pdf');
      } else {
        if (!pdfForImages) return;
        const imgs = await pdfToImages(pdfForImages.bytes, imgFormat, 2.0, (cur, tot) =>
          setProgressPct(Math.round((cur / tot) * 100))
        );
        setExportedImages(imgs);
      }
    } catch {
      setErrorMsg('Conversion failed. Please verify the selected files.');
    }
    setBusy(false);
  };

  const downloadImagesZip = async () => {
    if (!pdfForImages || exportedImages.length === 0) return;
    const zip = new JSZip();
    const base = pdfForImages.file.name.replace(/\.pdf$/i, '');
    for (const img of exportedImages) {
      zip.file(`${base}_page_${img.pageNum}.${imgFormat}`, img.blob);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerFileDownload(zipBlob, `${base}_images.zip`, 'application/zip');
  };

  const handleNumberFilePick = async (file: File) => {
    setErrorMsg(null);
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Please select a PDF file.');
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pages = await getPageCount(bytes);
      setNumFile({ file, bytes, pages });
    } catch {
      setErrorMsg('Could not read this PDF.');
    }
  };

  const runPageNumbers = async () => {
    if (!numFile) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const out = await addPageNumbers(numFile.bytes, {
        position: numPos,
        format: numFormat,
        startAt: numStart,
        skipFirstPage: skipFirst,
        fontSize: 11,
      });
      triggerFileDownload(out, generateFilename(numFile.file.name, 'numbered'));
    } catch {
      setErrorMsg('Failed to stamp page numbers.');
    }
    setBusy(false);
  };

  const acceptAttr =
    tool === 'images' && imageMode === 'img-to-pdf'
      ? 'image/png,image/jpeg,image/webp'
      : '.pdf,application/pdf';

  const allowMultiple = tool === 'merge' || (tool === 'images' && imageMode === 'img-to-pdf');

  return (
    <div className="flex min-h-screen flex-col bg-[#050505] text-zinc-100">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </button>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-zinc-900">
              {meta.icon}
            </div>
            <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
              {meta.title}
            </h1>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <p className="text-sm text-zinc-400">{meta.subtitle}</p>

        {/* Sub-mode switcher for Images <-> PDF */}
        {tool === 'images' && (
          <div className="inline-flex w-fit rounded-xl border border-white/[0.08] bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => {
                setImageMode('img-to-pdf');
                setErrorMsg(null);
              }}
              className={cn(
                'rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm',
                imageMode === 'img-to-pdf'
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              Images → PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setImageMode('pdf-to-img');
                setErrorMsg(null);
              }}
              className={cn(
                'rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm',
                imageMode === 'pdf-to-img'
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              PDF → Images
            </button>
          </div>
        )}

        {/* Dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const files = e.dataTransfer.files;
            if (!files?.length) return;
            if (tool === 'merge') handleMergeFiles(files);
            else if (tool === 'compress') handleCompressPick(files[0]);
            else if (tool === 'images') handleImagesPick(files);
            else handleNumberFilePick(files[0]);
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-9 text-center transition-all',
            dragOver
              ? 'border-white/60 bg-white/[0.04]'
              : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700 hover:bg-zinc-900/60'
          )}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.04]">
            <UploadCloud className="h-6 w-6 text-zinc-300" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-zinc-200">
            {allowMultiple
              ? 'Drop files here or click to add'
              : 'Drop a PDF here or click to choose'}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple={allowMultiple}
            accept={acceptAttr}
            className="hidden"
            onChange={(e) => {
              const files = e.target.files;
              if (!files?.length) return;
              if (tool === 'merge') handleMergeFiles(files);
              else if (tool === 'compress') handleCompressPick(files[0]);
              else if (tool === 'images') handleImagesPick(files);
              else handleNumberFilePick(files[0]);
              e.target.value = '';
            }}
          />
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* ── MERGE WORKSPACE ── */}
        {tool === 'merge' && mergeList.length > 0 && (
          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-zinc-950 p-5">
            <div className="space-y-2">
              {mergeList.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-zinc-900/50 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-xs font-semibold tabular-nums text-zinc-200">
                      {idx + 1}
                    </span>
                    <FileText className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-200">
                        {entry.file.name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {entry.pageCount} page{entry.pageCount !== 1 ? 's' : ''} ·{' '}
                        {formatBytes(entry.file.size)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label="Move up"
                      onClick={() => {
                        setMergeList((prev) => {
                          const next = [...prev];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          return next;
                        });
                      }}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === mergeList.length - 1}
                      aria-label="Move down"
                      onClick={() => {
                        setMergeList((prev) => {
                          const next = [...prev];
                          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                          return next;
                        });
                      }}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove file"
                      onClick={() =>
                        setMergeList((prev) => prev.filter((m) => m.id !== entry.id))
                      }
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-t border-white/[0.08] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <label htmlFor="merge-out-name" className="text-xs text-zinc-400">
                  Filename:
                </label>
                <input
                  id="merge-out-name"
                  type="text"
                  value={mergeOutputName}
                  onChange={(e) => setMergeOutputName(e.target.value)}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 outline-none focus:border-white/40"
                />
              </div>

              <button
                type="button"
                disabled={mergeList.length < 2 || busy}
                onClick={runMerge}
                className="flex items-center justify-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-40"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Merge {mergeList.length} PDFs
              </button>
            </div>
          </div>
        )}

        {/* ── COMPRESS WORKSPACE ── */}
        {tool === 'compress' && compressFile && (
          <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-zinc-950 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-zinc-200">{compressFile.file.name}</p>
                <p className="text-xs text-zinc-500">
                  Original size: {formatBytes(compressFile.file.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCompressFile(null);
                  setCompressedResult(null);
                }}
                className="text-xs text-zinc-400 hover:text-zinc-200"
              >
                Change file
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  { id: 'light', label: 'Light', desc: 'Crisp high-res (~1.75x DPI)' },
                  { id: 'balanced', label: 'Balanced', desc: 'Best for portals & notes' },
                  { id: 'maximum', label: 'Max Shrink', desc: 'Smallest file size' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setCompressPreset(p.id);
                    setCompressedResult(null);
                  }}
                  className={cn(
                    'rounded-xl border p-3.5 text-left transition-all',
                    compressPreset === p.id
                      ? 'border-white bg-white/[0.08] text-white'
                      : 'border-white/[0.08] bg-zinc-900/50 text-zinc-300 hover:border-white/25'
                  )}
                >
                  <p className="text-sm font-semibold">{p.label}</p>
                  <p className="mt-0.5 text-xs text-zinc-400">{p.desc}</p>
                </button>
              ))}
            </div>

            {busy && (
              <div className="space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-white transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="text-xs text-zinc-400">Compressing pages… {progressPct}%</p>
              </div>
            )}

            {compressedResult && (
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-300">
                      {formatBytes(compressFile.file.size)} → {formatBytes(compressedResult.byteLength)}
                    </p>
                    <p className="text-xs text-emerald-400/80">
                      {compressedResult.byteLength < compressFile.file.size
                        ? `${Math.round(
                            (1 - compressedResult.byteLength / compressFile.file.size) * 100
                          )}% smaller`
                        : 'Already compact — minimal reduction possible'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerFileDownload(
                      compressedResult,
                      generateFilename(compressFile.file.name, 'compressed')
                    )
                  }
                  className="flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
                >
                  <Download className="h-4 w-4" />
                  Download
                </button>
              </div>
            )}

            {!compressedResult && (
              <button
                type="button"
                disabled={busy}
                onClick={runCompress}
                className="flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minimize2 className="h-4 w-4" />}
                Compress PDF
              </button>
            )}
          </div>
        )}

        {/* ── IMAGES <-> PDF WORKSPACE ── */}
        {tool === 'images' && imageMode === 'img-to-pdf' && imageFiles.length > 0 && (
          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-zinc-950 p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {imageFiles.map((item, idx) => (
                <div
                  key={item.id}
                  className="group relative overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-900 p-2"
                >
                  <img
                    src={item.preview}
                    alt={item.file.name}
                    className="h-32 w-full rounded-lg object-cover"
                  />
                  <div className="mt-1.5 flex items-center justify-between gap-1 text-xs text-zinc-400">
                    <span className="truncate">#{idx + 1} {item.file.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setImageFiles((prev) => prev.filter((x) => x.id !== item.id))
                      }
                      className="text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
              <div className="inline-flex rounded-lg border border-white/10 bg-zinc-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setImageFit('a4-fit')}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium',
                    imageFit === 'a4-fit' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                  )}
                >
                  Fit to A4 Page
                </button>
                <button
                  type="button"
                  onClick={() => setImageFit('original')}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium',
                    imageFit === 'original' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                  )}
                >
                  Original Image Size
                </button>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={runImageTool}
                className="flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Create PDF ({imageFiles.length} images)
              </button>
            </div>
          </div>
        )}

        {tool === 'images' && imageMode === 'pdf-to-img' && pdfForImages && (
          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-zinc-950 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-zinc-200">{pdfForImages.file.name}</p>
                <p className="text-xs text-zinc-500">{formatBytes(pdfForImages.file.size)}</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-white/10 bg-zinc-900 p-0.5">
                  {(['png', 'jpeg'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setImgFormat(fmt)}
                      className={cn(
                        'rounded-md px-3 py-1 text-xs font-semibold uppercase',
                        imgFormat === fmt ? 'bg-white text-zinc-950' : 'text-zinc-400'
                      )}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={runImageTool}
                  className="flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5" />}
                  Render Pages
                </button>
              </div>
            </div>

            {exportedImages.length > 0 && (
              <>
                <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
                  <p className="text-xs text-zinc-300">
                    {exportedImages.length} pages rendered as {imgFormat.toUpperCase()}
                  </p>
                  <button
                    type="button"
                    onClick={downloadImagesZip}
                    className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-800"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Download All (.zip)
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {exportedImages.map((img) => (
                    <div
                      key={img.pageNum}
                      className="rounded-xl border border-white/[0.08] bg-zinc-900 p-2"
                    >
                      <img
                        src={img.previewUrl}
                        alt={`Page ${img.pageNum}`}
                        className="h-36 w-full rounded bg-white object-contain"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          triggerFileDownload(
                            img.blob,
                            `page_${img.pageNum}.${imgFormat}`,
                            imgFormat === 'png' ? 'image/png' : 'image/jpeg'
                          )
                        }
                        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-800 py-1.5 text-xs text-zinc-200 hover:bg-white hover:text-zinc-950"
                      >
                        <Download className="h-3 w-3" />
                        Page {img.pageNum}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ── PAGE NUMBERS WORKSPACE ── */}
        {tool === 'page-numbers' && numFile && (
          <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-zinc-950 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-zinc-200">{numFile.file.name}</p>
                <p className="text-xs text-zinc-500">{numFile.pages} pages</p>
              </div>
              <button
                type="button"
                onClick={() => setNumFile(null)}
                className="text-xs text-zinc-400 hover:text-zinc-200"
              >
                Change file
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Position
                </label>
                <select
                  value={numPos}
                  onChange={(e) => setNumPos(e.target.value as PageNumberPosition)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-white/40"
                >
                  <option value="bottom-center">Bottom Center</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="top-right">Top Right</option>
                  <option value="top-center">Top Center</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Format
                </label>
                <select
                  value={numFormat}
                  onChange={(e) => setNumFormat(e.target.value as PageNumberFormat)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-white/40"
                >
                  <option value="page-1-of-n">Page 1 of {numFile.pages}</option>
                  <option value="1-of-n">1 / {numFile.pages}</option>
                  <option value="page-1">Page 1</option>
                  <option value="1">1</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Starting Number
                </label>
                <input
                  type="number"
                  min={1}
                  value={numStart}
                  onChange={(e) => setNumStart(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-white/40"
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-300">
                  <input
                    type="checkbox"
                    checked={skipFirst}
                    onChange={(e) => setSkipFirst(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-900"
                  />
                  Skip cover page (Page 1)
                </label>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={runPageNumbers}
              className="flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Add Page Numbers &amp; Download
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
