"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Mailbox, MysteryCrate } from "./mailbox";

// The hero scene: three payments, three mailboxes and a crate marked "???".
// Without Memoless the coins fall into the crate; with it each one flies to its
// own mailbox. A coin can be tapped to throw it again. Only transform and opacity
// move; with reduced motion the coins simply appear where they end up.
const COINS = [1, 2, 3];

type Offset = { x: number; y: number };

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(q.matches);
    const on = () => setReduce(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduce;
}

export default function HeroWall() {
  const [on, setOn] = useState(true);
  const [landed, setLanded] = useState<Record<number, boolean>>({});
  const [offsets, setOffsets] = useState<Record<number, Offset>>({});
  const scene = useRef<HTMLDivElement>(null);
  const coinRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const boxRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const crate = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  // Where each coin has to travel: to its mailbox, or to the crate.
  useLayoutEffect(() => {
    function measure() {
      const next: Record<number, Offset> = {};
      for (const n of COINS) {
        const coin = coinRefs.current[n];
        const target = on ? boxRefs.current[n] : crate.current;
        if (!coin || !target) continue;
        // Layout offsets, not getBoundingClientRect: a coin that already moved carries its transform.
        next[n] = {
          x: target.offsetLeft + target.offsetWidth / 2 - (coin.offsetLeft + coin.offsetWidth / 2),
          y: target.offsetTop + target.offsetHeight * 0.35 - (coin.offsetTop + coin.offsetHeight / 2),
        };
      }
      setOffsets(next);
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [on]);

  // Drop the coins one after another whenever the switch changes.
  useEffect(() => {
    setLanded({});
    if (reduce) {
      setLanded({ 1: true, 2: true, 3: true });
      return;
    }
    const timers = COINS.map((n, i) => window.setTimeout(() => setLanded((l) => ({ ...l, [n]: true })), 300 + i * 220));
    return () => timers.forEach(clearTimeout);
  }, [on, reduce]);

  function throwCoin(n: number) {
    if (reduce) return;
    setLanded((l) => ({ ...l, [n]: false }));
    window.setTimeout(() => setLanded((l) => ({ ...l, [n]: true })), 180);
  }

  const inCrate = on ? 0 : COINS.filter((n) => landed[n]).length;

  return (
    <div className="hero-wall" ref={scene}>
      <div className="switch-row">
        <button type="button" className="mode-switch" role="switch" aria-checked={on} aria-label="With Memoless" onClick={() => setOn((v) => !v)}>
          <span className={on ? "" : "is-active"}>Without Memoless</span>
          <span className={on ? "is-active" : ""}>With Memoless</span>
        </button>
      </div>
      <div className="coin-row">
        {COINS.map((n) => {
          const o = offsets[n];
          const style = landed[n] && o ? { transform: `translate(${o.x}px, ${o.y}px) scale(0.7)` } : undefined;
          return (
            <button
              key={n}
              type="button"
              ref={(el) => {
                coinRefs.current[n] = el;
              }}
              className="coin"
              style={style}
              onClick={() => throwCoin(n)}
              aria-label={on ? `Payment for invoice ${n}: throw it again` : `Payment with no note: throw it again`}
            >
              {on ? `#${n}` : "?"}
            </button>
          );
        })}
      </div>
      <div className="wall-row">
        {COINS.map((n) => (
          <div
            key={n}
            className="wall-slot"
            ref={(el) => {
              boxRefs.current[n] = el;
            }}
          >
            <Mailbox label={`#${n}`} state={on && landed[n] ? "paid" : "empty"} lit={on && !!landed[n]} size={92} />
          </div>
        ))}
        <div className="wall-slot" ref={crate}>
          <MysteryCrate size={110} count={inCrate} />
        </div>
      </div>
      <p className="scene-caption" aria-live="polite">
        {on
          ? "With Memoless: each payment lands in its own invoice's mailbox."
          : "Without Memoless: payments with no note pile up in a box nobody can sort."}
      </p>
      <p className="scene-note">Example. Nothing is sent.</p>
    </div>
  );
}
