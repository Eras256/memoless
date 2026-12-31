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
      /** What the business sent back, as far as the network still shows it (about 7 days). */
      refunded?: bigint;
    };

/** What a refund did to an invoice. Sending back only what was overpaid leaves it paid in full. */
export type RefundState = "none" | "extra" | "part" | "all";

export function refundState(amount: bigint, received: bigint, refunded: bigint): RefundState {
  if (refunded <= 0n) return "none";
  if (refunded >= received) return "all";
  return refunded <= received - amount ? "extra" : "part";
}

export const REFUND_LIMIT = "We can only see refunds from about the last 7 days.";
/** Those refunds leave the business's account by hand, with nothing that ties them to the invoice. */
export const EARLY_REFUND_LIMIT = "This invoice could be paid early, and we can't see refunds on those.";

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
  const { amount } = read;
  const back = read.refunded ?? 0n;
  const refund = refundState(amount, read.received, back);
  if (refund === "all" || refund === "part") {
    return {
      allOff: true,
      partDone: none,
      note: {
        tone: "stop",
        text: `${refund === "all" ? "The" : `${units(back)} of the`} ${units(read.received)} ${code} paid went back to the customer. If you still owe this business, ask for a new invoice.`,
      },
    };
  }
  // What was overpaid and went back no longer counts.
  const received = read.received - back;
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

/** The invoice code from a full link (…/pay/#i=CODE), a bare #i=CODE, or the code itself. */
export function codeFrom(text: string): string {
  const t = text.trim();
  const at = t.indexOf("#i=");
  if (at >= 0) return t.slice(at + 3);
  return t.startsWith("i=") ? t.slice(2) : t;
}

/** What Horizon says about an account, only the fields used here. */
export interface HorizonAccount {
  subentry_count: number;
  num_sponsoring?: number;
  num_sponsored?: number;
  balances: { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string; selling_liabilities?: string }[];
}

const smallest = (v = "0") => BigInt(v.replace(".", ""));

/** What the account can send of a token now. XLM keeps the network's reserve, and a little for the fee. `asset` is null for XLM. */
export function spendable(account: HorizonAccount, asset: { code: string; issuer: string } | null): bigint {
  const b = account.balances.find((x) => (asset ? x.asset_code === asset.code && x.asset_issuer === asset.issuer : x.asset_type === "native"));
  if (!b) return 0n;
  const reserve = asset ? 0n : BigInt(2 + account.subentry_count + (account.num_sponsoring ?? 0) - (account.num_sponsored ?? 0)) * 5_000_000n + 100_000n;
  const left = smallest(b.balance) - smallest(b.selling_liabilities) - reserve;
  return left > 0n ? left : 0n;
}

/** Links checked at once on /pay. */
export const MAX_LINKS = 20;

/** One link per line, with the empty lines out. */
export function linksIn(text: string): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) throw new Error("Paste one invoice link per line.");
  if (lines.length > MAX_LINKS) throw new Error(`That's ${lines.length} links. Paste up to ${MAX_LINKS} at a time.`);
  return lines;
}

/** What the whole invoice bills, in the token's smallest unit. */
export function sumParts(parts: string[]): bigint {
  return parts.reduce((s, p) => s + BigInt(p), 0n);
}

/**
 * The payment to make now, counted from 1, when the parts are paid in order. 'unclear' when what
 * arrived isn't the first parts exactly: then a person has to look.
 */
export function nextPart(parts: string[], received: bigint): number | "paid" | "unclear" {
  let sum = 0n;
  for (const [i, part] of parts.entries()) {
    if (received === sum) return i + 1;
    sum += BigInt(part);
  }
  return received >= sum ? "paid" : "unclear";
}

/** An account in groups of 4, so it can be read out and compared in full. */
export function groupsOf4(account: string): string[] {
  return account.match(/.{1,4}/g) ?? [];
}

/** A unix due date as a day that is the same in every time zone (stored as the end of that day, UTC). */
export function dueDay(seconds: number): string {
  return new Date(seconds * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

/** The line at the top of the Pay box, and the control to press now (null when there is nothing to press). */
export interface PayStep {
  press: "box" | "wallet" | "pay" | null;
  text: string;
}

/** What the page is doing right now or, when it's waiting for the customer, what comes next. */
export function nextStep(s: {
  /** This invoice can't be paid from here. */
  blocked: boolean;
  read: NetworkRead["kind"];
  allOff: boolean;
  doing: "wallet" | "sign" | "send" | null;
  /** The business's website hasn't answered yet. */
  asking: boolean;
  /** There is a box to tick and it's empty. */
  box: boolean;
  /** No website answered for the account, so the code from a call is the way to check it. */
  call?: boolean;
  wallet: "none" | "test" | "own";
  code: string;
  /** What the open pay button says. */
  pay: string;
}): PayStep {
  const wait = (text: string): PayStep => ({ press: null, text });
  if (s.blocked) return wait("Paying is turned off for this invoice.");
  if (s.doing === "wallet") return wait("Making a test wallet and getting it practice money. This can take 20 seconds.");
  if (s.doing === "sign") return wait(s.wallet === "test" ? "Signing with the test wallet." : "Approve the payment in your wallet.");
  if (s.doing === "send") return wait("Sending the payment. The network takes a few seconds to confirm it.");
  if (s.read === "loading") return wait("One moment: checking whether this invoice was already paid.");
  if (s.allOff) return wait("Paying is off: see the note above.");
  if (s.asking) return wait("One moment: asking the business's website about this account.");
  if (s.box) {
    const then = s.wallet === "none" ? "After that you need a wallet, and this page can make one." : `Then press ${s.pay}.`;
    const text = s.call ? "Next: call the business and type the code they read you, above." : "Next: tick the box, only if it's true.";
    return { press: "box", text: `${text} ${then}` };
  }
  if (s.wallet === "none") {
    return {
      press: "wallet",
      text: `Next: get a wallet. Press "Use a test wallet" and this page makes one, with practice money. Or connect yours, set to Testnet and with some ${s.code}.`,
    };
  }
  return { press: "pay", text: `Ready. Press ${s.pay}.` };
}
