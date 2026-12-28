"use client";

// Several invoice links at once, for someone who pays suppliers in a batch. Each one goes
// through the same check as its own page (check.ts, answer.ts). Nothing is paid from here.
import { useRef, useState } from "react";
import { TESTNET_FACTORY, total } from "@memoless/address.ts";
import { answerOf, websiteToAsk, type Answer } from "@memoless/answer.ts";
import { checkInvoice, type Check } from "@memoless/check.ts";
import { units } from "@memoless/format.ts";
import { decodeLink, type InvoiceLink } from "@memoless/link.ts";
import { askWebsite, type WebsiteCheck } from "@memoless/website.ts";
import { VerdictIcon, verdictText } from "@/components/verdict";
import { EDITED_INVOICE_CODE, FORGED_INVOICE_CODE, STUDIO_INVOICE_CODE } from "@/lib/example";
import { MAX_LINKS, codeFrom, linksIn } from "@/lib/pay-state";
import { WRONG_PAYEE, checkWith, payeeOf, withBusiness } from "@/lib/early";
import { knownPayees, payLink } from "@/lib/saved";
import { NETWORK_PASSPHRASE } from "@/lib/stellar";
import { tokenByContract } from "@/lib/tokens";
import { errorMessage } from "@/lib/wallet";

type Row =
  | { kind: "broken"; message: string }
  | { kind: "invoice"; link: InvoiceLink; check: Check; named?: string; website: WebsiteCheck | null; payeeUnread?: boolean };

const WORD: Record<Answer, string> = { stop: "Don't pay", ask: "Check who it is", ok: "Matches" };
const TONE: Record<Answer, string> = { stop: "verdict-stop", ask: "verdict-new", ok: "verdict-ok" };
const EXAMPLE = [STUDIO_INVOICE_CODE, EDITED_INVOICE_CODE, FORGED_INVOICE_CODE];

const waiting = (r: Row) => r.kind === "invoice" && (Boolean(r.payeeUnread) || (Boolean(r.named) && !r.website));
const answer = (r: Row): Answer => (r.kind === "broken" ? "stop" : answerOf(r.check, r.website));

function read(line: string): Row {
  try {
    const link = decodeLink(codeFrom(line));
    const check = checkInvoice(link.invoice, link.address, knownPayees(), TESTNET_FACTORY, NETWORK_PASSPHRASE);
    return { kind: "invoice", link, check, named: websiteToAsk(link.invoice, check), website: null, payeeUnread: link.invoice.payee.startsWith("C") && check.verdict !== "changed" };
  } catch (e) {
    return { kind: "broken", message: errorMessage(e, "This link is cut or damaged. Ask for it again.") };
  }
}

export default function BatchCheck() {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Answers that arrive for an older list are dropped.
  const run = useRef(0);

  function check(value: string) {
    const mine = ++run.current;
    setError(null);
    setRows([]);
    try {
      const list = linksIn(value).map(read);
      setRows(list);
      const put = (i: number, row: Row) => {
        if (run.current === mine) setRows((now) => now.map((r, j) => (j === i ? row : r)));
      };
      list.forEach((row, i) => {
        if (row.kind !== "invoice") return;
        const ask = (r: Extract<Row, { kind: "invoice" }>, account: string) => {
          if (r.named) void askWebsite(r.named, account).then((website) => put(i, { ...r, website }));
        };
        if (!row.payeeUnread) return ask(row, row.link.invoice.payee);
        const { invoice, address } = row.link;
        void payeeOf(invoice, address).then(
          (payee) => {
            if (payee.kind === "wrong") return put(i, { kind: "broken", message: WRONG_PAYEE });
            const shown = withBusiness(invoice, payee);
            const check = checkWith(invoice, address, payee);
            const next = { ...row, check, named: websiteToAsk(shown, check), payeeUnread: false };
            put(i, next);
            ask(next, shown.payee);
          },
          () => put(i, { kind: "broken", message: "We couldn't check who gets the money. Don't pay it until its own page can." }),
        );
      });
    } catch (e) {
      setError(errorMessage(e, "Paste one invoice link per line."));
    }
  }

  const done = rows.length > 0 && !rows.some(waiting);
  const count = (a: Answer) => rows.filter((r) => answer(r) === a).length;

  return (
    <section className="tool-step" aria-labelledby="batch-title">
      <h2 className="tool-step-title" id="batch-title">
        Several invoices to pay?
      </h2>
      <p>Check them together before you open any. Nothing is paid from here.</p>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          check(text);
        }}
      >
        <div className="field">
          <label htmlFor="links">Paste the links, one per line</label>
          <textarea
            id="links"
            className="mono"
            rows={4}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              // Another list needs other answers.
              run.current++;
              setRows([]);
              setError(null);
            }}
            placeholder={"https://…/pay/#i=…\nhttps://…/pay/#i=…"}
            aria-describedby="links-hint"
            spellCheck={false}
            autoComplete="off"
            required
          />
          <p className="hint" id="links-hint">
            Up to {MAX_LINKS}.
          </p>
        </div>
        <div className="actions">
          <button type="submit">Check them all</button>
          <button
            type="button"
            className="btn-white"
            onClick={() => {
              const base = window.location.href.split("#")[0];
              const example = EXAMPLE.map((c) => `${base}#i=${c}`).join("\n");
              setText(example);
              check(example);
            }}
          >
            Try three examples
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      {rows.length > 0 && (
        <>
          <p role="status">
            {done ? (
              <strong>
                {rows.length === 1 ? "1 link" : `${rows.length} links`}: {count("stop")} not to pay, {count("ask")} to check,{" "}
                {count("ok")} that {count("ok") === 1 ? "matches" : "match"}.
              </strong>
            ) : (
              "Asking the network and the websites on the invoices..."
            )}
          </p>
          <ol className="batch-list">
            {rows.map((row, i) => (
              <BatchRow key={i} row={row} line={i + 1} />
            ))}
          </ol>
          <p className="hint">
            This list doesn&apos;t say whether an invoice was already paid. Its own page does, before you can pay.
          </p>
        </>
      )}
    </section>
  );
}

function BatchRow({ row, line }: { row: Row; line: number }) {
  const a = answer(row);
  if (row.kind === "broken") {
    return (
      <li className={`verdict ${TONE[a]}`}>
        <p className="batch-word">
          <VerdictIcon icon={a} /> {WORD[a]}
        </p>
        <p>
          Line {line}: {row.message}
        </p>
      </li>
    );
  }
  const { invoice, address } = row.link;
  const asking = waiting(row);
  const title = row.payeeUnread ? "Checking who gets the money..." : verdictText(row.check, { named: row.named, website: row.website, asking }).title;
  return (
    <li className={`verdict ${TONE[a]}`}>
      <p className="batch-word">
        <VerdictIcon icon={a} /> {asking ? "Checking..." : WORD[a]}
      </p>
      <p>
        <strong>
          {invoice.from}, {units(total(invoice).toString())} {tokenByContract(invoice.token)?.code ?? "?"}
        </strong>{" "}
        (invoice {invoice.number})
      </p>
      <p className="batch-why">{title}</p>
      <a className="btn btn-white" href={payLink(invoice, address)} target="_blank" rel="noreferrer">
        Open invoice {invoice.number}
      </a>
    </li>
  );
}
