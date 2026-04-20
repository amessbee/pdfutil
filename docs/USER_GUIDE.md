# User Guide

PDF Util is a desktop workspace for page-level PDF editing. It is optimized for rearranging, extracting, rotating, inserting, previewing, and exporting pages rather than editing text content inside a PDF.

## What You Can Do

- Open a PDF from the native file picker
- Drag a PDF file into the window to open it
- Select one or multiple pages
- Reorder pages by dragging thumbnails
- Rotate selected pages left or right
- Delete selected pages
- Extract selected pages into a new PDF
- Add all pages from another PDF to the beginning or end of the current document
- Insert pages from another PDF at a chosen position
- Preview a page at a larger size
- Save the current page arrangement as a new PDF
- Undo and redo page-level changes

## Opening a Document

Use one of these entry points:

1. Click `Open` in the toolbar.
2. Drop a `.pdf` file anywhere in the window.

When a document loads successfully, the thumbnail grid becomes the main editing surface.

If a document is already open and you drop another PDF, the app asks whether to:

- replace the current PDF
- add the dropped PDF to the beginning
- add the dropped PDF to the end

## Selecting Pages

- Click a page to select it.
- Hold `Cmd` on macOS or `Ctrl` on Windows/Linux and click to add or remove a page from the current selection.
- Hold `Shift` and click another page to extend the selection across a range.

The sidebar shows the current selection count.

## Reordering Pages

Drag a thumbnail and drop it onto the target position in the grid. The thumbnail order in the workspace is the order that will be used when the PDF is exported.

Important note:

- Reordering changes page order in the working model first.
- The source file is never edited in place.
- The new order is written only when you save or export.

## Rotating Pages

Select one or more pages, then use `Rotate Left` or `Rotate Right` in the toolbar. Rotation is tracked in the working model and will be applied to the exported PDF.

## Adding Another PDF

Use `Add PDF` in the toolbar to:

1. Choose whether the imported PDF should go at the beginning or end.
2. Choose the source PDF.

Every page from the selected PDF is added to the current working document in one step.

## Inserting Pages From Another PDF

Use `Insert` in the toolbar to:

1. Choose a second PDF.
2. Enter a page range such as `3` or `3-7`.
3. Choose the insertion position.

The inserted pages become part of the current working document.

## Extracting Pages

Select the pages to extract, then click `Extract`. A new PDF containing only those selected pages will be created through the native save dialog.

## Deleting Pages

Select pages and click `Delete`, or press `Delete` or `Backspace`.

The app blocks deleting all pages at once because a document must retain at least one page in the editor.

## Previewing a Page

Double-click a thumbnail to open a larger preview. The preview reflects the current page rotation from the editor.

## Saving the Current Document

Click `Save` or press `Cmd/Ctrl+S`. PDF Util builds a new PDF using the current page order and rotation values, then asks where to save it.

## Keyboard Shortcuts

- `Cmd/Ctrl+S`: Save
- `Cmd/Ctrl+Z`: Undo
- `Cmd/Ctrl+Shift+Z`: Redo on macOS
- `Cmd/Ctrl+Y`: Redo on Windows/Linux
- `Delete` or `Backspace`: Delete selected pages

## Status Messages

The status bar at the bottom reports what the app is doing:

- `loading`: the app is opening a PDF or performing a larger document operation
- `success`: the last action completed successfully
- `error`: the last action failed and needs attention
- `idle`: the app is ready for the next action

## Typical Workflow

1. Open a PDF.
2. Select and reorder pages.
3. Rotate or delete the pages you do not want.
4. Insert pages from a second PDF if needed.
5. Preview the final layout.
6. Save the rebuilt PDF to a new file.

## Current Limits

- The app is designed for page operations, not editing text or annotations.
- Very large PDFs can still be heavy because thumbnails and previews require rendering.
- The source PDF on disk is not mutated directly.

## Troubleshooting

See [docs/TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for known problems and recovery steps.
