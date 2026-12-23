// The Memoless mark: a square mailbox whose slot is an M. Drawn here, not imported.
export function LogoMark({ size = 40, decorative = true }: { size?: number; decorative?: boolean }) {
  return (
    <svg
      className="logo-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "Memoless" })}
    >
      <rect className="logo-shadow" x="8" y="8" width="52" height="52" />
      <rect className="logo-box" x="4" y="4" width="52" height="52" strokeWidth="4" />
      <polyline
        points="16,42 16,20 30,32 44,20 44,42"
        fill="none"
        stroke="#0B0B0B"
        strokeWidth="7"
        strokeLinecap="square"
      />
    </svg>
  );
}
