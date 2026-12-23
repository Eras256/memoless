import Link from "next/link";
import DashboardView from "./dashboard-view";

export default function Dashboard() {
  return (
    <main className="page wide">
      <h1>Dashboard</h1>
      <p>
        Every invoice of a Memoless contract with its status, read from the contract&apos;s events
        and the token transfers to it. Same reconciler as <code>npm run reconcile</code>.
      </p>
      <DashboardView />
      <p className="muted">
        Testnet only. <Link href="/pay">Pay an invoice</Link> · <Link href="/invoice">Create an invoice</Link>
      </p>
    </main>
  );
}
