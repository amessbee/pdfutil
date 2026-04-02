# Developer Guide

This guide is for contributors working on the desktop app implementation.

## Local Setup

Requirements:

- Node.js 18 or newer
- npm 10 or newer

Install dependencies:

```bash
npm install
```

Start development:

```bash
npm run dev
```

Production build:

```bash
npm run build
```

## Development Scripts

- `npm run dev`: runs the Vite renderer, Electron TypeScript watcher, and launches Electron against the dev server
- `npm run build`: compiles Electron files and builds the Vite renderer bundle
- `npm start`: runs the built Electron app

## Source Layout

```text
electron/
  main.ts          Electron window lifecycle, dialogs, IPC handlers
  preload.cts      Safe renderer bridge

src/
  App.tsx          App shell and top-level coordination
  main.tsx         Renderer entry point
  styles.css       Global application styling
  components/      Presentational UI building blocks
  lib/pdf.ts       PDF parsing, render helpers, and write operations
  store/           Application state and editing workflow
  types/           Shared renderer types
```

## How Editing Works

1. The main process opens a PDF and returns bytes to the renderer.
2. `loadPdfModel` builds a page model with dimensions, source indices, and initial rotations.
3. The store owns the current page order and selection state.
4. UI components dispatch store actions for reorder, rotate, delete, insert, extract, and save.
5. Export operations rebuild a new PDF from the current page model.

## State Model

The central store lives in [src/store/usePdfStore.ts](../src/store/usePdfStore.ts).

Key state fields:

- `document`: current working document model or `null`
- `selectedPageIds`: current selection set in display order
- `anchorPageId`: selection anchor for shift-range selection
- `history` and `future`: undo/redo snapshots
- `isDraggingFile`: drives the file-drop overlay
- `fullPreviewPageId`: controls preview modal visibility

## PDF Data Ownership

The codebase deliberately separates two concerns:

- Page image rendering for the UI
- Structural PDF writing for export

PDF.js is used for the first and `pdf-lib` is used for the second.

This keeps preview rendering fast enough for a thumbnail workspace while still allowing precise output generation.

## Common Extension Points

### Add a new toolbar action

1. Add a button prop in [src/components/Toolbar.tsx](../src/components/Toolbar.tsx).
2. Wire the action in [src/App.tsx](../src/App.tsx).
3. Implement state changes in [src/store/usePdfStore.ts](../src/store/usePdfStore.ts).
4. Add any document transformation helper in [src/lib/pdf.ts](../src/lib/pdf.ts) if needed.

### Add a new PDF transformation

1. Model the page or document change in `src/lib/pdf.ts`.
2. Expose it through a store action.
3. Update UI affordances and status messages.
4. Make sure undo/redo snapshots still capture the change.

### Add a new native desktop capability

1. Add an IPC handler in [electron/main.ts](../electron/main.ts).
2. Expose it through [electron/preload.cts](../electron/preload.cts).
3. Add the renderer type to [src/vite-env.d.ts](../src/vite-env.d.ts).
4. Call it from the renderer.

## Conventions

- Keep Electron APIs out of the renderer except through preload.
- Keep UI components focused on rendering and event wiring.
- Put document mutation logic in store actions and PDF helpers.
- Prefer explicit status messages for long-running or failure-prone actions.
- Avoid hidden mutations of the source PDF bytes.

## Known Design Decisions

- History stores full page-array snapshots because the feature set is page-oriented and the implementation is simpler than maintaining inverse operations.
- Thumbnail rendering is lazy and cached because rendering every page at once is too expensive for larger PDFs.
- Export writes a new file every time because overwriting the source PDF would make recovery and undo semantics brittle.

## Developer Troubleshooting

### `npm run dev` launches Vite but not Electron

Check that `dist-electron/electron/main.js` exists and that the Electron TypeScript watcher has completed its first compile.

### The renderer shows `window.pdfDesktop` is undefined

That usually means preload failed to build or load. Confirm the app is loading `preload.cjs` and that `tsconfig.electron.json` includes `.cts` files.

### Drag-and-drop looks broken after reorder

Verify that thumbnails are rendered from `page.originalIndex` instead of the current grid index.

### Build passes but dev logs are noisy

Some browser extension or DevTools autofill warnings may appear in development and are not necessarily app defects.

## Suggested Future Improvements

- Add automated tests for page reorder, rotate, delete, and insert flows
- Split the renderer bundle to reduce the Vite chunk-size warning
- Add integration tests around preload and IPC contracts
