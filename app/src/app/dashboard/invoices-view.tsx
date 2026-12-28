"use client";

// /dashboard for "the address is the invoice": the invoices made on this device
// (or pasted from a link), each read from the network, with a Collect button.
import { useEffect, useState } from "react";
import Link from "next/link";
import { TESTNET_FACTORY, invoiceContract, total } from "@memoless/address.ts";
import { decodeLink } from "@memoless/link.ts";
import { collectOperation, readPaidPerPart, readStatus, whenBusy, type InvoiceStatus } from "@memoless/status.ts";
import { TransactionBuilder, rpc } from "@stellar/stellar-sdk";
import { Mailbox, type MailboxState } from "@/components/mailbox";
import PaidBar from "@/components/paid-bar";
import { CodeForThePhone } from "@/components/phone-code";
import SendBackBox from "@/components/send-back-box";
import SendLink from "@/components/send-link";
import { mailboxLabel } from "@/components/status";
import { download } from "@/lib/download";
import { LIST_COLUMNS, businessWord, listRow, refundOf, sumRefunds, totals, type RefundCheck, type RefundSeen } from "@/lib/papers";
import { EARLY_REFUND_LIMIT, REFUND_LIMIT, dueDay, groupsOf4, isOverdue, units } from "@/lib/pay-state";
import { refundsOf, wasCollected } from "@/lib/receipt";
import { EXAMPLE_INVOICE_CODE } from "@/lib/example";
import { earlyLink, payLink, receiptLink, saveInvoice, savedInvoices, type SavedInvoice } from "@/lib/saved";
import { shareText, shareTitle } from "@/lib/share";
import { NETWORK_PASSPHRASE, RPC_URL, explorerTxUrl, submitSigned } from "@/lib/stellar";
import { tokenByContract } from "@/lib/tokens";
import { testAccount, testKeyFor } from "@/lib/test-wallet";
import { connectWallet, errorMessage, getKit, signWithWallet } from "@/lib/wallet";
import { callAdvance, type Deal } from "@memoless/advance.ts";
import { payeeOf, sendAdvance, waitingIn } from "@/lib/early";
import { earlyText } from "@/lib/share";
import Memo from "@/components/memo";

const server = new rpc.Server(RPC_URL);

type Read = { kind: "loading" } | { kind: "failed" } | { kind: "read"; status: InvoiceStatus };

const MAILBOX: Record<InvoiceStatus["state"], MailboxState> = {
  open: "empty",
  partial: "partial",
  paid: "paid",
  overpaid: "overpaid",
};

const ICON: Record<InvoiceStatus["state"] | "refunded" | "unknown", string> = {
  refunded: "M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3",
  open: "M12 5a7 7 0 1 0 0.01 0",
  partial: "M4 12h16",
  paid: "M4 12l5 5 11-11",
  overpaid: "M12 4v12M6 10l6-6 6 6",
  unknown: "M8 8a4 4 0 1 1 6 3.5c-1.2.7-2 1.5-2 2.5M12 19v.5",
};

function State({ read, refund }: { read: Read; refund?: RefundCheck }) {
  const back = read.kind === "read" ? refundOf(read.status, refund) : "none";
  const key = read.kind !== "read" || refund === "loading" || refund === "failed" ? "unknown" : back === "all" || back === "part" ? "refunded" : read.status.state;
  const word =
    read.kind === "read" ? businessWord(read.status, refund) : read.kind === "loading" ? "Checking..." : "Couldn't check";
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
  // Only for invoices that were collected: until then nothing can go back.
  const [refunds, setRefunds] = useState<Record<string, RefundCheck>>({});
  /** Only for invoices that can be paid early, or were. */
  const [deals, setDeals] = useState<Record<string, Deal>>({});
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
      const [status, payee] = await Promise.all([
        readStatus(server, entry.invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE),
        payeeOf(entry.invoice, entry.address),
      ]);
      if (payee.kind === "early") {
        // Someone may have collected the invoice into the contract already: that money still has to be shared out.
        status.toCollect = (BigInt(status.toCollect) + (await waitingIn(payee.deal))).toString();
        setDeals((d) => ({ ...d, [entry.address]: payee.deal }));
      }
      const collected = payee.kind !== "early" && wasCollected(status);
      if (collected) setRefunds((r) => ({ ...r, [entry.address]: "loading" }));
      setReads((r) => ({ ...r, [entry.address]: { kind: "read", status } }));
      if (collected) {
        const back = await refundsOf(entry.invoice, status);
        setRefunds((r) => ({ ...r, [entry.address]: back }));
      }
    } catch {
      setReads((r) => ({ ...r, [entry.address]: { kind: "failed" } }));
    }
  }

  /** Sent just now from this page: the network may take a moment to list it. */
  function sentBack(address: string, sent: RefundSeen) {
    setRefunds((r) => {
      const before = r[address];
      const list = Array.isArray(before) ? before : [];
      return { ...r, [address]: [...list.filter((x) => x.tx !== sent.tx), sent] };
    });
  }

  useEffect(() => {
    void getKit();
    const saved = savedInvoices();
    setList(saved);
    // From the payment page, right after paying an invoice made here.
    const wanted = window.location.hash.startsWith("#a=") ? window.location.hash.slice(3) : null;
    if (saved.some((s) => s.address === wanted)) setOpen(wanted);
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

  const listed = list.length > 0 ? list : example ? [example] : [];
  const reading = listed.some((s) => (reads[s.address] ?? { kind: "loading" }).kind === "loading" || refunds[s.address] === "loading");

  async function saveList() {
    const { makeXlsx } = await import("@/lib/xlsx");
    const rows = listed.map((s) => {
      const r = reads[s.address];
      const code = tokenByContract(s.invoice.token)?.code ?? "?";
      return listRow(s.invoice, s.address, code, r?.kind === "read" ? r.status : null, payLink(s.invoice, s.address), refunds[s.address]);
    });
    const file = new Blob([makeXlsx("Invoices", LIST_COLUMNS, rows)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    download(file, "memoless-invoices.xlsx");
  }

  const picked = list.find((s) => s.address === open) ?? (example && example.address === open ? example : null);

  return (
    <>
      {list.length > 0 && <Totals list={list} reads={reads} refunds={refunds} />}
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
                    <State read={r} refund={refunds[s.address]} />
                    {r.kind === "read" && (
                      <>
                        <PaidBar received={r.status.received} amount={r.status.amount} />
                        <span className="hint">
                          {units(BigInt(r.status.received))} of {units(BigInt(r.status.amount))}{" "}
                          {tokenByContract(s.invoice.token)?.code ?? "?"} paid
                        </span>
                        {isOverdue(s.invoice.due) && BigInt(r.status.missing) > 0n && <span className="hint">Overdue</span>}
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {Object.keys(refunds).length > 0 && <p className="hint">{REFUND_LIMIT}</p>}
        </section>
      )}

      {list.length === 0 && example && <Totals list={listed} reads={reads} refunds={refunds} isExample />}

      {listed.length > 0 && (
        <div className="save-list">
          <button type="button" className="btn-white" onClick={() => void saveList()} disabled={reading}>
            {reading ? "Checking the invoices..." : list.length > 0 ? "Save the list (Excel)" : "Save the example (Excel)"}
          </button>
          <p className="hint">What each invoice received, what is missing and what is ready to collect. For your accountant.</p>
        </div>
      )}

      <div id="wall-detail" aria-live="polite">
        {picked && (
          <Detail
            key={picked.address}
            entry={picked}
            isExample={picked === example}
            read={reads[picked.address] ?? { kind: "loading" }}
            refund={refunds[picked.address]}
            deal={deals[picked.address]}
            onSentBack={(sent) => sentBack(picked.address, sent)}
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

/** What the invoices add up to, one line of boxes per currency. Dashes until every invoice was checked. */
function Totals({
  list,
  reads,
  refunds,
  isExample = false,
}: {
  list: SavedInvoice[];
  reads: Record<string, Read>;
  refunds: Record<string, RefundCheck>;
  isExample?: boolean;
}) {
  const checking = list.some((s) => (reads[s.address] ?? { kind: "loading" }).kind === "loading" || refunds[s.address] === "loading");
  const refundsUnread = list.filter((s) => refunds[s.address] === "failed").length;
  const { currencies, unread } = totals(
    list.map((s) => {
      const r = reads[s.address];
      return { code: tokenByContract(s.invoice.token)?.code ?? "?", status: r?.kind === "read" ? r.status : null, refund: refunds[s.address] };
    }),
  );
  return (
    <section className="totals" aria-labelledby="totals-title">
      <h2 id="totals-title">
        {isExample ? "Totals of the example" : `Totals of ${list.length === 1 ? "1 invoice" : `${list.length} invoices`}`}
      </h2>
      {(checking ? [null] : currencies).map((t) => (
        <dl key={t?.code ?? "checking"} className="total-boxes">
          <div>
            <dt>Billed</dt>
            <dd>{t ? `${units(t.billed)} ${t.code}` : "—"}</dd>
          </div>
          <div className="total-in">
            <dt>Received</dt>
            <dd>{t ? `${units(t.received)} ${t.code}` : "—"}</dd>
          </div>
          <div className="total-missing">
            <dt>Still missing</dt>
            <dd>{t ? `${units(t.missing)} ${t.code}` : "—"}</dd>
          </div>
          {t?.refunded !== undefined && (
            <div>
              <dt>Refunded</dt>
              <dd>
                {units(t.refunded)} {t.code}
              </dd>
            </div>
          )}
        </dl>
      ))}
      {!checking && refundsUnread > 0 && (
        <p className="net-note net-warn">
          We couldn&apos;t check for refunds on {refundsUnread === 1 ? "1 invoice" : `${refundsUnread} invoices`}.
        </p>
      )}
      {!checking && unread > 0 && (
        <p className="net-note net-warn">
          We couldn&apos;t read {unread === 1 ? "1 invoice" : `${unread} invoices`} from the network, so these totals
          leave {unread === 1 ? "it" : "them"} out.
        </p>
      )}
    </section>
  );
}

export function Detail({
  entry,
  read,
  refund,
  deal,
  onRefresh,
  onSentBack,
  isExample = false,
}: {
  entry: SavedInvoice;
  read: Read;
  refund?: RefundCheck;
  deal?: Deal;
  onRefresh: () => void;
  onSentBack: (sent: RefundSeen) => void;
  /** The README's testnet example: shown, never saved, and no Collect button. */
  isExample?: boolean;
}) {
  const { invoice } = entry;
  const code = tokenByContract(invoice.token)?.code ?? "?";
  // "loading" while readPaidPerPart runs; "gone" only when the history is missing or doesn't add up.
  const [parts, setParts] = useState<bigint[] | "loading" | "gone">("loading");
  const [phase, setPhase] = useState<"idle" | "prepare" | "sign" | "send">("idle");
  const [hash, setHash] = useState<string | null>(null);
  const [refunding, setRefunding] = useState(false);
  const [cancelling, setCancelling] = useState(false);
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

  async function collect(withTest = false) {
    setError(null);
    setHash(null);
    let signed = false;
    try {
      if (withTest) setPhase("prepare");
      const signer = withTest ? await testAccount("business") : await connectWallet();
      setPhase("sign");
      const account = await server.getAccount(signer);
      const tx = new TransactionBuilder(account, {
        fee: "1000000",
        networkPassphrase: NETWORK_PASSPHRASE,
      })
        .addOperation(deal ? callAdvance(invoice.payee, "settle") : collectOperation(invoice, TESTNET_FACTORY))
        .setTimeout(120)
        .build();
      const prepared = await whenBusy(() => server.prepareTransaction(tx));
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
          : `${message} Nothing was sent.${withTest ? "" : " Check that your wallet is on Testnet, then try again."}${
              code === "USDC" ? ` If it fails again, the account on the invoice may not accept ${code} yet.` : ""
            }`,
      );
    } finally {
      setPhase("idle");
    }
  }

  /** The business takes the offer back, while nobody has paid early. */
  async function cancel() {
    if (!deal) return;
    setError(null);
    setCancelling(true);
    try {
      const signer = testKeyFor(deal.business) ? deal.business : await connectWallet();
      if (signer !== deal.business) throw new Error("That wallet has another account. Connect the one where you get paid.");
      await sendAdvance(signer, invoice.payee, "cancel");
      onRefresh();
    } catch (e) {
      setError(errorMessage(e, "The offer wasn't taken back. Try again."));
    } finally {
      setCancelling(false);
    }
  }

  const s = read.kind === "read" ? read.status : null;
  const toCollect = s ? BigInt(s.toCollect) : 0n;
  const wentBack = Array.isArray(refund) ? refund : [];
  const back = s ? refundOf(s, refund) : "none";
  const refunded = back === "all" || back === "part";

  return (
    <div className="panel wall-detail">
      {isExample && (
        <p className="saved-note" role="note">
          <strong>Example.</strong> A real invoice on Stellar testnet, made by us to show how this page looks. It
          isn&apos;t a customer&apos;s, and it isn&apos;t saved on this device.
        </p>
      )}
      <h3>Invoice {invoice.number}</h3>
      <State read={read} refund={refund} />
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
        {wentBack.length > 0 && (
          <div>
            <dt>Sent back</dt>
            <dd>
              {units(sumRefunds(wentBack))} {code}
            </dd>
          </div>
        )}
        <div>
          <dt>Due</dt>
          <dd>
            {dueDay(invoice.due)}
            {s && BigInt(s.missing) > 0n && isOverdue(invoice.due) && " (overdue)"}
          </dd>
        </div>
      </dl>
      {s && !refunded && <PaidBar received={s.received} amount={s.amount} />}
      {refunded && (
        <div className="net-note net-warn">
          <p>{back === "all" ? "You sent back everything this invoice received." : "You sent back part of what this invoice received."} The receipt says so too.</p>
          <p>
            {wentBack.map((r, i) => (
              <a key={r.tx} href={explorerTxUrl(r.tx)} target="_blank" rel="noreferrer">
                {i > 0 && " "}See the refund of {units(r.amount)} {code}
              </a>
            ))}
          </p>
        </div>
      )}
      {refund === "failed" && (
        <div className="net-note net-warn">
          <p>We couldn&apos;t check whether any of it was refunded.</p>
          <button type="button" className="btn-white" onClick={onRefresh}>
            Check again
          </button>
        </div>
      )}

      {invoice.parts.length === 2 && s && BigInt(s.received) > 0n && (
        <p className="hint">
          {parts === "loading"
            ? "Checking which payment each amount was..."
            : parts === "gone"
              ? "We couldn't match each amount to its payment, so only the total is shown. The network keeps that history for about 7 days."
              : `Deposit: ${units(parts[0]!)} of ${units(BigInt(invoice.parts[0]!))} ${code}. Balance: ${units(parts[1]!)} of ${units(BigInt(invoice.parts[1]!))} ${code}.`}
        </p>
      )}

      {s && BigInt(s.extra) > 0n && (
        <p className="net-note net-warn">
          {units(BigInt(s.extra))} {code} more than the invoice arrived.
          {toCollect > 0n && !deal && " Collect first. Then this page looks for who sent it, so you can send the extra back."}
        </p>
      )}

      <CodeForThePhone address={entry.address} />

      <p>
        Money goes to{" "}
        <span className="mono account">
          {groupsOf4(deal?.business ?? invoice.payee).map((g, i) => (
            <span key={i} className="account-group">
              {g}
            </span>
          ))}
        </span>
      </p>

      {deal && (
        <div className="send-again">
          <h4>
            {deal.state === "funded" ? "Someone you know paid you early" : deal.state === "open" ? "Nobody has paid you early yet" : "You took the early payment back"}
          </h4>
          {deal.state === "funded" && (
            <p>
              You got {units(deal.price)} {code} from them. When {invoice.to} pays, they get {units(deal.funderGets)} {code} first
              and you get the rest. So far they got {units(deal.funderGot)} {code}.
            </p>
          )}
          {deal.state === "cancelled" && <p>All the money of this invoice goes to you.</p>}
          {deal.state === "open" && s && BigInt(s.received) === 0n && !isOverdue(invoice.due) && (
            <>
              <p>
                They can pay you {units(deal.price)} {code} now, and get {units(deal.funderGets)} {code} first when {invoice.to} pays.
                Send this link only to them.
              </p>
              <SendLink title={`Pay invoice ${invoice.number} early`} text={earlyText(invoice)} link={earlyLink(invoice, entry.address)} />
              <button type="button" className="btn-white" onClick={() => void cancel()} disabled={cancelling}>
                {cancelling ? "Taking it back..." : "Take the offer back"}
              </button>
            </>
          )}
          {deal.state === "open" && s && BigInt(s.received) > 0n && <p>The invoice already received money, so it all goes to you.</p>}
          <p className="hint">{EARLY_REFUND_LIMIT} You can&apos;t send one from this page either.</p>
        </div>
      )}

      {!isExample && (
        <>
          <div className="actions">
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
            {toCollect > 0n && (
              <button
                type="button"
                className="btn-white"
                onClick={() => void collect(true)}
                disabled={phase !== "idle"}
              >
                {phase === "prepare" ? "Getting the test wallet ready..." : "Collect with a test wallet"}
              </button>
            )}
          </div>
          {hash && (
            <p role="status">
              <strong>Collected.</strong> The network confirmed it
              {deal?.state === "funded" ? ". The person who paid early got their part first, and the rest is in the account above." : ", and the money is in the account above."}{" "}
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
          {toCollect > 0n && (
            <p className="hint">
              The money waits on the invoice until you collect it. The wallet that signs pays the network fee. It can be
              any testnet wallet, even a test one made here, because the money can only go to{" "}
              {deal?.state === "funded" ? "the person who paid you early, first, and then to you" : "the account written in the invoice"}.
            </p>
          )}
        </>
      )}

      {!isExample && !deal && s && BigInt(s.extra) > 0n && toCollect <= 0n && !refunded && (
        <SendBackBox key={`extra-${s.received}`} invoice={invoice} contractId={s.contractId} onSent={onSentBack} />
      )}

      {s && BigInt(s.received) > 0n && (
        <p>
          <a className="btn btn-white" href={receiptLink(invoice, entry.address)} target="_blank" rel="noreferrer">
            See the receipt
          </a>
        </p>
      )}

      {!isExample && !deal && s && BigInt(s.received) > 0n && back !== "all" && (
        <details className="details" onToggle={(e) => setRefunding(e.currentTarget.open)}>
          <summary>Refund this invoice</summary>
          {!refunding ? null : toCollect > 0n ? (
            <p>Collect it first. The money is still on the invoice, and a refund goes out of your own account.</p>
          ) : (
            <SendBackBox key={`all-${s.received}-${wentBack.length}`} invoice={invoice} contractId={s.contractId} onSent={onSentBack} whole />
          )}
        </details>
      )}

      {!isExample && s && BigInt(s.missing) > 0n && !refunded && (
        <div className="send-again">
          <h4>Send it to {invoice.to}</h4>
          <SendLink title={shareTitle(invoice)} text={shareText(invoice, code)} link={payLink(invoice, entry.address)} />
        </div>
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
