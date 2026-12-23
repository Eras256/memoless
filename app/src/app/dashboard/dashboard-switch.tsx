"use client";

// /dashboard shows the invoices of "the address is the invoice". The first
// version's links (?contract=…&from=… and ?example=1) still open its own view.
import { useEffect, useState } from "react";
import DashboardView from "./dashboard-view";
import InvoicesView from "./invoices-view";

export default function DashboardSwitch() {
  const [legacy, setLegacy] = useState<boolean | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setLegacy(Boolean(p.get("contract") || p.get("example")));
  }, []);
  if (legacy === null) return <p>Loading…</p>;
  if (!legacy) return <InvoicesView />;
  return (
    <>
      <p className="saved-note" role="note">
        This is the first version of Memoless (one contract per business), kept so earlier links still work.
      </p>
      <DashboardView />
      <details className="details">
        <summary>How this page reads the contract</summary>
        <p>
          It runs the same reconciler as <code>npm run reconcile</code>, here in your browser, from the contract&apos;s
          invoice events and the token transfers to it. Testnet keeps about 7 days of events.
        </p>
      </details>
    </>
  );
}
