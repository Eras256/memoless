"use client";

// On the dashboard, after collecting: sends money back to the account that paid. Either only what
// was paid above the invoice, or (`whole`) the entire payment, which asks once more before signing.
// The business signs it: a normal payment from its account.
import { useCallback, useEffect, useState } from "react";
import { TESTNET_FACTORY, type Invoice } from "@memoless/address.ts";
import { readSendBack, sendBackTransaction, type ByHand, type SendBack } from "@memoless/send-back.ts";
import { rpc } from "@stellar/stellar-sdk";
import type { RefundSeen } from "@/lib/papers";
import { groupsOf4, units } from "@/lib/pay-state";
import { NETWORK_PASSPHRASE, RPC_URL, explorerTxUrl, submitSigned } from "@/lib/stellar";
import { testKeyFor } from "@/lib/test-wallet";
import { canReceive, canSend, tokenByContract } from "@/lib/tokens";
import { connectWallet, errorMessage, signWithWallet } from "@/lib/wallet";

const server = new rpc.Server(RPC_URL);
const read = (invoice: Invoice, whole: boolean) =>
  readSendBack(server, invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE, 1000, whole ? "all" : "extra");

const BY_HAND: Record<ByHand, string> = {
  history: "The network no longer lists who paid this invoice (it keeps about 7 days), so this page can't tell whose money it is.",
  several: "More than one account paid this invoice, so this page can't tell how much belongs to each one.",
  contract: "The payment came from a contract, not from an ordinary account, and money sent back to it could get stuck.",
  payee: "This page can only send it from an ordinary account to a different one, and that isn't the case here.",
  maybe: "Your account already sent money to the account that paid. This page can't tell whether that was for this invoice.",
};

export default function SendBackBox({
  invoice,
  contractId,
  onSent,
  whole = false,
}: {
  invoice: Invoice;
  contractId: string;
  onSent: (sent: RefundSeen) => void;
  whole?: boolean;
}) {
  const token = tokenByContract(invoice.token);
  const code = token?.code ?? "?";
  const [plan, setPlan] = useState<SendBack | "loading" | "failed">("loading");
  const [phase, setPhase] = useState<"idle" | "check" | "sign" | "send">("idle");
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPlan("loading");
    setPlan(await read(invoice, whole).catch(() => "failed" as const));
  }, [invoice, whole]);

  useEffect(() => {
    let current = true;
    read(invoice, whole).then(
      (p) => current && setPlan(p),
      () => current && setPlan("failed"),
    );
    return () => {
      current = false;
    };
  }, [invoice, whole]);

  async function send(shown: Extract<SendBack, { kind: "ready" }>) {
    if (!token) return;
    setError(null);
    let signed = false;
    try {
      setPhase("sign");
      const signer = testKeyFor(invoice.payee) ? invoice.payee : await connectWallet();
      if (signer !== invoice.payee) throw new Error("That wallet has another account. Connect the one the invoice was paid to.");
      // Read again: the page may have been open for a while.
      setPhase("check");
      const now = await read(invoice, whole);
      if (now.kind !== "ready" || now.to !== shown.to || now.amount !== shown.amount) {
        setPlan(now);
        setSure(false);
        throw new Error("This changed while the page was open. Look at it again.");
      }
      const [can, has] = await Promise.all([canReceive(now.to, token), canSend(invoice.payee, token)]);
      if (can === "no_account" || can === "no_trustline") {
        throw new Error(`That account can't receive ${code} right now. Ask the customer where to send it.`);
      }
      if (has !== null && has < now.amount) {
        throw new Error(`Your account has ${units(has)} ${code} to send, and this needs ${units(now.amount)}. Add money to it first.`);
      }
      setPhase("sign");
      const xdr = await signWithWallet(sendBackTransaction(now, invoice.payee, contractId, token.asset, NETWORK_PASSPHRASE).toXDR(), signer);
      signed = true;
      setPhase("send");
      const tx = await submitSigned(xdr);
      setPlan({ kind: "done", to: now.to, amount: now.amount, tx });
      onSent({ tx, to: now.to, amount: now.amount, at: new Date().toISOString() });
    } catch (e) {
      const message = errorMessage(e, "Nothing was sent back.");
      setError(signed ? `${message} Look at your account before trying again.` : `${message} Nothing was sent.`);
    } finally {
      setPhase("idle");
    }
  }

  if (plan === "loading") return <p className="hint">{whole ? "Looking for who paid..." : "Looking for who sent the extra..."}</p>;
  if (plan === "failed") {
    return (
      <div className="net-note net-warn">
        <p>We couldn&apos;t read who paid, or whether the money already went back.</p>
        <button type="button" className="btn-white" onClick={() => void load()}>
          Check again
        </button>
      </div>
    );
  }
  if (plan.kind === "nothing" || plan.kind === "collect_first") return null;

  const id = whole ? "refund-title" : "send-back-title";
  const title =
    plan.kind === "done" ? (whole ? "The payment went back" : "The extra went back") : whole ? "Send back the whole payment" : "Send back the extra";
  const doing =
    phase === "check"
      ? "Checking it didn't go back already..."
      : phase === "sign"
        ? "Waiting for your signature..."
        : phase === "send"
          ? "Sending..."
          : null;

  return (
    <section className="send-again" aria-labelledby={id}>
      <h4 id={id}>{title}</h4>
      {plan.kind === "by_hand" ? (
        <>
          <p>
            {BY_HAND[plan.why]}{" "}
            {plan.tx && (
              <a href={explorerTxUrl(plan.tx)} target="_blank" rel="noreferrer">
                See that payment
              </a>
            )}
          </p>
          <p>
            <strong>So there is no button here.</strong>{" "}
            {whole
              ? "To refund it, ask the customer where to send the money and pay it from your wallet. The receipt can't show a refund made that way."
              : `If you still owe the customer ${units(plan.extra)} ${code}, ask them where to send it and pay it from your wallet.`}
          </p>
        </>
      ) : (
        <>
          <dl className="detail-list">
            <div>
              <dt>{plan.kind === "done" ? "Sent back" : "Amount to send back"}</dt>
              <dd>
                {units(plan.amount)} {code}
              </dd>
            </div>
          </dl>
          <p>
            To the account that paid{" "}
            <span className="mono account">
              {groupsOf4(plan.to).map((g, i) => (
                <span key={i} className="account-group">
                  {g}
                </span>
              ))}
            </span>
          </p>
          {plan.kind === "done" ? (
            <p role="status">
              It went from your account in a normal payment.{" "}
              <a href={explorerTxUrl(plan.tx)} target="_blank" rel="noreferrer">
                See the transaction
              </a>
            </p>
          ) : (
            <>
              <p className="net-note net-warn">
                Did they pay from an exchange? Then this account is the exchange&apos;s, not theirs. Don&apos;t press the
                button: ask the customer where to send it.
              </p>
              {whole && !sure && (
                <button type="button" className="btn-white" onClick={() => setSure(true)}>
                  Refund {units(plan.amount)} {code}
                </button>
              )}
              {whole && sure && (
                <p role="alert">
                  <strong>
                    You are giving the whole payment back: {units(plan.amount)} {code} to {plan.to.slice(0, 4)}…{plan.to.slice(-4)}.
                  </strong>{" "}
                  The receipt will say &ldquo;Refunded&rdquo;.
                </p>
              )}
              {(!whole || sure) && (
                <div className="actions">
                  <button type="button" className="btn-orange" onClick={() => void send(plan)} disabled={phase !== "idle"}>
                    {doing ?? `${whole ? "Yes, send back" : "Send back the extra:"} ${units(plan.amount)} ${code}`}
                  </button>
                  {whole && (
                    <button type="button" className="btn-white" onClick={() => setSure(false)} disabled={phase !== "idle"}>
                      Cancel
                    </button>
                  )}
                </div>
              )}
              <p className="hint">
                A normal payment from your account, signed by you. If any of it went back from this page before, it is
                already taken off. If you sent it back any other way, don&apos;t send it again.
              </p>
            </>
          )}
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
