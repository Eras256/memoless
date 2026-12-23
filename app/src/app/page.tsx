import Link from "next/link";
import DemoVideo from "@/components/demo-video";
import ForgeryToy from "@/components/forgery-toy";
import Reveal from "@/components/reveal";
import ShareButton from "@/components/share-button";
import TestRun from "@/components/test-run";
import { VERDICT, VerdictIcon } from "@/components/verdict";
import { GITHUB_URL } from "@/lib/site";
import { TOY_INVOICE, tamper } from "@/lib/toy";
import HomeRedirect from "./home-redirect";

const IC3 = "https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf";

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "Do I need to know about crypto?",
    a: "No. To make an invoice you need your Stellar account. To pay, a free wallet app such as Varial, set to Testnet. That is practice mode.",
  },
  { q: "Is this real money?", a: "No. Everything here uses practice money with no value." },
  { q: "What does my customer type?", a: "Nothing. The link has the whole invoice, and their page checks it before they pay." },
  {
    q: "What if the invoice was changed?",
    a: "Their page says \u201cDon't pay. This invoice was edited after it was made.\u201d and turns the pay button off.",
  },
  {
    q: "Who can move the money?",
    a: "Anyone can send the collect, but the money can only go to the account written in the invoice. There is no owner and no admin.",
  },
  { q: "What if they pay too much?", a: "You send the extra back with a normal payment. Memoless doesn't do refunds." },
  {
    q: "How does it work underneath?",
    a: (
      <>
        The invoice&apos;s address is worked out from its terms: the account, the token, the amount, the date and the
        text. Each payment goes to its own W&hellip; address on it (Protocol 30, CAP-84).{" "}
        <a href={GITHUB_URL}>Read the details on GitHub</a>
      </>
    ),
  },
];

function InvoiceCard({ edited }: { edited: boolean }) {
  return (
    <div className="toy-invoice">
      <p className="toy-row">
        <span>Invoice</span> <strong>{TOY_INVOICE.number}</strong>
      </p>
      <p className="toy-row">
        <span>From</span> <strong>{TOY_INVOICE.from}</strong>
      </p>
      <p className="toy-row">
        <span>Amount</span> <strong>100 USDC</strong>
      </p>
      <p className={`toy-row${edited ? " is-edited" : ""}`}>
        <span>Pay to</span> <strong className="mono">…{tamper("account").invoice.payee.slice(-6)}</strong>
      </p>
    </div>
  );
}

export default function Home() {
  // The same edited invoice the toy uses, run through the real check.
  const edited = VERDICT[tamper("account").check.verdict];

  return (
    <main className="landing">
      <HomeRedirect />

      <section className="block block-white hero" aria-labelledby="hero-title">
        <div className="block-inner hero-grid">
          <div className="hero-copy">
            <p className="badge">Practice mode. No real money.</p>
            <h1 id="hero-title">
              The address is <span className="tilt">the invoice.</span>
            </h1>
            <p className="lead">Change the account on it and the address stops matching. Try it.</p>
            <p className="hero-points">No contract of your own · Nothing to install · Free to try</p>
          </div>
          <ForgeryToy />
        </div>
      </section>

      <section className="block block-lime" aria-labelledby="test-title">
        <div className="block-inner">
          <h2 id="test-title">
            Pay a <span className="tilt tilt-white">test invoice.</span>
          </h2>
          <p className="lead">
            No wallet, no sign-up. This page makes a throwaway key, gets it test money from Friendbot, pays a test
            invoice and collects it. The payment and the collect link to the explorer.
          </p>
          <TestRun />
          <DemoVideo />
        </div>
      </section>

      <section className="block block-orange" aria-labelledby="compare-title">
        <div className="block-inner">
          <h2 id="compare-title">
            Same invoice. <span className="tilt">Account changed.</span>
          </h2>
          <div className="compare">
            <div className="compare-side">
              <h3>A normal invoice</h3>
              <InvoiceCard edited />
              <p>It looks the same. The customer pays, and the money goes to someone else.</p>
            </div>
            <div className="compare-side">
              <h3>With Memoless</h3>
              <InvoiceCard edited />
              <div className={`verdict ${edited.tone}`}>
                <p className="verdict-title">
                  <VerdictIcon icon={edited.icon} /> {edited.title}
                </p>
                <p>The customer sees this before paying, and the pay button is off.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="block block-lilac" aria-labelledby="story-title">
        <div className="block-inner">
          <p className="badge">Example</p>
          <h2 id="story-title">
            It looks <span className="tilt">the same.</span>
          </h2>
          <p className="lead">
            Estudio Nopal sends a customer an invoice for 100 USDC. Someone gets into the email thread, changes the
            account and sends it on. It looks the same.
          </p>
          <p className="story-fact">
            <strong>$3,046,598,558</strong> reported lost to business email compromise in 2025. That covers every form
            of it, not only invoices. <a href={IC3}>FBI IC3 2025 report</a>
          </p>
          <p className="hint">Estudio Nopal is an example story, not a customer.</p>
        </div>
      </section>

      <section id="how-it-works" className="block block-cobalt" aria-labelledby="how-title">
        <div className="block-inner">
          <h2 id="how-title">
            How it <span className="tilt">works.</span>
          </h2>
          <Reveal className="steps">
            <ol>
              <li data-piece className="step">
                <span className="step-num">1</span>
                <h3>You make the invoice.</h3>
                <p>Who gets paid, the amount, the date and what it&apos;s for. It signs nothing and costs nothing.</p>
              </li>
              <li data-piece className="step">
                <span className="step-num">2</span>
                <h3>Your customer opens the link.</h3>
                <p>Their page works the address out again and shows the answer before they pay.</p>
              </li>
              <li data-piece className="step">
                <span className="step-num">3</span>
                <h3>They pay.</h3>
                <p>The money can only go to the account written in the invoice.</p>
              </li>
            </ol>
          </Reveal>
          <div className="actions">
            <Link href="/invoice" className="btn btn-orange btn-big">
              Make an invoice
            </Link>
          </div>
        </div>
      </section>

      <section className="block block-white" aria-labelledby="honest-title">
        <div className="block-inner">
          <h2 id="honest-title">
            What it <span className="tilt">doesn&rsquo;t</span> do
          </h2>
          <ul className="honest">
            <li>
              It doesn&rsquo;t prove who made the invoice. If it&rsquo;s the first time you pay that business, call them
              and compare the account.
            </li>
            <li>It doesn&rsquo;t protect someone who pays an account copied from an email without opening the link.</li>
            <li>It runs on practice money with no value, and no outside expert has reviewed the code yet.</li>
          </ul>
        </div>
      </section>

      <section className="block block-lilac" aria-labelledby="faq-title">
        <div className="block-inner">
          <h2 id="faq-title">Questions</h2>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="block block-orange" aria-labelledby="close-title">
        <div className="block-inner">
          <h2 id="close-title">
            Next time you send an invoice, <span className="tilt">let the address check it.</span>
          </h2>
          <div className="actions">
            <Link href="/invoice" className="btn btn-white btn-big">
              Make an invoice
            </Link>
            <ShareButton />
          </div>
        </div>
      </section>
    </main>
  );
}
