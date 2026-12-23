"use client";

import { useEffect, useState } from "react";
import { TESTNET_FACTORY, paymentAddress, total } from "@memoless/address.ts";
import { checkInvoice, type Check } from "@memoless/check.ts";
import { units } from "@memoless/format.ts";
import { decodeLink, type InvoiceLink } from "@memoless/link.ts";
import { Mailbox } from "@/components/mailbox";
import { mailboxLabel } from "@/components/status";
import { StatusMark } from "@/components/try-it";
import { knownPayees, rememberPayee } from "@/lib/saved";
import { NETWORK_PASSPHRASE, buildPayment, explorerTxUrl, submitSigned } from "@/lib/stellar";
import { tokenByContract } from "@/lib/tokens";
import { connectWallet, errorMessage, getKit, signWithWallet } from "@/lib/wallet";
import LegacyPay from "./legacy-pay";

type Phase = "idle" | "sign" | "send" | "paid";

/** The invoice code from a full link (…/pay/#i=CODE), a bare #i=CODE, or the code itself. */
function codeFrom(text: string): string {
  const t = text.trim();
  const at = t.indexOf("#i=");
  if (at >= 0) return t.slice(at + 3);
  return t.startsWith("i=") ? t.slice(2) : t;
}

const tail = (account: string) => account.slice(-6);

function Account({ value }: { value: string }) {
  return (
    <span className="mono account">
      {value.slice(0, -6)}
      <strong className="account-tail">{tail(value)}</strong>
    </span>
  );
}

export default function PayForm() {
  const [mode, setMode] = useState<"loading" | "invoice" | "legacy" | "paste">("loading");
  const [link, setLink] = useState<InvoiceLink | null>(null);
  const [check, setCheck] = useState<Check | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");

  function open(code: string) {
    setLinkError(null);
    try {
      const decoded = decodeLink(code);
      setLink(decoded);
      setCheck(checkInvoice(decoded.invoice, decoded.address, knownPayees(), TESTNET_FACTORY, NETWORK_PASSPHRASE));
      setMode("invoice");
    } catch (e) {
      setLinkError(errorMessage(e, "This link is cut or damaged. Ask for it again."));
      setMode("paste");
    }
  }

  useEffect(() => {
    void getKit();
    if (window.location.hash.startsWith("#i=")) open(window.location.hash.slice(3));
    else if (new URLSearchParams(window.location.search).get("to")) setMode("legacy");
    else setMode("paste");
  }, []);

  if (mode === "loading") return <p>Reading the invoice…</p>;
  if (mode === "legacy") return <LegacyPay />;
  if (mode === "paste" || !link || !check) {
    return (
      <form
        className="form-grid tool-step"
        onSubmit={(e) => {
          e.preventDefault();
          open(codeFrom(pasted));
        }}
      >
        <div className="field">
          <label htmlFor="link">Paste the invoice link</label>
          <input
            id="link"
            className="mono"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder="https://…/pay/#i=…"
            aria-describedby="link-hint"
            spellCheck={false}
            autoComplete="off"
            required
          />
          <p className="hint" id="link-hint">
            The link the business sent you. Opening it from their message does the same.
          </p>
        </div>
        <button type="submit">Open the invoice</button>
        {linkError && (
          <p className="error" role="alert">
            {linkError}
          </p>
        )}
      </form>
    );
  }
  return <InvoicePay link={link} check={check} />;
}

const ICON = { ok: "M4 12l5 5 11-11", ask: "M8 8a4 4 0 1 1 6 3.5c-1.2.7-2 1.5-2 2.5M12 19v.5", stop: "M6 6l12 12M18 6L6 18" };

const VERDICT: Record<Check["verdict"], { title: string; tone: string; icon: keyof typeof ICON }> = {
  ok: { title: "Same account you paid before.", tone: "verdict-ok", icon: "ok" },
  new_account: {
    title: "First time you pay this business. Call them and compare the last 6 characters of the account.",
    tone: "verdict-new",
    icon: "ask",
  },
  other_account: { title: "Stop. You paid this business at another account before.", tone: "verdict-stop", icon: "stop" },
  changed: { title: "Don't pay. This invoice was edited after it was made.", tone: "verdict-stop", icon: "stop" },
};

function VerdictIcon({ icon }: { icon: keyof typeof ICON }) {
  return (
    <svg className="status-icon" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON[icon]} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}

export function InvoicePay({ link, check }: { link: InvoiceLink; check: Check }) {
  const { invoice } = link;
  const token = tokenByContract(invoice.token);
  const [wallet, setWallet] = useState<string | null>(null);
  const [compared, setCompared] = useState(false);
  const [phase, setPhase] = useState<Phase[]>(() => invoice.parts.map(() => "idle"));
  const [hashes, setHashes] = useState<(string | null)[]>(() => invoice.parts.map(() => null));
  const [error, setError] = useState<string | null>(null);

  const verdict = VERDICT[check.verdict];
  const blocked = check.verdict === "changed" || check.verdict === "other_account" || !token;
  const needsCompare = check.verdict === "new_account" && !compared;
  const busy = phase.some((p) => p === "sign" || p === "send");
  const split = invoice.parts.length === 2;
  const allPaid = phase.every((p) => p === "paid");
  const due = new Date(invoice.due * 1000).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

  const setAt = <T,>(list: T[], i: number, v: T) => list.map((x, j) => (j === i ? v : x));

  async function connect() {
    setError(null);
    try {
      setWallet(await connectWallet());
    } catch (e) {
      setError(`${errorMessage(e, "The wallet didn't connect.")} Open your wallet app, set it to Testnet, and try again.`);
    }
  }

  async function pay(i: number) {
    if (!wallet || !token || blocked || needsCompare) return;
    setError(null);
    let signed = false;
    try {
      setPhase((p) => setAt(p, i, "sign"));
      const to = paymentAddress(check.expected, i + 1);
      const unsigned = await buildPayment(wallet, to, units(invoice.parts[i]!), token.asset);
      const xdr = await signWithWallet(unsigned, wallet);
      signed = true;
      setPhase((p) => setAt(p, i, "send"));
      // submitSigned returns only once the network has the payment in a ledger.
      const hash = await submitSigned(xdr);
      setHashes((h) => setAt(h, i, hash));
      setPhase((p) => setAt(p, i, "paid"));
      rememberPayee({ name: invoice.from, payee: invoice.payee });
    } catch (e) {
      const message = errorMessage(e, "The payment did not go through.");
      setError(
        signed
          ? `${message} Look the transaction up on the explorer before paying again.`
          : `${message} Nothing was sent. Check that your wallet is on Testnet and has enough ${token.code}, then try again.`,
      );
      setPhase((p) => setAt(p, i, "idle"));
    }
  }

  const partName = (i: number) => (split ? (i === 0 ? "the deposit" : "the balance") : "");
  const buttonText = (i: number) => {
    const p = phase[i];
    if (p === "sign") return "Waiting for your signature...";
    if (p === "send") return "Sending...";
    if (p === "paid") return "Paid";
    const amount = `${units(invoice.parts[i]!)} ${token?.code ?? ""}`.trim();
    return split ? `Pay ${partName(i)} (${amount})` : `Pay ${amount}`;
  };

  return (
    <>
      <section className={`verdict ${verdict.tone}`} aria-labelledby="verdict-title">
        <p className="verdict-title" id="verdict-title">
          <VerdictIcon icon={verdict.icon} /> {verdict.title}
        </p>
        {check.verdict === "new_account" && (
          <p>
            The account ends in <strong className="mono verdict-tail">{tail(invoice.payee)}</strong>.
          </p>
        )}
        {check.verdict === "other_account" && check.before && (
          <div className="accounts">
            <div>
              <p className="hint">You paid {invoice.from} before at</p>
              <Account value={check.before} />
            </div>
            <div>
              <p className="hint">This invoice asks you to pay</p>
              <Account value={invoice.payee} />
            </div>
          </div>
        )}
        {check.verdict === "changed" && (
          <p>Its details no longer give the address written in the link. Ask the business for the invoice again.</p>
        )}
        <p className="hint">
          A matching address shows the invoice wasn&apos;t edited. It doesn&apos;t prove who made it, so the account is
          compared with the ones you paid from this device.
        </p>
      </section>

      <section className="pay-scene" aria-labelledby="invoice-title">
        <div className={`pay-drop${allPaid ? " is-in" : ""}`}>
          <span className="coin pay-coin" aria-hidden="true">
            {token?.code ?? "?"}
          </span>
          <Mailbox
            label={mailboxLabel(invoice.number)}
            state={allPaid ? "paid" : phase.includes("paid") ? "partial" : "empty"}
            lit={allPaid}
            size={110}
          />
        </div>
        <div className="pay-facts">
          <h2 id="invoice-title">Invoice {invoice.number}</h2>
          <p className="pay-amount">
            {units(total(invoice).toString())} {token?.code ?? "?"}
          </p>
          <dl className="detail-list">
            <div>
              <dt>From</dt>
              <dd>{invoice.from}</dd>
            </div>
            <div>
              <dt>To</dt>
              <dd>{invoice.to}</dd>
            </div>
            <div>
              <dt>For</dt>
              <dd>{invoice.concept}</dd>
            </div>
            <div>
              <dt>Due</dt>
              <dd>{due}</dd>
            </div>
          </dl>
          <p>
            Paid to <Account value={invoice.payee} />
          </p>
          <details className="details">
            <summary>Details</summary>
            <p>
              Invoice address: <span className="mono">{check.expected}</span>
            </p>
            <p>
              Worked out on this page from the account, the amount, the date and the text above. Each payment goes to
              its own W… address on it{split ? ": 1 for the deposit, 2 for the balance" : ""}.
            </p>
          </details>
        </div>
      </section>

      <div aria-live="polite">
        {phase.map((p, i) =>
          p === "paid" && hashes[i] ? (
            <div className="paid-note" key={i}>
              <p className="paid-title">
                <StatusMark state="paid" />{" "}
                <strong>
                  You paid {split ? `${partName(i)} of ` : ""}invoice #{invoice.number}.
                </strong>
              </p>
              <p>
                The network confirmed it.{" "}
                <a href={explorerTxUrl(hashes[i]!)} target="_blank" rel="noreferrer">
                  See the transaction
                </a>
              </p>
            </div>
          ) : null,
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>

      {!token ? (
        <p className="error">This invoice is billed in a token this page can&apos;t pay. Ask the business for USDC or XLM.</p>
      ) : (
        <div className="tool-step">
          <h2 className="tool-step-title">Pay</h2>
          {check.verdict === "new_account" && (
            <label className="choice-row">
              <input type="checkbox" checked={compared} onChange={(e) => setCompared(e.target.checked)} />I compared the
              account
            </label>
          )}
          {wallet ? (
            <p>
              Paying from <span className="mono">{wallet}</span>
            </p>
          ) : (
            <button type="button" className="btn-white" onClick={connect} disabled={blocked}>
              Connect wallet
            </button>
          )}
          <div className="actions">
            {invoice.parts.map((_, i) => (
              <button
                key={i}
                type="button"
                className="btn-orange"
                onClick={() => void pay(i)}
                disabled={!wallet || blocked || needsCompare || busy || phase[i] === "paid"}
              >
                {buttonText(i)}
              </button>
            ))}
          </div>
          {blocked ? (
            <p className="hint">Paying is turned off for this invoice.</p>
          ) : needsCompare ? (
            <p className="hint">Tick &quot;I compared the account&quot; once you&apos;ve checked it with the business.</p>
          ) : !wallet ? (
            <p className="hint">Connect a wallet set to Testnet, with some {token.code}.</p>
          ) : null}
        </div>
      )}
    </>
  );
}
