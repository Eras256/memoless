import type { Metadata } from "next";
import InvoiceForm from "./invoice-form";

export const metadata: Metadata = { title: "Make an invoice" };

export default function NewInvoice() {
  return (
    <main className="tool">
      <section className="block block-lilac page-head" aria-labelledby="page-title">
        <div className="block-inner">
          <p className="badge">Practice mode. No real money.</p>
          <h1 id="page-title">
            Make an <span className="tilt">invoice.</span>
          </h1>
          <p className="lead">
            Write the invoice. Its address is worked out from what you write, so if anyone edits it, the address
            stops matching. Making it signs nothing and costs nothing.
          </p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner tool-inner">
          <InvoiceForm />
        </div>
      </section>
    </main>
  );
}
