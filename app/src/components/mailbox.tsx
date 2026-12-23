// A mailbox for one invoice, drawn in this repo. Its look follows the invoice:
// empty, paid (closed, light on), partly paid (half full) or overpaid (spilling).
export type MailboxState = "empty" | "paid" | "partial" | "overpaid" | "unmatched";

export function Mailbox({ label, state, lit = false, size = 120 }: { label: string; state: MailboxState; lit?: boolean; size?: number }) {
  const coins = state === "paid" ? 3 : state === "partial" ? 1 : state === "overpaid" ? 4 : 0;
  return (
    <svg className={`mailbox mailbox-${state}`} width={size} height={size * 1.2} viewBox="0 0 120 144" aria-hidden="true">
      <rect x="16" y="36" width="96" height="100" className="mb-shadow" />
      <rect x="8" y="28" width="96" height="100" className="mb-body" strokeWidth="6" />
      {/* the coins inside, seen through the front window */}
      <rect x="24" y="72" width="64" height="44" className="mb-window" strokeWidth="4" />
      {Array.from({ length: Math.min(coins, 3) }, (_, i) => (
        <rect key={i} x="30" y={104 - i * 12} width="52" height="9" className="mb-coin" strokeWidth="3" />
      ))}
      {state === "overpaid" && <circle cx="100" cy="20" r="11" className="mb-coin mb-spill" strokeWidth="3" />}
      <g className={`mb-lid${state === "empty" ? " mb-lid-open" : ""}`}>
        <rect x="8" y="22" width="96" height="14" className="mb-body" strokeWidth="6" />
      </g>
      <circle cx="90" cy="50" r="7" className={lit ? "mb-light mb-light-on" : "mb-light"} strokeWidth="3" />
      <text x="20" y="60" className="mb-label">
        {label}
      </text>
    </svg>
  );
}

/** The crate where payments with no note pile up. */
export function MysteryCrate({ size = 140, count = 0 }: { size?: number; count?: number }) {
  return (
    <svg className="crate" width={size} height={size * 0.8} viewBox="0 0 140 112" aria-hidden="true">
      <rect x="10" y="30" width="126" height="78" className="mb-shadow" />
      <rect x="4" y="24" width="126" height="78" className="crate-body" strokeWidth="6" />
      {Array.from({ length: Math.min(count, 5) }, (_, i) => (
        <circle key={i} cx={30 + i * 18} cy={20 - (i % 2) * 8} r="10" className="mb-coin" strokeWidth="3" />
      ))}
      <text x="67" y="76" textAnchor="middle" className="crate-label">
        ???
      </text>
    </svg>
  );
}
