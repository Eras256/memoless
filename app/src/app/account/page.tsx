import AccountView from "./account-view";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "/account/",
  "An account that says no",
  "Open an account that only pays invoices from businesses you approved, and refuses a forged one even if you sign it. Practice money on Stellar testnet.",
);

export default function AccountPage() {
  return (
    <main className="tool">
      <section className="block block-cobalt page-head" aria-labelledby="page-title">
        <div className="block-inner">
          <p className="badge">Practice mode. No real money.</p>
          <h1 id="page-title">
            An account that <span className="tilt">says no.</span>
          </h1>
          <p className="lead">
            Keep the money for invoices here. You approve each business once, and the account only pays that
            business&rsquo;s invoices. Get fooled, sign a forged one, and it still doesn&rsquo;t pay.
          </p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner tool-inner">
          <noscript>
            <p>
              This page needs JavaScript: your wallet signs in your browser, and the account is read from the network. The
              account is a contract that only you own. It works out each invoice&apos;s address from its terms, and refuses
              any payment that isn&apos;t an invoice of a business you approved.
            </p>
          </noscript>
          <AccountView />
        </div>
      </section>
    </main>
  );
}
