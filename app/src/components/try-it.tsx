"use client";

import { useState } from "react";
import { Mailbox, MysteryCrate, type MailboxState } from "./mailbox";

// "Pay the wrong amount": the same outcomes the reconciler reports, on an example invoice for 10.
const CHOICES: { key: string; label: string; state: MailboxState; status: string; text: string }[] = [
  { key: "4", label: "4", state: "partial", status: "Partly paid", text: "Partly paid. 6 still missing." },
  { key: "10", label: "10", state: "paid", status: "Paid", text: "Paid. Nothing to do." },
  { key: "13", label: "13", state: "overpaid", status: "Overpaid", text: "Overpaid. Send 3 back." },
  { key: "none", label: "Forgot the invoice number", state: "unmatched", status: "No match", text: "No invoice matched. It's listed apart, so you can still find it." },
];

export default function TryIt() {
  const [pick, setPick] = useState("10");
  const choice = CHOICES.find((c) => c.key === pick) ?? CHOICES[1]!;
  return (
    <div className="try-it">
      <div className="try-buttons" role="group" aria-label="What your customer sends">
        {CHOICES.map((c) => (
          <button key={c.key} type="button" className={`btn ${pick === c.key ? "btn-lime" : "btn-white"}`} aria-pressed={pick === c.key} onClick={() => setPick(c.key)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="try-result">
        {choice.state === "unmatched" ? <MysteryCrate size={130} count={1} /> : <Mailbox label="#7" state={choice.state} lit={choice.state === "paid"} size={110} />}
        <p aria-live="polite">
          <StatusMark state={choice.state} /> <strong>{choice.text}</strong>
        </p>
      </div>
      <p className="scene-note">Example. Nothing is sent.</p>
    </div>
  );
}

/** A status always has a word and an icon, never colour alone. */
export function StatusMark({ state }: { state: MailboxState }) {
  const path =
    state === "paid"
      ? "M4 12l5 5 11-11"
      : state === "partial"
        ? "M4 12h16"
        : state === "overpaid"
          ? "M12 4v12M6 10l6-6 6 6"
          : "M8 8a4 4 0 1 1 6 3.5c-1.2.7-2 1.5-2 2.5M12 19v.5";
  return (
    <svg className="status-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}
