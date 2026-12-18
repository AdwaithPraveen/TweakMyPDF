import React, { useCallback, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { docxToPdf, pdfToDocx, type PdfToDocxMode } from '../lib/doc-converter';
import { cn, formatBytes, triggerFileDownload } from '../lib/utils';
import type { ConverterDirection } from './LandingPage';

interface ConverterWorkspaceProps {
  initialDirection: ConverterDirection;
  onBackHome: () => void;
}

interface QueueItem {
  id: string;
  file: File;
  direction: ConverterDirection;
  status: 'queued' | 'converting' | 'done' | 'error';
  stage: string;
  progress: number;
  outputBytes?: Uint8Array;
  outputFilename: string;
  error?: string;
}

let qCounter = 0;

export const ConverterWorkspace: React.FC<ConverterWorkspaceProps> = ({
  initialDirection,
  onBackHome,
}) => {
  const [direction, setDirection] = useState<ConverterDirection>(initialDirection);
  const [pdfToDocxMode, setPdfToDocxMode] = useState<PdfToDocxMode>('smart');
  const [items, setItems] = useState<QueueItem[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isConvertingAll, setIsConvertingAll] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const enqueueFiles = useCallback((fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    const added: QueueItem[] = [];

    for (const file of incoming) {
      const lower = file.name.toLowerCase();
      const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
      const isDocx =
        lower.endsWith('.docx') ||
        file.type ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

      if (!isPdf && !isDocx) continue;

      const fileDirection: ConverterDirection = isPdf ? 'pdf-to-docx' : 'docx-to-pdf';
      const base = file.name.replace(/\.[^.]+$/i, '');
      const outName = fileDirection === 'pdf-to-docx' ? `${base}.docx` : `${base}.pdf`;

      added.push({
        id: `conv-${++qCounter}`,
        file,
        direction: fileDirection,
        status: 'queued',
        stage: 'Ready',
        progress: 0,
        outputFilename: outName,
      });
    }

    if (added.length > 0) {
      setDirection(added[0].direction);
      setItems((prev) => [...prev, ...added]);
    }
  }, []);

  const convertItem = useCallback(
    async (item: QueueItem) => {
      setItems((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, status: 'converting', stage: 'Starting…', progress: 5, error: undefined }
            : q
        )
      );

      try {
        const buffer = new Uint8Array(await item.file.arrayBuffer());
        let out: Uint8Array;

        if (item.direction === 'pdf-to-docx') {
          out = await pdfToDocx(buffer, { mode: pdfToDocxMode }, (p) => {
            const pct = p.total > 0 ? Math.round((p.current / p.total) * 100) : 25;
            setItems((prev) =>
              prev.map((q) =>
                q.id === item.id ? { ...q, stage: p.stage, progress: pct } : q
              )
            );
          });
        } else {
          out = await docxToPdf(buffer, (p) => {
            const pct = p.total > 0 ? Math.round((p.current / p.total) * 100) : 25;
            setItems((prev) =>
              prev.map((q) =>
                q.id === item.id ? { ...q, stage: p.stage, progress: pct } : q
              )
            );
          });
        }

        setItems((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? {
                  ...q,
                  status: 'done',
                  stage: 'Complete',
                  progress: 100,
                  outputBytes: out,
                }
              : q
          )
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Conversion failed — file may be corrupted or encrypted.';
        setItems((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'error', stage: 'Failed', error: msg } : q
          )
        );
      }
    },
    [pdfToDocxMode]
  );

  const convertAllQueued = async () => {
    if (isConvertingAll) return;
    setIsConvertingAll(true);
    const pending = items.filter((i) => i.status === 'queued' || i.status === 'error');
    for (const item of pending) {
      await convertItem(item);
    }
    setIsConvertingAll(false);
  };

  const downloadSingle = (item: QueueItem) => {
    if (!item.outputBytes) return;
    const mime =
      item.direction === 'pdf-to-docx'
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/pdf';
    triggerFileDownload(item.outputBytes, item.outputFilename, mime);
  };

  const downloadAllZip = async () => {
    const completed = items.filter((i) => i.status === 'done' && i.outputBytes);
    if (completed.length === 0) return;
    const zip = new JSZip();
    for (const item of completed) {
      zip.file(item.outputFilename, item.outputBytes!);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerFileDownload(zipBlob, 'converted_documents.zip', 'application/zip');
  };

  const queuedCount = items.filter((i) => i.status === 'queued' || i.status === 'error').length;
  const doneCount = items.filter((i) => i.status === 'done').length;
  const hasPdfItems =
    direction === 'pdf-to-docx' || items.some((i) => i.direction === 'pdf-to-docx');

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
              <ArrowLeftRight className="h-4 w-4 text-white" aria-hidden="true" />
            </div>
            <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
              PDF ↔ DOCX
            </h1>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        {/* Controls Row: Direction + Quality Mode */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-zinc-950 p-4 sm:flex-row sm:items-center">
          {/* Direction Switcher — matching monochrome active state */}
          <div className="inline-flex rounded-xl border border-white/[0.06] bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setDirection('pdf-to-docx')}
              className={cn(
                'rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm',
                direction === 'pdf-to-docx'
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              PDF → DOCX
            </button>
            <button
              type="button"
              onClick={() => setDirection('docx-to-pdf')}
              className={cn(
                'rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm',
                direction === 'docx-to-pdf'
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              DOCX → PDF
            </button>
          </div>

          {hasPdfItems && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500">Mode:</span>
              <div className="inline-flex rounded-lg border border-white/10 bg-zinc-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setPdfToDocxMode('smart')}
                  title="Reconstructs editable headings, paragraphs, tables, lists & figures"
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    pdfToDocxMode === 'smart'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  Smart Editable
                </button>
                <button
                  type="button"
                  onClick={() => setPdfToDocxMode('visual')}
                  title="Preserves exact visual page layout as high-DPI frames"
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    pdfToDocxMode === 'visual'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  Exact Visual
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Batch Dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            if (e.dataTransfer.files?.length) enqueueFiles(e.dataTransfer.files);
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-10 text-center transition-all duration-200',
            isDragOver
              ? 'border-white/60 bg-white/[0.04]'
              : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700 hover:bg-zinc-900/60'
          )}
        >
          <div
            className={cn(
              'flex h-14 w-14 items-center justify-center rounded-full transition-colors',
              isDragOver ? 'bg-white/15' : 'bg-white/[0.04]'
            )}
          >
            {isDragOver ? (
              <FileUp className="h-7 w-7 animate-bounce text-white" aria-hidden="true" />
            ) : (
              <UploadCloud className="h-7 w-7 text-zinc-400" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-200 sm:text-base">
              Drop{' '}
              <span className="text-white font-semibold">
                {direction === 'pdf-to-docx' ? '.pdf' : '.docx'}
              </span>{' '}
              files here, or click to browse
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {direction === 'pdf-to-docx'
                ? 'Preserves headings, paragraphs, tables & embedded figures'
                : 'Preserves Word formatting, headers, footers, tables & images'}
            </p>
          </div>
          <input
            key={direction}
            ref={inputRef}
            type="file"
            multiple
            accept={
              direction === 'pdf-to-docx'
                ? '.pdf,application/pdf'
                : '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            }
            className="hidden"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              if (e.target.files?.length) enqueueFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {/* Queue List */}
        {items.length > 0 && (
          <div className="rounded-2xl border border-white/[0.08] bg-zinc-950 p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Queue ({items.length})
                </h2>
                <p className="text-xs text-zinc-500">
                  {doneCount} completed · {queuedCount} waiting
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {doneCount > 1 && (
                  <button
                    type="button"
                    onClick={downloadAllZip}
                    className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:bg-zinc-800"
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    Download All (.zip)
                  </button>
                )}

                {queuedCount > 0 && (
                  <button
                    type="button"
                    disabled={isConvertingAll}
                    onClick={convertAllQueued}
                    className="flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-all hover:bg-zinc-200 disabled:opacity-50"
                  >
                    {isConvertingAll && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    {isConvertingAll
                      ? 'Converting…'
                      : `Convert ${queuedCount} File${queuedCount > 1 ? 's' : ''}`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setItems([])}
                  disabled={isConvertingAll}
                  className="rounded-lg px-3 py-2 text-xs text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 disabled:opacity-40"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-zinc-900/50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-300">
                        {item.direction === 'pdf-to-docx' ? 'PDF → DOCX' : 'DOCX → PDF'}
                      </span>
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {item.file.name}
                      </p>
                      <span className="shrink-0 text-xs text-zinc-500">
                        {formatBytes(item.file.size)}
                      </span>
                    </div>

                    <div className="mt-2">
                      {item.status === 'converting' && (
                        <div className="space-y-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className="h-full rounded-full bg-white transition-all duration-200"
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                          <p className="text-xs text-zinc-400">{item.stage}</p>
                        </div>
                      )}

                      {item.status === 'done' && item.outputBytes && (
                        <p className="flex items-center gap-1.5 text-xs text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.outputFilename} ({formatBytes(item.outputBytes.byteLength)})
                        </p>
                      )}

                      {item.status === 'error' && (
                        <p className="flex items-center gap-1.5 text-xs text-rose-400">
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.error}
                        </p>
                      )}

                      {item.status === 'queued' && (
                        <p className="text-xs text-zinc-500">Output: {item.outputFilename}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {(item.status === 'queued' || item.status === 'error') && (
                      <button
                        type="button"
                        onClick={() => convertItem(item)}
                        disabled={isConvertingAll}
                        className="rounded-lg border border-white/15 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 disabled:opacity-40"
                      >
                        Convert
                      </button>
                    )}

                    {item.status === 'done' && (
                      <button
                        type="button"
                        onClick={() => downloadSingle(item)}
                        className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Download
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={`Remove ${item.file.name}`}
                      disabled={item.status === 'converting'}
                      onClick={() => setItems((prev) => prev.filter((q) => q.id !== item.id))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
