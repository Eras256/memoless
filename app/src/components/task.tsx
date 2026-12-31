"use client";

// One thing at a time: what the page is doing, and how it ended. /account has several of these, so
// each answer shows up next to the button that asked for it.
import { useState } from "react";
import { explorerTxUrl } from "@/lib/stellar";
import { errorMessage } from "@/lib/wallet";

interface Outcome {
  text: string;
  /** The transaction that did it. */
  hash?: string;
}

interface State {
  doing: string | null;
  done: Outcome | null;
  error: string | null;
}

export interface Task extends State {
  /** `say` changes what the page shows while it works. */
  run: (text: string, work: (say: (text: string) => void) => Promise<Outcome | void>) => Promise<void>;
}

const IDLE: State = { doing: null, done: null, error: null };

export function useTask(): Task {
  const [state, setState] = useState(IDLE);
  const say = (doing: string) => setState({ ...IDLE, doing });

  async function run(text: string, work: Parameters<Task["run"]>[1]) {
    say(text);
    try {
      const done = await work(say);
      setState({ ...IDLE, done: done ?? null });
    } catch (e) {
      setState({ ...IDLE, error: errorMessage(e, "Nothing was confirmed. Try again.") });
    }
  }

  return { ...state, run };
}

export function TaskNote({ task: { doing, done, error } }: { task: Task }) {
  return (
    <div aria-live="polite" className="live">
      {doing && <p className="next-line">{doing}</p>}
      {done && (
        <p>
          <strong>{done.text}</strong>{" "}
          {done.hash && (
            <a href={explorerTxUrl(done.hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
          )}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
