"use client";

// One invoice in front of the customer's own account. The page checks it like /pay does. Then the owner
// approves the business, once, and the account pays. If the page says no and the person signs anyway,
// the account says no too, on the network.
import { useEffect, useRef, useState } from "react";
import { TESTNET_FACTORY, total } from "@memoless/address.ts";
import { answerOf, websiteToAsk } from "@memoless/answer.ts";
import { checkInvoice } from "@memoless/check.ts";
import { approveBusiness, type Refusal } from "@memoless/guard.ts";
import type { InvoiceLink } from "@memoless/link.ts";
import { askWebsite, type WebsiteCheck } from "@memoless/website.ts";
import AccountAge from "@/components/account-age";
import Memo, { MOOD } from "@/components/memo";
import PhoneCodeForm from "@/components/phone-code";
import { TaskNote, useTask } from "@/components/task";
import { VerdictIcon, verdictText, type Phoned } from "@/components/verdict";
import WebsiteCheckForm, { WebsiteAnswerCard } from "@/components/website-check";
import { REFUSED_BECAUSE, isApproved, payFrom, putIn, receivedBy, refusalOf, sendAsOwner, signAnyway } from "@/lib/own-account";
import { dueDay, nextPart, units } from "@/lib/pay-state";
import { nameApproved, payLink, receiptLink } from "@/lib/saved";
import { NETWORK_PASSPHRASE, explorerTxUrl } from "@/lib/stellar";
import { testKeyFor } from "@/lib/test-wallet";
import { tokenByContract } from "@/lib/tokens";
import type { Mine } from "./account-view";

/** What the network says of this invoice: whether the account's owner approved its business, and what it received. */
type Read = { approved: boolean; received: bigint } | "loading" | "failed";

export default function InvoiceBox({ link, account, wallet, pays, refresh }: Mine & { link: InvoiceLink }) {
  const { invoice } = link;
  const token = tokenByContract(invoice.token);
  const owner = wallet === account.owner;
  const [read, setRead] = useState<Read>("loading");
  const [namedSays, setNamedSays] = useState<WebsiteCheck | null>(null);
  const [typedSays, setTypedSays] = useState<WebsiteCheck | null>(null);
  const [phoned, setPhoned] = useState<Phoned>(null);
  const [compared, setCompared] = useState(false);
  const [refused, setRefused] = useState<{ reason: Refusal; hash?: string } | null>(null);
  const top = useRef<HTMLElement>(null);
  const task = useTask();

  const approved = typeof read === "object" && read.approved;
  // The businesses approved are the ones this account knows, the way /pay knows the accounts paid before.
  const known = approved ? [...account.approved, { name: invoice.from, payee: invoice.payee }] : account.approved;
  const check = checkInvoice(invoice, link.address, known, TESTNET_FACTORY, NETWORK_PASSPHRASE);
  const named = typeof read === "object" ? websiteToAsk(invoice, check) : undefined;
  const website = typedSays ?? namedSays;
  const asking = Boolean(named) && !website;
  const stop = answerOf(check, website) === "stop" || phoned === "other";
  const verdict = verdictText(check, { named, website, asking, phoned });
  // Approved under one name and billing under another: the money still goes to the business that was approved.
  const otherName = account.approved.find((b) => b.payee === invoice.payee && b.name !== invoice.from)?.name;
  const title =
    check.verdict === "ok"
      ? `${owner ? "You" : "The owner"} approved this business.`
      : check.verdict === "other_account"
        ? `Stop. ${owner ? "You" : "The owner"} approved this business at another account.`
        : verdict.title;

  async function load() {
    try {
      const [yes, received] = await Promise.all([isApproved(account.address, invoice.payee), receivedBy(invoice)]);
      setRead({ approved: yes, received });
    } catch {
      setRead("failed");
    }
  }

  useEffect(() => {
    top.current?.scrollIntoView();
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!named) return;
    let current = true;
    void askWebsite(named, invoice.payee).then((answer) => {
      if (current) setNamedSays(answer);
    });
    return () => {
      current = false;
    };
  }, [named, invoice.payee]);

  if (!token || !invoice.payee.startsWith("G")) {
    return (
      <section className="verdict verdict-new" ref={top}>
        <p>
          This page pays invoices in XLM or USDC that go to the business&apos;s own account, and this one doesn&apos;t.{" "}
          <a href={payLink(invoice, link.address)}>Open it on the Pay page</a>
        </p>
      </section>
    );
  }

  const money = (v: bigint) => `${units(v)} ${token.code}`;
  const part = typeof read === "object" ? nextPart(invoice.parts, read.received) : null;
  const owed = typeof part === "number" ? BigInt(invoice.parts[part - 1]!) : 0n;
  const missing = owed - account.money[token.code];
  const busy = Boolean(task.doing);
  const sure = !asking && (compared || phoned === "match");
  /** What the page says while the wallet signs. The test one asks nobody. */
  const signing = (yours: string) => (testKeyFor(wallet) ? "Signing with the test wallet. The network takes a few seconds." : yours);

  const approve = () =>
    task.run(signing("Approve it in your wallet."), async () => {
      const hash = await sendAsOwner(wallet, approveBusiness(account.address, invoice.payee));
      nameApproved(account.address, invoice.payee, invoice.from);
      await Promise.all([load(), refresh()]);
      return { text: `You approved ${invoice.from}. You won't have to do it again for their next invoices.`, hash };
    });

  const pay = () =>
    task.run(signing("Approve it in your wallet."), async () => {
      setRefused(null);
      // Someone may have paid since the page looked.
      if (nextPart(invoice.parts, await receivedBy(invoice)) !== part) {
        await load();
        throw new Error("This invoice got a payment while this page was open. Look again before you pay.");
      }
      try {
        const hash = await payFrom(account.address, wallet, invoice, part as number);
        await Promise.all([load(), refresh()]);
        return { text: `Paid: ${money(owed)} to ${invoice.from}.`, hash };
      } catch (e) {
        const reason = refusalOf(e);
        if (!reason) throw e;
        setRefused({ reason });
      }
    });

  const anyway = () =>
    task.run(signing("Approve it in your wallet, as someone fooled would."), async () => {
      setRefused(await signAnyway(account.address, wallet, invoice));
      await refresh();
    });

  const topUp = () =>
    task.run(`Putting ${money(missing)} in.`, async () => {
      const hash = await putIn(account.address, wallet, token, missing);
      await refresh();
      return { text: `Your account has ${money(missing)} more.`, hash };
    });

  return (
    <section className="invoice-box" ref={top} aria-labelledby="box-title">
      <div className="asks">
        <p className="hint">This invoice says</p>
        <h2 className="asks-line" id="box-title">
          {invoice.from} asks {invoice.to} for {money(total(invoice))}
        </h2>
        <p>
          Invoice {invoice.number}, due {dueDay(invoice.due)}
        </p>
      </div>

      {check.verdict !== "changed" && typeof read === "string" ? (
        <div className={`net-note ${read === "loading" ? "net-info" : "net-warn"}`} role="status">
          <p>
            {read === "loading"
              ? "Asking the network whether this account knows this business."
              : "We couldn't read this from the network, so there is nothing to sign yet."}
          </p>
          {read === "failed" && (
            <button
              type="button"
              className="btn-white"
              onClick={() => {
                setRead("loading");
                void load();
              }}
            >
              Check again
            </button>
          )}
        </div>
      ) : (
        <section className={`verdict ${verdict.tone}`} aria-labelledby="verdict-title">
          <div className="verdict-head">
            <p className="verdict-title" id="verdict-title">
              <VerdictIcon icon={verdict.icon} /> {title}
            </p>
            <Memo mood={stop ? "stops" : phoned === "match" ? MOOD.ok : MOOD[check.verdict]} />
          </div>
          <div aria-live="polite" className="live">{named && !typedSays && namedSays && <WebsiteAnswerCard result={namedSays} named />}</div>
          {otherName && (
            <p>
              They approved this same account as <strong>{otherName}</strong>. The money goes to that business.
            </p>
          )}
          {check.verdict === "other_account" && (
            <div className="accounts">
              <div>
                <p className="hint">Approved for {check.beforeName}</p>
                <span className="mono">{check.before}</span>
              </div>
              <div>
                <p className="hint">This invoice asks you to pay</p>
                <span className="mono">{invoice.payee}</span>
              </div>
            </div>
          )}
          {check.verdict === "changed" && <p>Its details no longer give the address written in the link. Ask the business for the invoice again.</p>}
          {check.verdict === "new_account" && !asking && website?.answer !== "not_listed" && (
            <>
              <AccountAge account={invoice.payee} />
              <PhoneCodeForm
                address={check.expected}
                from={invoice.from}
                number={invoice.number}
                onAnswer={setPhoned}
                folded={website?.answer === "listed"}
                then={owner ? "You can approve them below." : "Tell the owner of this account."}
              />
              <WebsiteCheckForm
                account={invoice.payee}
                label={named ? "Know them by another website? Ask it" : "Or ask their website"}
                onAnswer={(answer) => {
                  setTypedSays(answer);
                  // A new answer needs a new yes from the person.
                  setCompared(false);
                }}
              />
            </>
          )}
        </section>
      )}

      {typeof read === "object" && check.verdict === "new_account" && !stop && (
        <section className="tool-step" aria-labelledby="approve-title">
          <h3 className="tool-step-title" id="approve-title">
            {owner ? `Approve ${invoice.from}, once` : "Only the owner can approve a business"}
          </h3>
          {owner ? (
            <>
              <p>From then on this account can pay their invoices, the ones they haven&apos;t made yet too.</p>
              {website?.answer === "listed" && phoned !== "match" && (
                <label className="choice-row">
                  <input type="checkbox" checked={compared} onChange={(e) => setCompared(e.target.checked)} />I knew {website.host}{" "}
                  before this invoice, and it&apos;s theirs
                </label>
              )}
              {!asking && website?.answer !== "listed" && phoned !== "match" && (
                <p>
                  <strong>First type the code they read you on a call,</strong> above.
                </p>
              )}
              <button type="button" className="btn-orange" onClick={() => void approve()} disabled={busy || !sure}>
                Approve {invoice.from}
              </button>
            </>
          ) : (
            <p>Send them this invoice. Once they approve {invoice.from}, you can pay it here.</p>
          )}
        </section>
      )}

      {typeof read === "object" && check.verdict === "ok" && (
        <section className="tool-step" aria-labelledby="pay-now-title">
          <h3 className="tool-step-title" id="pay-now-title">
            {part === "paid" ? "This invoice is paid." : "Pay it from this account"}
          </h3>
          {part === "paid" && (
            <p>
              {money(read.received)} received of {money(total(invoice))}.{" "}
              <a href={receiptLink(invoice, link.address)} target="_blank" rel="noreferrer">
                See the receipt
              </a>
            </p>
          )}
          {part === "unclear" && (
            <p>
              It received {money(read.received)} of {money(total(invoice))}, and this page can&apos;t tell which payment that was. Ask
              the business before you pay the rest.
            </p>
          )}
          {typeof part === "number" && (
            <>
              {invoice.parts.length > 1 && (
                <p>
                  Payment {part} of {invoice.parts.length}. It received {money(read.received)} so far.
                </p>
              )}
              {!pays ? (
                <p>Another browser pays from this account. Send them this invoice, or change who pays, below.</p>
              ) : missing > 0n ? (
                <>
                  <p>This account has {money(account.money[token.code])}, and this payment is {money(owed)}.</p>
                  <button type="button" className="btn-white" onClick={() => void topUp()} disabled={busy}>
                    Put in {money(missing)} from your wallet
                  </button>
                </>
              ) : (
                <button type="button" className="btn-orange" onClick={() => void pay()} disabled={busy}>
                  Pay {money(owed)}
                </button>
              )}
            </>
          )}
        </section>
      )}

      {typeof read === "object" && !approved && stop && pays && !refused && (
        <section className="tool-step" aria-labelledby="anyway-title">
          <h3 className="tool-step-title" id="anyway-title">
            And if you believe it?
          </h3>
          <p>
            A page can only warn you. Try being the person who doesn&apos;t listen: sign the payment, and we send it to the
            network without stopping it here.
          </p>
          <button type="button" className="btn-orange" onClick={() => void anyway()} disabled={busy}>
            Sign it anyway
          </button>
        </section>
      )}

      <TaskNote task={task} />

      {refused && (
        <section className="verdict verdict-ok" aria-labelledby="refused-title" role="status">
          <div className="verdict-head">
            <p className="verdict-title" id="refused-title">
              <VerdictIcon icon="ok" /> Your account said no. The money didn&apos;t move.
            </p>
            <Memo mood="stops" />
          </div>
          <p>{REFUSED_BECAUSE[refused.reason]}</p>
          <p>
            It still has {money(account.money[token.code])}.{" "}
            {refused.hash && (
              <a href={explorerTxUrl(refused.hash)} target="_blank" rel="noreferrer">
                See the payment fail on the network
              </a>
            )}
          </p>
        </section>
      )}
    </section>
  );
}
