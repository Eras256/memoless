import Link from "next/link";
import HomeRedirect from "./home-redirect";

// Placeholder until the landing page lands; it already forwards old payment links to /pay.
export default function Home() {
  return (
    <main className="page">
      <HomeRedirect />
      <h1>
        You got paid. <span className="tilt">By who?</span>
      </h1>
      <p>Memoless gives every invoice its own address. Your customer just pays. You see which invoice it was.</p>
      <div className="actions">
        <Link href="/invoice" className="btn btn-orange">
          Create an invoice
        </Link>
        <Link href="/pay" className="btn btn-white">
          Pay an invoice
        </Link>
        <Link href="/dashboard" className="btn btn-white">
          Dashboard
        </Link>
      </div>
    </main>
  );
}
