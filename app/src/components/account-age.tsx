"use client";

// First payment to a business: when the account that gets the money was opened.
// Read from the ledger's history. A hint next to the website's answer, never the answer.
import { useEffect, useState } from "react";
import { accountCreated, daysSince, type AccountAge as Age } from "@memoless/account.ts";
import { dueDay } from "@/lib/pay-state";
import { HORIZON } from "@/lib/tokens";

/** Younger than this and a business that has billed for a while should explain it. */
const YOUNG = 60;

const ago = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

export default function AccountAge({ account }: { account: string }) {
  const [age, setAge] = useState<Age | null>(null);

  useEffect(() => {
    let current = true;
    void accountCreated(account, HORIZON).then((a) => {
      if (current) setAge(a);
    });
    return () => {
      current = false;
    };
  }, [account]);

  if (!age || age.kind === "unknown") return null;
  if (age.kind === "missing") {
    return (
      <p className="account-age">
        <strong>Nobody has opened this account yet.</strong> Ask the business whether they wrote it right.
      </p>
    );
  }
  const days = daysSince(age.at);
  return (
    <p className="account-age">
      <strong>
        {days < YOUNG
          ? `This account was opened ${ago(days)}.`
          : `This account was opened on ${dueDay(Math.floor(age.at.getTime() / 1000))}.`}
      </strong>{" "}
      {days < YOUNG
        ? "Normal if they just started with Stellar, and on this practice network. Odd if they say they've billed this way for years."
        : "That's a good sign, not proof: a thief can use an old account too."}
    </p>
  );
}
