"use client";

// For a customer who got a bare account by email, with no invoice link to check.
import { useState } from "react";
import WebsiteCheckForm from "@/components/website-check";
import { paidBefore, readAccount } from "@/lib/account-check";
import { knownPayees } from "@/lib/saved";
import { errorMessage } from "@/lib/wallet";

export default function AccountCheck() {
  const [text, setText] = useState("");
  const [account, setAccount] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const names = account ? paidBefore(account, knownPayees()) : [];

  return (
    <section className="tool-step account-check" aria-labelledby="account-title">
      <h2 className="tool-step-title" id="account-title">
        No link, just an account?
      </h2>
      <p>
        If they only sent you an account to pay, there&apos;s no invoice to check. You can still ask the business&apos;s
        website whether that account is theirs.
      </p>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            setAccount(readAccount(text));
          } catch (e) {
            setError(errorMessage(e, "That isn't a Stellar account."));
          }
        }}
      >
        <div className="field">
          <label htmlFor="account">Paste the account</label>
          <input
            id="account"
            className="mono"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              // A new account needs a new answer.
              setAccount(null);
              setError(null);
            }}
            placeholder="G…"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            required
          />
        </div>
        {!account && (
          <button type="submit" className="btn-white">
            Check this account
          </button>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      {account && (
        <>
          <p role="status">
            {names.length > 0 ? (
              <>
                <strong>You paid this account before,</strong> from this device, to {names.join(", ")}.
              </>
            ) : (
              <>
                <strong>You never paid this account from this device.</strong> Ask their website before you pay.
              </>
            )}
          </p>
          <WebsiteCheckForm key={account} account={account} label="What is the business's website?" />
          <p className="hint">Next time, ask them for an invoice link. Then the money can only go to the account on it.</p>
        </>
      )}
    </section>
  );
}
