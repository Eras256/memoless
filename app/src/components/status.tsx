// How an invoice's number fits on the mailbox it draws.

/** What fits on the mailbox's front: "#7", "#123", "2001"; longer numbers show only in the caption. */
export function mailboxLabel(id: string): string {
  return id.length <= 3 ? `#${id}` : id.length === 4 ? id : "";
}
