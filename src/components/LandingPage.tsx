import React from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  FileStack,
  FileText,
  Hash,
  Image as ImageIcon,
  Layers,
  Minimize2,
  Scissors,
} from 'lucide-react';
import { Interactive3DBackground } from './Interactive3DBackground';
import type { AppTool } from '../types';

export type ConverterDirection = 'pdf-to-docx' | 'docx-to-pdf';

interface LandingPageProps {
  onSelectTool: (tool: AppTool, direction?: ConverterDirection) => void;
}

interface ToolCardSpec {
  id: Exclude<AppTool, 'home' | 'converter'>;
  title: string;
  description: string;
  tag?: string;
  icon: React.ReactNode;
}

const STUDENT_TOOLS: ToolCardSpec[] = [
  {
    id: 'split',
    title: 'Color & B&W Splitter',
    description: 'Separate color & B&W pages with ₹1 / ₹5 print savings.',
    tag: '₹1 · ₹5',
    icon: <Scissors className="h-4.5 w-4.5 text-zinc-200" aria-hidden="true" />,
  },
  {
    id: 'organize',
    title: 'Delete, Rotate & Reorder',
    description: 'Remove, rotate, and rearrange PDF pages.',
    icon: <Layers className="h-4.5 w-4.5 text-zinc-200" aria-hidden="true" />,
  },
  {
    id: 'merge',
    title: 'Merge PDFs',
    description: 'Combine multiple PDFs in custom order.',
    icon: <FileStack className="h-4.5 w-4.5 text-zinc-200" aria-hidden="true" />,
  },
  {
    id: 'compress',
    title: 'Compress PDF',
    description: 'Reduce file size for portal upload limits.',
    icon: <Minimize2 className="h-4.5 w-4.5 text-zinc-200" aria-hidden="true" />,
  },
  {
    id: 'images',
    title: 'Images ↔ PDF',
    description: 'Convert photo scans to PDF or export pages.',
    icon: <ImageIcon className="h-4.5 w-4.5 text-zinc-200" aria-hidden="true" />,
  },
  {
    id: 'page-numbers',
    title: 'Add Page Numbers',
    description: 'Number assignments, lab records & reports.',
    icon: <Hash className="h-4.5 w-4.5 text-zinc-200" aria-hidden="true" />,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onSelectTool }) => {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#050505] text-zinc-100">
      {/* Interactive 3D Monochrome Background */}
      <Interactive3DBackground />

      {/* Minimal Header */}
      <header className="relative z-10 mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-zinc-900">
            <FileText className="h-4 w-4 text-white" aria-hidden="true" />
          </div>
          <span className="text-base font-semibold tracking-tight text-white">
            TweakMyPDF
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        {/* Minimalistic Hero */}
        <div className="mx-auto mb-12 max-w-xl text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            PDFs, tweaked without the tears.
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Convert, split, squish, and untangle your documents right in your browser — no sign-ups, no cloud uploads, and no paywall just to delete a blank page.
          </p>
        </div>

        {/* BIGGER FEATURED CARD — PDF <-> DOCX Converter */}
        <section aria-label="PDF and Word Converter" className="mb-6">
          <div
            role="button"
            tabIndex={0}
            onClick={() => onSelectTool('converter', 'pdf-to-docx')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectTool('converter', 'pdf-to-docx');
              }
            }}
            className="group cursor-pointer rounded-2xl border border-white/15 bg-zinc-950/75 p-8 backdrop-blur-xl transition-all duration-200 hover:border-white/30 hover:bg-zinc-900/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 sm:p-10"
          >
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05]">
                  <ArrowLeftRight className="h-5 w-5 text-white" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                    PDF ↔ DOCX
                  </h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    High-precision document conversion
                  </p>
                </div>
              </div>

              {/* Matching-color PDF -> DOCX & DOCX -> PDF buttons */}
              <div
                className="flex flex-col gap-3 sm:flex-row"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  id="landing-btn-pdf-to-docx"
                  onClick={() => onSelectTool('converter', 'pdf-to-docx')}
                  className="flex items-center justify-center gap-2.5 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-zinc-950 transition-all duration-150 hover:bg-zinc-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <span>PDF → DOCX</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  id="landing-btn-docx-to-pdf"
                  onClick={() => onSelectTool('converter', 'docx-to-pdf')}
                  className="flex items-center justify-center gap-2.5 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-zinc-950 transition-all duration-150 hover:bg-zinc-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <span>DOCX → PDF</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* TOOLS GRID */}
        <section aria-label="PDF Tools">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {STUDENT_TOOLS.map((tool) => (
              <button
                key={tool.id}
                id={`landing-tool-${tool.id}`}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-zinc-950/75 p-5 text-left backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-zinc-900/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] transition-colors group-hover:bg-white/[0.08]">
                      {tool.icon}
                    </div>
                    {tool.tag && (
                      <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium tabular-nums text-zinc-400">
                        {tool.tag}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-white">
                    {tool.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 group-hover:text-zinc-400">
                    {tool.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-all group-hover:gap-2 group-hover:text-white">
                  <span>Open</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
              </button>
            ))}
          </div>
        </section>

        <footer className="mt-12 text-center text-xs text-zinc-600">
          TweakMyPDF · Made for anyone who refuses to pay a monthly subscription just to delete page 4.
        </footer>
      </main>
    </div>
  );
};
