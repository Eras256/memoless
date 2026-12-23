"use client";

// The wall of mailboxes: one per invoice, drawn from the real report. Tapping a
// mailbox opens its detail; the full tables stay below.
import { useState } from "react";
import { Mailbox, MysteryCrate } from "@/components/mailbox";
import { STATUS_MAILBOX, StatusBadge, mailboxLabel, mailboxLit } from "@/components/status";
import { XLM_TOKEN } from "@/lib/invoice";
import { units, type InvoiceRow, type Report } from "@/lib/report";
import { explorerTxUrl } from "@/lib/stellar";
import { canRefund } from "./report-view";

const token = (t: string) => (t === XLM_TOKEN ? "XLM" : `${t.slice(0, 6)}…`);

export default function InvoiceWall({
  report,
  onRefund,
}: {
  report: Report;
  onRefund?: (invoice: InvoiceRow) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const picked = report.invoices.find((i) => i.id === open) ?? null;

  return (
    <section className="wall" aria-labelledby="wall-title">
      <h2 id="wall-title">The wall</h2>
      <p className="hint">Tap a mailbox to see its payments.</p>
      <ul className="wall-grid">
        {report.invoices.map((i) => (
          <li key={i.id}>
            <button
              type="button"
              className={`wall-box${open === i.id ? " is-open" : ""}`}
              aria-expanded={open === i.id}
              aria-controls="wall-detail"
              onClick={() => setOpen(open === i.id ? null : i.id)}
            >
              <Mailbox
                label={mailboxLabel(i.id)}
                state={STATUS_MAILBOX[i.status]}
                lit={mailboxLit(i.status)}
                size={84}
              />
              <span className="wall-name">Invoice {i.id}</span>
              <StatusBadge status={i.status} />
            </button>
          </li>
        ))}
        {report.unmatched.length > 0 && (
          <li className="wall-crate">
            <MysteryCrate size={96} count={report.unmatched.length} />
            <span className="wall-name">
              {report.unmatched.length === 1 ? "1 payment" : `${report.unmatched.length} payments`} with no invoice
            </span>
            <a href="#unmatched">See them below</a>
          </li>
        )}
      </ul>

      <div id="wall-detail" aria-live="polite">
        {picked && (
          <div className="panel wall-detail">
            <h3>Invoice {picked.id}</h3>
            <StatusBadge status={picked.status} />
            <dl className="detail-list">
              <div>
                <dt>Amount</dt>
                <dd>
                  {units(picked.amount)} {token(picked.token)}
                </dd>
              </div>
              <div>
                <dt>Paid</dt>
                <dd>{units(picked.paid)}</dd>
              </div>
              <div>
                <dt>Still missing</dt>
                <dd>{units(picked.missing)}</dd>
              </div>
              <div>
                <dt>To send back</dt>
                <dd>{units(picked.toRefund)}</dd>
              </div>
              <div>
                <dt>Sent back</dt>
                <dd>{units(picked.refunded)}</dd>
              </div>
            </dl>
            {picked.payments.length + picked.refunds.length > 0 ? (
              <ul className="detail-txs">
                {picked.payments.map((h) => (
                  <li key={h}>
                    Payment{" "}
                    <a className="mono" href={explorerTxUrl(h)} target="_blank" rel="noreferrer">
                      {h.slice(0, 8)}…
                    </a>
                  </li>
                ))}
                {picked.refunds.map((h) => (
                  <li key={h}>
                    Refund{" "}
                    <a className="mono" href={explorerTxUrl(h)} target="_blank" rel="noreferrer">
                      {h.slice(0, 8)}…
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No payments yet.</p>
            )}
            {onRefund && canRefund(picked) && (
              <button type="button" className="btn-orange" onClick={() => onRefund(picked)}>
                Send {units(picked.toRefund)} back
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
