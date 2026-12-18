# PROJECT CONTEXT

## Stack
- Vite + React + TypeScript + Tailwind CSS + Lucide Icons
- `pdf-lib` (PDF creation, deletion, splitting)
- `pdfjs-dist` (Canvas thumbnail rendering & color pixel scanning)

## State Model
- `pdfDoc`: Loaded pdf-lib document.
- `pages`: Array of { pageNum: number, thumbnailUri: string, isColor: boolean, selected: boolean, angle: number }
- `selectedPages`: Set<number> of page numbers currently selected.