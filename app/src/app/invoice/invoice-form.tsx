"use client";

import { useEffect, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import {
  createInvoice,
  isContractId,
  parseInvoiceId,
  type CreatedInvoice,
} from "@/lib/invoice";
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
  amount: string;
  link: string;
  qr: string;
}

export default function InvoiceForm() {
  const [owner, setOwner] = useState<string | null>(null);
  const [contractId, setContractId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("10");
  const [due, setDue] = useState(() => inDays(7));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getKit();
  }, []);

  async function connect() {
    setError(null);
    try {
      setOwner(await connectWallet());
    } catch (e) {
      setError(errorMessage(e, "Could not connect the wallet."));
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!owner) return;
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      if (!isContractId(contractId)) throw new Error("Enter your contract id (C…).");
      const id = parseInvoiceId(invoiceId);
      xlmToStroops(amount); // validates before asking the wallet to sign
      const created = await createInvoice({
        contractId,
        owner,
        id,
        amountXlm: amount,
        due: dueSeconds(due),
      });
      // GitHub Pages serves the app under a prefix (NEXT_PUBLIC_BASE_PATH); empty locally.
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      const link = `${window.location.origin}${base}/pay/?${new URLSearchParams({
        to: created.address,
        amount: amount.trim(),
      })}`;
      // The QR opens the same payment link, so a phone camera lands on /pay with both fields filled.
      const qr = await QRCode.toDataURL(link, { margin: 1, width: 240 });
      setResult({ ...created, amount: amount.trim(), link, qr });
    } catch (e) {
      setError(errorMessage(e, "The invoice was not created."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section>
        {owner ? (
          <p>
            Owner wallet (testnet): <span className="mono">{owner}</span>
          </p>
        ) : (
          <button type="button" onClick={connect}>
            Connect wallet
          </button>
        )}
      </section>

      <form onSubmit={create} style={{ display: "grid", gap: "1rem" }}>
        <label>
          Contract id (C…)
          <input
            className="mono"
            value={contractId}
            onChange={(e) => setContractId(e.target.value)}
            placeholder="C…"
            spellCheck={false}
            autoComplete="off"
            required
          />
        </label>
        <label>
          Invoice number
          <input
            value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            inputMode="numeric"
            placeholder="2001"
            required
          />
        </label>
        <label>
          Amount (XLM)
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
        </label>
        <label>
          Due date
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} required />
        </label>
        <button type="submit" disabled={!owner || busy}>
          {busy ? "Creating…" : "Create invoice"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {result && (
        <section style={{ display: "grid", gap: "0.75rem" }}>
          <p>
            Invoice created. Transaction:{" "}
            <a className="mono" href={explorerTxUrl(result.hash)} target="_blank" rel="noreferrer">
              {result.hash}
            </a>
          </p>
          <p>
            Pay {result.amount} XLM to: <span className="mono">{result.address}</span>
          </p>
          <img src={result.qr} alt={`QR code for the payment link to ${result.address}`} width={240} height={240} />
          <p>
            Payment link: <a className="mono" href={result.link}>{result.link}</a>
          </p>
        </section>
      )}
    </>
  );
}
