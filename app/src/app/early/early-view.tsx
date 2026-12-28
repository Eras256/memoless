"use client";

// /early/#i=CODE: for the one account that can pay a business early for one invoice. The link is the
// invoice's own. Who pays, how much, and what they get come from the contract, never from the link.
import { useEffect, useState } from "react";
import { rpc } from "@stellar/stellar-sdk";
import { TESTNET_FACTORY, invoiceContract, total, type Invoice } from "@memoless/address.ts";
import type { Deal } from "@memoless/advance.ts";
import { decodeLink } from "@memoless/link.ts";
import { readStatus, type InvoiceStatus } from "@memoless/status.ts";
import { askWebsite, type WebsiteCheck } from "@memoless/website.ts";
import AccountAge from "@/components/account-age";
import { VerdictIcon } from "@/components/verdict";
import { WebsiteAnswerCard } from "@/components/website-check";
import { WRONG_PAYEE, payeeOf, sendAdvance, waitingIn } from "@/lib/early";
import { codeFromHash, dueDay, groupsOf4, units } from "@/lib/pay-state";
import { NETWORK_PASSPHRASE, RPC_URL, explorerTxUrl } from "@/lib/stellar";
import { testKeyFor, testWalletWith } from "@/lib/test-wallet";
import { tokenByContract } from "@/lib/tokens";
import { connectWallet, errorMessage, getKit } from "@/lib/wallet";

const server = new rpc.Server(RPC_URL);

type Read =
  | { kind: "loading" }
  | { kind: "none" }
  | { kind: "stop"; message: string }
  | { kind: "failed" }
  | { kind: "read"; invoice: Invoice; deal: Deal; status: InvoiceStatus; toShare: bigint };

async function readAll(code: string): Promise<Read> {
  let invoice: Invoice, address: string;
  try {
    ({ invoice, address } = decodeLink(code));
  } catch (e) {
    return { kind: "stop", message: errorMessage(e, "This link is cut or damaged. Ask for it again.") };
  }
  if (invoiceContract(invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE) !== address) {
    return { kind: "stop", message: "Don't pay. This invoice was edited after it was made." };
  }
  try {
    const payee = await payeeOf(invoice, address);
    if (payee.kind === "wrong") return { kind: "stop", message: WRONG_PAYEE };
    if (payee.kind === "plain") return { kind: "stop", message: "Don't pay. This invoice wasn't made to be paid early." };
    const [status, waiting] = await Promise.all([readStatus(server, invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE), waitingIn(payee.deal)]);
    return { kind: "read", invoice, deal: payee.deal, status, toShare: BigInt(status.toCollect) + waiting };
  } catch {
    return { kind: "failed" };
  }
}

export default function EarlyView() {
  const [code, setCode] = useState<string | null>(null);
  const [read, setRead] = useState<Read>({ kind: "loading" });

  useEffect(() => {
    void getKit();
    const open = () => {
      const next = codeFromHash(window.location.hash);
      setCode(next);
      if (!next) setRead({ kind: "none" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  useEffect(() => {
    if (!code) return;
    let current = true;
    setRead({ kind: "loading" });
    void readAll(code).then((r) => {
      if (current) setRead(r);
    });
    return () => {
      current = false;
    };
  }, [code]);

  if (read.kind === "loading") return <p role="status">Reading the contract from the network…</p>;
  if (read.kind === "none") return <p>Open this page from the link the business sent you. There is no list of invoices here.</p>;
  if (read.kind === "stop") {
    return (
      <section className="verdict verdict-stop" aria-labelledby="verdict-title">
        <p className="verdict-title" id="verdict-title">
          <VerdictIcon icon="stop" /> {read.message}
        </p>
      </section>
    );
  }
  if (read.kind === "failed") {
    return (
      <div className="net-note net-warn" role="alert">
        <p>We couldn&apos;t read this from the network, so there is nothing to sign yet.</p>
        <button type="button" className="btn-white" onClick={() => void readAll(code!).then(setRead)}>
          Check again
        </button>
      </div>
    );
  }
  return <Offer key={code} {...read} refresh={async () => setRead(await readAll(code!))} />;
}

function Offer({ invoice, deal, status, toShare, refresh }: Extract<Read, { kind: "read" }> & { refresh: () => Promise<void> }) {
  const token = tokenByContract(invoice.token);
  const code = token?.code ?? "?";
  const [website, setWebsite] = useState<WebsiteCheck | null>(null);
  const [compared, setCompared] = useState(false);
  const [phase, setPhase] = useState<"idle" | "wallet" | "sign">("idle");
  const [done, setDone] = useState<{ what: "fund" | "settle"; hash: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!invoice.website) return;
    let current = true;
    void askWebsite(invoice.website, deal.business).then((answer) => {
      if (current) setWebsite(answer);
    });
    return () => {
      current = false;
    };
  }, [invoice.website, deal.business]);

  const money = (v: bigint) => `${units(v)} ${code}`;
  const asking = Boolean(invoice.website) && !website;
  const denied = website?.answer === "not_listed";
  const past = Date.now() / 1000 > deal.terms.due;
  const received = BigInt(status.received);
  const why =
    deal.state === "cancelled"
      ? "The business took this offer back. Don't pay."
      : deal.state === "open" && received > 0n
        ? "This invoice already received money, so it can't be paid early any more."
        : deal.state === "open" && past
          ? "The due date passed, so it can't be paid early any more."
          : null;
  const canPay = deal.state === "open" && !why && !denied && token;
  const mine = Boolean(testKeyFor(deal.funder));

  async function send(what: "fund" | "settle") {
    setError(null);
    setDone(null);
    setPhase("wallet");
    try {
      if (mine && what === "fund" && token) await testWalletWith("funder", token, deal.price);
      // Anyone can share the money out, so any wallet does. Paying early is only for one account.
      const signer = mine ? deal.funder : await connectWallet();
      if (what === "fund" && signer !== deal.funder) throw new Error("That wallet has another account. Only the account written in this offer can pay early.");
      setPhase("sign");
      setDone({ what, hash: await sendAdvance(signer, invoice.payee, what) });
      await refresh();
    } catch (e) {
      setError(errorMessage(e, "Nothing was confirmed. Try again."));
    } finally {
      setPhase("idle");
    }
  }

  return (
    <>
      <div className="asks">
        <p className="hint">This invoice says</p>
        <p className="asks-line">
          <strong>{invoice.to}</strong> owes <strong>{money(total(invoice))}</strong> to {invoice.from}
        </p>
        <p>
          Invoice {invoice.number}, for {invoice.concept}, due {dueDay(invoice.due)}
        </p>
      </div>

      {why && (
        <section className="verdict verdict-stop" aria-labelledby="verdict-title">
          <p className="verdict-title" id="verdict-title">
            <VerdictIcon icon="stop" /> {why}
          </p>
        </section>
      )}
      {!why && denied && (
        <section className="verdict verdict-stop" aria-labelledby="verdict-title">
          <p className="verdict-title" id="verdict-title">
            <VerdictIcon icon="stop" /> Don&apos;t pay. This account isn&apos;t one of those on {website!.host}.
          </p>
        </section>
      )}
      {deal.state === "funded" && (
        <section className="verdict verdict-ok" aria-labelledby="verdict-title">
          <p className="verdict-title" id="verdict-title">
            <VerdictIcon icon="ok" /> {deal.funderGot >= deal.funderGets ? "You got your whole part." : "This invoice was paid early."}
          </p>
          <p>
            You got {money(deal.funderGot)} of {money(deal.funderGets)}. The customer has paid {money(received)} of{" "}
            {money(BigInt(status.amount))}.
          </p>
        </section>
      )}

      <dl className="detail-list">
        <div>
          <dt>{deal.state === "funded" ? "You paid" : "You pay now"}</dt>
          <dd>
            <strong>{money(deal.price)}</strong>
          </dd>
        </div>
        <div>
          <dt>You get first, when the customer pays</dt>
          <dd>
            <strong>{money(deal.funderGets)}</strong>
          </dd>
        </div>
      </dl>
      {deal.state === "open" && !why && (
        <p className="net-note net-warn">
          <strong>If the customer never pays, you lose this money.</strong> You also lose it if the customer pays the
          business some other way.
        </p>
      )}
      <p>
        The business&apos;s account <Account value={deal.business} />
      </p>
      <p>
        The one account that can pay early <Account value={deal.funder} />
      </p>

      {canPay && (
        <div className="tool-step">
          <h2 className="tool-step-title">Pay early</h2>
          {invoice.website && <div aria-live="polite">{website ? <WebsiteAnswerCard result={website} named /> : <p>Asking {invoice.website} about this account…</p>}</div>}
          <AccountAge account={deal.business} />
          <label className="choice-row">
            <input type="checkbox" checked={compared} onChange={(e) => setCompared(e.target.checked)} />
            I know this business, and I compared its whole account with them by phone or in person
          </label>
          <button type="button" className="btn-orange" onClick={() => void send("fund")} disabled={!compared || asking || phase !== "idle"}>
            {phase === "wallet" ? "Getting the wallet ready..." : phase === "sign" ? "Sending..." : `Pay ${money(deal.price)} now`}
          </button>
          <p className="hint">
            Your wallet signs, and the money goes straight from your account to the business&apos;s. Memoless never
            holds it and charges nothing. {mine && "This account is the test wallet of this browser."}
          </p>
        </div>
      )}

      {deal.state === "funded" && toShare > 0n && (
        <div className="tool-step">
          <h2 className="tool-step-title">The customer paid {money(toShare)}</h2>
          <button type="button" className="btn-orange" onClick={() => void send("settle")} disabled={phase !== "idle"}>
            {phase === "idle" ? "Share it out" : "Sending..."}
          </button>
          <p className="hint">Your part first, and the rest to the business. Any wallet can sign this: it can&apos;t send the money anywhere else.</p>
        </div>
      )}

      <div aria-live="polite">
        {done && (
          <p role="status">
            <strong>{done.what === "fund" ? "You paid early." : "Shared out."}</strong> The network confirmed it.{" "}
            <a href={explorerTxUrl(done.hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
            {done.what === "fund" && " Keep this link: it shows when the customer pays."}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>

      <details className="details">
        <summary>Details</summary>
        <p>
          The amounts above were read from this contract, not from the link: <span className="mono">{invoice.payee}</span>
        </p>
        <p>
          Invoice address: <span className="mono">{deal.invoice}</span>
        </p>
        <p>
          This page checked the contract&apos;s code, our factory and that both are for this same invoice. The contract
          is new, and nobody outside our team has reviewed it.
        </p>
      </details>
    </>
  );
}

function Account({ value }: { value: string }) {
  return (
    <span className="mono account" aria-label={value}>
      {groupsOf4(value).map((g, i) => (
        <span key={i} className="account-group">
          {g}
        </span>
      ))}
    </span>
  );
}
