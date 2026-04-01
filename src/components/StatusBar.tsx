import type { StatusMessage } from "../types/pdf";

export default function StatusBar({ status }: { status: StatusMessage }) {
  return (
    <footer className={`status-bar ${status.kind}`}>
      <span className="status-indicator" />
      <p>{status.message}</p>
    </footer>
  );
}
