import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";
import SiteFooter from "@/components/site-footer";
import SiteNav from "@/components/site-nav";
import "./globals.css";

// Archivo with its width axis, so headings can run expanded.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], display: "swap", variable: "--font-archivo" });

// Absolute base for the share picture: GitHub Pages serves the site under /memoless.
const SITE = `https://eras256.github.io${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  // Each page sets its own title; the template adds the name. The landing uses the default.
  title: { default: "Memoless: the address is the invoice", template: "%s · Memoless" },
  description:
    "Change the account on an invoice and its address stops matching, so your customer's page says so before they pay. Try it with practice money on Stellar testnet.",
  // public/og.png: 1200×630, drawn for this repo.
  openGraph: { images: [{ url: "og.png", width: 1200, height: 630, alt: "Memoless: the address is the invoice." }] },
  twitter: { card: "summary_large_image", images: ["og.png"] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <a href="#content" className="skip-link">
          Skip to content
        </a>
        <SiteNav />
        <div id="content" className="site-content">
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
