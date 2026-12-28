"use client";

// A button that runs a whole story on testnet with throwaway keys made in this tab, and
// lists each step with its transactions. Nothing is saved: the keys go when the page closes.
import { useState } from "react";
import { explorerTxUrl } from "@/lib/stellar";
import { errorMessage } from "@/lib/wallet";
import { ICON } from "./verdict";

export interface Step {
  key: string;
  text: string;
  links?: { text: string; hash: string }[];
}

interface Props {
  start: string;
  again: string;
  run: (onStep: (step: Step) => void) => Promise<unknown>;
}

export default function StoryRun({ start, again, run }: Props) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [state, setState] = useState<"idle" | "running" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function press() {
    setSteps([]);
    setError(null);
    setState("running");
    try {
      await run((step) => setSteps((list) => [...list, step]));
      setState("done");
    } catch (e) {
      setError(errorMessage(e, "The test didn't finish. Try again in a minute."));
      setState("idle");
    }
  }

  return (
    <div className="test-run">
      <button type="button" className="btn-big" onClick={() => void press()} disabled={state === "running"}>
        {state === "running" ? "Running on testnet..." : state === "done" ? again : start}
      </button>
      <ol className="test-steps" aria-live="polite">
        {steps.map((s) => (
          <li key={s.key}>
            <svg className="status-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICON.ok} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
            </svg>
            <span>
              {s.text}
              {s.links?.map((l) => (
                <span key={l.hash}>
                  {" "}
                  <a href={explorerTxUrl(l.hash)} target="_blank" rel="noreferrer">
                    {l.text}
                  </a>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ol>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="scene-note">Test money. The accounts are gone when you close the page.</p>
    </div>
  );
}
