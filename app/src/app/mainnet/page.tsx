import Link from "next/link";
import { pageMeta } from "@/lib/site";
import MainnetView from "./mainnet-view";

export const metadata = pageMeta(
  "/mainnet/",
  "Seven invoices on mainnet",
  "Our own test with real money: seven small invoices, paid and collected on Stellar's main network. Read live, with links to every transaction. You can look, not pay.",
);

export default function MainnetPage() {
  return (
    <main className="tool">
      <section className="block block-lilac page-head" aria-labelledby="page-title">
        <div className="block-inner">
          <p className="badge">Mainnet. Look only, no paying.</p>
          <h1 id="page-title">
            Seven invoices, <span className="tilt">real money.</span>
          </h1>
          <p className="lead">
            On 24 and 28 December 2026 we paid and collected seven small invoices on Stellar&rsquo;s main network, with
            the same contracts as on testnet. It was our own money, between two accounts of ours.
          </p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner tool-inner">
          <MainnetView />
          <div className="tool-step">
            <h2 className="tool-step-title">Why you can&rsquo;t pay here</h2>
            <p>
              No outside expert has reviewed the contracts yet, so we don&rsquo;t ask anyone to put real money in them.
              On testnet you can do every step for free, with a test wallet the page makes for you.
            </p>
            <Link href="/invoice" className="btn btn-orange">
              Try it on testnet
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
