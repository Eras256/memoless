"use client";

import { useEffect, useState } from "react";
import { rpc } from "@stellar/stellar-sdk";
import { TESTNET_FACTORY, paymentAddress, total } from "@memoless/address.ts";
import { answerOf, websiteToAsk } from "@memoless/answer.ts";
import { checkInvoice, type Check } from "@memoless/check.ts";
import { units } from "@memoless/format.ts";
import { decodeLink, type InvoiceLink } from "@memoless/link.ts";
import { readRefunds } from "@memoless/send-back.ts";
import { readPaidPerPart, readStatus } from "@memoless/status.ts";
import { Mailbox } from "@/components/mailbox";
import SendLink from "@/components/send-link";
import Memo, { MOOD } from "@/components/memo";
import { mailboxLabel } from "@/components/status";
import { StatusMark } from "@/components/try-it";
import { WRONG_PAYEE, checkWith, payeeOf, withBusiness, type Payee } from "@/lib/early";
import { dashboardLink, knownPayees, receiptLink, rememberPayee, savedInvoices } from "@/lib/saved";
import { EARLY_REFUND_LIMIT, REFUND_LIMIT, codeFrom, codeFromHash, dueDay, groupsOf4, isOverdue, nextStep, payPlan, refundState, type NetworkRead } from "@/lib/pay-state";
import { sumRefunds } from "@/lib/papers";
import { wasCollected } from "@/lib/receipt";
import { paidText } from "@/lib/share";
import { NETWORK_PASSPHRASE, RPC_URL, buildPayment, explorerTxUrl, submitSigned } from "@/lib/stellar";
import { tokenByContract } from "@/lib/tokens";
import { testKeyFor, testWalletWith } from "@/lib/test-wallet";
import { connectWallet, errorMessage, getKit, signWithWallet } from "@/lib/wallet";
import AccountAge from "@/components/account-age";
import AccountCheck from "@/components/account-check";
import BatchCheck from "@/components/batch-check";
import OldLinkNote from "@/components/old-link-note";
import PhoneCodeForm from "@/components/phone-code";
import { VerdictIcon, verdictText, type Phoned } from "@/components/verdict";
import WebsiteCheckForm, { WebsiteAnswerCard } from "@/components/website-check";
import { askWebsite, type WebsiteCheck } from "@memoless/website.ts";

type Phase = "idle" | "sign" | "send" | "paid";

const server = new rpc.Server(RPC_URL);

/** The whole account in groups of 4, so it can be read out and compared in full. */
function Account({ value }: { value: string }) {
  return (
    <span className="mono account" aria-label={value}>
      {groupsOf4(value).map((g, i) => (
        <span key={i} className="account-group">
          {g}
        </span>
      ))}
    </span>
  );
}

/** First-version links carried the payment address in ?to=. */
const OLD_PAY_PARAMS = ["to"];

export default function PayForm() {
  const [mode, setMode] = useState<"loading" | "invoice" | "paste">("loading");
  const [link, setLink] = useState<InvoiceLink | null>(null);
  const [check, setCheck] = useState<Check | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  // The link's own code: a new link in the same tab gets a fresh InvoicePay (new check, phases and box).
  const [code, setCode] = useState("");

  function open(next: string) {
    setLinkError(null);
    try {
      const decoded = decodeLink(next);
      setCode(next);
      setLink(decoded);
      setCheck(checkInvoice(decoded.invoice, decoded.address, knownPayees(), TESTNET_FACTORY, NETWORK_PASSPHRASE));
      setMode("invoice");
    } catch (e) {
      setLinkError(errorMessage(e, "This link is cut or damaged. Ask for it again."));
      setMode("paste");
    }
  }

  useEffect(() => {
    void getKit();
    const fromHash = codeFromHash(window.location.hash);
    if (fromHash) open(fromHash);
    else setMode("paste");
    // Another invoice link opened in this same tab only changes the hash.
    const onHash = () => {
      const next = codeFromHash(window.location.hash);
      if (next) open(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (mode === "loading") return <p>Reading the invoice…</p>;
  if (mode === "paste" || !link || !check) {
    return (
      <>
        <OldLinkNote params={OLD_PAY_PARAMS} next="Ask the business for a new invoice link." />
        <form
          className="form-grid tool-step"
          onSubmit={(e) => {
            e.preventDefault();
            open(codeFrom(pasted));
          }}
        >
          <div className="field">
            <label htmlFor="link">Paste the invoice link</label>
            <input
              id="link"
              className="mono"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder="https://…/pay/#i=…"
              aria-describedby="link-hint"
              spellCheck={false}
              autoComplete="off"
              required
            />
            <p className="hint" id="link-hint">
              The link the business sent you. Opening it from their message does the same.
            </p>
          </div>
          <button type="submit">Open the invoice</button>
          {linkError && (
            <p className="error" role="alert">
              {linkError}
            </p>
          )}
        </form>
        <BatchCheck />
        <AccountCheck />
      </>
    );
  }
  return <PayeeGate key={code} link={link} check={check} />;
}

/** An invoice paid through a contract waits here until we know whose contract it is. The others go straight on. */
function PayeeGate({ link, check }: { link: InvoiceLink; check: Check }) {
  const direct = link.invoice.payee.startsWith("G") || check.verdict === "changed";
  const [read, setRead] = useState<{ payee: Payee; check: Check } | "loading" | "failed">(direct ? { payee: { kind: "plain" }, check } : "loading");

  async function ask() {
    setRead("loading");
    try {
      const payee = await payeeOf(link.invoice, link.address);
      setRead({ payee, check: checkWith(link.invoice, link.address, payee) });
    } catch {
      setRead("failed");
    }
  }

  useEffect(() => {
    if (!direct) void ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (read === "loading") return <p role="status">Checking who gets the money…</p>;
  if (read === "failed") {
    return (
      <div className="net-note net-warn" role="alert">
        <p>We couldn&apos;t check who gets the money on this invoice. Don&apos;t pay it until this page can.</p>
        <button type="button" className="btn-white" onClick={() => void ask()}>
          Check again
        </button>
      </div>
    );
  }
  if (read.payee.kind === "wrong") {
    return (
      <section className="verdict verdict-stop" aria-labelledby="verdict-title">
        <p className="verdict-title" id="verdict-title">
          <VerdictIcon icon="stop" /> {WRONG_PAYEE}
        </p>
        <p>Ask the business for a new invoice.</p>
      </section>
    );
  }
  return <InvoicePay link={link} check={read.check} payee={read.payee} />;
}

function InvoicePay({ link, check, payee }: { link: InvoiceLink; check: Check; payee: Payee }) {
  const { invoice } = link;
  // The account the person compares, and the one the website is asked about: the business's own.
  const shown = withBusiness(invoice, payee);
  const deal = payee.kind === "early" ? payee.deal : null;
  const token = tokenByContract(invoice.token);
  const [wallet, setWallet] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [compared, setCompared] = useState(false);
  const [phoned, setPhoned] = useState<Phoned>(null);
  // On a first payment the page asks the website written on the invoice. The customer can also type one they know.
  const named = websiteToAsk(shown, check);
  const [namedSays, setNamedSays] = useState<WebsiteCheck | null>(null);
  const [typedSays, setTypedSays] = useState<WebsiteCheck | null>(null);
  const website = typedSays ?? namedSays;
  const askingNamed = Boolean(named) && !website;
  const [phase, setPhase] = useState<Phase[]>(() => invoice.parts.map(() => "idle"));
  const [hashes, setHashes] = useState<(string | null)[]>(() => invoice.parts.map(() => null));
  const [error, setError] = useState<string | null>(null);
  const [network, setNetwork] = useState<NetworkRead>({ kind: "loading" });

  /** What the network says was already paid on this invoice. Never "unpaid" when the read fails. */
  async function readNetwork(): Promise<NetworkRead> {
    try {
      const status = await readStatus(server, invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
      let partsPaid: bigint[] | null = null;
      const received = BigInt(status.received);
      if (received > 0n && received < BigInt(status.amount) && invoice.parts.length > 1) {
        try {
          // Null when the history no longer covers everything received.
          partsPaid = await readPaidPerPart(server, invoice, status.contractId, received);
        } catch {
          partsPaid = null;
        }
      }
      // The contract keeps saying "paid" after a refund, so look for one.
      const refunded = wasCollected(status) ? sumRefunds(await readRefunds(server, invoice, status.contractId)) : undefined;
      return { kind: "read", amount: BigInt(status.amount), received, partsPaid, refunded };
    } catch {
      return { kind: "failed" };
    }
  }

  async function refresh() {
    setNetwork({ kind: "loading" });
    setNetwork(await readNetwork());
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!named) return;
    let current = true;
    void askWebsite(named, shown.payee).then((answer) => {
      if (!current) return;
      setNamedSays(answer);
      setCompared(false);
    });
    return () => {
      current = false;
    };
  }, [named, shown.payee]);

  const denied = website?.answer === "not_listed";
  const verdict = verdictText(check, { named, website, asking: askingNamed, phoned });
  const plan = payPlan(invoice.parts.map(BigInt), network, token?.code ?? "");
  const blocked = answerOf(check, website) === "stop" || phoned === "other" || !token;
  const needsCompare = check.verdict === "new_account" && ((!compared && phoned !== "match") || askingNamed);
  const busy = phase.some((p) => p === "sign" || p === "send");
  const split = invoice.parts.length === 2;
  const allPaid = phase.every((p) => p === "paid");
  const back = network.kind === "read" ? (network.refunded ?? 0n) : 0n;
  const refund = network.kind === "read" ? refundState(network.amount, network.received, back) : "none";
  const refunded = refund === "all" || refund === "part";
  const overpaid = network.kind === "read" && network.received - back > network.amount;
  // Paid just now, on this page: "already paid" would read like an error next to "You paid".
  const settled = allPaid || (phase.includes("paid") && plan.partDone.every(Boolean));
  const paidNow = phase.includes("paid") && !refunded;
  const paidUp = !blocked && !refunded && !overpaid && (settled || (network.kind === "read" && network.received >= network.amount));
  const code = token?.code ?? "?";
  const amount = `${units(total(invoice).toString())} ${code}`;
  // The page's own words replace the network note once the customer has paid here.
  const note = paidUp || (refunded && !blocked) || (paidNow && !overpaid && network.kind === "read") ? null : plan.note;
  const due = dueDay(invoice.due) + (!paidUp && isOverdue(invoice.due) ? " (overdue)" : "");

  const setAt = <T,>(list: T[], i: number, v: T) => list.map((x, j) => (j === i ? v : x));

  async function connect() {
    setError(null);
    try {
      setWallet(await connectWallet());
    } catch (e) {
      setError(
        `${errorMessage(e, "The wallet didn't connect.")} Open your wallet app, set it to Testnet, and try again.`,
      );
    }
  }

  /** A testnet wallet made in this browser, with enough practice money for this invoice. */
  async function useTestWallet() {
    if (!token || blocked) return;
    setError(null);
    setPreparing(true);
    try {
      setWallet(await testWalletWith("customer", token, total(invoice)));
    } catch (e) {
      setError(errorMessage(e, "The test wallet wasn't made. Try again in a minute."));
    } finally {
      setPreparing(false);
    }
  }

  async function pay(i: number) {
    if (!wallet || !token || blocked || needsCompare) return;
    setError(null);
    let signed = false;
    try {
      setPhase((p) => setAt(p, i, "sign"));
      // Read the network again right before signing: someone may have paid since the page opened.
      const now = await readNetwork();
      setNetwork(now);
      const fresh = payPlan(invoice.parts.map(BigInt), now, token.code);
      if (fresh.allOff || fresh.partDone[i]) {
        setPhase((p) => setAt(p, i, "idle"));
        return;
      }
      const to = paymentAddress(check.expected, i + 1);
      const unsigned = await buildPayment(wallet, to, units(invoice.parts[i]!), token.asset);
      const xdr = await signWithWallet(unsigned, wallet);
      signed = true;
      setPhase((p) => setAt(p, i, "send"));
      // submitSigned returns only once the network has the payment in a ledger.
      const hash = await submitSigned(xdr);
      setHashes((h) => setAt(h, i, hash));
      setPhase((p) => setAt(p, i, "paid"));
      rememberPayee({ name: invoice.from, payee: shown.payee });
      void refresh();
    } catch (e) {
      const message = errorMessage(e, "The payment did not go through.");
      setError(
        signed
          ? `${message} Look the transaction up on the explorer before paying again.`
          : `${message} Nothing was sent. Check that your wallet is on Testnet and has enough ${token.code}, then try again.`,
      );
      setPhase((p) => setAt(p, i, "idle"));
    }
  }

  const partName = (i: number) => (split ? (i === 0 ? "the deposit" : "the balance") : "");
  const buttonText = (i: number) => {
    const p = phase[i];
    if (p === "sign") return "Waiting for your signature...";
    if (p === "send") return "Sending...";
    if (p === "paid" || plan.partDone[i]) return split ? `${i === 0 ? "Deposit" : "Balance"} paid` : "Paid";
    const owed = `${units(invoice.parts[i]!)} ${token?.code ?? ""}`.trim();
    return split ? `Pay ${partName(i)} (${owed})` : `Pay ${owed}`;
  };

  const open = invoice.parts.map((_, i) => i).filter((i) => !plan.partDone[i] && phase[i] !== "paid");
  const step = nextStep({
    blocked,
    read: network.kind,
    allOff: plan.allOff,
    doing: preparing ? "wallet" : phase.includes("sign") ? "sign" : phase.includes("send") ? "send" : null,
    asking: askingNamed,
    box: needsCompare,
    call: website?.answer !== "listed",
    wallet: !wallet ? "none" : testKeyFor(wallet) ? "test" : "own",
    code,
    pay: open.length === 1 ? `"${buttonText(open[0]!)}"` : "the payment you want to make",
  });

  return (
    <>
      <div className="asks">
        <p className="hint">This invoice says</p>
        <p className="asks-line">
          <strong>{invoice.from}</strong> asks {invoice.to} for <strong>{amount}</strong>
        </p>
        <p>
          Invoice {invoice.number}, due {due}
        </p>
      </div>

      {refunded && !blocked ? (
        <section className="verdict verdict-stop" aria-labelledby="verdict-title">
          <p className="verdict-title" id="verdict-title">
            <VerdictIcon icon="stop" /> This invoice was {refund === "all" ? "" : "partly "}refunded. Don&apos;t pay it again.
          </p>
          <p>{plan.note?.text}</p>
        </section>
      ) : paidUp || (paidNow && !blocked) ? (
        <section className="verdict verdict-ok" aria-labelledby="verdict-title">
          <div className="verdict-head">
            <p className="verdict-title" id="verdict-title">
              <VerdictIcon icon="ok" />{" "}
              {paidUp
                ? `Paid in full: ${amount} to ${invoice.from}.`
                : network.kind === "read" && network.received < network.amount
                  ? `Payment received. ${units((network.amount - network.received).toString())} ${code} still missing.`
                  : "Payment received."}
            </p>
            <Memo mood="paid" />
          </div>
          <p className="hint">
            Read from the network. The address matches, so the invoice wasn&apos;t edited.
            {network.kind === "read" && network.refunded !== undefined && ` ${deal ? EARLY_REFUND_LIMIT : REFUND_LIMIT}`}
          </p>
        </section>
      ) : (
        <section className={`verdict ${verdict.tone}`} aria-labelledby="verdict-title">
          <div className="verdict-head">
            <p className="verdict-title" id="verdict-title">
              <VerdictIcon icon={verdict.icon} /> {verdict.title}
            </p>
            <Memo mood={denied || phoned === "other" ? "stops" : phoned === "match" ? MOOD.ok : MOOD[check.verdict]} />
          </div>
          <div aria-live="polite">
            {named && !typedSays && namedSays && <WebsiteAnswerCard result={namedSays} named />}
          </div>
          {check.verdict === "new_account" && !denied && shown.payee.startsWith("G") && <AccountAge account={shown.payee} />}
          {check.verdict === "new_account" && !askingNamed && !denied && (
            <PhoneCodeForm address={check.expected} from={invoice.from} number={invoice.number} onAnswer={setPhoned} folded={website?.answer === "listed"} />
          )}
          {check.verdict === "new_account" && !askingNamed && website?.answer !== "listed" && !denied && phoned !== "match" && (
            <details className="details">
              <summary>They can&apos;t find the code? Compare the whole account</summary>
              <p>Read it to them, group by group. Then tick the box below.</p>
              <Account value={shown.payee} />
            </details>
          )}
          {check.verdict === "new_account" && shown.payee.startsWith("G") && !askingNamed && (
            <WebsiteCheckForm
              account={shown.payee}
              label={named ? "Know them by another website? Ask it" : "Or ask their website"}
              onAnswer={(answer) => {
                setTypedSays(answer);
                // A new answer needs a new yes from the person.
                setCompared(false);
              }}
            />
          )}
          {check.verdict === "other_account" && check.before && (
            <div className="accounts">
              <div>
                <p className="hint">You paid {check.beforeName ?? invoice.from} before at</p>
                <Account value={check.before} />
              </div>
              <div>
                <p className="hint">This invoice asks you to pay</p>
                <Account value={shown.payee} />
              </div>
            </div>
          )}
          {check.verdict === "changed" && (
            <p>Its details no longer give the address written in the link. Ask the business for the invoice again.</p>
          )}
          <p className="hint">
            A matching address shows the invoice wasn&apos;t edited. Whether the account is really theirs is a second
            question: this page compares it with the ones you paid from this device and, the first time, asks the
            business&apos;s website or for the code they read you.
          </p>
        </section>
      )}

      {note && (
        <div className={`net-note net-${note.tone}`} role="status">
          <p>{note.text}</p>
          {network.kind === "failed" && (
            <button type="button" className="btn-white" onClick={() => void refresh()}>
              Check again
            </button>
          )}
        </div>
      )}

      <section className="pay-scene" aria-labelledby="invoice-title">
        <div className={`pay-drop${allPaid ? " is-in" : ""}`}>
          <span className="coin pay-coin" aria-hidden="true">
            {token?.code ?? "?"}
          </span>
          <Mailbox
            label={mailboxLabel(invoice.number)}
            state={allPaid ? "paid" : phase.includes("paid") ? "partial" : "empty"}
            lit={allPaid}
            size={110}
          />
        </div>
        <div className="pay-facts">
          <h2 id="invoice-title">Invoice {invoice.number}</h2>
          <p className="pay-amount">
            {amount}
          </p>
          <dl className="detail-list">
            <div>
              <dt>From</dt>
              <dd>{invoice.from}</dd>
            </div>
            <div>
              <dt>To</dt>
              <dd>{invoice.to}</dd>
            </div>
            <div>
              <dt>For</dt>
              <dd>{invoice.concept}</dd>
            </div>
            <div>
              <dt>Due</dt>
              <dd>{due}</dd>
            </div>
            {invoice.website && (
              <div className="website-line">
                <dt>Website</dt>
                <dd>{invoice.website}</dd>
              </div>
            )}
          </dl>
          <p>
            Paid to <Account value={shown.payee} />
          </p>
          {deal?.state === "funded" && (
            <p>
              <strong>Part of this payment goes first to the account that paid this business early.</strong> You pay the
              same amount, once.
            </p>
          )}
          <details className="details">
            <summary>Details</summary>
            <p>
              Invoice address: <span className="mono">{check.expected}</span>
            </p>
            <p>
              Worked out on this page from the account, the amount, the date and the text above. Each payment goes to
              its own W… address on it{split ? ": 1 for the deposit, 2 for the balance" : ""}.
            </p>
            {deal && (
              <p>
                The business made a contract for this invoice, so it could be paid early:{" "}
                <span className="mono">{invoice.payee}</span>. This page checked its code and that it is for this
                invoice. It gives {deal.state === "funded" ? "the first part to the account that paid early and the rest to the business" : "all the money to the business"}.
              </p>
            )}
          </details>
        </div>
      </section>

      <div aria-live="polite">
        {phase.map((p, i) =>
          p === "paid" && hashes[i] ? (
            <div className="paid-note" key={i}>
              <Memo mood="paid" />
              <p className="paid-title">
                <StatusMark state="paid" />{" "}
                <strong>
                  You paid {split ? `${partName(i)} of ` : ""}invoice #{invoice.number}.
                </strong>
              </p>
              <p>
                The network confirmed it.{" "}
                <a href={explorerTxUrl(hashes[i]!)} target="_blank" rel="noreferrer">
                  See the transaction
                </a>
              </p>
              {savedInvoices().some((s) => s.address === check.expected) && (
                <p>
                  You made this invoice in this browser, so you can collect it. The money goes to the account on it.{" "}
                  <a href={dashboardLink(check.expected)}>Collect it</a>
                </p>
              )}
            </div>
          ) : null,
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>

      {check.verdict !== "changed" && network.kind === "read" && network.received > 0n && (
        <p>
          <a className="btn btn-white" href={receiptLink(invoice, check.expected)} target="_blank" rel="noreferrer">
            See the receipt
          </a>
        </p>
      )}

      {paidNow && token && (
        <div className="send-again">
          <h3>Tell {invoice.from} you paid</h3>
          <p className="hint">Memoless doesn&apos;t send messages for you. This sends them the receipt&apos;s link.</p>
          <SendLink
            title={`Invoice ${invoice.number}: paid`}
            text={paidText(
              invoice,
              split && !allPaid ? `${partName(phase.indexOf("paid"))} of ` : "",
              `${units(invoice.parts.reduce((sum, p, i) => (phase[i] === "paid" ? sum + BigInt(p) : sum), 0n).toString())} ${token.code}`,
            )}
            link={receiptLink(invoice, check.expected)}
          />
        </div>
      )}

      {paidUp || (refunded && !blocked) ? null : !token ? (
        <p className="error">
          This invoice is billed in a token this page can&apos;t pay. Ask the business for USDC or XLM.
        </p>
      ) : (
        <div className="tool-step">
          <h2 className="tool-step-title">Pay</h2>
          <p className={`next-line${step.press ? " is-now" : ""}`} role="status">
            {step.text}
          </p>
          {check.verdict === "new_account" && !blocked && !askingNamed && phoned !== "match" && (
            <label className="choice-row">
              <input type="checkbox" checked={compared} onChange={(e) => setCompared(e.target.checked)} />
              {website?.answer === "listed"
                ? `I knew ${website.host} before this invoice, and it's theirs`
                : "I compared the whole account with the business"}
            </label>
          )}
          {wallet ? (
            <p>
              Paying from {testKeyFor(wallet) ? "the test wallet " : ""}
              <span className="mono">{wallet}</span>
            </p>
          ) : (
            <div className="actions">
              <button type="button" className="btn-white" onClick={connect} disabled={blocked || preparing}>
                Connect wallet
              </button>
              <button
                type="button"
                className={step.press === "wallet" ? "btn-orange" : "btn-white"}
                onClick={() => void useTestWallet()}
                disabled={blocked || preparing || plan.allOff}
              >
                {preparing ? "Getting test money..." : "Use a test wallet"}
              </button>
            </div>
          )}
          <div className="actions">
            {invoice.parts.map((_, i) => (
              <button
                key={i}
                type="button"
                className="btn-orange"
                onClick={() => void pay(i)}
                disabled={
                  !wallet || blocked || needsCompare || busy || plan.allOff || plan.partDone[i] || phase[i] === "paid"
                }
              >
                {buttonText(i)}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
