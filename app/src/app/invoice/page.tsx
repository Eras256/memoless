import InvoiceForm from "./invoice-form";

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
            Type the amount. The invoice gets its own address, a QR code and a link to send your customer.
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
