// Memo, the mailbox from the logo with a face. It shows the page's answer, never instead of the words:
// it is hidden from screen readers and the text next to it always says the same.
import type { Verdict } from "@memoless/check.ts";

export type Mood = "calm" | "asks" | "stops" | "sleeps" | "paid";

const INK = "#0B0B0B";
const stroke = { fill: "none", stroke: INK, strokeWidth: 6, strokeLinecap: "square" as const };
/** Legs, arm and z's sit on the page, so they follow its text colour: white in the dark. */
const outside = { ...stroke, stroke: "currentColor" };

function Eyes({ mood }: { mood: Mood }) {
  if (mood === "sleeps") return <path d="M42 66h16M80 66h16" {...stroke} />;
  if (mood === "paid") return <path d="M42 68l8-9 8 9M80 68l8-9 8 9" {...stroke} />;
  // Looking at you, or up and to the side while it wonders.
  const [dx, dy] = mood === "asks" ? [4, -4] : [0, 0];
  return (
    <>
      <rect x={45 + dx} y={57 + dy} width="11" height="15" fill={INK} />
      <rect x={83 + dx} y={57 + dy} width="11" height="15" fill={INK} />
      {mood === "stops" && <path d="M40 46l17 7M99 46l-17 7" {...stroke} />}
    </>
  );
}

/** The M of the logo is its mouth. When it stops you, it shuts tight. */
function Mouth({ mood }: { mood: Mood }) {
  if (mood === "stops") return <path d="M52 98h36" {...stroke} strokeWidth={7} />;
  if (mood === "sleeps") return <path d="M62 96h16" {...stroke} />;
  return <path d="M53 102V86l17 11 17-11v16" {...stroke} strokeWidth={7} />;
}

/** The flag of the mailbox is its arm: up when all is well, a stop sign when it isn't. */
function Arm({ mood }: { mood: Mood }) {
  if (mood === "sleeps") {
    return (
      <>
        <path d="M118 84v34" {...outside} />
        <rect x="115" y="112" width="24" height="16" className="memo-flag" strokeWidth="4" />
      </>
    );
  }
  return (
    <>
      <path d={mood === "stops" ? "M118 84h14V46" : "M118 84h12V34"} {...outside} />
      {mood === "stops" ? (
        <>
          <rect x="112" y="8" width="42" height="42" className="memo-sign" strokeWidth="5" />
          <path d="M124 20l18 18M142 20l-18 18" {...stroke} />
        </>
      ) : mood === "asks" ? (
        <>
          <rect x="116" y="4" width="36" height="38" className="memo-note" strokeWidth="5" />
          <path d="M127 17v-3h14v9h-7v3" {...stroke} strokeWidth={5} />
          <rect x="131" y="32" width="6" height="5" fill={INK} />
        </>
      ) : (
        <rect x="128" y="16" width="26" height="19" className="memo-flag" strokeWidth="4" />
      )}
    </>
  );
}

/** The face for each answer of the check (src/check.ts). */
export const MOOD: Record<Verdict, Mood> = { ok: "calm", new_account: "asks", other_account: "stops", changed: "stops" };

export default function Memo({ mood, size = 96 }: { mood: Mood; size?: number }) {
  return (
    // The key restarts the small hop each time the mood changes.
    <svg key={mood} className={`memo memo-${mood}`} width={size} height={size} viewBox="0 0 160 160" aria-hidden="true">
      <path d="M48 124v24h-10M92 124v24h12" {...outside} strokeWidth={7} />
      <rect x="30" y="42" width="96" height="88" className="memo-shadow" />
      <rect x="22" y="34" width="96" height="88" className="memo-body" strokeWidth="6" />
      {mood === "paid" && (
        <>
          <rect x="38" y="6" width="26" height="20" className="memo-coin" strokeWidth="4" />
          <rect x="72" y="12" width="26" height="16" className="memo-coin" strokeWidth="4" />
        </>
      )}
      <rect x="16" y="26" width="108" height="15" className="memo-lid" strokeWidth="6" />
      <Eyes mood={mood} />
      <Mouth mood={mood} />
      <Arm mood={mood} />
      {mood === "sleeps" && <path d="M126 58h14l-14 14h14M142 22h12l-12 12h12" {...outside} strokeWidth={5} className="memo-z" />}
    </svg>
  );
}
