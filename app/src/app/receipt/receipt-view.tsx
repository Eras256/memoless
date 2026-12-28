"use client";

// /receipt/#i=CODE: what the invoice in the link received, read from the network
// every time. The same link as /pay, so there is nothing to store and no number to guess.
import { useEffect, useState } from "react";
import { TESTNET_FACTORY, invoiceContract, type Invoice } from "@memoless/address.ts";
import type { Payment } from "@memoless/chain.ts";
import { decodeLink, type InvoiceLink } from "@memoless/link.ts";
import type { InvoiceStatus } from "@memoless/status.ts";
import PaidBar from "@/components/paid-bar";
import SendLink from "@/components/send-link";
import { download } from "@/lib/download";
import { EXAMPLE_INVOICE_CODE } from "@/lib/example";
import { receiptOf, type RefundCheck } from "@/lib/papers";
import { codeFromHash } from "@/lib/pay-state";
import { payeeOf } from "@/lib/early";
import { paymentsOf, refundsOf, statusOf, wasCollected } from "@/lib/receipt";
import { payLink, receiptLink } from "@/lib/saved";
import { fileName, receiptText } from "@/lib/share";
import { NETWORK_PASSPHRASE, explorerTxUrl } from "@/lib/stellar";
import { tokenByContract } from "@/lib/tokens";
import { errorMessage } from "@/lib/wallet";

type Opened = { kind: "wait" } | { kind: "none" } | { kind: "damaged" } | { kind: "edited" } | { kind: "open"; code: string; link: InvoiceLink };

function openHash(hash: string): Opened {
  const code = codeFromHash(hash);
  if (!code) return { kind: "none" };
  try {
    const link = decodeLink(code);
    const same = invoiceContract(link.invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE) === link.address;
    return same ? { kind: "open", code, link } : { kind: "edited" };
  } catch {
    return { kind: "damaged" };
  }
}

export default function ReceiptView() {
  const [opened, setOpened] = useState<Opened>({ kind: "wait" });

  useEffect(() => {
    const open = () => setOpened(openHash(window.location.hash));
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  if (opened.kind === "wait") return <p>Reading the receipt…</p>;
  if (opened.kind === "open") return <Paper key={opened.code} invoice={opened.link.invoice} address={opened.link.address} />;
  return (
    <>
      {opened.kind === "edited" && (
        <p className="net-note net-stop" role="alert">
          This invoice was edited after it was made, so it has no receipt. Ask for the link again.
        </p>
      )}
      {opened.kind === "damaged" && (
        <p className="error" role="alert">
          This link is cut or damaged. Ask for it again.
        </p>
      )}
      {opened.kind === "none" && <p>Open a receipt from the link someone sent you, or from your dashboard.</p>}
      <p>
        <a href={`#i=${EXAMPLE_INVOICE_CODE}`}>See an example receipt</a>: a real invoice on Stellar testnet, made by us.
      </p>
    </>
  );
}

function Paper({ invoice, address }: { invoice: Invoice; address: string }) {
  const [read, setRead] = useState<"loading" | "failed" | { status: InvoiceStatus; at: Date }>("loading");
  // undefined while the payments are being looked for; null when they can't be listed.
  const [payments, setPayments] = useState<Payment[] | null | undefined>(undefined);
  // undefined when nothing was collected yet, so nothing could go back.
  const [refund, setRefund] = useState<RefundCheck | undefined>("loading");
  /** The account behind an invoice that could be paid early. */
  const [business, setBusiness] = useState<string | undefined>(undefined);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const code = tokenByContract(invoice.token)?.code ?? "?";

  useEffect(() => {
    let current = true;
    setRead("loading");
    setPayments(undefined);
    setRefund("loading");
    void (async () => {
      try {
        const [status, payee] = await Promise.all([statusOf(invoice), payeeOf(invoice, address)]);
        if (!current) return;
        setBusiness(payee.kind === "early" ? payee.deal.business : undefined);
        setRead({ status, at: new Date() });
        if (status.received === "0") return;
        // The refunds come first: "paid" on its own would mislead.
        const back = wasCollected(status) && payee.kind === "plain" ? await refundsOf(invoice, status) : undefined;
        if (current) setRefund(back);
        const found = await paymentsOf(invoice, status);
        if (current) setPayments(found);
      } catch {
        if (current) setRead("failed");
      }
    })();
    return () => {
      current = false;
    };
  }, [invoice, address, tries]);

  if (read === "loading") return <p role="status">Asking the network what this invoice received…</p>;
  if (read === "failed") {
    return (
      <div className="net-note net-warn" role="alert">
        <p>We couldn&apos;t read this invoice from the network. That doesn&apos;t mean it wasn&apos;t paid.</p>
        <button type="button" className="btn-white" onClick={() => setTries((n) => n + 1)}>
          Check again
        </button>
      </div>
    );
  }
  if (read.status.received === "0") {
    return (
      <div className="net-note net-warn">
        <p>Nothing was paid on invoice {invoice.number} yet, so there is no receipt.</p>
        <p>
          <a href={payLink(invoice, address)}>Open the invoice</a>
        </p>
      </div>
    );
  }

  const receipt = receiptOf(invoice, read.status, code, payments ?? null, read.at, refund, business);
  const wentBack = receipt.refunds.length > 0;
  const link = receiptLink(invoice, address);

  async function savePdf() {
    setBusy(true);
    setError(null);
    try {
      const { receiptPdf } = await import("@/lib/receipt-pdf");
      download(await receiptPdf(receipt, link), fileName(invoice.number, "receipt.pdf"));
    } catch (e) {
      setError(errorMessage(e, "The PDF wasn't made. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <article className="paper" aria-labelledby="receipt-title">
        <header className="paper-head">
          <h2 id="receipt-title">Invoice {invoice.number}</h2>
          <p className="paper-amount">{receipt.headline}</p>
          {!wentBack && <PaidBar received={read.status.received} amount={read.status.amount} />}
          <p role="status">
            <strong>{receipt.summary}</strong>
          </p>
          {receipt.refundNote && <p>{receipt.refundNote}</p>}
        </header>
        <dl className="paper-rows">
          {receipt.rows.slice(1).map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd className={row.mono ? "mono" : undefined}>{row.value}</dd>
            </div>
          ))}
        </dl>
        {wentBack && (
          <>
            <h3>Sent back</h3>
            <ul className="paper-payments">
              {receipt.refunds.map((r) => (
                <li key={r.tx}>
                  {r.text}{" "}
                  <a href={explorerTxUrl(r.tx)} target="_blank" rel="noreferrer">
                    See the transaction
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3>Payments received</h3>
        <div aria-live="polite">
          {payments === undefined ? (
            <p>Looking for each payment…</p>
          ) : (
            <>
              <ul className="paper-payments">
                {receipt.payments.map((p) => (
                  <li key={p.tx + p.text}>
                    {p.text}{" "}
                    <a href={explorerTxUrl(p.tx)} target="_blank" rel="noreferrer">
                      See the transaction
                    </a>
                  </li>
                ))}
              </ul>
              {receipt.note && <p>{receipt.note}</p>}
            </>
          )}
        </div>
        <p className="hint">
          Read from the network on {receipt.madeAt}. It shows what this invoice&apos;s address received. It doesn&apos;t
          prove who sent the money or who made the invoice, and it isn&apos;t a tax invoice.
        </p>
      </article>

      <div className="tool-step">
        <h2 className="tool-step-title">Keep it or send it</h2>
        <button type="button" onClick={() => void savePdf()} disabled={busy || payments === undefined || refund === "loading"}>
          {busy ? "Making the PDF..." : "Save as PDF"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <SendLink title={`Receipt for invoice ${invoice.number}`} text={receiptText(invoice, receipt.received, receipt.headline === receipt.received ? null : receipt.headline)} link={link} />
      </div>
    </>
  );
}
