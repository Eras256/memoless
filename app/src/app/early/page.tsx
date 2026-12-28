import EarlyView from "./early-view";
import { pageMeta } from "@/lib/site";

export const metadata = {
  ...pageMeta(
    "/pay/",
    "Pay a business early",
    "For someone a business already knows: pay one of its invoices early, and get your part first when the customer pays. Practice money on Stellar testnet.",
  ),
  // A private page: it only means something with the link the business sent.
  robots: { index: false },
};

export default function EarlyPage() {
  return (
    <main className="tool">
      <section className="block block-cobalt page-head" aria-labelledby="page-title">
        <div className="block-inner">
          <p className="badge">Practice mode. No real money.</p>
          <h1 id="page-title">
            Pay them <span className="tilt">early.</span>
          </h1>
          <p className="lead">A business you know sent you this link. You pay part of an invoice now, and you get paid first when their customer pays.</p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner tool-inner">
          <noscript>
            <p>This page needs JavaScript: it reads the invoice from the link and the amounts from the network, in your browser.</p>
          </noscript>
          <EarlyView />
        </div>
      </section>
    </main>
  );
}
