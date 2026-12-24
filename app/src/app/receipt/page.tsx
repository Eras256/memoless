import ReceiptView from "./receipt-view";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "/receipt/",
  "Payment receipt",
  "What an invoice received, read from the network each time this page opens. No wallet needed. Practice money on Stellar testnet.",
);

export default function ReceiptPage() {
  return (
    <main className="tool">
      <section className="block block-lime page-head" aria-labelledby="page-title">
        <div className="block-inner">
          <p className="badge">Practice mode. No real money.</p>
          <h1 id="page-title">Payment receipt</h1>
          <p className="lead">Read from the network each time you open it, so nobody can edit what arrived. No wallet needed.</p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner tool-inner">
          <noscript>
            <p>
              This page needs JavaScript: the invoice travels in the link, and your browser asks the network what it
              received.
            </p>
          </noscript>
          <ReceiptView />
        </div>
      </section>
    </main>
  );
}
