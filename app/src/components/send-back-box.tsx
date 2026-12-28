"use client";

// On the dashboard, after collecting an invoice that got too much: who sent the extra, how much
// it is, and a button that sends it back. The business signs it: a normal payment from its account.
import { useCallback, useEffect, useState } from "react";
import { TESTNET_FACTORY, type Invoice } from "@memoless/address.ts";
import { readSendBack, sendBackTransaction, type ByHand, type SendBack } from "@memoless/send-back.ts";
import { rpc } from "@stellar/stellar-sdk";
import { groupsOf4, units } from "@/lib/pay-state";
import { NETWORK_PASSPHRASE, RPC_URL, explorerTxUrl, submitSigned } from "@/lib/stellar";
import { testKeyFor } from "@/lib/test-wallet";
import { canReceive, tokenByContract } from "@/lib/tokens";
import { connectWallet, errorMessage, signWithWallet } from "@/lib/wallet";

const server = new rpc.Server(RPC_URL);
const read = (invoice: Invoice) => readSendBack(server, invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);

const BY_HAND: Record<ByHand, string> = {
  history: "The network no longer lists who paid this invoice (it keeps about 7 days), so this page can't tell whose money it is.",
  several: "More than one account paid this invoice, so this page can't tell which one sent too much.",
  contract: "The payment came from a contract, not from an ordinary account, and money sent back to it could get stuck.",
  payee: "This page can only send it from an ordinary account to a different one, and that isn't the case here.",
  maybe: "Your account already sent money to the account that paid. This page can't tell whether that was the extra of this invoice.",
};

export default function SendBackBox({ invoice, contractId }: { invoice: Invoice; contractId: string }) {
  const token = tokenByContract(invoice.token);
  const code = token?.code ?? "?";
  const [plan, setPlan] = useState<SendBack | "loading" | "failed">("loading");
  const [phase, setPhase] = useState<"idle" | "check" | "sign" | "send">("idle");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPlan("loading");
    setPlan(await read(invoice).catch(() => "failed" as const));
  }, [invoice]);

  useEffect(() => {
    let current = true;
    read(invoice).then(
      (p) => current && setPlan(p),
      () => current && setPlan("failed"),
    );
    return () => {
      current = false;
    };
  }, [invoice]);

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
      const now = await read(invoice);
      if (now.kind !== "ready" || now.to !== shown.to || now.amount !== shown.amount) {
        setPlan(now);
        throw new Error("This changed while the page was open. Look at it again.");
      }
      const can = await canReceive(now.to, token);
      if (can === "no_account" || can === "no_trustline") {
        throw new Error(`That account can't receive ${code} right now. Ask the customer where to send it.`);
      }
      setPhase("sign");
      const xdr = await signWithWallet(sendBackTransaction(now, invoice.payee, contractId, token.asset, NETWORK_PASSPHRASE).toXDR(), signer);
      signed = true;
      setPhase("send");
      const tx = await submitSigned(xdr);
      setPlan({ kind: "done", to: now.to, amount: now.amount, tx });
    } catch (e) {
      const message = errorMessage(e, "Nothing was sent back.");
      setError(signed ? `${message} Look at your account before trying again.` : `${message} Nothing was sent.`);
    } finally {
      setPhase("idle");
    }
  }

  if (plan === "loading") return <p className="hint">Looking for who sent the extra...</p>;
  if (plan === "failed") {
    return (
      <div className="net-note net-warn">
        <p>We couldn&apos;t read who sent the extra, or whether it already went back.</p>
        <button type="button" className="btn-white" onClick={() => void load()}>
          Check again
        </button>
      </div>
    );
  }
  if (plan.kind === "nothing" || plan.kind === "collect_first") return null;

  return (
    <section className="send-again" aria-labelledby="send-back-title">
      <h4 id="send-back-title">{plan.kind === "done" ? "The extra went back" : "Send back the extra"}</h4>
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
            <strong>So there is no button here.</strong> If you still owe the customer {units(plan.extra)} {code}, ask them
            where to send it and pay it from your wallet.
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
              <button type="button" className="btn-orange" onClick={() => void send(plan)} disabled={phase !== "idle"}>
                {phase === "check"
                  ? "Checking it didn't go back already..."
                  : phase === "sign"
                    ? "Waiting for your signature..."
                    : phase === "send"
                      ? "Sending..."
                      : `Send back the extra: ${units(plan.amount)} ${code}`}
              </button>
              <p className="hint">
                A normal payment from your account, signed by you. We looked for one already sent straight from your account
                to this one and found none. If you sent it back any other way, don&apos;t send it again.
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
