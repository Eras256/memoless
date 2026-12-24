"use client";

// First payment to a business: what its own website says about the account.
// The browser reads the site directly. Nothing goes through a server of ours.
import { useState } from "react";
import { askWebsite, type WebsiteAnswer, type WebsiteCheck } from "@memoless/website.ts";
import { ICON, VerdictIcon } from "@/components/verdict";
import { errorMessage } from "@/lib/wallet";

const ANSWER: Record<WebsiteAnswer, { icon: keyof typeof ICON; title: (host: string) => string; text: string }> = {
  listed: {
    icon: "ok",
    title: (host) => `${host} lists this account as its own.`,
    text: "Make sure that's their real website, one you knew before they asked you to pay. A lookalike site can list its own account.",
  },
  not_listed: {
    icon: "stop",
    title: (host) => `${host} lists other accounts, not this one.`,
    text: "Don't pay until the business confirms this account by phone, on a number you already had.",
  },
  no_list: {
    icon: "ask",
    title: (host) => `${host} doesn't publish its accounts.`,
    text: "That isn't a bad sign, most businesses don't. Call them and compare the whole account.",
  },
  unreadable: {
    icon: "ask",
    title: (host) => `We couldn't read a list of accounts on ${host}.`,
    text: "That isn't a bad sign, most businesses don't publish one. Call them and compare the whole account.",
  },
};

/** The invoice named this website, so whoever made the invoice chose it. */
const NAMED: Partial<Record<WebsiteAnswer, string>> = {
  listed: "Whoever makes an invoice writes the website on it, and a thief can write their own. So the question left is yours: did you know this website before?",
  not_listed:
    "The invoice says it comes from there, and that website says no. Someone may have written the invoice again with their own account. Ask the business, on a phone number you already had.",
  no_list: "So it can't tell us whether this account is theirs. Call them and compare the whole account.",
  unreadable: "So it can't tell us whether this account is theirs. Call them and compare the whole account.",
};

/** What the website said. `named` when the website came written on the invoice, not typed by the customer. */
export function WebsiteAnswerCard({ result, named = false }: { result: WebsiteCheck; named?: boolean }) {
  const a = ANSWER[result.answer];
  return (
    <div className={`website-answer website-${result.answer}${named ? " is-named" : ""}`}>
      <p className="website-title">
        <VerdictIcon icon={a.icon} /> {a.title(result.host)}
      </p>
      <p>{(named && NAMED[result.answer]) || a.text}</p>
    </div>
  );
}

export default function WebsiteCheckForm({
  account,
  label = "Or ask their website",
  onAnswer,
}: {
  account: string;
  label?: string;
  onAnswer?: (answer: WebsiteCheck | null) => void;
}) {
  const [text, setText] = useState("");
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<WebsiteCheck | null>(null);
  const [error, setError] = useState<string | null>(null);

  function show(answer: WebsiteCheck | null) {
    setResult(answer);
    onAnswer?.(answer);
  }

  async function ask() {
    setError(null);
    show(null);
    setAsking(true);
    try {
      show(await askWebsite(text, account));
    } catch (e) {
      setError(errorMessage(e, "That isn't a website. Type it like acme.com."));
    } finally {
      setAsking(false);
    }
  }

  return (
    <form
      className="website-check"
      onSubmit={(e) => {
        e.preventDefault();
        void ask();
      }}
    >
      <label htmlFor="website">{label}</label>
      <div className="website-row">
        <input
          id="website"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
            if (result) show(null);
          }}
          placeholder="acme.com"
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          maxLength={253}
          disabled={asking}
          aria-describedby="website-hint"
          required
        />
        <button type="submit" disabled={asking}>
          {asking ? "Asking..." : "Ask"}
        </button>
      </div>
      <p className="hint" id="website-hint">
        Type it yourself. Don&apos;t copy it from the invoice or the email.
      </p>
      <div aria-live="polite">
        {result && <WebsiteAnswerCard result={result} />}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
