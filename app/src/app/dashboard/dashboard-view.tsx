"use client";

import { useEffect, useState, type FormEvent } from "react";
import example from "@/data/example-run.json";
import { isContractId } from "@/lib/invoice";
import { loadReport, type Report } from "@/lib/report";
import { errorMessage } from "@/lib/wallet";
import RefundPanel, { type Pending } from "./refund-panel";
import ReportView from "./report-view";

const EXAMPLE_CONTRACT = "CCXLG6Z2KTLJ2PXSR6RKXGSBILXR4LZJEDKVZMLRPUXLZTYCNVZBCLZW";
const EXAMPLE_LEDGER = 6393916;

function parseLedger(value: string): number {
  const v = value.trim();
  if (!/^\d+$/.test(v) || Number(v) <= 0) {
    throw new Error("The start ledger must be a whole number, like 6393916.");
  }
  return Number(v);
}

export default function DashboardView() {
  const [contractId, setContractId] = useState("");
  const [startLedger, setStartLedger] = useState("");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [shown, setShown] = useState<{ contractId: string; startLedger: number } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A saved copy of a real testnet run, for "See a real example" (testnet forgets events after ~7 days).
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("example") === "1") {
      setReport(example as Report);
      setShown({ contractId: EXAMPLE_CONTRACT, startLedger: EXAMPLE_LEDGER });
      setContractId(EXAMPLE_CONTRACT);
      setStartLedger(String(EXAMPLE_LEDGER));
      setSaved(true);
      return;
    }
    // /dashboard/?contract=C...&from=LEDGER loads by itself.
    const c = params.get("contract");
    const from = params.get("from");
    if (c && from) {
      setContractId(c);
      setStartLedger(from);
      try {
        if (!isContractId(c)) throw new Error("The link's contract id isn't a valid C… address.");
        void read(c.trim(), parseLedger(from));
      } catch (e) {
        setError(errorMessage(e, "Could not read the contract."));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function read(id: string, from: number) {
    setError(null);
    setLoading(true);
    try {
      setReport(await loadReport(id, from));
      setShown({ contractId: id, startLedger: from });
    } catch (e) {
      setError(errorMessage(e, "Could not read the contract."));
    } finally {
      setLoading(false);
    }
  }

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReport(null);
    setPending(null);
    setSaved(false);
    try {
      if (!isContractId(contractId)) throw new Error("Enter the contract id (C…).");
      await read(contractId.trim(), parseLedger(startLedger));
    } catch (e) {
      setError(errorMessage(e, "Could not read the contract."));
    }
  }

  const empty =
    report !== null &&
    report.invoices.length === 0 &&
    report.unmatched.length === 0 &&
    report.withdrawals.length === 0;

  return (
    <>
      <form onSubmit={load} style={{ display: "grid", gap: "1rem" }}>
        <label>
          Contract id (C…)
          <input
            className="mono"
            value={contractId}
            onChange={(e) => setContractId(e.target.value)}
            placeholder="C…"
            spellCheck={false}
            autoComplete="off"
            required
          />
        </label>
        <label>
          Start ledger
          <input
            value={startLedger}
            onChange={(e) => setStartLedger(e.target.value)}
            inputMode="numeric"
            placeholder="A ledger from just before the contract was deployed"
            required
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "Reading…" : "Show invoices"}
        </button>
      </form>

      {loading && (
        <p className="muted">Reading the contract&apos;s events from testnet. This can take a minute.</p>
      )}
      {error && <p className="error">{error}</p>}
      {empty && (
        <p>
          No invoices, payments or withdrawals for this contract since that ledger. Testnet RPC only
          keeps about 7 days of events.
        </p>
      )}

      {pending && shown && (
        <RefundPanel
          key={pending.kind === "refund" ? `r${pending.id}` : `w${pending.tx}`}
          contractId={shown.contractId}
          pending={pending}
          onDone={() => void read(shown.contractId, shown.startLedger)}
          onClose={() => setPending(null)}
        />
      )}

      {saved && (
        <p className="saved-note" role="note">
          <strong>Saved from testnet on 23 Dec 2026.</strong> A copy of a real run, not live data: testnet forgets
          events after about 7 days. Every transaction still opens on the explorer.
        </p>
      )}

      {report && !empty && shown && (
        <ReportView
          report={report}
          contractId={shown.contractId}
          {...(saved
            ? {}
            : {
                onRefund: (i) => setPending({ kind: "refund", id: i.id, token: i.token, max: i.toRefund }),
                onReturn: (u) => setPending({ kind: "withdraw", token: u.token, max: u.amount, to: u.from, tx: u.tx }),
              })}
        />
      )}
    </>
  );
}
