"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Builds the steps piece by piece as they scroll into view. The content is
// visible without JavaScript: only after this runs are the pieces hidden, and
// with reduced motion nothing is hidden at all.
export default function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const pieces = Array.from(el.querySelectorAll<HTMLElement>("[data-piece]"));
    el.classList.add("reveal-ready");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).classList.add("is-shown");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    pieces.forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, []);
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
