"use client";

// The first version's payment links (/pay/?to=W…&amount=): still served, so links
// already shared keep working.

import { useEffect, useState, type FormEvent } from "react";
import Field from "@/components/field";
import { Mailbox } from "@/components/mailbox";
import { mailboxLabel } from "@/components/status";
import { StatusMark } from "@/components/try-it";
import { splitInvoiceAddress } from "@/lib/invoice";
import { buildPayment, explorerTxUrl, isInvoiceAddress, submitSigned } from "@/lib/stellar";
import { connectWallet, errorMessage, getKit, signWithWallet } from "@/lib/wallet";

type Phase = "idle" | "sign" | "send" | "paid";

export default function LegacyPay() {
  const [address, setAddress] = useState<string | null>(null);
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("1");
  const [fromLink, setFromLink] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [hash, setHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getKit();
    // A payment link can fill in the invoice address and amount: /pay/?to=W…&amount=10
    const params = new URLSearchParams(window.location.search);
    const to = params.get("to");
    const preset = params.get("amount");
    if (to) setDestination(to);
    if (preset) setAmount(preset);
    setFromLink(Boolean(to && preset && isInvoiceAddress(to)));
  }, []);

  const invoice = splitInvoiceAddress(destination);

  function edit(set: (v: string) => void, value: string) {
    set(value);
    setHash(null);
    if (phase === "paid") setPhase("idle");
  }

  async function connect() {
    setError(null);
    try {
      setAddress(await connectWallet());
    } catch (e) {
      setError(`${errorMessage(e, "The wallet didn't connect.")} Open your wallet app, set it to Testnet, and try again.`);
    }
  }

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!address) return;
    setError(null);
    setHash(null);
    if (!isInvoiceAddress(destination)) {
      setError("That isn't an invoice address. It starts with W; copy it again from the invoice link.");
      return;
    }
    let signed = false;
    try {
      setPhase("sign");
      const unsigned = await buildPayment(address, destination, amount);
      const xdr = await signWithWallet(unsigned, address);
      signed = true;
      setPhase("send");
      // submitSigned returns only once the network has the payment in a ledger.
      setHash(await submitSigned(xdr));
      setPhase("paid");
    } catch (e) {
      const message = errorMessage(e, "The payment did not go through.");
      setError(
        signed
          ? `${message} Look the transaction up on the explorer before paying again.`
          : `${message} Nothing was sent. Check that your wallet is on Testnet and has enough practice XLM, then try again.`,
      );
      setPhase("idle");
    }
  }

  const label =
    phase === "sign"
      ? "Waiting for your signature..."
      : phase === "send"
        ? "Sending..."
        : phase === "paid"
          ? "Paid"
          : `Pay ${amount.trim() || "…"} XLM`;
  const number = invoice?.id.toString();

  const fields = (
    <>
      <Field id="to" label="Invoice address (W…)" hint="It's in the link or QR code you got with the invoice.">
        <input
          className="mono"
          value={destination}
          onChange={(e) => edit(setDestination, e.target.value)}
          placeholder="W…"
          spellCheck={false}
          autoComplete="off"
          required
        />
      </Field>
      <Field id="amount" label="Amount (XLM)" hint="What the invoice asks for, in practice XLM.">
        <input value={amount} onChange={(e) => edit(setAmount, e.target.value)} inputMode="decimal" required />
      </Field>
    </>
  );

  return (
    <>
      {invoice && (
        <section className="pay-scene" aria-labelledby="invoice-title">
          <div className={`pay-drop${phase === "paid" ? " is-in" : ""}`}>
            <span className="coin pay-coin" aria-hidden="true">
              {amount.trim().slice(0, 4)}
            </span>
            <Mailbox
              label={number ? mailboxLabel(number) : ""}
              state={phase === "paid" ? "paid" : "empty"}
              lit={phase === "paid"}
              size={110}
            />
          </div>
          <div className="pay-facts">
            <h2 id="invoice-title">Invoice {number}</h2>
            <p className="pay-amount">{amount.trim()} XLM</p>
            <details className="details">
              <summary>Details</summary>
              <p>
                Invoice address: <span className="mono">{destination.trim()}</span>
              </p>
              <p>
                It is contract <span className="mono">{invoice.contractId}</span> plus invoice number {number}.
              </p>
            </details>
          </div>
        </section>
      )}

      <div aria-live="polite">
        {phase === "paid" && hash && (
          <div className="paid-note">
            <p className="paid-title">
              <StatusMark state="paid" /> <strong>You paid invoice #{number}.</strong>
            </p>
            <p>
              The network confirmed it.{" "}
              <a href={explorerTxUrl(hash)} target="_blank" rel="noreferrer">
                See the transaction
              </a>
            </p>
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>

      <ol className="tool-steps">
        <li className="tool-step">
          <h2 className="tool-step-title">
            <span className="step-num" aria-hidden="true">
              1
            </span>
            Connect your wallet
          </h2>
          {address ? (
            <p>
              Connected: <span className="mono">{address}</span>
            </p>
          ) : (
            <>
              <p className="hint">Any wallet set to Testnet, with some practice XLM from Friendbot.</p>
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
            Pay
          </h2>
          <form onSubmit={pay} className="form-grid">
            {fromLink ? (
              <details className="details">
                <summary>Change the address or amount</summary>
                <div className="form-grid">{fields}</div>
              </details>
            ) : (
              fields
            )}
            <button type="submit" className="btn-orange" disabled={!address || phase !== "idle"}>
              {label}
            </button>
            {!address && <p className="hint">Connect your wallet first.</p>}
          </form>
        </li>
      </ol>
    </>
  );
}
