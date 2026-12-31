"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GITHUB_URL } from "@/lib/site";
import { LogoMark } from "./logo";
import NetSwitch from "./net-switch";

const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/account", label: "Company account" },
];

export default function SiteNav() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    setOpen(false);
    toggle.current?.focus();
  }

  return (
    <header className="site-nav">
      <nav aria-label="Main" className="nav-bar">
        <Link href="/" className="brand" aria-label="Memoless, home">
          <LogoMark />
          <span>Memoless</span>
        </Link>
        <NetSwitch />
        <div className="nav-links">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
          <a href={GITHUB_URL}>GitHub</a>
          <Link href="/invoice" className="btn btn-orange">
            Create an invoice
          </Link>
        </div>
        <button
          ref={toggle}
          type="button"
          className="menu-toggle btn btn-lime"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            {open ? (
              <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="3" fill="none" />
            ) : (
              <path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="3" fill="none" />
            )}
          </svg>
        </button>
      </nav>
      {open && (
        // Tapping the empty part of the menu closes it; the links close it too.
        <div id="site-menu" className="menu-sheet" onClick={(e) => e.target === e.currentTarget && close()}>
          <div className="menu-items">
            <NetSwitch onPick={close} />
            {LINKS.map((l, i) => (
              <Link key={l.href} href={l.href} ref={i === 0 ? first : undefined} className="menu-item" onClick={close}>
                {l.label}
              </Link>
            ))}
            <a href={GITHUB_URL} className="menu-item" onClick={close}>
              GitHub
            </a>
            <Link href="/invoice" className="menu-item menu-item-cta" onClick={close}>
              Create an invoice
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
