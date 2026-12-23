import DashboardView from "./dashboard-view";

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
            Every invoice of your contract, with the payments next to it. Payments that match no invoice are listed
            apart.
          </p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner">
          <DashboardView />
          <details className="details">
            <summary>How this page reads your contract</summary>
            <p>
              It runs the same reconciler as <code>npm run reconcile</code>, here in your browser. It reads the
              contract&apos;s invoice events and the token transfers to it, each with its invoice number, and matches
              every payment to its invoice. The contract keeps the invoices; the matching happens here. Testnet keeps
              about 7 days of events.
            </p>
          </details>
        </div>
      </section>
    </main>
  );
}
