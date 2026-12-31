"use client";

// For a first payment when no website can answer: the customer calls the business and
// types what they hear. The page never shows the customer the code, so it can only
// come from the call.
import { useState } from "react";
import { checkPhoneCode, phoneCode } from "@memoless/phone-code.ts";
import type { Phoned } from "@/components/verdict";

export default function PhoneCodeForm({
  address,
  from,
  number,
  onAnswer,
  folded,
  then = "You can pay below.",
}: {
  address: string;
  from: string;
  number: string;
  onAnswer: (answer: Phoned) => void;
  /** The website already answered, so the call is one more way to be sure. */
  folded: boolean;
  /** What to do once it matches. */
  then?: string;
}) {
  const [text, setText] = useState("");
  const answer = checkPhoneCode(text, address);

  const form = (
    <div className="website-check">
      <label htmlFor="phone-code">Call {from} and type the code they read you</label>
      <input
        id="phone-code"
        className="mono"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const next = checkPhoneCode(e.target.value, address);
          onAnswer(next === "short" ? null : next);
        }}
        placeholder="20 digits"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        maxLength={40}
        aria-describedby="phone-code-hint"
      />
      <p className="hint" id="phone-code-hint">
        Use a phone number you already had, not one from the invoice or the email. The code is on their dashboard, in
        invoice {number}. This page doesn&apos;t show it, so it can only come from them.
      </p>
      <p role="status">
        {answer === "match" && <strong>It matches. {then}</strong>}
        {answer === "other" && (
          <strong>It doesn&apos;t match. Ask them to read it again. If it still doesn&apos;t, this invoice isn&apos;t the one they made.</strong>
        )}
      </p>
    </div>
  );
  if (!folded) return form;
  return (
    <details className="details">
      <summary>You didn&apos;t know that website? Call them</summary>
      {form}
    </details>
  );
}

/** The business's side of the call. */
export function CodeForThePhone({ address }: { address: string }) {
  return (
    <div className="phone-code">
      <p>Code for the phone</p>
      <p className="mono phone-code-digits">{phoneCode(address)}</p>
      <p className="hint">A new customer may call you to check this invoice. Read them this code. Don&apos;t send it by email or chat.</p>
    </div>
  );
}
