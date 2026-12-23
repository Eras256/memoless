import type { Metadata } from "next";
import PayForm from "./pay-form";

export const metadata: Metadata = { title: "Pay an invoice" };

export default function PayPage() {
  return (
    <main className="tool">
      <section className="block block-cobalt page-head" aria-labelledby="page-title">
        <div className="block-inner">
          <p className="badge">Practice mode. No real money.</p>
          <h1 id="page-title">
            Pay this <span className="tilt">invoice.</span>
          </h1>
          <p className="lead">First this page checks that nothing on the invoice was changed. Then you pay, with nothing extra to type.</p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner tool-inner">
          <PayForm />
        </div>
      </section>
    </main>
  );
}
