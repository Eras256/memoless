import Link from "next/link";
import DemoVideo from "@/components/demo-video";
import ForgeryToy from "@/components/forgery-toy";
import GuardRun from "@/components/guard-run";
import Reveal from "@/components/reveal";
import RobIt from "@/components/rob-it";
import ShareButton from "@/components/share-button";
import TestRun from "@/components/test-run";
import { VERDICT, VerdictIcon } from "@/components/verdict";
import { FORGED_INVOICE_CODE } from "@/lib/example";
import { GITHUB_URL, SITE_URL, pageMeta } from "@/lib/site";
import { TOY_INVOICE, tamper } from "@/lib/toy";
import HomeRedirect from "./home-redirect";

const DESCRIPTION =
  "If someone edits your invoice, your customer's page says \"Don't pay\". The money can only go to the account on the invoice. Practice money on Stellar testnet.";

export const metadata = {
  ...pageMeta("/", "Memoless: the address is the invoice", DESCRIPTION),
  title: { absolute: "Memoless: the address is the invoice" },
};

const APP_DATA = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Memoless",
  url: `${SITE_URL}/`,
  description: DESCRIPTION,
  applicationCategory: "FinanceApplication",
  operatingSystem: "Any, in a web browser",
  license: "https://www.apache.org/licenses/LICENSE-2.0",
  sameAs: GITHUB_URL,
};

const IC3 = "https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf";

const ECB = "https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html";

const CAP84 = "https://github.com/stellar/stellar-protocol/blob/master/core/cap-0084.md";

const SEP1 = "https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0001.md";

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "Do I need to know about crypto?",
    a: "No. To make an invoice you need your Stellar account. To pay, a free wallet app such as Varial, set to Testnet. That is practice mode. To just try it you need neither: the pages can make a test wallet for you.",
  },
  { q: "Is this real money?", a: "No. Every page here uses practice money with no value. We also tried it with real money, on Stellar's main network: seven small invoices, between two accounts of ours. Pick Mainnet at the top to see them." },
  { q: "What does it cost?", a: "We charge nothing. The network charges its own fee: on Stellar's main network, paying our first invoice cost 0.04 XLM and collecting it 0.07. Together, a little over one US cent." },
  { q: "What does my customer type?", a: "Nothing. The link has the whole invoice, and their page checks it before they pay." },
  {
    q: "What if the invoice was changed?",
    a: "Their page says \u201cDon't pay. This invoice was edited after it was made.\u201d and turns the pay button off.",
  },
  {
    q: "What if a thief writes the whole invoice again?",
    a: (
      <>
        Then its address matches, so your page asks the business&rsquo;s own website which accounts are theirs. If this
        one isn&rsquo;t there, it says &ldquo;Don&rsquo;t pay&rdquo; and turns the pay button off.{" "}
        <Link href={`/pay/#i=${FORGED_INVOICE_CODE}`}>Open a forged one</Link>
      </>
    ),
  },
  {
    q: "Who can move the money?",
    a: "The business presses Collect, and the wallet that signs pays the network fee. Anyone else could do it too, but the money can only go to the account written in the invoice. There is no owner and no admin.",
  },
  {
    q: "What if they only sent me an account?",
    a: (
      <>
        Then there is no invoice to check. Paste the account on <Link href="/pay">the Pay page</Link> and type the
        business&rsquo;s website: the page asks that website whether the account is theirs. If the website doesn&rsquo;t
        publish its accounts, call them.
      </>
    ),
  },
  {
    q: "Can I give the money back?",
    a: "Yes. After you collect, your dashboard can send back the whole payment, or only what they paid on top. It's a normal payment that you sign, and the receipt then says \u201cRefunded\u201d. If it can't tell who paid, it says so and you do it by hand.",
  },
  {
    q: "How does it work underneath?",
    a: (
      <>
        The invoice&apos;s address is worked out from its terms: the account, the token, the amount, the date and the
        text. Its contract is created when the money is collected, so nobody sets anything up before paying. Each payment
        goes to its own W&hellip; address on it (Protocol 30, CAP-84).{" "}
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_DATA) }} />

      <section className="block block-white hero" aria-labelledby="hero-title">
        <div className="block-inner hero-grid">
          <div className="hero-copy">
            <p className="badge">Practice mode. No real money.</p>
            <h1 id="hero-title">
              Edited invoice? <span className="tilt tilt-stop">Don&rsquo;t pay.</span>
            </h1>
            <p className="lead">
              If someone changes your invoice, your customer&rsquo;s page says so before they pay. The address is the
              invoice: the money can only go to the account on it.
            </p>
            <p>For freelancers and small studios that send invoices by email or chat.</p>
            <div className="actions">
              <a href="#test" className="btn btn-orange btn-big">
                Try a test payment
              </a>
              <Link href="/pay" className="btn btn-white btn-big">
                Check an invoice
              </Link>
            </div>
            <p className="hero-points">Nobody can redirect the money, us included · No memo to type · Free to try</p>
          </div>
          <ForgeryToy />
        </div>
      </section>

      <section className="block block-lime" id="test" aria-labelledby="test-title">
        <div className="block-inner">
          <h2 id="test-title">
            Pay a <span className="tilt tilt-white">test invoice.</span>
          </h2>
          <p className="lead">
            No wallet, no sign-up. This page makes throwaway accounts and pays an invoice on testnet. Then a thief tries
            to take the money, twice. The payment and both attempts link to the explorer.
          </p>
          <TestRun />
          <div className="do-it">
            <h3>Or do every step yourself</h3>
            <p>
              Make an invoice, pay it as the customer and collect it as the business. The pages make a test wallet for
              you: nothing to install.
            </p>
            <Link href="/invoice" className="btn btn-white">
              Try it from start to finish
            </Link>
          </div>
          <DemoVideo />
        </div>
      </section>

      <section className="block block-white" aria-labelledby="mainnet-title">
        <div className="block-inner">
          <h2 id="mainnet-title">
            It ran with <span className="tilt">real money</span> too.
          </h2>
          <p className="lead">
            Seven small invoices on Stellar&rsquo;s main network, each paid before its contract existed and then
            collected. We hold both accounts, so they aren&rsquo;t customers.
          </p>
          <div className="actions">
            <Link href="/mainnet" className="btn btn-lime">
              See it on mainnet
            </Link>
          </div>
        </div>
      </section>

      <section className="block block-orange" aria-labelledby="compare-title">
        <div className="block-inner">
          <h2 id="compare-title">
            Same invoice. <span className="tilt">Account changed.</span>
          </h2>
          <p className="lead">Someone gets into the email thread, changes the account and sends the invoice on.</p>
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
          <p className="story-fact">
            <strong>$3,046,598,558</strong> reported lost to business email compromise in 2025. That covers every form
            of it, not only invoices. <a href={IC3}>FBI IC3 2025 report</a>
          </p>
          <p className="story-fact">
            Banks already had to answer this. Since 9 October 2025, banks in the euro area must offer to check that the
            name matches the account <strong>before you pay</strong>. <a href={ECB}>European Central Bank</a>.
            Memoless brings a check before paying to invoices on Stellar.
          </p>
          <p className="hint">Estudio Nopal is an example, not a customer.</p>
        </div>
      </section>

      <section className="block block-lime" aria-labelledby="rob-title">
        <div className="block-inner">
          <h2 id="rob-title">
            Now <span className="tilt tilt-white">try to rob it.</span>
          </h2>
          <p className="lead">
            Here is the example invoice. Change what you want and look for an edit that keeps its address. Nothing is
            sent.
          </p>
          <RobIt />
        </div>
      </section>

      <section className="block block-white" id="fooled" aria-labelledby="fooled-title">
        <div className="block-inner">
          <h2 id="fooled-title">
            Now fool <span className="tilt">the customer.</span>
          </h2>
          <p className="lead">
            Say they believe the thief and sign, or someone steals the key they pay with. Their account can still say no:
            they approve a business once, and it only pays that business&rsquo;s invoices.
          </p>
          <GuardRun />
          <p>
            <strong>Want one of your own?</strong> Open it with your wallet or a test one, approve a business and pay it.
          </p>
          <div className="actions">
            <Link href="/account" className="btn btn-white">
              Open your account
            </Link>
          </div>
          <p className="hint">Practice money, on testnet. No wallet has it built in yet: you use it from this site.</p>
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
                <h3>You send the link.</h3>
                <p>
                  By WhatsApp, email or any chat. Your customer&apos;s page works the address out again and shows the
                  answer before they pay.
                </p>
              </li>
              <li data-piece className="step">
                <span className="step-num">3</span>
                <h3>They pay.</h3>
                <p>
                  The money can only go to the account written in the invoice. You can both save a PDF receipt, and
                  your list goes to Excel.
                </p>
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

      <section className="block block-lilac" aria-labelledby="stellar-title">
        <div className="block-inner">
          <h2 id="stellar-title">
            Built on <span className="tilt">Stellar.</span>
          </h2>
          <ul className="stack">
            <li className="is-new">
              <p className="badge">New in Protocol 30</p>
              <h3>A number for each payment</h3>
              <p>
                The deposit goes to number 1 and the balance to number 2 of the same invoice. Nobody types a memo.{" "}
                <a href={CAP84}>W&hellip; addresses, CAP-84</a>
              </p>
            </li>
            <li>
              <h3>Paid before its contract exists</h3>
              <p>
                Stellar can work out a contract&rsquo;s address before anyone creates it. We work ours out from the
                invoice.
              </p>
            </li>
            <li>
              <h3>The business&rsquo;s website answers</h3>
              <p>
                On a first payment, the page reads which accounts the website lists as its own.{" "}
                <a href={SEP1}>stellar.toml, SEP-1</a>
              </p>
            </li>
            <li>
              <h3>A normal transfer</h3>
              <p>
                Testnet XLM or USDC, sent with the token&rsquo;s own contract. Your customer has no contract of ours to
                approve.
              </p>
            </li>
          </ul>
        </div>
      </section>

      <section className="block block-white" aria-labelledby="honest-title">
        <div className="block-inner">
          <h2 id="honest-title">
            What it <span className="tilt">doesn&rsquo;t</span> do
          </h2>
          <ul className="honest">
            <li>
              It can&rsquo;t tell you that a website is the real one. The first time you pay a business, the page asks
              the website on the invoice whether the account is theirs. That you knew that website before is your part.
              If they don&rsquo;t have one, call them and type the code they read you.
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
