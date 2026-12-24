"use client";

// The landing's challenge: edit the example invoice by hand, or let the browser make a
// thousand random edits. Every answer comes from the real checkInvoice; nothing is sent.
import { useState } from "react";
import { total } from "@memoless/address.ts";
import { units } from "@memoless/format.ts";
import { VERDICT, VerdictIcon } from "@/components/verdict";
import { FORGER, TOY_ADDRESS, TOY_INVOICE, attempt, randomEdits, type Attempt } from "@/lib/toy";
import { errorMessage } from "@/lib/wallet";

const TIMES = 1000;
const REAL = { payee: TOY_INVOICE.payee, amount: units(total(TOY_INVOICE).toString()), number: "1" };
const count = (n: number) => n.toLocaleString("en-US");

function explain(a: Attempt): string {
  if (a.check.verdict !== "ok") return "Your details give another address, so the customer's page turns the pay button off.";
  if (a.payment !== 1n) {
    return `Payment ${a.payment} has its own W\u2026 address, but it belongs to the same invoice. The money still goes to ${TOY_INVOICE.from}.`;
  }
  return "Nothing changed yet. Edit the invoice and watch the address.";
}

export default function RobIt() {
  const [form, setForm] = useState(REAL);
  const [random, setRandom] = useState<{ done: number; kept: number } | null>(null);
  const set = (key: keyof typeof REAL) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

  function tryRandom() {
    const kept = randomEdits(TIMES, crypto.getRandomValues(new Uint32Array(1))[0]!);
    setRandom((r) => ({ done: (r?.done ?? 0) + TIMES, kept: (r?.kept ?? 0) + kept }));
  }

  let result: Attempt | null = null;
  let problem = "";
  try {
    result = attempt(form.payee, form.amount, form.number);
  } catch (e) {
    problem = errorMessage(e, "Type an account, an amount and a payment number.");
  }
  const v = result && VERDICT[result.check.verdict];

  return (
    <div className="rob">
      <div className="rob-card">
        <div className="field">
          <label htmlFor="rob-payee">Pay to</label>
          <input id="rob-payee" className="mono" value={form.payee} onChange={set("payee")} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={60} />
        </div>
        <button type="button" className="btn-white" onClick={() => setForm({ ...form, payee: FORGER })}>
          Put a thief&rsquo;s account
        </button>
        <div className="field">
          <label htmlFor="rob-amount">Amount, in USDC</label>
          <input id="rob-amount" value={form.amount} onChange={set("amount")} inputMode="decimal" autoComplete="off" maxLength={20} />
        </div>
        <div className="field">
          <label htmlFor="rob-number">Payment number</label>
          <input id="rob-number" value={form.number} onChange={set("number")} inputMode="numeric" autoComplete="off" maxLength={20} />
        </div>
        <button type="button" className="btn-white" onClick={() => setForm(REAL)}>
          Put it back
        </button>
      </div>

      <div>
        {result && v ? (
          <div className={`verdict ${v.tone}`} aria-live="polite">
            <p className="verdict-title">
              <VerdictIcon icon={v.icon} /> {v.title}
            </p>
            <p>{explain(result)}</p>
            <p className="rob-address">
              <span>The address in the link</span>
              <span className="mono">{TOY_ADDRESS}</span>
            </p>
            <p className="rob-address">
              <span>{result.check.verdict === "ok" ? `Payment ${result.payment} goes to` : "The address your details give"}</span>
              <span className="mono">{result.check.verdict === "ok" ? result.to : result.check.expected}</span>
            </p>
          </div>
        ) : (
          <p className="account-age" role="status">
            {problem}
          </p>
        )}
        <div className="rob-card">
          <button type="button" className="btn-orange" onClick={tryRandom}>
            Try {count(TIMES)} random edits
          </button>
          <p aria-live="polite">
            {random ? (
              <>
                <strong>{count(random.kept)}</strong> of {count(random.done)} edits kept the address. Your browser made
                them up and checked each one.
              </>
            ) : (
              "One letter, the account, the amount, the date... Your browser makes them up and checks each one."
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
