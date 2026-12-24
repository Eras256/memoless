// What /pay lets the customer do, given what the network says about the invoice.
// Pure, so it is tested without a browser or the network (pay-state.test.ts).

/** One read of the invoice from the network. */
export type NetworkRead =
  | { kind: "loading" }
  | { kind: "failed" }
  | {
      kind: "read";
      /** Total due and total received, in the token's smallest unit. */
      amount: bigint;
      received: bigint;
      /** Paid per payment (deposit, balance), when RPC still has the history (about 7 days). */
      partsPaid: bigint[] | null;
    };

export interface PayPlan {
  /** Every pay button is off. */
  allOff: boolean;
  /** Per payment: already paid in full, as far as the history shows. */
  partDone: boolean[];
  /** What to tell the customer about payments already made, or null when nothing was paid. */
  note: { tone: "info" | "warn" | "stop"; text: string } | null;
}

/** "1.5" from 15_000_000 smallest units (7 decimals). */
export function units(v: bigint): string {
  const whole = v / 10_000_000n;
  const frac = (v % 10_000_000n).toString().padStart(7, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

export function payPlan(parts: bigint[], read: NetworkRead, code: string): PayPlan {
  const none = parts.map(() => false);
  if (read.kind === "loading") return { allOff: true, partDone: none, note: { tone: "info", text: "Checking whether this invoice was already paid..." } };
  if (read.kind === "failed") {
    return {
      allOff: true,
      partDone: none,
      note: { tone: "warn", text: "We couldn't check whether this invoice was already paid. Paying stays off until we can. Try again." },
    };
  }
  const { amount, received } = read;
  if (received <= 0n) return { allOff: false, partDone: none, note: null };
  if (received >= amount) {
    return {
      allOff: true,
      partDone: parts.map(() => true),
      note: {
        tone: "stop",
        text:
          received === amount
            ? `This invoice is already paid: ${units(received)} of ${units(amount)} ${code} received.`
            : `This invoice is already paid, and more: ${units(received)} ${code} received for ${units(amount)}.`,
      },
    };
  }
  // Partly paid. Mark a payment done only when the history shows it, never from the total alone.
  const partDone = read.partsPaid ? parts.map((p, i) => (read.partsPaid![i] ?? 0n) >= p) : none;
  const text = `${units(received)} of ${units(amount)} ${code} already received; ${units(amount - received)} still missing.`;
  return {
    allOff: false,
    partDone,
    note: {
      tone: "warn",
      text: read.partsPaid ? text : `${text} The network doesn't show which payment it was, so check with the business before paying again.`,
    },
  };
}

/**
 * Whether the due day is over everywhere. `due` is the end of that day in UTC, and the
 * last time zone ends its day 12 hours later.
 */
export function isOverdue(due: number, now = Date.now()): boolean {
  return now / 1000 > due + 12 * 3600;
}

/** The invoice code in a /pay URL hash ("#i=CODE"), or null. */
export function codeFromHash(hash: string): string | null {
  return hash.startsWith("#i=") && hash.length > 3 ? hash.slice(3) : null;
}

/** What the whole invoice bills, in the token's smallest unit. */
export function sumParts(parts: string[]): bigint {
  return parts.reduce((s, p) => s + BigInt(p), 0n);
}

/** An account in groups of 4, so it can be read out and compared in full. */
export function groupsOf4(account: string): string[] {
  return account.match(/.{1,4}/g) ?? [];
}

/** A unix due date as a day that is the same in every time zone (stored as the end of that day, UTC). */
export function dueDay(seconds: number): string {
  return new Date(seconds * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}
