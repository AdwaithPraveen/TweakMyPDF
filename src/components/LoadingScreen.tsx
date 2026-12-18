import React from 'react';
import { FileText } from 'lucide-react';

interface LoadingScreenProps {
  filename: string;
  fileSizeMB: string;
  stage: 'reading' | 'rendering' | 'analyzing';
  progress: number;
}

const STAGE_LABELS: Record<LoadingScreenProps['stage'], string> = {
  reading: 'Sniffing the bytes (respectfully)…',
  rendering: 'Convincing pixels to stand in a neat line…',
  analyzing: 'Hunting down pricey color ink…',
};

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  filename,
  fileSizeMB,
  stage,
  progress,
}) => {
  const pct = Math.min(100, Math.round(progress * 100));

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050505] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-zinc-950 p-8 shadow-2xl shadow-black/70 flex flex-col items-center gap-5">
        <div className="flex items-center gap-3 w-full">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05]">
            <FileText className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-zinc-100">{filename}</p>
            <p className="text-xs text-zinc-500">{fileSizeMB} MB</p>
          </div>
        </div>

        <div className="w-full">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-white transition-all duration-300"
              style={{ width: `${pct}%` }}
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <p className="text-xs text-zinc-400">{STAGE_LABELS[stage]}</p>
            <p className="text-xs tabular-nums text-zinc-500">{pct}%</p>
          </div>
        </div>
      </div>
    </div>
  );
};
