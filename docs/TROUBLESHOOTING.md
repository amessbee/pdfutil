# Troubleshooting

## The app opens but no PDF is loaded

- Confirm the selected file is a valid `.pdf`.
- Try opening the same file from the toolbar instead of drag-and-drop.
- Check the status bar for an error message.

## Drag-and-drop does not open a file

- Drop the file inside the app window, not the terminal or editor.
- Make sure the file extension is `.pdf`.
- If Finder drag-and-drop still fails, use `Open` and verify the file loads through the native dialog.

## Reordering pages looks like it snaps back

That usually indicates the thumbnail render path is still reading from the wrong source page number. The working model should render from each page's source index, not the current grid slot.

## Rotation buttons seem to do nothing

- Make sure one or more pages are selected.
- The visual rotation is applied to the thumbnail and preview immediately.
- The actual PDF file on disk is updated only after you save/export.

## Save works but the source file is unchanged

This is expected. PDF Util always writes a new output PDF rather than mutating the original source file.

## The renderer becomes unresponsive

- Large PDFs can take time to render, especially with many visible thumbnails.
- Close the document and reopen it if the window does not recover.
- Try a smaller document to confirm whether the issue is size-related.

## Build succeeds but `npm run dev` fails

Check for these common causes:

- the Vite dev server is not starting on port `5173`
- the Electron watcher has not emitted `dist-electron/electron/main.js` yet
- a previous Electron process is still running

## Where to Look for More Detail

- User usage instructions: [docs/USER_GUIDE.md](./USER_GUIDE.md)
- Architecture notes: [docs/ARCHITECTURE.md](./ARCHITECTURE.md)
- Contributor guidance: [docs/DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md)
