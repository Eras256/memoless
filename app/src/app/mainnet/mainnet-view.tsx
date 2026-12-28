"use client";

// /mainnet: our own seven invoices, read from the main network each time. There is no wallet and no pay button here.
import { useEffect, useState } from "react";
import { rpc } from "@stellar/stellar-sdk";
import { invoiceContract, paymentAddress } from "@memoless/address.ts";
import type { Invoice } from "@memoless/address.ts";
import { readStatus, type InvoiceStatus } from "@memoless/status.ts";
import { VerdictIcon } from "@/components/verdict";
import Memo from "@/components/memo";
import {
  MAINNET_FACTORY,
  MAINNET_INVOICE as invoice,
  MAINNET_MORE,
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

const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/**
 * The first node that answers. A node that hangs counts as one that doesn't. These public nodes turn away
 * a visitor who reloads a few times in a row and ask to come back in 5 seconds, so it asks again.
 */
async function readMainnet(invoice: Invoice): Promise<InvoiceStatus> {
  for (let round = 0; round < 4; round++) {
    if (round > 0) await wait(6_000);
    for (const url of MAINNET_RPCS) {
      try {
        return await Promise.race([
          readStatus(new rpc.Server(url), invoice, MAINNET_FACTORY, MAINNET_PASSPHRASE),
          wait(8_000).then(() => Promise.reject(new Error("no answer"))),
        ]);
      } catch {
        // The next node.
      }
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

const MORE = MAINNET_MORE.map((m) => ({ ...m, address: invoiceContract(m.invoice, MAINNET_FACTORY, MAINNET_PASSPHRASE) }));

/** What one of the six received, read now. Its transactions are there either way. */
function Live({ invoice }: { invoice: Invoice }) {
  const [text, setText] = useState("Asking the main network…");
  useEffect(() => {
    let current = true;
    readMainnet(invoice).then(
      (s) => {
        if (!current) return;
        const collected = BigInt(s.received) > 0n && BigInt(s.toCollect) === 0n;
        setText(`${units(BigInt(s.received))} of ${units(BigInt(s.amount))} XLM paid${collected ? ", and collected" : ""}.`);
      },
      () => current && setText("We couldn’t read it right now."),
    );
    return () => {
      current = false;
    };
  }, [invoice]);
  return (
    <p aria-live="polite">
      <strong>{text}</strong>
    </p>
  );
}

export default function MainnetView() {
  const [read, setRead] = useState<Read>({ kind: "loading" });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let current = true;
    setRead({ kind: "loading" });
    readMainnet(invoice).then(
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

      <section aria-labelledby="more-title">
        <h2 id="more-title">Six more, one for each case</h2>
        <p>
          On 28 December 2026 we ran six more, for 0.2 XLM each, between the same two accounts of ours. The names on
          them are invented. They aren&rsquo;t sales or tax invoices.
        </p>
        <ul className="proof">
          {MORE.map((m) => (
            <li key={m.address}>
              <h3>{m.title}</h3>
              <Live invoice={m.invoice} />
              <p>{m.text}</p>
              <p>
                <a href={mainnetContract(m.address)} target="_blank" rel="noreferrer">
                  Invoice {m.invoice.number}
                </a>
                {m.run.map((r) => (
                  <span key={r.hash}>
                    {" · "}
                    <a href={mainnetTx(r.hash)} target="_blank" rel="noreferrer">
                      {r.label}
                    </a>
                  </span>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
