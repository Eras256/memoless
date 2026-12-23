import Link from "next/link";
import PayForm from "./pay-form";

export default function Home() {
  return (
    <main>
      <h1>Memoless</h1>
      <p>Pay an invoice at its own W… address on testnet. No memo needed.</p>
      <PayForm />
      <p className="muted">
        Testnet only. Nothing here moves real money. <Link href="/invoice">Create an invoice</Link> · <Link href="/dashboard">Dashboard</Link>
      </p>
    </main>
  );
}
