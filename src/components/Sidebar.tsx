import type { PdfDocumentModel } from "../types/pdf";

interface SidebarProps {
  document: PdfDocumentModel | null;
  selectedCount: number;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

export default function Sidebar({
  document,
  selectedCount,
  zoom,
  onZoomIn,
  onZoomOut,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <section className="sidebar-panel sidebar-brand">
        <p className="eyebrow">PDF workspace</p>
        <h1>PDF Util</h1>
        <p className="muted">
          A focused desktop editor for sorting, extracting, and rebuilding PDF
          page sets.
        </p>
      </section>

      <section className="sidebar-panel">
        <p className="panel-label">Document</p>
        <div className="metadata-list">
          <div>
            <span>Name</span>
            <strong>{document?.fileName ?? "No file loaded"}</strong>
          </div>
          <div>
            <span>Pages</span>
            <strong>{document?.metadata.pageCount ?? 0}</strong>
          </div>
          <div>
            <span>Selected</span>
            <strong>{selectedCount}</strong>
          </div>
          <div>
            <span>Creator</span>
            <strong>
              {document?.metadata.creator ||
                document?.metadata.producer ||
                "Unknown"}
            </strong>
          </div>
        </div>
      </section>

      <section className="sidebar-panel">
        <p className="panel-label">Thumbnail Zoom</p>
        <div className="zoom-controls">
          <button onClick={onZoomOut}>-</button>
          <strong>{Math.round(zoom * 100)}%</strong>
          <button onClick={onZoomIn}>+</button>
        </div>
      </section>

      <section className="sidebar-panel">
        <p className="panel-label">Metadata</p>
        <div className="metadata-list compact">
          <div>
            <span>Title</span>
            <strong>{document?.metadata.title || "Untitled"}</strong>
          </div>
          <div>
            <span>Author</span>
            <strong>{document?.metadata.author || "Unknown"}</strong>
          </div>
          <div>
            <span>Subject</span>
            <strong>{document?.metadata.subject || "Not provided"}</strong>
          </div>
        </div>
      </section>
    </aside>
  );
}
