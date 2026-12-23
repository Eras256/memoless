import Link from "next/link";
import HeroWall from "@/components/hero-wall";
import Reveal from "@/components/reveal";
import ShareButton from "@/components/share-button";
import TryIt from "@/components/try-it";
import { GITHUB_URL } from "@/lib/site";
import HomeRedirect from "./home-redirect";

const LOBSTR =
  "https://lobstr.freshdesk.com/support/solutions/articles/151000001167-i-forgot-to-specify-memo-for-transaction";

const FAQ: { q: string; a: React.ReactNode }[] = [
  { q: "Do I need to know about crypto?", a: "No. You need a free wallet app, such as Varial, set to Testnet. That is practice mode." },
  { q: "Is this real money?", a: "No. Everything here uses practice money with no value." },
  { q: "What does my customer type?", a: "Nothing extra. The link already has the address and the amount." },
  { q: "What if they pay too much?", a: "You see how much to send back, and you sign the refund." },
  { q: "Can Memoless take my money?", a: "No. Only the owner of the contract can move it." },
  {
    q: "How does it work underneath?",
    a: (
      <>
        Each invoice has a W... address: your contract plus the invoice number. It arrived on Stellar with Protocol 30
        (CAP-84). <a href={GITHUB_URL}>Read the details on GitHub</a>
      </>
    ),
  },
];

export default function Home() {
  return (
    <main className="landing">
      <HomeRedirect />

      <section className="block block-white hero" aria-labelledby="hero-title">
        <div className="block-inner hero-grid">
          <div className="hero-copy">
            <p className="badge">Practice mode. No real money.</p>
            <h1 id="hero-title">
              You got paid. <span className="tilt">By who?</span>
            </h1>
            <p className="lead">
              Memoless gives every invoice its own address. Your customer just pays. You see which invoice it was.
            </p>
            <div className="actions">
              <Link href="/invoice" className="btn btn-orange btn-big">
                Create an invoice
              </Link>
              <Link href="/dashboard/?example=1" className="btn btn-white btn-big">
                See a real example
              </Link>
            </div>
            <p className="hero-points">No codes to type · Only you can move the money · Free to try</p>
          </div>
          <HeroWall />
        </div>
      </section>

      <section className="block block-orange" aria-labelledby="problem-title">
        <div className="block-inner">
          <h2 id="problem-title">
            One forgotten note. <span className="tilt">One mystery payment.</span>
          </h2>
          <p className="lead">
            Many businesses receive every payment in one place. To know who paid, they ask each customer to type a
            little code. People forget it. People type it wrong. Then someone has to play detective.
          </p>
          <figure className="quote">
            <blockquote>
              <a href={LOBSTR}>
                &ldquo;your money will not be returned to LOBSTR and won&rsquo;t be visible on your exchange account
                automatically&rdquo;
              </a>
            </blockquote>
            <figcaption>What one wallet&rsquo;s help page says about sending without the required note.</figcaption>
          </figure>
        </div>
      </section>

      <section id="how-it-works" className="block block-lilac" aria-labelledby="how-title">
        <div className="block-inner">
          <h2 id="how-title">
            Every invoice gets its own <span className="tilt">mailbox.</span>
          </h2>
          <Reveal className="steps">
            <ol>
              <li data-piece className="step">
                <span className="step-num">1</span>
                <h3>Make an invoice.</h3>
                <p>Type the amount. It gets its own address, a QR code and a link.</p>
              </li>
              <li data-piece className="step">
                <span className="step-num">2</span>
                <h3>Send the link.</h3>
                <p>Your customer opens it, checks the amount and pays. Nothing extra to type.</p>
              </li>
              <li data-piece className="step">
                <span className="step-num">3</span>
                <h3>See who paid.</h3>
                <p>Open your dashboard. The payment is already next to its invoice.</p>
              </li>
            </ol>
          </Reveal>
        </div>
      </section>

      <section className="block block-cobalt" aria-labelledby="try-title">
        <div className="block-inner">
          <h2 id="try-title">
            Go on. <span className="tilt">Pay the wrong amount.</span>
          </h2>
          <p className="lead">This invoice is for 10. Pick what your customer sends.</p>
          <TryIt />
        </div>
      </section>

      <section className="block block-lime" aria-labelledby="trust-title">
        <div className="block-inner">
          <h2 id="trust-title">
            Your money stays <span className="tilt tilt-white">yours.</span>
          </h2>
          <p className="lead">
            Payments go to a contract that belongs to you. We never hold your money. Taking it out or sending it back
            needs your signature.
          </p>
          <ul className="facts">
            <li>You own the contract</li>
            <li>You sign every refund</li>
            <li>The code is open</li>
          </ul>
        </div>
      </section>

      <section className="block block-white" aria-labelledby="honest-title">
        <div className="block-inner">
          <h2 id="honest-title">
            What it <span className="tilt">doesn&rsquo;t</span> do yet
          </h2>
          <ul className="honest">
            <li>It runs on practice money only.</li>
            <li>It can&rsquo;t stop someone from paying the wrong amount. It shows you, and you decide.</li>
            <li>The practice network forgets activity after about 7 days.</li>
            <li>You need your own contract first. This site can&rsquo;t create one for you yet.</li>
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
            Next time you get paid, <span className="tilt">know who it was.</span>
          </h2>
          <div className="actions">
            <Link href="/invoice" className="btn btn-white btn-big">
              Create an invoice
            </Link>
            <ShareButton />
          </div>
        </div>
      </section>
    </main>
  );
}
