import { useEffect, useMemo, useRef, useState } from "react";
import DropImportModal from "./components/DropImportModal";
import InsertPagesModal from "./components/InsertPagesModal";
import Sidebar from "./components/Sidebar";
import StatusBar from "./components/StatusBar";
import ThumbnailGrid from "./components/ThumbnailGrid";
import Toolbar from "./components/Toolbar";
import { renderPdfThumbnail } from "./lib/pdf";
import { usePdfStore } from "./store/usePdfStore";

type InsertModalMode = "all" | "range";

interface DroppedPdfPayload {
  fileName: string;
  filePath: string;
  bytes: Uint8Array;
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
    setStatus,
    showPreview,
  } = usePdfStore();

  const [showInsertModal, setShowInsertModal] = useState(false);
  const [insertModalMode, setInsertModalMode] =
    useState<InsertModalMode>("range");
  const [droppedPdf, setDroppedPdf] = useState<DroppedPdfPayload | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const dragDepthRef = useRef(0);
  const previewPage = pdfDocument?.pages.find(
    (candidate) => candidate.id === fullPreviewPageId,
  );

  const handleOpen = async () => {
    try {
      const result = await window.pdfDesktop.openPdf();
      if (!result) {
        return;
      }
      await openDocument({
        fileName: result.fileName,
        filePath: result.filePath,
        bytes: result.buffer,
      });
    } catch (error) {
      setStatus({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "Failed to open the selected PDF.",
      });
    }
  };

  const handleSave = async () => {
    if (!pdfDocument) {
      return;
    }

    try {
      const bytes = await saveCurrentPdf();
      if (!bytes) {
        return;
      }

      await window.pdfDesktop.savePdf(
        pdfDocument.fileName.replace(/\.pdf$/i, "") + "-edited.pdf",
        bytes,
      );
    } catch (error) {
      setStatus({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "Failed to save the modified PDF.",
      });
    }
  };

  const handleExtract = async () => {
    if (!pdfDocument) {
      return;
    }

    try {
      const bytes = await exportSelection();
      if (!bytes) {
        return;
      }

      await window.pdfDesktop.savePdf(
        pdfDocument.fileName.replace(/\.pdf$/i, "") + "-extracted.pdf",
        bytes,
      );
    } catch (error) {
      setStatus({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "Failed to extract the selected pages.",
      });
    }
  };

  const handleDropReplace = async (file: DroppedPdfPayload) => {
    await openDocument({
      fileName: file.fileName,
      filePath: file.filePath,
      bytes: file.bytes,
    });
  };

  const handleDropInsert = async (
    file: DroppedPdfPayload,
    position: "start" | "end",
  ) => {
    if (!pdfDocument) {
      await handleDropReplace(file);
      return;
    }

    await insertFromPdf({
      fileName: file.fileName,
      filePath: file.filePath,
      bytes: file.bytes,
      pageMode: "all",
      position: position === "start" ? 0 : pdfDocument.pages.length,
    });
  };

  useEffect(() => {
    window.document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      event.preventDefault();
      const message =
        event.reason instanceof Error
          ? event.reason.message
          : String(event.reason ?? "Unexpected async error");
      setStatus({ kind: "error", message });
      console.error("Unhandled promise rejection:", event.reason);
    };

    const handleGlobalError = (event: ErrorEvent) => {
      const message =
        event.error instanceof Error ? event.error.message : event.message;
      setStatus({
        kind: "error",
        message: message || "Unexpected renderer error",
      });
      console.error("Unhandled renderer error:", event.error ?? event.message);
    };

    window.addEventListener("unhandledrejection", handleUnhandledRejection);
    window.addEventListener("error", handleGlobalError);

    return () => {
      window.removeEventListener(
        "unhandledrejection",
        handleUnhandledRejection,
      );
      window.removeEventListener("error", handleGlobalError);
    };
  }, [setStatus]);

  useEffect(() => {
    const isFileDrag = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes("Files");

    const resetDragState = () => {
      dragDepthRef.current = 0;
      setDraggingFile(false);
    };

    const onDragEnter = (event: DragEvent) => {
      if (!isFileDrag(event)) {
        return;
      }

      event.preventDefault();
      dragDepthRef.current += 1;
      setDraggingFile(true);
    };

    const onDragOver = (event: DragEvent) => {
      if (!isFileDrag(event)) {
        return;
      }

      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }
      setDraggingFile(true);
    };

    const onDrop = async (event: DragEvent) => {
      if (!isFileDrag(event)) {
        return;
      }

      event.preventDefault();
      resetDragState();
      const file = event.dataTransfer?.files?.[0];
      if (!file || !file.name.toLowerCase().endsWith(".pdf")) {
        return;
      }

      const filePath = window.pdfDesktop.getPathForFile(file);
      if (!filePath) {
        return;
      }

      try {
        const droppedFile = await window.pdfDesktop.readPdf(filePath);
        const nextFile = {
          fileName: droppedFile.fileName,
          filePath: droppedFile.filePath,
          bytes: droppedFile.buffer,
        };

        if (pdfDocument) {
          setDroppedPdf(nextFile);
          return;
        }

        await handleDropReplace(nextFile);
      } catch (error) {
        setStatus({
          kind: "error",
          message:
            error instanceof Error
              ? error.message
              : "Failed to open the dropped PDF.",
        });
      }
    };

    const onDragLeave = (event: DragEvent) => {
      if (!isFileDrag(event)) {
        return;
      }

      event.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setDraggingFile(false);
      }
    };

    const onDragEnd = () => {
      resetDragState();
    };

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
      if (event.key === "Escape" && droppedPdf) {
        event.preventDefault();
        setDroppedPdf(null);
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelectedPages();
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragend", onDragEnd);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragend", onDragEnd);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [
    deleteSelectedPages,
    exportSelection,
    handleDropReplace,
    pdfDocument,
    redo,
    saveCurrentPdf,
    setDraggingFile,
    setStatus,
    undo,
  ]);

  useEffect(() => {
    if (!pdfDocument || !previewPage) {
      setPreviewSrc(null);
      return;
    }

    let cancelled = false;
    void renderPdfThumbnail(
      pdfDocument.bytes,
      previewPage.originalIndex + 1,
      1.2,
    ).then((value) => {
      if (!cancelled) {
        setPreviewSrc(value);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pdfDocument, previewPage]);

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
        onShowAddPdf={() => {
          setInsertModalMode("all");
          setShowInsertModal(true);
        }}
        onShowInsert={() => {
          setInsertModalMode("range");
          setShowInsertModal(true);
        }}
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
                <p className="eyebrow">
                  {pdfDocument ? "Drop to merge or replace" : "Drop to open"}
                </p>
                <h3>
                  {pdfDocument
                    ? "Choose whether to replace the current PDF or add the dropped file to the beginning or end"
                    : "Import a PDF into the workspace"}
                </h3>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      <StatusBar status={status} />

      <InsertPagesModal
        open={showInsertModal}
        mode={insertModalMode}
        maxPosition={pdfDocument?.pages.length ?? 0}
        onClose={() => setShowInsertModal(false)}
        onInsert={insertFromPdf}
      />

      <DropImportModal
        open={Boolean(droppedPdf)}
        fileName={droppedPdf?.fileName ?? "dropped PDF"}
        onCancel={() => setDroppedPdf(null)}
        onReplace={() => {
          if (!droppedPdf) {
            return;
          }

          void handleDropReplace(droppedPdf).finally(() => setDroppedPdf(null));
        }}
        onAddToBeginning={() => {
          if (!droppedPdf) {
            return;
          }

          void handleDropInsert(droppedPdf, "start").finally(() =>
            setDroppedPdf(null),
          );
        }}
        onAddToEnd={() => {
          if (!droppedPdf) {
            return;
          }

          void handleDropInsert(droppedPdf, "end").finally(() =>
            setDroppedPdf(null),
          );
        }}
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
              style={{ transform: `rotate(${previewPage?.rotation ?? 0}deg)` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
