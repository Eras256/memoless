import Link from "next/link";
import InvoiceForm from "./invoice-form";

export default function NewInvoice() {
  return (
    <main className="page">
      <h1>New invoice</h1>
      <p>
        Create an invoice on your Memoless contract. It gets its own W… address, a QR code and a
        payment link for the customer.
      </p>
      <InvoiceForm />
      <p className="muted">
        Testnet only. Billed in XLM. <Link href="/pay">Pay an invoice</Link> · <Link href="/dashboard">Dashboard</Link>
      </p>
    </main>
  );
}
