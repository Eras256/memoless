import PayForm from "./pay-form";

export default function PayPage() {
  return (
    <main className="page">
      <h1>Pay this invoice</h1>
      <p>Pay an invoice at its own W… address on testnet. No memo needed.</p>
      <PayForm />
      <p className="muted">Practice money only (Stellar testnet). Nothing here moves real money.</p>
    </main>
  );
}
