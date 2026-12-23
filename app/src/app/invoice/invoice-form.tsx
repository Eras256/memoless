"use client";

import { useEffect, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import Field from "@/components/field";
import { Mailbox } from "@/components/mailbox";
import { mailboxLabel } from "@/components/status";
import { createInvoice, isContractId, parseInvoiceId, type CreatedInvoice } from "@/lib/invoice";
import { GITHUB_URL } from "@/lib/site";
import { explorerTxUrl, xlmToStroops } from "@/lib/stellar";
import { connectWallet, errorMessage, getKit } from "@/lib/wallet";

function inDays(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** End of the chosen day in the browser's time zone, as unix seconds. */
function dueSeconds(date: string): number {
  const end = new Date(`${date}T23:59:59`);
  if (Number.isNaN(end.getTime())) throw new Error("Pick a due date.");
  return Math.floor(end.getTime() / 1000);
}

interface Result extends CreatedInvoice {
  id: string;
  amount: string;
  link: string;
  qr: string;
}

type Phase = "idle" | "sign" | "send";

export default function InvoiceForm() {
  const [owner, setOwner] = useState<string | null>(null);
  const [contractId, setContractId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("10");
  const [due, setDue] = useState(() => inDays(7));
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void getKit();
  }, []);

  async function connect() {
    setError(null);
    try {
      setOwner(await connectWallet());
    } catch (e) {
      setError(`${errorMessage(e, "The wallet didn't connect.")} Open your wallet app, set it to Testnet, and try again.`);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!owner) return;
    setError(null);
    setResult(null);
    setCopied(false);
    let asked = false;
    let signed = false;
    try {
      if (!isContractId(contractId)) {
        throw new Error("That isn't a contract id. Paste the C… id of your own Memoless contract.");
      }
      const id = parseInvoiceId(invoiceId);
      xlmToStroops(amount); // validates before asking the wallet to sign
      asked = true;
      setPhase("sign");
      const created = await createInvoice({
        contractId,
        owner,
        id,
        amountXlm: amount,
        due: dueSeconds(due),
        onSigned: () => {
          signed = true;
          setPhase("send");
        },
      });
      // GitHub Pages serves the app under a prefix (NEXT_PUBLIC_BASE_PATH); empty locally.
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      const link = `${window.location.origin}${base}/pay/?${new URLSearchParams({
        to: created.address,
        amount: amount.trim(),
      })}`;
      // The QR opens the same payment link, so a phone camera lands on /pay with both fields filled.
      const qr = await QRCode.toDataURL(link, { margin: 1, width: 240 });
      setResult({ ...created, id: id.toString(), amount: amount.trim(), link, qr });
    } catch (e) {
      const message = errorMessage(e, "The invoice was not created.");
      setError(
        asked && !signed
          ? `${message} Nothing was sent. Check that your wallet is on Testnet and owns this contract, and that the invoice number is new, then try again.`
          : message,
      );
    } finally {
      setPhase("idle");
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.link);
      setCopied(true);
    } catch {
      setError("Couldn't copy the link. Select it and copy it by hand.");
    }
  }

  const busy = phase !== "idle";
  const label = phase === "sign" ? "Waiting for your signature..." : phase === "send" ? "Sending..." : "Create the invoice";

  return (
    <>
      <ol className="tool-steps">
        <li className="tool-step">
          <h2 className="tool-step-title">
            <span className="step-num" aria-hidden="true">
              1
            </span>
            Connect your wallet
          </h2>
          {owner ? (
            <p>
              Connected: <span className="mono">{owner}</span>
            </p>
          ) : (
            <>
              <p className="hint">Use the wallet that owns your Memoless contract, set to Testnet.</p>
              <button type="button" onClick={connect}>
                Connect wallet
              </button>
            </>
          )}
        </li>

        <li className="tool-step">
          <h2 className="tool-step-title">
            <span className="step-num" aria-hidden="true">
              2
            </span>
            Fill in the invoice
          </h2>
          <form onSubmit={create} className="form-grid">
            <Field
              id="contract"
              label="Your contract (C…)"
              hint={
                <>
                  The id of your own Memoless contract. You get it when you deploy one;{" "}
                  <a href={`${GITHUB_URL}#readme`}>the README shows how</a>.
                </>
              }
            >
              <input
                className="mono"
                value={contractId}
                onChange={(e) => setContractId(e.target.value)}
                placeholder="C…"
                spellCheck={false}
                autoComplete="off"
                required
              />
            </Field>
            <Field id="number" label="Invoice number" hint="Any whole number you haven't used on this contract yet.">
              <input
                value={invoiceId}
                onChange={(e) => setInvoiceId(e.target.value)}
                inputMode="numeric"
                placeholder="2001"
                required
              />
            </Field>
            <Field id="amount" label="Amount (XLM)" hint="What your customer should pay, in practice XLM.">
              <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
            </Field>
            <Field id="due" label="Due date" hint="The last day to pay. It's saved with the invoice.">
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} required />
            </Field>
            <button type="submit" className="btn-orange" disabled={!owner || busy}>
              {label}
            </button>
            {!owner && <p className="hint">Connect your wallet first.</p>}
          </form>
        </li>
      </ol>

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
            <Mailbox label={mailboxLabel(result.id)} state="empty" size={88} />
            <div>
              <h2 id="result-title">Invoice {result.id} is ready.</h2>
              <p>
                Send this link or QR code to your customer. They pay {result.amount} XLM and type nothing else.
              </p>
            </div>
          </div>
          <img
            className="qr"
            src={result.qr}
            alt={`QR code that opens the payment link for invoice ${result.id}`}
            width={240}
            height={240}
          />
          <div className="actions">
            <button type="button" onClick={copy}>
              {copied ? "Link copied" : "Copy the link"}
            </button>
            <a className="btn btn-white" href={result.link}>
              Open the payment page
            </a>
          </div>
          <details className="details">
            <summary>Details</summary>
            <p>
              Invoice address: <span className="mono">{result.address}</span>
            </p>
            <p>
              Link: <span className="mono">{result.link}</span>
            </p>
            <p>
              Transaction:{" "}
              <a className="mono" href={explorerTxUrl(result.hash)} target="_blank" rel="noreferrer">
                {result.hash}
              </a>
            </p>
          </details>
        </section>
      )}
    </>
  );
}
