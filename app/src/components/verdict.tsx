// How a check answer reads, on /pay and in the landing's toy.
import type { Check } from "@memoless/check.ts";

export const ICON = { ok: "M4 12l5 5 11-11", ask: "M8 8a4 4 0 1 1 6 3.5c-1.2.7-2 1.5-2 2.5M12 19v.5", stop: "M6 6l12 12M18 6L6 18" };

export const VERDICT: Record<Check["verdict"], { title: string; tone: string; icon: keyof typeof ICON }> = {
  ok: { title: "Same account you paid before.", tone: "verdict-ok", icon: "ok" },
  new_account: {
    title: "First time you pay this business. Call them and compare the last 6 characters of the account.",
    tone: "verdict-new",
    icon: "ask",
  },
  other_account: { title: "Stop. You paid this business at another account before.", tone: "verdict-stop", icon: "stop" },
  changed: { title: "Don't pay. This invoice was edited after it was made.", tone: "verdict-stop", icon: "stop" },
};

export function VerdictIcon({ icon }: { icon: keyof typeof ICON }) {
  return (
    <svg className="status-icon" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON[icon]} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}

