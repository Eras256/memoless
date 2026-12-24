import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";
import SiteFooter from "@/components/site-footer";
import SiteNav from "@/components/site-nav";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Archivo with its width axis, so headings can run expanded.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], display: "swap", variable: "--font-archivo" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Each page sets its own title; the template adds the name. The landing uses the default.
  title: { default: "Memoless: the address is the invoice", template: "%s · Memoless" },
  // The picture comes from each page (pageMeta).
  twitter: { card: "summary_large_image" },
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
