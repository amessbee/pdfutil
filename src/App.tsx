import { useEffect, useMemo, useState } from "react";
import InsertPagesModal from "./components/InsertPagesModal";
import Sidebar from "./components/Sidebar";
import StatusBar from "./components/StatusBar";
import ThumbnailGrid from "./components/ThumbnailGrid";
import Toolbar from "./components/Toolbar";
import { renderPdfThumbnail } from "./lib/pdf";
import { usePdfStore } from "./store/usePdfStore";

interface FileWithPath extends File {
  path?: string;
}

export default function App() {
  const {
    document: pdfDocument,
    selectedPageIds,
    zoom,
    theme,
    status,
    history,
    future,
    isDraggingFile,
    fullPreviewPageId,
    setDraggingFile,
    setTheme,
    openDocument,
    selectPage,
    setZoom,
    reorderSelectedPages,
    deleteSelectedPages,
    rotateSelectedPages,
    insertFromPdf,
    exportSelection,
    saveCurrentPdf,
    undo,
    redo,
    showPreview,
  } = usePdfStore();

  const [showInsertModal, setShowInsertModal] = useState(false);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  const handleOpen = async () => {
    const result = await window.pdfDesktop.openPdf();
    if (!result) {
      return;
    }
    await openDocument({
      fileName: result.fileName,
      filePath: result.filePath,
      bytes: result.buffer,
    });
  };

  const handleSave = async () => {
    if (!pdfDocument) {
      return;
    }

    const bytes = await saveCurrentPdf();
    if (!bytes) {
      return;
    }

    await window.pdfDesktop.savePdf(
      pdfDocument.fileName.replace(/\.pdf$/i, "") + "-edited.pdf",
      bytes,
    );
  };

  const handleExtract = async () => {
    if (!pdfDocument) {
      return;
    }

    const bytes = await exportSelection();
    if (!bytes) {
      return;
    }

    await window.pdfDesktop.savePdf(
      pdfDocument.fileName.replace(/\.pdf$/i, "") + "-extracted.pdf",
      bytes,
    );
  };

  useEffect(() => {
    window.document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const onDragOver = (event: DragEvent) => {
      event.preventDefault();
      setDraggingFile(true);
    };

    const onDrop = (event: DragEvent) => {
      event.preventDefault();
      setDraggingFile(false);
      const file = event.dataTransfer?.files?.[0] as FileWithPath | undefined;
      if (!file || !file.name.toLowerCase().endsWith(".pdf")) {
        return;
      }

      void file.arrayBuffer().then((buffer) =>
        openDocument({
          fileName: file.name,
          filePath: file.path,
          bytes: new Uint8Array(buffer),
        }),
      );
    };

    const onDragLeave = () => setDraggingFile(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "z" &&
        !event.shiftKey
      ) {
        event.preventDefault();
        undo();
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        ((event.key.toLowerCase() === "z" && event.shiftKey) ||
          event.key.toLowerCase() === "y")
      ) {
        event.preventDefault();
        redo();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void handleSave();
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelectedPages();
      }
    };

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [
    deleteSelectedPages,
    exportSelection,
    openDocument,
    redo,
    saveCurrentPdf,
    setDraggingFile,
    undo,
    pdfDocument,
  ]);

  useEffect(() => {
    const page = pdfDocument?.pages.find(
      (candidate) => candidate.id === fullPreviewPageId,
    );
    const pageIndex = page
      ? (pdfDocument?.pages.findIndex(
          (candidate) => candidate.id === page.id,
        ) ?? -1)
      : -1;
    if (!pdfDocument || !page || pageIndex < 0) {
      setPreviewSrc(null);
      return;
    }

    let cancelled = false;
    void renderPdfThumbnail(pdfDocument.bytes, pageIndex + 1, 1.2).then(
      (value) => {
        if (!cancelled) {
          setPreviewSrc(value);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [pdfDocument, fullPreviewPageId]);

  const content = useMemo(() => {
    if (!pdfDocument) {
      return (
        <div className="empty-state">
          <div className="empty-orb" />
          <p className="eyebrow">Advanced PDF manipulation</p>
          <h2>Open a document or drop one anywhere in the window</h2>
          <p className="muted">
            Reorder pages, extract selections, insert ranges from another PDF,
            and export a clean result.
          </p>
          <button
            className="primary hero-button"
            onClick={() => void handleOpen()}
          >
            Choose PDF
          </button>
        </div>
      );
    }

    return (
      <ThumbnailGrid
        bytes={pdfDocument.bytes}
        pages={pdfDocument.pages}
        selectedPageIds={selectedPageIds}
        zoom={zoom}
        onSelect={selectPage}
        onReorder={reorderSelectedPages}
        onPreview={showPreview}
      />
    );
  }, [pdfDocument, selectedPageIds, zoom]);

  return (
    <div className="app-shell">
      <Toolbar
        canUndo={history.length > 0}
        canRedo={future.length > 0}
        hasDocument={Boolean(pdfDocument)}
        hasSelection={selectedPageIds.length > 0}
        theme={theme}
        onOpen={() => void handleOpen()}
        onSave={() => void handleSave()}
        onExtract={() => void handleExtract()}
        onDelete={deleteSelectedPages}
        onUndo={undo}
        onRedo={redo}
        onRotateLeft={() => rotateSelectedPages(-90)}
        onRotateRight={() => rotateSelectedPages(90)}
        onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
        onShowInsert={() => setShowInsertModal(true)}
      />

      <div className="workspace-shell">
        <Sidebar
          document={pdfDocument}
          selectedCount={selectedPageIds.length}
          zoom={zoom}
          onZoomIn={() => setZoom(zoom + 0.1)}
          onZoomOut={() => setZoom(zoom - 0.1)}
        />

        <main className="canvas-shell">
          {content}
          {isDraggingFile ? (
            <div className="drop-overlay">
              <div className="drop-card">
                <p className="eyebrow">Drop to open</p>
                <h3>Import a PDF into the workspace</h3>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      <StatusBar status={status} />

      <InsertPagesModal
        open={showInsertModal}
        maxPosition={pdfDocument?.pages.length ?? 0}
        onClose={() => setShowInsertModal(false)}
        onInsert={insertFromPdf}
      />

      {fullPreviewPageId && previewSrc ? (
        <div className="modal-backdrop" onClick={() => showPreview(null)}>
          <div
            className="preview-card"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <p className="eyebrow">Page Preview</p>
                <h2>Focused view</h2>
              </div>
              <button className="icon-button" onClick={() => showPreview(null)}>
                Close
              </button>
            </div>
            <img
              src={previewSrc}
              alt="Full page preview"
              className="preview-image"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
