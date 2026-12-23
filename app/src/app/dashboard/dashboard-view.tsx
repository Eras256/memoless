"use client";

import { useState, type FormEvent } from "react";
import { isContractId } from "@/lib/invoice";
import { loadReport, type Report } from "@/lib/report";
import { errorMessage } from "@/lib/wallet";
import RefundPanel, { type Pending } from "./refund-panel";
import ReportView from "./report-view";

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

      {report && !empty && shown && (
        <ReportView
          report={report}
          contractId={shown.contractId}
          onRefund={(i) => setPending({ kind: "refund", id: i.id, token: i.token, max: i.toRefund })}
          onReturn={(u) => setPending({ kind: "withdraw", token: u.token, max: u.amount, to: u.from, tx: u.tx })}
        />
      )}
    </>
  );
}
