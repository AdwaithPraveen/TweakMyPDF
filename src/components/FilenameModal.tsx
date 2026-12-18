import React, { useEffect, useRef, useState } from 'react';
import { Download, FileOutput, Loader2, Trash2, X } from 'lucide-react';
import { cn } from '../lib/utils';
import type { ModalMode } from '../types';

interface FilenameModalProps {
  mode: ModalMode;
  defaultName1: string;
  defaultName2: string;
  selectedCount: number;
  remainingCount: number;
  isGenerating: boolean;
  onConfirm: (name1: string, name2: string) => void;
  onCancel: () => void;
}

const ILLEGAL_CHARS_RE = /[/\\:*?"<>|]/g;

function sanitizeName(raw: string): string {
  return raw.replace(ILLEGAL_CHARS_RE, '');
}

export const FilenameModal: React.FC<FilenameModalProps> = ({
  mode,
  defaultName1,
  defaultName2,
  selectedCount,
  remainingCount,
  isGenerating,
  onConfirm,
  onCancel,
}) => {
  const [name1, setName1] = useState(defaultName1);
  const [name2, setName2] = useState(defaultName2);
  const [sanitized1, setSanitized1] = useState(false);
  const [sanitized2, setSanitized2] = useState(false);
  const firstInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onCancel]);

  const handleName1Change = (val: string) => {
    const cleaned = sanitizeName(val);
    setSanitized1(cleaned !== val);
    setName1(cleaned);
  };

  const handleName2Change = (val: string) => {
    const cleaned = sanitizeName(val);
    setSanitized2(cleaned !== val);
    setName2(cleaned);
  };

  const handleConfirm = () => {
    const n1 = (name1.trim() || defaultName1).replace(/\.pdf$/i, '') + '.pdf';
    const n2 = (name2.trim() || defaultName2).replace(/\.pdf$/i, '') + '.pdf';
    onConfirm(n1, n2);
  };

  const isSplit = mode === 'split';
  const isDelete = mode === 'delete';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="filename-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-white/15 bg-zinc-950 p-6 shadow-2xl shadow-black/80"
        style={{ animation: 'modalIn 0.18s ease-out' }}
      >
        <div className="mb-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full',
                isDelete ? 'bg-rose-500/15' : 'bg-white/10'
              )}
            >
              {isDelete ? (
                <Trash2 className="h-5 w-5 text-rose-400" aria-hidden="true" />
              ) : (
                <FileOutput className="h-5 w-5 text-white" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="filename-modal-title" className="text-lg font-semibold text-white">
                {isSplit ? 'Name your split PDFs' : 'Save edited PDF'}
              </h2>
              <p className="text-xs text-zinc-500">
                {isSplit ? 'Two files will be downloaded' : 'One file will be downloaded'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onCancel}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="filename-input-1"
              className="mb-1.5 flex items-center gap-2 text-xs font-medium text-zinc-400"
            >
              {isSplit ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                  Color pages PDF
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
                  Output PDF filename
                </>
              )}
            </label>
            <input
              id="filename-input-1"
              ref={firstInputRef}
              type="text"
              value={name1}
              onChange={(e) => handleName1Change(e.target.value)}
              onBlur={() => {
                if (!name1.trim()) {
                  setName1(defaultName1);
                  setSanitized1(false);
                }
              }}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none transition-colors focus:border-white/40"
            />
            <p className="mt-1 text-xs text-zinc-500">
              {selectedCount} page{selectedCount !== 1 ? 's' : ''}
            </p>
            {sanitized1 && (
              <p className="mt-0.5 text-xs text-amber-400">Invalid characters removed</p>
            )}
          </div>

          {isSplit && (
            <div>
              <label
                htmlFor="filename-input-2"
                className="mb-1.5 flex items-center gap-2 text-xs font-medium text-zinc-400"
              >
                <span className="h-2 w-2 rounded-full bg-zinc-400" aria-hidden="true" />
                B&amp;W pages PDF
              </label>
              <input
                id="filename-input-2"
                type="text"
                value={name2}
                onChange={(e) => handleName2Change(e.target.value)}
                onBlur={() => {
                  if (!name2.trim()) {
                    setName2(defaultName2);
                    setSanitized2(false);
                  }
                }}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none transition-colors focus:border-white/40"
              />
              <p className="mt-1 text-xs text-zinc-500">
                {remainingCount} page{remainingCount !== 1 ? 's' : ''}
              </p>
              {sanitized2 && (
                <p className="mt-0.5 text-xs text-amber-400">Invalid characters removed</p>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isGenerating}
            className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            id="filename-modal-confirm"
            onClick={handleConfirm}
            disabled={isGenerating}
            className={cn(
              'flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition-all duration-150 active:scale-[0.98]',
              isGenerating
                ? 'cursor-not-allowed bg-zinc-700 text-zinc-400'
                : 'bg-white text-zinc-950 hover:bg-zinc-200'
            )}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download File{isSplit ? 's' : ''}
              </>
            )}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes modalIn {
          from { transform: scale(0.95); opacity: 0; }
          to   { transform: scale(1);    opacity: 1; }
        }
      `}</style>
    </div>
  );
};

interface DeleteConfirmModalProps {
  pageCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  pageCount,
  onConfirm,
  onCancel,
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    btnRef.current?.focus();
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="w-full max-w-sm rounded-t-2xl sm:rounded-2xl border border-white/15 bg-zinc-950 p-6 shadow-2xl shadow-black/80"
        style={{ animation: 'modalIn 0.18s ease-out' }}
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/15">
            <Trash2 className="h-5 w-5 text-rose-400" aria-hidden="true" />
          </div>
          <h2 id="delete-confirm-title" className="text-base font-semibold text-white">
            Delete {pageCount} page{pageCount !== 1 ? 's' : ''}?
          </h2>
        </div>
        <p className="mb-6 text-sm text-zinc-400">
          They will be removed from your working PDF. You can re-upload the original file anytime.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Cancel
          </button>
          <button
            ref={btnRef}
            type="button"
            id="delete-confirm-btn"
            onClick={onConfirm}
            className="flex items-center gap-2 rounded-lg bg-rose-500 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-600 transition-colors active:scale-[0.98]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove Pages
          </button>
        </div>
      </div>
    </div>
  );
};
