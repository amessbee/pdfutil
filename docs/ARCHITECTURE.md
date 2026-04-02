# Architecture

This document explains how the app is split across Electron, the React renderer, the PDF manipulation layer, and the Zustand store.

## High-Level Overview

```mermaid
flowchart LR
    User[User] --> UI[React UI]
    UI --> Store[Zustand Store]
    Store --> PdfLib[PDF Domain Helpers]
    UI --> Bridge[Preload Bridge]
    Bridge --> Main[Electron Main Process]
    Main --> OS[Native Dialogs and File System]
    PdfLib --> PdfJs[PDF.js Rendering]
    PdfLib --> PdfLibCore[pdf-lib Editing]
```

## Runtime Boundaries

- `electron/main.ts`: owns the desktop window, native dialogs, and filesystem access.
- `electron/preload.cts`: exposes a narrow renderer-safe API to the browser context.
- `src/App.tsx` and `src/components/*`: render the interface and translate user gestures into store actions.
- `src/store/usePdfStore.ts`: contains the editing workflow and history model.
- `src/lib/pdf.ts`: owns PDF parsing, rendering helpers, and output generation.

## Design Goals

- Keep Electron privileges outside the React renderer.
- Keep PDF operations pure or close to pure where possible.
- Keep the UI declarative and state-driven.
- Keep edits reversible through undo and redo history.
- Keep the source file immutable during the editing session.

## Main Process Flow

```mermaid
sequenceDiagram
    participant User
    participant Renderer
    participant Preload
    participant Main
    participant OS

    User->>Renderer: Click Open or Save
    Renderer->>Preload: window.pdfDesktop.*
    Preload->>Main: ipcRenderer.invoke(...)
    Main->>OS: Native dialog or file read/write
    OS-->>Main: Result or bytes
    Main-->>Preload: Response
    Preload-->>Renderer: Promise result
```

## Renderer State Flow

```mermaid
flowchart TD
    A[User interaction] --> B[Component handler]
    B --> C[Zustand action]
    C --> D[PDF helper]
    D --> E[New page model or output bytes]
    E --> C
    C --> F[Updated store state]
    F --> G[React rerender]
```

## Document Model

The renderer keeps a working representation of the open PDF.

- `document.bytes`: the current PDF byte source used for rendering or as the base for output generation
- `document.pages`: the working page list used for order, rotation, and selection
- `page.originalIndex`: the source page index that a thumbnail or export operation should read from
- `page.rotation`: the current working rotation for that page

This model lets the UI reorder and rotate pages without mutating the source file on disk.

## Undo and Redo Strategy

Undo history is tracked as snapshots of the `pages` array, not as diffs. That keeps the logic simple and reliable for page-level operations.

Tradeoff:

- Pros: easy to reason about and stable for reorder/delete/rotate operations
- Cons: larger memory footprint for very long editing sessions

## Rendering Strategy

- PDF.js is used only for thumbnail and preview rendering.
- `pdf-lib` is used for structural PDF writes such as export, rotation persistence, and page insertion.
- Thumbnails are lazy-rendered with `IntersectionObserver`.
- Parsed PDF.js documents are cached by byte buffer to reduce repeated document creation.

## Security Model

- `contextIsolation` is enabled.
- `nodeIntegration` is disabled in the renderer.
- The renderer receives only the preload API methods it needs.
- Native file access is routed through IPC handlers in the main process.

## Important Invariants

- The renderer never reads files directly from Node APIs.
- The source file is never modified in place.
- The thumbnail grid order is the authoritative working order.
- Exported output is always rebuilt from the working page model.

## Module Map

- [electron/main.ts](../electron/main.ts)
- [electron/preload.cts](../electron/preload.cts)
- [src/App.tsx](../src/App.tsx)
- [src/store/usePdfStore.ts](../src/store/usePdfStore.ts)
- [src/lib/pdf.ts](../src/lib/pdf.ts)
- [src/components/ThumbnailGrid.tsx](../src/components/ThumbnailGrid.tsx)
