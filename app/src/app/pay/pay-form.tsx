"use client";

import { useEffect, useState, type FormEvent } from "react";
import { buildPayment, explorerTxUrl, isInvoiceAddress, submitSigned } from "@/lib/stellar";
import { connectWallet, errorMessage, getKit, signWithWallet } from "@/lib/wallet";

export default function PayForm() {
  const [address, setAddress] = useState<string | null>(null);
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("1");
  const [busy, setBusy] = useState(false);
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
  }, []);

  async function connect() {
    setError(null);
    try {
      setAddress(await connectWallet());
    } catch (e) {
      setError(errorMessage(e, "Could not connect the wallet."));
    }
  }

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!address) return;
    setError(null);
    setHash(null);
    if (!isInvoiceAddress(destination)) {
      setError("Enter a valid W… address (contract + invoice id).");
      return;
    }
    setBusy(true);
    try {
      const unsigned = await buildPayment(address, destination, amount);
      setHash(await submitSigned(await signWithWallet(unsigned, address)));
    } catch (e) {
      setError(errorMessage(e, "The payment did not go through."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section>
        {address ? (
          <p>
            Wallet (testnet): <span className="mono">{address}</span>
          </p>
        ) : (
          <button type="button" onClick={connect}>
            Connect wallet
          </button>
        )}
      </section>

      <form onSubmit={pay} style={{ display: "grid", gap: "1rem" }}>
        <label>
          Invoice address (W…)
          <input
            className="mono"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="W…"
            spellCheck={false}
            autoComplete="off"
            required
          />
        </label>
        <label>
          Amount (XLM)
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            required
          />
        </label>
        <button type="submit" disabled={!address || busy}>
          {busy ? "Paying…" : "Pay"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {hash && (
        <p>
          Paid. Transaction:{" "}
          <a className="mono" href={explorerTxUrl(hash)} target="_blank" rel="noreferrer">
            {hash}
          </a>
        </p>
      )}
    </>
  );
}

