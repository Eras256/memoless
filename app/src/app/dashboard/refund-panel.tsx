"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Field from "@/components/field";
import { units } from "@/lib/report";
import { contractOwner, isAccountAddress, refundInvoice, withdrawPayment } from "@/lib/refund";
import { explorerTxUrl, xlmToStroops } from "@/lib/stellar";
import { connectWallet, errorMessage } from "@/lib/wallet";

/** What the owner is sending back: a refund on an invoice, or a return of an unmatched payment. */
export type Pending =
  | { kind: "refund"; id: string; token: string; max: string }
  | { kind: "withdraw"; token: string; max: string; to: string; tx: string };

export default function RefundPanel({
  contractId,
  pending,
  onDone,
  onClose,
}: {
  contractId: string;
  pending: Pending;
  /** Called with the transaction hash once it is in a ledger. */
  onDone: (hash: string) => void;
  onClose: () => void;
}) {
  const [owner, setOwner] = useState<string | null>(null);
  const [to, setTo] = useState(pending.kind === "withdraw" ? pending.to : "");
  const [amount, setAmount] = useState(units(pending.max));
  const [phase, setPhase] = useState<"idle" | "sign" | "send">("idle");
  const [hash, setHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const panel = useRef<HTMLElement>(null);

  // The panel opens above the tables; bring it into view so the button visibly did something.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);

  async function connect() {
    setError(null);
    try {
      const address = await connectWallet();
      const expected = await contractOwner(contractId);
      if (address !== expected) {
        throw new Error(`This wallet is not the contract's owner. Connect ${expected}, the only wallet that can send money back.`);
      }
      setOwner(address);
    } catch (e) {
      setError(errorMessage(e, "Could not connect the wallet."));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!owner) return;
    setError(null);
    let asked = false;
    let signed = false;
    try {
      if (!isAccountAddress(to)) throw new Error("That isn't a wallet address. Paste the G… address to send the money to.");
      const value = BigInt(xlmToStroops(amount));
      if (value > BigInt(pending.max)) {
        throw new Error(`That is more than the ${units(pending.max)} the dashboard says to send back. Lower the amount.`);
      }
      asked = true;
      setPhase("sign");
      const onSigned = () => {
        signed = true;
        setPhase("send");
      };
      const sent =
        pending.kind === "refund"
          ? await refundInvoice({ contractId, owner, id: BigInt(pending.id), to, amount: value, onSigned })
          : await withdrawPayment({ contractId, owner, token: pending.token, to, amount: value, onSigned });
      setHash(sent);
      onDone(sent);
    } catch (e) {
      const message = errorMessage(e, "Nothing was sent.");
      setError(asked && !signed ? `${message} Nothing was sent. Check your wallet is on Testnet, then try again.` : message);
    } finally {
      setPhase("idle");
    }
  }

  const title =
    pending.kind === "refund"
      ? `Refund on invoice ${pending.id}`
      : `Return the payment ${pending.tx.slice(0, 8)}…`;

  return (
    <section className="panel" ref={panel}>
      <h2>{title}</h2>
      {hash ? (
        <p>
          Sent back. The network confirmed it. Transaction:{" "}
          <a className="mono" href={explorerTxUrl(hash)} target="_blank" rel="noreferrer">
            {hash}
          </a>
        </p>
      ) : (
        <>
          <p className="muted">
            {pending.kind === "refund"
              ? "The dashboard has the payment's transaction, not who sent it. Check the payer in the transaction and enter that address."
              : "Prefilled with the address that sent this payment. Check the withdrawals below first: the dashboard can't tell which payment an earlier withdrawal returned."}{" "}
            Only the contract&apos;s owner can sign, in their own wallet. This page never holds a key.
          </p>
          {owner ? (
            <p>
              Owner wallet (testnet): <span className="mono">{owner}</span>
            </p>
          ) : (
            <button type="button" onClick={connect}>
              Connect owner wallet
            </button>
          )}
          <form onSubmit={submit} className="form-grid">
            <Field id="refund-to" label="Send to (G…)" hint="The wallet that paid. Its address is in the payment's transaction on the explorer.">
              <input
                className="mono"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="G…"
                spellCheck={false}
                autoComplete="off"
                required
              />
            </Field>
            <Field id="refund-amount" label={`Amount (up to ${units(pending.max)})`} hint="How much to send back, in practice XLM.">
              <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
            </Field>
            <button type="submit" className="btn-orange" disabled={!owner || phase !== "idle"}>
              {phase === "sign"
                ? "Waiting for your signature..."
                : phase === "send"
                  ? "Sending..."
                  : pending.kind === "refund"
                    ? "Sign refund"
                    : "Sign return"}
            </button>
          </form>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="button" onClick={onClose}>
        Close
      </button>
    </section>
  );
}
