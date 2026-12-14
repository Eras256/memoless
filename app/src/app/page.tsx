import PayForm from "./pay-form";

export default function Home() {
  return (
    <main>
      <h1>Memoless</h1>
      <p>Paga una factura a su dirección W… en testnet. Sin memo.</p>
      <PayForm />
      <p className="muted">Solo testnet. Nada aquí mueve dinero real.</p>
    </main>
  );
}
