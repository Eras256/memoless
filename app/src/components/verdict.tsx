// How a check answer reads: on /pay, in its list of several invoices, and in the landing's toy.
import type { Check } from "@memoless/check.ts";
import type { WebsiteCheck } from "@memoless/website.ts";

export const ICON = { ok: "M4 12l5 5 11-11", ask: "M8 8a4 4 0 1 1 6 3.5c-1.2.7-2 1.5-2 2.5M12 19v.5", stop: "M6 6l12 12M18 6L6 18" };

export const VERDICT: Record<Check["verdict"], { title: string; tone: string; icon: keyof typeof ICON }> = {
  ok: { title: "Same account you paid before.", tone: "verdict-ok", icon: "ok" },
  new_account: {
    title: "First time you pay this business. Call them and ask for this invoice's code before paying.",
    tone: "verdict-new",
    icon: "ask",
  },
  other_account: { title: "Stop. You paid this business at another account before.", tone: "verdict-stop", icon: "stop" },
  changed: { title: "Don't pay. This invoice was edited after it was made.", tone: "verdict-stop", icon: "stop" },
};

/** What the customer typed from the call: this invoice's code, another one, or nothing yet. */
export type Phoned = "match" | "other" | null;

/** The headline of a check. On a first payment it follows what the business's website said, and then the call. */
export function verdictText(
  check: Check,
  { named, website, asking, phoned = null }: { named?: string; website: WebsiteCheck | null; asking: boolean; phoned?: Phoned },
): { title: string; tone: string; icon: keyof typeof ICON } {
  const verdict = VERDICT[check.verdict];
  if (asking) return { ...verdict, title: `First time you pay this business. Asking ${named} if this account is theirs...` };
  if (website?.answer === "not_listed") return { title: `Don't pay. This account isn't one of those on ${website.host}.`, tone: "verdict-stop", icon: "stop" };
  if (phoned === "other") return { title: "Don't pay. The code they read you is from another invoice.", tone: "verdict-stop", icon: "stop" };
  if (phoned === "match") return { title: "The code matches. This is the invoice they made.", tone: "verdict-ok", icon: "ok" };
  if (website?.answer === "listed") return { ...verdict, title: `First time you pay this business. Did you already know ${website.host}?` };
  return verdict;
}

export function VerdictIcon({ icon }: { icon: keyof typeof ICON }) {
  return (
    <svg className="status-icon" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON[icon]} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}

