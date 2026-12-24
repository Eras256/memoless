import PayForm from "./pay-form";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "/pay/",
  "Pay an invoice",
  "Open an invoice link and see whether the invoice was edited, and whether the account is one you know, before you pay. Practice money on Stellar testnet.",
);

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
          <noscript>
            <p>
              This page needs JavaScript: the invoice travels in the link and is checked here, in your browser. It gives
              one of four answers: the address matches and you paid this account before; the invoice was edited, don&apos;t
              pay; you paid this business at another account before; or it&apos;s the first time you pay it, so ask its
              website or call. If you only got an account, with no link, it asks the business&apos;s website about that account.
            </p>
          </noscript>
          <PayForm />
        </div>
      </section>
    </main>
  );
}
