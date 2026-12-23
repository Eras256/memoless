// How an invoice's status reads everywhere: a word, an icon, and the mailbox it draws.
import type { InvoiceStatus } from "@/lib/report";
import type { MailboxState } from "./mailbox";

export const STATUS_WORD: Record<InvoiceStatus, string> = {
  open: "Open",
  partial: "Partly paid",
  paid: "Paid",
  overpaid: "Overpaid",
  cancelled: "Cancelled",
  cancelled_paid: "Paid after cancel",
};

export const STATUS_MAILBOX: Record<InvoiceStatus, MailboxState> = {
  open: "empty",
  partial: "partial",
  paid: "paid",
  overpaid: "overpaid",
  cancelled: "empty",
  cancelled_paid: "overpaid",
};

const PATH: Record<InvoiceStatus, string> = {
  open: "M12 5a7 7 0 1 0 0.01 0",
  partial: "M4 12h16",
  paid: "M4 12l5 5 11-11",
  overpaid: "M12 4v12M6 10l6-6 6 6",
  cancelled: "M6 6l12 12M18 6L6 18",
  cancelled_paid: "M12 4v12M6 10l6-6 6 6",
};

/** The status as a word with its icon, never colour alone. */
export function StatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <span className={`status ${status}`}>
      <svg className="status-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d={PATH[status]} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
      </svg>
      {STATUS_WORD[status]}
    </span>
  );
}

/** What fits on the mailbox's front: "#7", "#123", "2001"; longer numbers show only in the caption. */
export function mailboxLabel(id: string): string {
  return id.length <= 3 ? `#${id}` : id.length === 4 ? id : "";
}

/** The light turns on when money for the invoice is in the box. */
export function mailboxLit(status: InvoiceStatus): boolean {
  return status !== "open" && status !== "cancelled";
}
