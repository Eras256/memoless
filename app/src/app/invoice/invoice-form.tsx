"use client";

import { useEffect, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { TESTNET_FACTORY, invoiceContract, type Invoice } from "@memoless/address.ts";
import { cleanText } from "@memoless/link.ts";
import Field from "@/components/field";
import { Mailbox } from "@/components/mailbox";
import SendLink from "@/components/send-link";
import { mailboxLabel } from "@/components/status";
import { payLink, saveInvoice } from "@/lib/saved";
import { shareText, shareTitle } from "@/lib/share";
import { NETWORK_PASSPHRASE, xlmToStroops } from "@/lib/stellar";
import { TOKENS, canReceive, tokenByContract, type Token } from "@/lib/tokens";
import { testAccount } from "@/lib/test-wallet";
import { connectWallet, errorMessage, getKit } from "@/lib/wallet";
import { StrKey } from "@stellar/stellar-sdk";

function inDays(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** End of the chosen day in UTC, as unix seconds, so it shows as the same day in every time zone. */
function dueSeconds(date: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error("Pick a due date.");
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59) / 1000;
}

/** 16 random bytes in hex, so nobody can guess the invoice from its address. */
function newSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

function need(value: string, label: string, max: number): string {
  const v = cleanText(value);
  if (!v) throw new Error(`Fill in ${label}.`);
  if (v.length > max) throw new Error(`${label[0]!.toUpperCase()}${label.slice(1)} can be up to ${max} characters.`);
  return v;
}

interface Result {
  invoice: Invoice;
  address: string;
  link: string;
  qr: string;
  saved: boolean;
  token: Token;
  /** Set when the account can't take this token yet. */
  warning: string | null;
}

export default function InvoiceForm() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [number, setNumber] = useState("");
  const [concept, setConcept] = useState("");
  const [amount, setAmount] = useState("100");
  const [due, setDue] = useState(() => inDays(14));
  const [split, setSplit] = useState(false);
  const [tokenCode, setTokenCode] = useState<Token["code"]>("USDC");
  const [payee, setPayee] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => {
    void getKit();
  }, []);

  async function connect() {
    setError(null);
    try {
      setPayee(await connectWallet());
    } catch (e) {
      setError(`${errorMessage(e, "The wallet didn't connect.")} Open your wallet app and try again, or paste the account.`);
    }
  }

  /** A testnet account made in this browser, to try the whole thing with nothing installed. */
  async function useTestAccount() {
    setError(null);
    setPreparing(true);
    try {
      setPayee(await testAccount("business"));
    } catch (e) {
      setError(errorMessage(e, "The test account wasn't made. Try again in a minute."));
    } finally {
      setPreparing(false);
    }
  }

  function fillExample() {
    setFrom("My test studio");
    setTo("Test customer");
    setNumber("0001");
    setConcept("Brand design, first round");
    setAmount("100");
    void useTestAccount();
  }

  async function make(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    try {
      const account = payee.trim();
      if (!StrKey.isValidEd25519PublicKey(account) && !StrKey.isValidContract(account)) {
        throw new Error("That isn't a Stellar account. Paste the G… address where you get paid, or connect your wallet.");
      }
      const token = TOKENS.find((t) => t.code === tokenCode) ?? TOKENS[0]!;
      const totalStroops = BigInt(xlmToStroops(amount));
      if (split && totalStroops < 2n) throw new Error("To split it in two, the amount has to be bigger.");
      const half = totalStroops / 2n;
      const invoice: Invoice = {
        number: need(number, "the invoice number", 40),
        from: need(from, "your name or business", 80),
        to: need(to, "the customer", 80),
        concept: need(concept, "what it's for", 400),
        token: token.contract,
        payee: account,
        due: dueSeconds(due),
        parts: split ? [half.toString(), (totalStroops - half).toString()] : [totalStroops.toString()],
        secret: newSecret(),
      };
      const address = invoiceContract(invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
      const link = payLink(invoice, address);
      const qr = await QRCode.toDataURL(link, { margin: 1, width: 320, errorCorrectionLevel: "L" });
      const saved = saveInvoice({ invoice, address, link, savedAt: new Date().toISOString() });
      const can = await canReceive(account, token);
      const warning =
        can === "no_trustline"
          ? `Your account doesn't accept ${token.code} yet. Payments will wait in the invoice; add ${token.code} to your wallet before you collect them.`
          : can === "no_account"
            ? "That account doesn't exist on testnet yet. Fund it with Friendbot before you collect."
            : null;
      setResult({ invoice, address, link, qr, saved, token, warning });
    } catch (e) {
      setError(errorMessage(e, "The invoice wasn't made. Check the fields and try again."));
    }
  }

  return (
    <>
      <form onSubmit={make} className="form-grid tool-step">
        <div className="try-box">
          <p>
            <strong>Just trying it?</strong> Fill in an example with a test account. Then pay it and collect it yourself,
            with no wallet and nothing to install.
          </p>
          <button type="button" className="btn-white" onClick={fillExample} disabled={preparing}>
            {preparing ? "Making a test account..." : "Fill in an example"}
          </button>
        </div>
        <Field id="from" label="Your name or business" hint="How your customer knows you. It's printed on the invoice.">
          <input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={80} autoComplete="organization" required />
        </Field>
        <Field id="to" label="Customer" hint="Who pays this invoice.">
          <input value={to} onChange={(e) => setTo(e.target.value)} maxLength={80} required />
        </Field>
        <Field id="number" label="Invoice number" hint="Your own number for it, like 0042.">
          <input value={number} onChange={(e) => setNumber(e.target.value)} maxLength={40} placeholder="0042" required />
        </Field>
        <Field id="concept" label="What it's for" hint="A short line your customer will recognise.">
          <input
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            maxLength={400}
            placeholder="Brand design, first round"
            required
          />
        </Field>
        <fieldset className="choice">
          <legend>Currency</legend>
          {TOKENS.map((t) => (
            <label key={t.code} className="choice-row">
              <input type="radio" name="token" checked={tokenCode === t.code} onChange={() => setTokenCode(t.code)} />
              {t.code === "USDC" ? "USDC (testnet digital dollars)" : "XLM (testnet lumens)"}
            </label>
          ))}
        </fieldset>
        <Field id="amount" label={`Amount (${tokenCode})`} hint={`The total, in practice ${tokenCode}. Up to 7 decimals.`}>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
        </Field>
        <Field id="due" label="Due date" hint="The last day to pay. Later payments still arrive.">
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} required />
        </Field>

        <fieldset className="choice">
          <legend>How they pay</legend>
          <label className="choice-row">
            <input type="radio" name="split" checked={!split} onChange={() => setSplit(false)} />
            In one payment
          </label>
          <label className="choice-row">
            <input type="radio" name="split" checked={split} onChange={() => setSplit(true)} />
            In two: half now, half on delivery
          </label>
        </fieldset>

        <Field
          id="payee"
          label="Where you get paid (G…)"
          hint="Your Stellar account on testnet. The money can only ever go here. Connect your wallet to fill it in, or paste it."
        >
          <input
            className="mono"
            value={payee}
            onChange={(e) => setPayee(e.target.value)}
            placeholder="G…"
            spellCheck={false}
            autoComplete="off"
            required
          />
        </Field>
        {!payee && (
          <div className="actions">
            <button type="button" className="btn-white" onClick={connect}>
              Fill it from my wallet
            </button>
            <button type="button" className="btn-white" onClick={() => void useTestAccount()} disabled={preparing}>
              {preparing ? "Making a test account..." : "Use a test account"}
            </button>
          </div>
        )}

        <button type="submit" className="btn-orange">
          Make the invoice
        </button>
        <p className="hint">This signs nothing and costs nothing. Nothing is sent to the network.</p>
      </form>

      <div aria-live="polite">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>

      {result && (
        <section className="result-box" aria-labelledby="result-title">
          <div className="result-head">
            <Mailbox label={mailboxLabel(result.invoice.number)} state="empty" size={88} />
            <div>
              <h2 id="result-title">Invoice {result.invoice.number} is ready.</h2>
              <p>
                Send it to {result.invoice.to}. Before paying, their page checks that nothing on the invoice was changed.
              </p>
            </div>
          </div>
          <SendLink
            title={shareTitle(result.invoice)}
            text={shareText(result.invoice, tokenByContract(result.invoice.token)?.code ?? "")}
            link={result.link}
          />
          <img
            className="qr"
            src={result.qr}
            alt={`QR code that opens the payment page for invoice ${result.invoice.number}`}
            width={320}
            height={320}
          />
          <div className="actions">
            <a className="btn btn-white" href={result.link}>
              Open the payment page
            </a>
          </div>
          {result.warning && (
            <p className="warn-line" role="note">
              {result.warning}
            </p>
          )}
          <p className="saved-line">
            {result.saved
              ? "Saved on this device only. Keep the link."
              : "This browser wouldn't save it. Keep the link: it's the only copy."}
          </p>
          {result.invoice.payee.startsWith("G") && (
            <details className="details">
              <summary>Optional: let new customers check your account on your website</summary>
              <p>
                You can get paid without this, and it may need help from whoever runs your site. Put this line in a file called <span className="mono">stellar.toml</span>, inside a folder called{" "}
                <span className="mono">.well-known</span> on your site. If you already have that file, add your account to
                its list.
              </p>
              <pre className="mono toml-line">{`ACCOUNTS = ["${result.invoice.payee}"]`}</pre>
              <p>
                A customer who never paid you can then type your website on the payment page and see that this account is
                yours. Other pages must be allowed to read the file: your host has to send the header{" "}
                <span className="mono">Access-Control-Allow-Origin: *</span>.
              </p>
            </details>
          )}
          <details className="details">
            <summary>Details</summary>
            <p>
              Invoice address: <span className="mono">{result.address}</span>
            </p>
            <p>
              It is worked out from the account, the amount, the date and the text above. Change any of them and the
              address is another one. A matching address shows the invoice wasn&apos;t edited; it doesn&apos;t prove who
              made it.
            </p>
            <p>
              Link: <span className="mono">{result.link}</span>
            </p>
          </details>
        </section>
      )}
    </>
  );
}
