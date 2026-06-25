---
title: PDF Util — Desktop PDF Page Manager
layout: default
---

# PDF Util

A lightweight desktop app for page-level PDF management — built with Electron, React, and TypeScript.

## What it does

| Operation | Description |
|-----------|-------------|
| Reorder pages | Drag-and-drop thumbnail grid |
| Delete pages | Select one or many pages and remove them |
| Extract pages | Export a page range as a new PDF |
| Insert pages | Pull a range from another PDF into the current document |
| Rotate pages | 90° clockwise/counter-clockwise per page |
| Preview | Full-resolution page preview panel |
| Export | Save the rebuilt PDF to disk |

Undo/redo is supported for all page operations.

## Tech stack

- **Electron** — desktop shell and native dialogs
- **React + TypeScript** — UI components
- **Zustand** — application state, history, and undo/redo
- **pdf-lib** — page editing and PDF export
- **PDF.js** — thumbnail rendering and page preview
- **dnd-kit** — drag-and-drop page reordering

## Quick start

```bash
npm install

# Run in development (Electron + Vite dev server)
npm run dev

# Build distributable
npm run build
```

## Documentation

- [User Guide](docs/USER_GUIDE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Developer Guide](docs/DEVELOPER_GUIDE.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)

---

[View on GitHub](https://github.com/amessbee/pdfutil)
