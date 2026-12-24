"use client";

// /dashboard for "the address is the invoice": the invoices made on this device
// (or pasted from a link), each read from the network, with a Collect button.
import { useEffect, useState } from "react";
import Link from "next/link";
import { TESTNET_FACTORY, invoiceContract, total } from "@memoless/address.ts";
import { decodeLink } from "@memoless/link.ts";
import { collectOperation, readPaidPerPart, readStatus, type InvoiceStatus } from "@memoless/status.ts";
import { TransactionBuilder, rpc } from "@stellar/stellar-sdk";
import { Mailbox, type MailboxState } from "@/components/mailbox";
import { mailboxLabel } from "@/components/status";
import { dueDay, groupsOf4, units } from "@/lib/pay-state";
import { EXAMPLE_INVOICE_CODE } from "@/lib/example";
import { saveInvoice, savedInvoices, type SavedInvoice } from "@/lib/saved";
import { NETWORK_PASSPHRASE, RPC_URL, explorerTxUrl, submitSigned } from "@/lib/stellar";
import { tokenByContract } from "@/lib/tokens";
import { connectWallet, errorMessage, getKit, signWithWallet } from "@/lib/wallet";
import Memo from "@/components/memo";

const server = new rpc.Server(RPC_URL);

type Read = { kind: "loading" } | { kind: "failed" } | { kind: "read"; status: InvoiceStatus };

const MAILBOX: Record<InvoiceStatus["state"], MailboxState> = {
  open: "empty",
  partial: "partial",
  paid: "paid",
  overpaid: "overpaid",
};

const WORD: Record<InvoiceStatus["state"], string> = {
  open: "Not paid yet",
  partial: "Partly paid",
  paid: "Paid",
  overpaid: "Paid, and more",
};

const ICON: Record<InvoiceStatus["state"] | "unknown", string> = {
  open: "M12 5a7 7 0 1 0 0.01 0",
  partial: "M4 12h16",
  paid: "M4 12l5 5 11-11",
  overpaid: "M12 4v12M6 10l6-6 6 6",
  unknown: "M8 8a4 4 0 1 1 6 3.5c-1.2.7-2 1.5-2 2.5M12 19v.5",
};

function State({ read }: { read: Read }) {
  const key = read.kind === "read" ? read.status.state : "unknown";
  const word =
    read.kind === "read" ? WORD[read.status.state] : read.kind === "loading" ? "Checking..." : "Couldn't check";
  return (
    <span className="status">
      <svg className="status-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d={ICON[key]} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
      </svg>
      {word}
    </span>
  );
}

export default function InvoicesView() {
  const [list, setList] = useState<SavedInvoice[]>([]);
  const [reads, setReads] = useState<Record<string, Read>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  // A testnet example, kept in memory only: never saved as the visitor's invoice.
  const [example, setExample] = useState<SavedInvoice | null>(null);

  function showExample() {
    const { invoice, address } = decodeLink(EXAMPLE_INVOICE_CODE);
    const entry: SavedInvoice = { invoice, address, link: "", savedAt: "" };
    setExample(entry);
    setOpen(address);
    void readOne(entry);
  }

  async function readOne(entry: SavedInvoice) {
    setReads((r) => ({ ...r, [entry.address]: { kind: "loading" } }));
    try {
      const status = await readStatus(server, entry.invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
      setReads((r) => ({ ...r, [entry.address]: { kind: "read", status } }));
    } catch {
      setReads((r) => ({ ...r, [entry.address]: { kind: "failed" } }));
    }
  }

  useEffect(() => {
    void getKit();
    const saved = savedInvoices();
    setList(saved);
    void (async () => {
      for (const s of saved) await readOne(s);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasteError(null);
    try {
      const t = pasted.trim();
      const code = t.includes("#i=") ? t.slice(t.indexOf("#i=") + 3) : t;
      const { invoice, address } = decodeLink(code);
      const expected = invoiceContract(invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
      if (expected !== address)
        throw new Error("This invoice was edited after it was made: its details don't give the address in the link.");
      const entry: SavedInvoice = {
        invoice,
        address,
        link: t,
        savedAt: new Date().toISOString(),
      };
      saveInvoice(entry);
      setList(savedInvoices());
      setPasted("");
      setOpen(address);
      void readOne(entry);
    } catch (e) {
      setPasteError(errorMessage(e, "This link is cut or damaged. Ask for it again."));
    }
  }

  const picked = list.find((s) => s.address === open) ?? (example && example.address === open ? example : null);

  return (
    <>
      {list.length === 0 ? (
        <div className="empty-wall">
          <Memo mood="sleeps" size={120} />
          <p>
            No invoices on this device yet. <Link href="/invoice">Make one</Link>, or paste an invoice link below.
          </p>
          <button type="button" className="btn-white" onClick={showExample}>
            See an example invoice
          </button>
        </div>
      ) : (
        <section className="wall" aria-labelledby="wall-title">
          <h2 id="wall-title">Your invoices</h2>
          <p className="hint">Saved on this device only. Tap a mailbox to see it and collect.</p>
          <ul className="wall-grid">
            {list.map((s) => {
              const r = reads[s.address] ?? { kind: "loading" };
              return (
                <li key={s.address}>
                  <button
                    type="button"
                    className={`wall-box${open === s.address ? " is-open" : ""}`}
                    aria-expanded={open === s.address}
                    aria-controls="wall-detail"
                    onClick={() => setOpen(open === s.address ? null : s.address)}
                  >
                    <Mailbox
                      label={mailboxLabel(s.invoice.number)}
                      state={r.kind === "read" ? MAILBOX[r.status.state] : "empty"}
                      lit={r.kind === "read" && r.status.state !== "open"}
                      size={84}
                    />
                    <span className="wall-name">Invoice {s.invoice.number}</span>
                    <span className="hint">{s.invoice.to}</span>
                    <State read={r} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div id="wall-detail" aria-live="polite">
        {picked && (
          <Detail
            key={picked.address}
            entry={picked}
            isExample={picked === example}
            read={reads[picked.address] ?? { kind: "loading" }}
            onRefresh={() => void readOne(picked)}
          />
        )}
      </div>

      <form onSubmit={add} className="form-grid form-box">
        <div className="field">
          <label htmlFor="paste">Add an invoice from its link</label>
          <input
            id="paste"
            className="mono"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder="https://…/pay/#i=…"
            aria-describedby="paste-hint"
            spellCheck={false}
            autoComplete="off"
            required
          />
          <p className="hint" id="paste-hint">
            An invoice you made on another device, or one someone sent you. It is saved on this device only.
          </p>
        </div>
        <button type="submit">Add the invoice</button>
        {pasteError && (
          <p className="error" role="alert">
            {pasteError}
          </p>
        )}
      </form>
    </>
  );
}

export function Detail({
  entry,
  read,
  onRefresh,
  isExample = false,
}: {
  entry: SavedInvoice;
  read: Read;
  onRefresh: () => void;
  /** The README's testnet example: shown, never saved, and no Collect button. */
  isExample?: boolean;
}) {
  const { invoice } = entry;
  const code = tokenByContract(invoice.token)?.code ?? "?";
  // "loading" while readPaidPerPart runs; "gone" only when the history is missing or doesn't add up.
  const [parts, setParts] = useState<bigint[] | "loading" | "gone">("loading");
  const [phase, setPhase] = useState<"idle" | "sign" | "send">("idle");
  const [hash, setHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The split per payment only shows while RPC keeps the history (about 7 days).
  useEffect(() => {
    if (read.kind !== "read" || invoice.parts.length < 2 || read.status.received === "0") return;
    let current = true;
    setParts("loading");
    void (async () => {
      try {
        const paid = await readPaidPerPart(server, invoice, read.status.contractId, BigInt(read.status.received));
        if (current) setParts(paid ?? "gone");
      } catch {
        if (current) setParts("gone");
      }
    })();
    return () => {
      current = false;
    };
  }, [read, invoice]);

  async function collect() {
    setError(null);
    setHash(null);
    let signed = false;
    try {
      const signer = await connectWallet();
      setPhase("sign");
      const account = await server.getAccount(signer);
      const tx = new TransactionBuilder(account, {
        fee: "1000000",
        networkPassphrase: NETWORK_PASSPHRASE,
      })
        .addOperation(collectOperation(invoice, TESTNET_FACTORY))
        .setTimeout(120)
        .build();
      const prepared = await server.prepareTransaction(tx);
      const xdr = await signWithWallet(prepared.toXDR(), signer);
      signed = true;
      setPhase("send");
      setHash(await submitSigned(xdr));
      onRefresh();
    } catch (e) {
      const message = errorMessage(e, "Nothing was collected.");
      setError(
        signed
          ? `${message} Look the transaction up on the explorer before trying again.`
          : `${message} Nothing was sent. Check that your wallet is on Testnet, then try again.${
              code === "USDC" ? ` If it fails again, the account on the invoice may not accept ${code} yet.` : ""
            }`,
      );
    } finally {
      setPhase("idle");
    }
  }

  const s = read.kind === "read" ? read.status : null;
  const toCollect = s ? BigInt(s.toCollect) : 0n;

  return (
    <div className="panel wall-detail">
      {isExample && (
        <p className="saved-note" role="note">
          <strong>Example.</strong> A real invoice on Stellar testnet, made by us to show how this page looks. It
          isn&apos;t a customer&apos;s, and it isn&apos;t saved on this device.
        </p>
      )}
      <h3>Invoice {invoice.number}</h3>
      <State read={read} />
      {read.kind === "failed" && (
        <div className="net-note net-warn">
          <p>We couldn&apos;t read this invoice from the network. It is not shown as unpaid.</p>
          <button type="button" className="btn-white" onClick={onRefresh}>
            Check again
          </button>
        </div>
      )}
      <dl className="detail-list">
        <div>
          <dt>To</dt>
          <dd>{invoice.to}</dd>
        </div>
        <div>
          <dt>Amount</dt>
          <dd>
            {units(total(invoice))} {code}
          </dd>
        </div>
        <div>
          <dt>Received</dt>
          <dd>{s ? `${units(BigInt(s.received))} ${code}` : "—"}</dd>
        </div>
        <div>
          <dt>Still missing</dt>
          <dd>{s ? `${units(BigInt(s.missing))} ${code}` : "—"}</dd>
        </div>
        <div>
          <dt>Ready to collect</dt>
          <dd>{s ? `${units(toCollect)} ${code}` : "—"}</dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>{dueDay(invoice.due)}</dd>
        </div>
      </dl>

      {invoice.parts.length === 2 && s && BigInt(s.received) > 0n && (
        <p className="hint">
          {parts === "loading"
            ? "Checking which payment each amount was..."
            : parts === "gone"
              ? "The network no longer shows which payment each amount was (it keeps about 7 days), so only the total is shown."
              : `Deposit: ${units(parts[0]!)} of ${units(BigInt(invoice.parts[0]!))} ${code}. Balance: ${units(parts[1]!)} of ${units(BigInt(invoice.parts[1]!))} ${code}.`}
        </p>
      )}

      {s && BigInt(s.extra) > 0n && (
        <p className="net-note net-warn">
          {units(BigInt(s.extra))} {code} more than the invoice arrived. Send the extra back with a normal payment.
        </p>
      )}

      <p>
        Money goes to{" "}
        <span className="mono account">
          {groupsOf4(invoice.payee).map((g, i) => (
            <span key={i} className="account-group">
              {g}
            </span>
          ))}
        </span>
      </p>

      {!isExample && (
        <>
          <button
            type="button"
            className="btn-orange"
            onClick={() => void collect()}
            disabled={phase !== "idle" || toCollect <= 0n}
          >
            {phase === "sign"
              ? "Waiting for your signature..."
              : phase === "send"
                ? "Sending..."
                : toCollect > 0n
                  ? `Collect ${units(toCollect)} ${code}`
                  : !s
                    ? "Collect"
                    : BigInt(s.received) > 0n
                      ? "Already collected"
                      : "Nothing to collect yet"}
          </button>
          <p className="hint">
            The wallet that signs pays the network fee. It can be any testnet wallet, because the money can only go to
            the account written in the invoice.
          </p>
        </>
      )}

      {hash && (
        <p>
          Collected. The network confirmed it.{" "}
          <a href={explorerTxUrl(hash)} target="_blank" rel="noreferrer">
            See the transaction
          </a>
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <details className="details">
        <summary>Details</summary>
        <p>
          Invoice address: <span className="mono">{entry.address}</span>
        </p>
        {entry.link && (
          <p>
            Link: <span className="mono">{entry.link}</span>
          </p>
        )}
      </details>
    </div>
  );
}
