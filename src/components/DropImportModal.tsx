interface DropImportModalProps {
  open: boolean;
  fileName: string;
  onCancel: () => void;
  onReplace: () => void;
  onAddToBeginning: () => void;
  onAddToEnd: () => void;
}

export default function DropImportModal({
  open,
  fileName,
  onCancel,
  onReplace,
  onAddToBeginning,
  onAddToEnd,
}: DropImportModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="eyebrow">Dropped PDF</p>
            <h2>Choose how to use {fileName}</h2>
          </div>
          <button className="icon-button" onClick={onCancel}>
            Close
          </button>
        </div>

        <div className="modal-note">
          A document is already open. You can replace it, add the dropped PDF to
          the beginning, or add it to the end.
        </div>

        <div className="drop-import-actions">
          <button className="secondary" onClick={onReplace}>
            Replace Current PDF
          </button>
          <button className="secondary" onClick={onAddToBeginning}>
            Add To Beginning
          </button>
          <button className="primary" onClick={onAddToEnd}>
            Add To End
          </button>
        </div>
      </div>
    </div>
  );
}
