import { useEffect, useState } from "react";

type InsertMode = "all" | "range";

interface InsertPagesModalProps {
  open: boolean;
  mode: InsertMode;
  maxPosition: number;
  onClose: () => void;
  onInsert: (payload: {
    filePath: string;
    fileName: string;
    bytes: Uint8Array;
    pageMode: InsertMode;
    rangeText?: string;
    position: number;
  }) => Promise<void>;
}

export default function InsertPagesModal({
  open,
  mode,
  maxPosition,
  onClose,
  onInsert,
}: InsertPagesModalProps) {
  const [rangeText, setRangeText] = useState("1");
  const [positionMode, setPositionMode] = useState<"start" | "end" | "custom">(
    "end",
  );
  const [customPosition, setCustomPosition] = useState(1);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) {
      setRangeText("1");
      setPositionMode("end");
      setCustomPosition(1);
    }
  }, [open]);

  if (!open) {
    return null;
  }

  const handleInsert = async () => {
    const file = await window.pdfDesktop.openPdf();
    if (!file) {
      return;
    }

    const position =
      positionMode === "start"
        ? 0
        : positionMode === "end"
          ? maxPosition
          : Math.min(maxPosition, Math.max(0, customPosition - 1));
    setPending(true);
    try {
      await onInsert({
        filePath: file.filePath,
        fileName: file.fileName,
        bytes: file.buffer,
        pageMode: mode,
        rangeText: mode === "range" ? rangeText : undefined,
        position,
      });
      onClose();
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="eyebrow">
              {mode === "all" ? "Add PDF" : "Insert Pages"}
            </p>
            <h2>
              {mode === "all"
                ? "Add every page from another PDF"
                : "Bring in pages from another PDF"}
            </h2>
          </div>
          <button className="icon-button" onClick={onClose}>
            Close
          </button>
        </div>

        {mode === "range" ? (
          <label>
            <span>Pages to insert</span>
            <input
              value={rangeText}
              onChange={(event) => setRangeText(event.target.value)}
              placeholder="Examples: 5 or 3-10"
            />
          </label>
        ) : (
          <div className="modal-note">
            Every page from the chosen source PDF will be added to the current
            document.
          </div>
        )}

        <fieldset className="position-selector">
          <legend>Insert location</legend>
          <label>
            <input
              type="radio"
              checked={positionMode === "start"}
              onChange={() => setPositionMode("start")}
            />
            Beginning
          </label>
          <label>
            <input
              type="radio"
              checked={positionMode === "end"}
              onChange={() => setPositionMode("end")}
            />
            End
          </label>
          <label>
            <input
              type="radio"
              checked={positionMode === "custom"}
              disabled={mode === "all"}
              onChange={() => setPositionMode("custom")}
            />
            Specific position
          </label>
          <input
            type="number"
            min={1}
            max={Math.max(1, maxPosition)}
            disabled={mode === "all" || positionMode !== "custom"}
            value={customPosition}
            onChange={(event) => setCustomPosition(Number(event.target.value))}
          />
        </fieldset>

        <div className="modal-actions">
          <button className="secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" onClick={handleInsert} disabled={pending}>
            {pending
              ? mode === "all"
                ? "Adding PDF..."
                : "Inserting..."
              : "Choose Source PDF"}
          </button>
        </div>
      </div>
    </div>
  );
}
