import React, { useCallback, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  FileUp,
  UploadCloud,
} from 'lucide-react';
import { cn } from '../lib/utils';

interface DropzoneProps {
  title?: string;
  subtitle?: string;
  onFileDrop: (file: File) => void;
  onBackHome?: () => void;
}

type DropState = 'idle' | 'hover' | 'drag' | 'invalid';

export const Dropzone: React.FC<DropzoneProps> = ({
  title = 'Drop your PDF here, or click to browse',
  subtitle = 'Processed locally in your browser',
  onFileDrop,
  onBackHome,
}) => {
  const [dropState, setDropState] = useState<DropState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf')) {
        setDropState('invalid');
        setErrorMsg('Only PDF files are supported');
        setTimeout(() => {
          setDropState('idle');
          setErrorMsg(null);
        }, 2000);
        return;
      }
      onFileDrop(file);
    },
    [onFileDrop]
  );

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDropState('drag');
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDropState('idle');
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
    else setDropState('idle');
  };

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  };

  const isDrag = dropState === 'drag';
  const isInvalid = dropState === 'invalid';
  const isHover = dropState === 'hover';

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#050505] px-4">
      {onBackHome && (
        <button
          type="button"
          onClick={onBackHome}
          className="absolute left-4 top-4 sm:left-6 sm:top-5 flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Home
        </button>
      )}

      <div
        role="button"
        tabIndex={0}
        aria-label="Drop a PDF file or click to browse"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onMouseEnter={() => dropState === 'idle' && setDropState('hover')}
        onMouseLeave={() => dropState === 'hover' && setDropState('idle')}
        className={cn(
          'w-full max-w-2xl cursor-pointer select-none',
          'rounded-2xl border-2 border-dashed p-12 sm:p-16',
          'flex flex-col items-center justify-center gap-5',
          'transition-all duration-200 outline-none',
          'focus-visible:ring-2 focus-visible:ring-white/40',
          {
            'border-zinc-800 bg-zinc-950/70': dropState === 'idle',
            'border-zinc-700 bg-zinc-900/70 scale-[1.01]': isHover,
            'border-white/60 bg-white/[0.04]': isDrag,
            'border-rose-500 bg-rose-500/5 animate-shake': isInvalid,
          }
        )}
      >
        <div
          className={cn(
            'flex items-center justify-center rounded-full p-5 transition-colors duration-200',
            isDrag ? 'bg-white/15' : 'bg-white/[0.04]'
          )}
        >
          {isDrag ? (
            <FileUp className="h-12 w-12 animate-bounce text-white" aria-hidden="true" />
          ) : isInvalid ? (
            <AlertCircle className="h-12 w-12 text-rose-400" aria-hidden="true" />
          ) : (
            <UploadCloud
              className={cn(
                'h-12 w-12 transition-colors duration-200',
                isHover ? 'text-zinc-200' : 'text-zinc-500'
              )}
              aria-hidden="true"
            />
          )}
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-base font-medium text-zinc-100">
            {isInvalid ? errorMsg : isDrag ? 'Release to upload' : title}
          </p>
          {!isInvalid && <p className="text-xs text-zinc-500">{subtitle}</p>}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={onInputChange}
        aria-hidden="true"
      />
    </div>
  );
};
