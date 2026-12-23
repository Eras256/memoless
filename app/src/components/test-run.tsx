"use client";

// "Pay a test invoice": runs the whole story on testnet with throwaway keys made
// in this tab. Nothing is saved; the keys are gone when the page closes.
import { useState } from "react";
import { explorerTxUrl } from "@/lib/stellar";
import type { Step } from "@/lib/test-run";
import { errorMessage } from "@/lib/wallet";

export default function TestRun() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setSteps([]);
    setError(null);
    setRunning(true);
    try {
      // Loaded on press, so the landing doesn't download the network code up front.
      const { runTestInvoice } = await import("@/lib/test-run");
      await runTestInvoice((s) => setSteps((list) => [...list, s]));
    } catch (e) {
      setError(errorMessage(e, "The test didn't finish. Try again in a minute."));
    } finally {
      setRunning(false);
    }
  }

  const done = steps.some((s) => s.key === "collect");

  return (
    <div className="test-run">
      <button type="button" className="btn-big" onClick={() => void run()} disabled={running}>
        {running ? "Running on testnet..." : done ? "Pay another test invoice" : "Pay a test invoice"}
      </button>
      <ol className="test-steps" aria-live="polite">
        {steps.map((s) => (
          <li key={s.key}>
            <svg className="status-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12l5 5 11-11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
            </svg>
            <span>
              {s.text}
              {s.hash && (
                <>
                  {" "}
                  <a href={explorerTxUrl(s.hash)} target="_blank" rel="noreferrer">
                    See it
                  </a>
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="scene-note">Test money. A throwaway key, gone when you close the page.</p>
    </div>
  );
}
