"use client";

// The landing's toy: tamper with an example invoice and see what the customer's
// page answers. The answers come from the real checkInvoice; nothing is sent.
import { useState } from "react";
import Link from "next/link";
import { total } from "@memoless/address.ts";
import { units } from "@memoless/format.ts";
import Memo, { MOOD } from "@/components/memo";
import { VERDICT, VerdictIcon } from "@/components/verdict";
import { FORGED_INVOICE_CODE } from "@/lib/example";
import { tamper, type Tamper } from "@/lib/toy";

const BUTTONS: { kind: Tamper; label: string }[] = [
  { kind: "none", label: "The real invoice" },
  { kind: "amount", label: "Change the amount" },
  { kind: "account", label: "Change the account" },
  { kind: "forgery", label: "Make a perfect forgery" },
];

const EXPLAIN: Record<Tamper, string> = {
  none: "The real invoice. The address matches and the customer has paid this account before.",
  amount: "The balance went from 50 to 90. The details no longer give the address in the link.",
  account: "Someone put their own account on it. The details no longer give the address in the link.",
  forgery:
    "The address matches because the forger wrote a whole new invoice. The account gives it away: this customer paid Estudio Nopal at another one. And on a first payment, the page asks the business's own website.",
};

export default function ForgeryToy() {
  // It opens on the edited invoice, so the answer shows before anyone presses a thing.
  const [kind, setKind] = useState<Tamper>("account");
  const r = tamper(kind);
  const v = VERDICT[r.check.verdict];
  const edited = (field: "amount" | "account") =>
    (field === "amount" && kind === "amount") || (field === "account" && (kind === "account" || kind === "forgery"));

  return (
    <div className="toy">
      <div className="toy-invoice" aria-label="Example invoice">
        <p className="toy-row">
          <span>Invoice</span> <strong>{r.invoice.number}</strong>
        </p>
        <p className="toy-row">
          <span>From</span> <strong>{r.invoice.from}</strong>
        </p>
        <p className={`toy-row${edited("amount") ? " is-edited" : ""}`}>
          <span>Amount</span> <strong>{units(total(r.invoice).toString())} USDC</strong>
        </p>
        <p className={`toy-row${edited("account") ? " is-edited" : ""}`}>
          <span>Pay to</span> <strong className="mono">…{r.invoice.payee.slice(-6)}</strong>
        </p>
        <p className={`toy-row${kind === "forgery" ? " is-edited" : ""}`}>
          <span>Address</span> <strong className="mono">…{r.address.slice(-6)}</strong>
        </p>
      </div>

      <div className={`verdict ${v.tone}`} aria-live="polite">
        <div className="verdict-head">
          <p className="verdict-title">
            <VerdictIcon icon={v.icon} /> {v.title}
          </p>
          <Memo mood={MOOD[r.check.verdict]} />
        </div>
        <p>
          {EXPLAIN[kind]}
          {kind === "forgery" && (
            <>
              {" "}
              <Link href={`/pay/#i=${FORGED_INVOICE_CODE}`}>Open one as a new customer</Link>
            </>
          )}
        </p>
      </div>

      <div className="actions">
        {BUTTONS.map((b) => (
          <button
            key={b.kind}
            type="button"
            className="btn-white"
            aria-pressed={kind === b.kind}
            onClick={() => setKind(b.kind)}
          >
            {b.label}
          </button>
        ))}
      </div>
      <p className="scene-note">Example. Nothing is sent. The mailbox is called Memo: the only memo here.</p>
    </div>
  );
}
