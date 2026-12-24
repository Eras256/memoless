"use client";

// /mainnet: our one real invoice, read from the main network each time. There is no wallet and no pay button here.
import { useEffect, useState } from "react";
import { rpc } from "@stellar/stellar-sdk";
import { invoiceContract, paymentAddress } from "@memoless/address.ts";
import { readStatus, type InvoiceStatus } from "@memoless/status.ts";
import { VerdictIcon } from "@/components/verdict";
import Memo from "@/components/memo";
import {
  MAINNET_FACTORY,
  MAINNET_INVOICE as invoice,
  MAINNET_PASSPHRASE,
  MAINNET_RPCS,
  MAINNET_RUN,
  mainnetContract,
  mainnetTx,
} from "@/lib/mainnet";
import { units } from "@/lib/pay-state";

// Worked out here from the invoice, never written by hand.
const address = invoiceContract(invoice, MAINNET_FACTORY, MAINNET_PASSPHRASE);

type Read = { kind: "loading" } | { kind: "failed" } | { kind: "read"; status: InvoiceStatus };

/** The first node that answers. A node that hangs counts as one that doesn't. */
async function readMainnet(): Promise<InvoiceStatus> {
  for (const url of MAINNET_RPCS) {
    try {
      return await Promise.race([
        readStatus(new rpc.Server(url), invoice, MAINNET_FACTORY, MAINNET_PASSPHRASE),
        new Promise<never>((_, fail) => window.setTimeout(() => fail(new Error("no answer")), 8_000)),
      ]);
    } catch {
      // The next node.
    }
  }
  throw new Error("no node answered");
}

const RUN = [
  {
    title: "Paid, before its contract existed",
    text: "1 XLM to the invoice's own address. The network wrote payment number 1 in the transfer.",
    hash: MAINNET_RUN.paid,
  },
  {
    title: "Collected",
    text: "It created the invoice's contract, and the 1 XLM went to the account on the invoice.",
    hash: MAINNET_RUN.collected,
  },
  {
    title: "The factory, made before both",
    text: "It gives each invoice its address. It has no owner, no admin and no upgrade.",
    hash: MAINNET_RUN.factory,
  },
];

export default function MainnetView() {
  const [read, setRead] = useState<Read>({ kind: "loading" });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let current = true;
    setRead({ kind: "loading" });
    readMainnet().then(
      (status) => current && setRead({ kind: "read", status }),
      () => current && setRead({ kind: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [tries]);

  const s = read.kind === "read" ? read.status : null;
  const collected = s && BigInt(s.received) > 0n && BigInt(s.toCollect) === 0n;

  return (
    <>
      <div aria-live="polite">
        {read.kind === "loading" && <p className="net-note net-info">Asking Stellar&rsquo;s main network&hellip;</p>}
        {read.kind === "failed" && (
          <div className="net-note net-warn">
            <p>We couldn&rsquo;t read the main network right now. The transactions below still open in the explorer.</p>
            <button type="button" className="btn-white" onClick={() => setTries((n) => n + 1)}>
              Check again
            </button>
          </div>
        )}
        {s && (
          <section className="verdict verdict-ok" aria-labelledby="live-title">
            <div className="verdict-head">
              <p className="verdict-title" id="live-title">
                <VerdictIcon icon="ok" /> {units(BigInt(s.received))} of {units(BigInt(s.amount))} XLM paid
                {collected ? ", and collected." : "."}
              </p>
              <Memo mood="paid" />
            </div>
            <p className="hint">Read from the main network just now, by this page.</p>
          </section>
        )}
      </div>

      <section className="pay-scene" aria-labelledby="invoice-title">
        <div className="pay-facts">
          <h2 id="invoice-title">Invoice {invoice.number}</h2>
          <p className="pay-amount">1 XLM</p>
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
          </dl>
          <p>
            Its address, worked out by this page from the invoice:{" "}
            <a className="mono" href={mainnetContract(address)} target="_blank" rel="noreferrer">
              {address}
            </a>
          </p>
          <p>
            Paid to its payment number 1: <span className="mono">{paymentAddress(address, 1)}</span>
          </p>
        </div>
      </section>

      <p className="saved-note" role="note">
        <strong>Our own test.</strong> We hold both accounts. It isn&rsquo;t a customer, and it isn&rsquo;t a launch.
      </p>

      <section aria-labelledby="run-title">
        <h2 id="run-title">See it in the explorer</h2>
        <ul className="proof">
          {RUN.map((r) => (
            <li key={r.hash}>
              <h3>{r.title}</h3>
              <p>{r.text}</p>
              <a href={mainnetTx(r.hash)} target="_blank" rel="noreferrer">
                See the transaction
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
