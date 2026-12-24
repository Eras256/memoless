import type { Metadata } from "next";
import Link from "next/link";
import Memo from "@/components/memo";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="page">
      <Memo mood="asks" size={140} />
      <h1>
        Wrong <span className="tilt">mailbox.</span>
      </h1>
      <p>There is no page at this address. It may have moved when the payment page became /pay.</p>
      <div className="actions">
        <Link href="/" className="btn btn-orange">
          Go to the start
        </Link>
        <Link href="/pay" className="btn btn-white">
          Pay an invoice
        </Link>
      </div>
    </main>
  );
}
