"use client";

// First payment to a business: ask its own website whether the account is theirs.
// The browser reads the site directly. Nothing goes through a server of ours.
import { useState } from "react";
import { askWebsite, type WebsiteAnswer, type WebsiteCheck } from "@memoless/website.ts";
import { ICON, VerdictIcon } from "@/components/verdict";
import { errorMessage } from "@/lib/wallet";

const ANSWER: Record<WebsiteAnswer, { icon: keyof typeof ICON; title: (host: string) => string; text: string }> = {
  listed: {
    icon: "ok",
    title: (host) => `${host} lists this account as its own.`,
    text: "Make sure that's their real website, one you knew before this invoice. A lookalike site can list its own account.",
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

export default function WebsiteCheckForm({
  account,
  onAnswer,
}: {
  account: string;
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
      <label htmlFor="website">Or ask their website</label>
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
        {result && (
          <div className={`website-answer website-${result.answer}`}>
            <p className="website-title">
              <VerdictIcon icon={ANSWER[result.answer].icon} /> {ANSWER[result.answer].title(result.host)}
            </p>
            <p>{ANSWER[result.answer].text}</p>
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
