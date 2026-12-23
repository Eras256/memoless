// The tables for one report: invoices, payments that match no invoice, withdrawals.
// No state, so it renders the same for any Report.
import { XLM_TOKEN } from "@/lib/invoice";
import { units, type InvoiceRow, type InvoiceStatus, type Report, type UnmatchedRow } from "@/lib/report";
import { explorerTxUrl } from "@/lib/stellar";

const STATUS: Record<InvoiceStatus, string> = {
  open: "Open",
  partial: "Partly paid",
  paid: "Paid",
  overpaid: "Overpaid",
  cancelled: "Cancelled",
  cancelled_paid: "Paid after cancel",
};

const REASON: Record<UnmatchedRow["reason"], string> = {
  unknown_id: "No invoice with this id",
  no_id: "Paid to the plain C… address",
  wrong_token: "Invoice is billed in another token",
};

const short = (s: string) => `${s.slice(0, 6)}…${s.slice(-4)}`;
const token = (t: string) => (t === XLM_TOKEN ? "XLM" : short(t));

function Tx({ hash, label }: { hash: string; label?: string }) {
  return (
    <a className="mono" href={explorerTxUrl(hash)} target="_blank" rel="noreferrer">
      {label ? `${label} ` : ""}
      {hash.slice(0, 8)}…
    </a>
  );
}

/** Rows the owner can still send money back for. */
export const canRefund = (i: InvoiceRow) =>
  (i.status === "overpaid" || i.status === "cancelled_paid") && BigInt(i.toRefund) > 0n;

export default function ReportView({
  report,
  contractId,
  onRefund,
  onReturn,
}: {
  report: Report;
  contractId: string;
  /** When set, overpaid and paid-after-cancel invoices get a Refund button. */
  onRefund?: (invoice: InvoiceRow) => void;
  /** When set, payments that match no invoice get a Return button. */
  onReturn?: (payment: UnmatchedRow) => void;
}) {
  return (
    <>
      <p className="muted">
        Contract <span className="mono">{contractId}</span>
      </p>

      <section>
        <h2>Invoices</h2>
        {report.invoices.length === 0 ? (
          <p>No invoices.</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Status</th>
                  <th className="num">Amount</th>
                  <th className="num">Paid</th>
                  <th className="num">Refunded</th>
                  <th className="num">To refund</th>
                  <th className="num">Missing</th>
                  <th>Transactions</th>
                  {onRefund && <th />}
                </tr>
              </thead>
              <tbody>
                {report.invoices.map((i) => (
                  <tr key={i.id}>
                    <td>{i.id}</td>
                    <td>
                      <span className={`status ${i.status}`}>{STATUS[i.status]}</span>
                    </td>
                    <td className="num">
                      {units(i.amount)} {token(i.token)}
                    </td>
                    <td className="num">{units(i.paid)}</td>
                    <td className="num">{units(i.refunded)}</td>
                    <td className="num">{units(i.toRefund)}</td>
                    <td className="num">{units(i.missing)}</td>
                    <td>
                      <div className="txs">
                        {i.payments.map((h) => (
                          <Tx key={h} hash={h} label="paid" />
                        ))}
                        {i.refunds.map((h) => (
                          <Tx key={h} hash={h} label="refund" />
                        ))}
                        {i.payments.length + i.refunds.length === 0 && "—"}
                      </div>
                    </td>
                    {onRefund && (
                      <td>
                        {canRefund(i) && (
                          <button type="button" onClick={() => onRefund(i)}>
                            Refund
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2>Payments that match no invoice</h2>
        {report.unmatched.length === 0 ? (
          <p>None.</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Why</th>
                  <th>Id</th>
                  <th className="num">Amount</th>
                  <th>From</th>
                  <th>Transaction</th>
                  {onReturn && <th />}
                </tr>
              </thead>
              <tbody>
                {report.unmatched.map((u) => (
                  <tr key={u.tx}>
                    <td>{REASON[u.reason]}</td>
                    <td>{u.muxedId ?? "—"}</td>
                    <td className="num">
                      {units(u.amount)} {token(u.token)}
                    </td>
                    <td className="mono" title={u.from}>
                      {short(u.from)}
                    </td>
                    <td>
                      <Tx hash={u.tx} />
                    </td>
                    {onReturn && (
                      <td>
                        <button type="button" onClick={() => onReturn(u)}>
                          Return
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2>Withdrawals</h2>
        {report.withdrawals.length === 0 ? (
          <p>None.</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th className="num">Amount</th>
                  <th>To</th>
                  <th>Transaction</th>
                </tr>
              </thead>
              <tbody>
                {report.withdrawals.map((w) => (
                  <tr key={w.tx}>
                    <td className="num">
                      {units(w.amount)} {token(w.token)}
                    </td>
                    <td className="mono" title={w.to}>
                      {short(w.to)}
                    </td>
                    <td>
                      <Tx hash={w.tx} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
