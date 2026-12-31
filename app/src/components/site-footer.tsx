import Link from "next/link";
import { GITHUB_URL } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <p className="footer-big" aria-hidden="true">
        NO MEMO NEEDED
      </p>
      <nav aria-label="Footer" className="footer-links">
        <Link href="/invoice">Create an invoice</Link>
        <Link href="/pay">Pay an invoice</Link>
        <Link href="/dashboard">Dashboard</Link>
        <Link href="/account">Company account</Link>
        <Link href="/#how-it-works">How it works</Link>
        <Link href="/mainnet">Our mainnet invoices</Link>
        <a href={GITHUB_URL}>GitHub</a>
        <a href={`${GITHUB_URL}/blob/main/LICENSE`}>License (Apache-2.0)</a>
      </nav>
      <p className="footer-line">Built for Stellar Hacks: Full Orbit. You pay with practice money only (Stellar testnet).</p>
    </footer>
  );
}
