"use client";

import { useState, type FormEvent } from "react";
import { isContractId } from "@/lib/invoice";
import { loadReport, type Report } from "@/lib/report";
import { errorMessage } from "@/lib/wallet";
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
  const [shown, setShown] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setReport(null);
    setLoading(true);
    try {
      if (!isContractId(contractId)) throw new Error("Enter the contract id (C…).");
      const id = contractId.trim();
      setReport(await loadReport(id, parseLedger(startLedger)));
      setShown(id);
    } catch (e) {
      setError(errorMessage(e, "Could not read the contract."));
    } finally {
      setLoading(false);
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

      {report && !empty && shown && <ReportView report={report} contractId={shown} />}
    </>
  );
}
