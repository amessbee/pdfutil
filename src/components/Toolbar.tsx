import type { ThemeMode } from "../types/pdf";

interface ToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  hasDocument: boolean;
  hasSelection: boolean;
  theme: ThemeMode;
  onOpen: () => void;
  onSave: () => void;
  onExtract: () => void;
  onDelete: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onToggleTheme: () => void;
  onShowAddPdf: () => void;
  onShowInsert: () => void;
}

export default function Toolbar(props: ToolbarProps) {
  const action = (
    label: string,
    onClick: () => void,
    disabled = false,
    accent = false,
  ) => (
    <button
      className={accent ? "toolbar-button accent" : "toolbar-button"}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );

  return (
    <header className="toolbar">
      <div className="toolbar-group">
        {action("Open PDF", props.onOpen, false, true)}
        {action("Save As", props.onSave, !props.hasDocument)}
        {action("Add PDF", props.onShowAddPdf, !props.hasDocument)}
        {action("Insert Pages", props.onShowInsert, !props.hasDocument)}
      </div>
      <div className="toolbar-group">
        {action("Undo", props.onUndo, !props.canUndo)}
        {action("Redo", props.onRedo, !props.canRedo)}
        {action("Extract", props.onExtract, !props.hasSelection)}
        {action("Delete", props.onDelete, !props.hasSelection)}
        {action("Rotate Left", props.onRotateLeft, !props.hasSelection)}
        {action("Rotate Right", props.onRotateRight, !props.hasSelection)}
      </div>
      <div className="toolbar-group right">
        <button className="theme-toggle" onClick={props.onToggleTheme}>
          {props.theme === "dark" ? "Light Mode" : "Dark Mode"}
        </button>
      </div>
    </header>
  );
}
