import OldLinkNote from "@/components/old-link-note";
import InvoicesView from "./invoices-view";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "/dashboard/",
  "Dashboard",
  "See what each invoice you made on this device has received, and collect it to the account written on it. Practice money on Stellar testnet.",
);

/** First-version links: ?contract=…&from=… and ?example=1. */
const OLD_DASHBOARD_PARAMS = ["contract", "example"];

export default function Dashboard() {
  return (
    <main className="tool">
      <section className="block block-orange page-head" aria-labelledby="page-title">
        <div className="block-inner">
          <p className="badge">Practice mode. No real money.</p>
          <h1 id="page-title">
            Who <span className="tilt">paid?</span>
          </h1>
          <p className="lead">
            The invoices you made on this device, with what each one has received. Collect sends the money to the
            account written in the invoice.
          </p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner">
          <noscript>
            <p>This page needs JavaScript: your invoices are saved in this browser, not on a server.</p>
          </noscript>
          <OldLinkNote params={OLD_DASHBOARD_PARAMS} next="The invoices made on this device are below." />
          <InvoicesView />
        </div>
      </section>
    </main>
  );
}
