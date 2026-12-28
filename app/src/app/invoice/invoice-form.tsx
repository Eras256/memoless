"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { TESTNET_FACTORY, contractAddress, invoiceContract, termsOf, type Invoice } from "@memoless/address.ts";
import { makeAdvance } from "@memoless/advance.ts";
import { cleanText } from "@memoless/link.ts";
import Field from "@/components/field";
import InvoiceFile from "@/components/invoice-file";
import { Mailbox } from "@/components/mailbox";
import { CodeForThePhone } from "@/components/phone-code";
import SendLink from "@/components/send-link";
import { mailboxLabel } from "@/components/status";
import { sendAs } from "@/lib/early";
import { EXAMPLE_STUDIO } from "@/lib/example";
import type { FromFile } from "@/lib/invoice-file";
import { useLive } from "@/lib/live";
import { earlyLink, payLink, saveInvoice } from "@/lib/saved";
import { earlyText, shareText, shareTitle } from "@/lib/share";
import { NETWORK_PASSPHRASE, xlmToStroops } from "@/lib/stellar";
import { TOKENS, canReceive, tokenByContract, type Token } from "@/lib/tokens";
import { testAccount, testKeyFor } from "@/lib/test-wallet";
import { connectWallet, errorMessage, getKit } from "@/lib/wallet";
import { askWebsite, websiteHost, type WebsiteAnswer, type WebsiteCheck } from "@memoless/website.ts";
import { StrKey } from "@stellar/stellar-sdk";

function inDays(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** End of the chosen day in UTC, as unix seconds, so it shows as the same day in every time zone. */
function dueSeconds(date: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error("Pick a due date.");
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59) / 1000;
}

/** What the business is told about its own website, right after making the invoice. */
const SITE_NOTE: Record<WebsiteAnswer, (host: string) => string> = {
  listed: (host) => `${host} lists this account, so your customer will see that it's yours.`,
  not_listed: (host) =>
    `${host} lists other accounts. Add this one before you send the invoice, or your customer's page will say "Don't pay".`,
  no_list: (host) => `${host} doesn't list any account yet, so your customer will be asked to call you for the code above. The lines below fix it.`,
  unreadable: (host) => `We couldn't read a list of accounts on ${host}, so your customer will be asked to call you. The lines below fix it.`,
};

/** 16 random bytes in hex, so nobody can guess the invoice from its address. */
function newSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

function need(value: string, label: string, max: number): string {
  const v = cleanText(value);
  if (!v) throw new Error(`Fill in ${label}.`);
  if (v.length > max) throw new Error(`${label[0]!.toUpperCase()}${label.slice(1)} can be up to ${max} characters.`);
  return v;
}

interface Result {
  invoice: Invoice;
  address: string;
  link: string;
  qr: string;
  saved: boolean;
  token: Token;
  /** The account that gets paid, also when the invoice pays through its early-payment contract. */
  business: string;
  /** Only when someone can pay early: the link for them, and what was asked for, to not make it twice. */
  early?: { link: string; asked: string };
}

/** What the business typed to get paid early by one person. */
interface EarlyOffer {
  funder: string;
  price: bigint;
  funderGets: bigint;
}

/** The invoice without its secret: two with the same terms are the same invoice. */
const sameTerms = ({ secret: _, ...terms }: Invoice) => JSON.stringify(terms);

export default function InvoiceForm() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [number, setNumber] = useState("");
  const [concept, setConcept] = useState("");
  const [amount, setAmount] = useState("100");
  const [due, setDue] = useState(() => inDays(14));
  const [split, setSplit] = useState(false);
  const [tokenCode, setTokenCode] = useState<Token["code"]>("USDC");
  const [payee, setPayee] = useState("");
  const [website, setWebsite] = useState("");
  /** What the website on the invoice says about the account. Null while it is asked, or when there is none. */
  const [siteSays, setSiteSays] = useState<WebsiteCheck | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  /** Set when the account can't take this token yet. */
  const [warning, setWarning] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const [wantsEarly, setWantsEarly] = useState(false);
  const [funder, setFunder] = useState("");
  const [price, setPrice] = useState("");
  const [funderGets, setFunderGets] = useState("");
  const live = useLive();
  const ready = useRef<HTMLElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => {
    void getKit();
  }, []);

  // The invoice appears under the button: go to it, or it looks like nothing happened. The network
  // and the website are asked with the invoice already on screen, and only add notes to it.
  useEffect(() => {
    if (!result) return;
    ready.current?.focus({ preventScroll: true });
    ready.current?.scrollIntoView();
    const { invoice, token, business } = result;
    let current = true;
    void canReceive(business, token).then((can) => {
      if (!current) return;
      if (can === "no_trustline") {
        setWarning(
          `Your account doesn't accept ${token.code} yet. Payments will wait in the invoice; add ${token.code} to your wallet before you collect them.`,
        );
      } else if (can === "no_account") {
        setWarning("That account doesn't exist on testnet yet. Fund it with Friendbot before you collect.");
      }
    });
    if (invoice.website) {
      void askWebsite(invoice.website, business).then((answer) => {
        if (current) setSiteSays(answer);
      });
    }
    return () => {
      current = false;
    };
  }, [result]);

  async function connect() {
    setError(null);
    try {
      setPayee(await connectWallet());
    } catch (e) {
      setError(`${errorMessage(e, "The wallet didn't connect.")} Open your wallet app and try again, or paste the account.`);
    }
  }

  /** A testnet account made in this browser, to try the whole thing with nothing installed. */
  async function useTestAccount(role: "business" | "funder" = "business") {
    setError(null);
    setPreparing(true);
    try {
      const address = await testAccount(role);
      if (role === "funder") setFunder(address);
      else setPayee(address);
    } catch (e) {
      setError(errorMessage(e, "The test account wasn't made. Try again in a minute."));
    } finally {
      setPreparing(false);
    }
  }

  function fillExample() {
    setFrom("Example studio");
    setTo("Test customer");
    setNumber("0001");
    setConcept("Brand design, first round");
    setAmount("100");
    setTokenCode("XLM");
    setPayee(EXAMPLE_STUDIO.account);
    setWebsite(EXAMPLE_STUDIO.website);
    setError(null);
  }

  /** What the file says. The account and the website aren't in it. */
  function fillFromFile(file: FromFile) {
    setFrom(file.from);
    setTo(file.to);
    setNumber(file.number);
    setConcept(file.concept);
    setTokenCode("USDC");
    setAmount(file.currency === "USD" ? file.total : "");
    if (file.due) setDue(file.due);
    setError(null);
  }

  /** Checked here so the person reads the reason, and again by the contract. */
  function readEarly(account: string, amount: bigint): EarlyOffer {
    const who = funder.trim();
    if (!StrKey.isValidEd25519PublicKey(account)) throw new Error("To get paid early, where you get paid has to be an account that starts with G.");
    if (account === EXAMPLE_STUDIO.account) throw new Error("The example pays our own studio, and only its owner can sign. Clear the account and the website, and use a test account.");
    if (!StrKey.isValidEd25519PublicKey(who)) throw new Error("Paste the G… account of the person who pays you early.");
    if (who === account) throw new Error("The person who pays you early has to use another account, not yours.");
    const offer = { funder: who, price: BigInt(xlmToStroops(price)), funderGets: BigInt(xlmToStroops(funderGets)) };
    if (offer.price > offer.funderGets) throw new Error("What you get now can't be more than what they get later.");
    if (offer.funderGets > amount) throw new Error("What they get later can't be more than the invoice.");
    return offer;
  }

  /** Makes the invoice's contract, signed by the business, and returns its address. */
  async function makeContract(invoice: Invoice, offer: EarlyOffer): Promise<string> {
    const business = invoice.payee;
    const signer = testKeyFor(business) ? business : await connectWallet();
    if (signer !== business) throw new Error("That wallet has another account. Connect the one where you get paid.");
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const contract = contractAddress(business, salt, NETWORK_PASSPHRASE);
    const terms = termsOf({ ...invoice, payee: contract });
    await sendAs(business, makeAdvance({ business, ...offer, factory: TESTNET_FACTORY }, terms, salt));
    return contract;
  }

  async function make(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setWarning(null);
    setSiteSays(null);
    setMaking(true);
    try {
      const account = payee.trim();
      if (!StrKey.isValidEd25519PublicKey(account) && !StrKey.isValidContract(account)) {
        throw new Error("That isn't a Stellar account. Paste the G… address where you get paid, or connect your wallet.");
      }
      const host = website.trim() ? websiteHost(website) : undefined;
      if (host && !StrKey.isValidEd25519PublicKey(account)) {
        throw new Error("A website can only confirm an account that starts with G. Leave the website empty, or use a G… account.");
      }
      const token = TOKENS.find((t) => t.code === tokenCode) ?? TOKENS[0]!;
      const totalStroops = BigInt(xlmToStroops(amount));
      if (split && totalStroops < 2n) throw new Error("To split it in two, the amount has to be bigger.");
      const half = totalStroops / 2n;
      const invoice: Invoice = {
        number: need(number, "the invoice number", 40),
        from: need(from, "your name or business", 80),
        to: need(to, "the customer", 80),
        concept: need(concept, "what it's for", 400),
        token: token.contract,
        payee: account,
        due: dueSeconds(due),
        parts: split ? [half.toString(), (totalStroops - half).toString()] : [totalStroops.toString()],
        secret: newSecret(),
        ...(host ? { website: host } : {}),
      };
      // Pressed again with nothing changed: the same invoice, not a second one with another address.
      if (result && !result.early && sameTerms(result.invoice) === sameTerms(invoice)) invoice.secret = result.invoice.secret;
      let early: Result["early"];
      if (wantsEarly) {
        const offer = readEarly(account, totalStroops);
        const asked = [sameTerms(invoice), offer.funder, offer.price, offer.funderGets].join("|");
        if (result?.early?.asked === asked) {
          setResult({ ...result });
          return;
        }
        invoice.payee = await makeContract(invoice, offer);
        early = { asked, link: "" };
      }
      const address = invoiceContract(invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
      if (early) early.link = earlyLink(invoice, address);
      const link = payLink(invoice, address);
      const qr = await QRCode.toDataURL(link, { margin: 1, width: 320, errorCorrectionLevel: "L" });
      const saved = saveInvoice({ invoice, address, link, savedAt: new Date().toISOString() });
      setResult({ invoice, address, link, qr, saved, token, business: account, early });
    } catch (e) {
      setError(errorMessage(e, "The invoice wasn't made. Check the fields and try again."));
    } finally {
      setMaking(false);
    }
  }

  return (
    <>
      <form onSubmit={make} className="form-grid tool-step">
        <div className="try-box">
          <p>
            <strong>Just trying it?</strong> Fill in an example. It pays our example studio, whose website lists its
            account. Then pay it and collect it yourself, with no wallet and nothing to install.
          </p>
          <button type="button" className="btn-white" onClick={fillExample} disabled={preparing || !live}>
            Fill in an example
          </button>
        </div>
        <InvoiceFile disabled={preparing || !live} onRead={fillFromFile} />
        <Field id="from" label="Your name or business" hint="How your customer knows you. It's printed on the invoice.">
          <input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={80} autoComplete="organization" required />
        </Field>
        <Field id="to" label="Customer" hint="Who pays this invoice.">
          <input value={to} onChange={(e) => setTo(e.target.value)} maxLength={80} required />
        </Field>
        <Field id="number" label="Invoice number" hint="Your own number for it, like 0042.">
          <input value={number} onChange={(e) => setNumber(e.target.value)} maxLength={40} placeholder="0042" required />
        </Field>
        <Field id="concept" label="What it's for" hint="A short line your customer will recognise.">
          <input
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            maxLength={400}
            placeholder="Brand design, first round"
            required
          />
        </Field>
        <fieldset className="choice">
          <legend>Currency</legend>
          {TOKENS.map((t) => (
            <label key={t.code} className="choice-row">
              <input type="radio" name="token" checked={tokenCode === t.code} onChange={() => setTokenCode(t.code)} />
              {t.code === "USDC" ? "USDC (testnet digital dollars)" : "XLM (testnet lumens)"}
            </label>
          ))}
        </fieldset>
        <Field id="amount" label={`Amount (${tokenCode})`} hint={`The total, in practice ${tokenCode}. Up to 7 decimals.`}>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
        </Field>
        <Field id="due" label="Due date" hint="The last day to pay. Later payments still arrive.">
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} required />
        </Field>

        <fieldset className="choice">
          <legend>How they pay</legend>
          <label className="choice-row">
            <input type="radio" name="split" checked={!split} onChange={() => setSplit(false)} />
            In one payment
          </label>
          <label className="choice-row">
            <input type="radio" name="split" checked={split} onChange={() => setSplit(true)} />
            In two: half now, half on delivery
          </label>
        </fieldset>

        <Field
          id="payee"
          label="Where you get paid (G…)"
          hint="Your Stellar account on testnet. The money can only ever go here. Connect your wallet to fill it in, or paste it."
        >
          <input
            className="mono"
            value={payee}
            onChange={(e) => setPayee(e.target.value)}
            placeholder="G…"
            spellCheck={false}
            autoComplete="off"
            required
          />
        </Field>
        {!payee && (
          <div className="actions">
            <button type="button" className="btn-white" onClick={connect} disabled={!live}>
              Fill it from my wallet
            </button>
            <button type="button" className="btn-white" onClick={() => void useTestAccount()} disabled={preparing || !live}>
              {preparing ? "Making a test account..." : "Use a test account"}
            </button>
          </div>
        )}

        <Field
          id="website"
          label="Your website (optional)"
          hint="New customers can't tell your account from a thief's. If your website lists your account, their page asks it and tells them. No website? Leave it empty, and their page asks them to call you."
        >
          <input
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="acme.com"
            inputMode="url"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            maxLength={253}
          />
        </Field>

        <details className="details early-box" onToggle={(e) => setWantsEarly(e.currentTarget.open)}>
          <summary>Get paid early by someone you know</summary>
          <p>
            One person pays you part of this invoice now. When your customer pays, that person gets paid first and you
            get the rest. If your customer never pays, that person loses their money, so only ask someone who knows that.
          </p>
          {wantsEarly && (
            <div className="form-grid">
              <Field id="funder" label="Their account (G…)" hint="Ask them for it. Only this account can pay you early. Nobody else is shown this invoice.">
                <input className="mono" value={funder} onChange={(e) => setFunder(e.target.value)} placeholder="G…" spellCheck={false} autoComplete="off" required />
              </Field>
              {!funder && (
                <button type="button" className="btn-white" onClick={() => void useTestAccount("funder")} disabled={preparing || !live}>
                  {preparing ? "Making a test account..." : "Use a test account for them"}
                </button>
              )}
              <Field id="price" label={`You get now (${tokenCode})`} hint="Goes straight from their account to yours. Agree on it with them: Memoless doesn't suggest an amount and charges nothing.">
                <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" required />
              </Field>
              <Field id="funder-gets" label={`They get first when your customer pays (${tokenCode})`} hint="Up to the whole invoice. The rest is yours.">
                <input value={funderGets} onChange={(e) => setFunderGets(e.target.value)} inputMode="decimal" required />
              </Field>
              <p className="hint">Close this box to make an ordinary invoice.</p>
            </div>
          )}
        </details>

        <button type="submit" className="btn-orange" disabled={making || !live}>
          {making ? "Making the invoice..." : "Make the invoice"}
        </button>
        <p className="hint">
          {wantsEarly
            ? "This makes a contract on the test network, so your wallet signs once and pays a small fee. You can't add this later: it needs a new invoice."
            : "This signs nothing and costs nothing. Nothing is sent to the network."}
        </p>
      </form>

      <div aria-live="polite">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>

      {result && (
        <section className="result-box" aria-labelledby="result-title" ref={ready} tabIndex={-1}>
          <div className="result-head">
            <Mailbox label={mailboxLabel(result.invoice.number)} state="empty" size={88} />
            <div>
              <h2 id="result-title">Invoice {result.invoice.number} is ready.</h2>
              <p>
                Send it to {result.invoice.to}. Before paying, their page checks that nothing on the invoice was changed.
              </p>
            </div>
          </div>
          <SendLink
            title={shareTitle(result.invoice)}
            text={shareText(result.invoice, tokenByContract(result.invoice.token)?.code ?? "")}
            link={result.link}
          />
          <img
            className="qr"
            src={result.qr}
            alt={`QR code that opens the payment page for invoice ${result.invoice.number}`}
            width={320}
            height={320}
          />
          <div className="actions">
            <a className="btn btn-white" href={result.link}>
              Open the payment page
            </a>
          </div>
          {result.early && (
            <div className="send-again">
              <h3>Send this one to the person who pays you early</h3>
              <p className="hint">Only to them. It isn&apos;t listed anywhere, and only their account can use it.</p>
              <SendLink title={`Pay invoice ${result.invoice.number} early`} text={earlyText(result.invoice)} link={result.early.link} />
              <div className="actions">
                <a className="btn btn-white" href={result.early.link} target="_blank" rel="noreferrer">
                  Open their page
                </a>
              </div>
            </div>
          )}
          {warning && (
            <p className="warn-line" role="note">
              {warning}
            </p>
          )}
          <CodeForThePhone address={result.address} />
          <p className="saved-line">
            {result.saved
              ? "Saved on this device only. Keep the link."
              : "This browser wouldn't save it. Keep the link: it's the only copy."}
          </p>
          <div aria-live="polite">
            {result.invoice.website && (
              <p className={siteSays && siteSays.answer !== "listed" ? "warn-line" : "saved-line"} role="note">
                {siteSays ? SITE_NOTE[siteSays.answer](siteSays.host) : `Asking ${result.invoice.website} about this account...`}
              </p>
            )}
          </div>
          {result.business.startsWith("G") && siteSays?.answer !== "listed" && (
            <details className="details" open={Boolean(siteSays)}>
              <summary>Optional: list your account on your website</summary>
              <p>
                You can get paid without this, and it may need help from whoever runs your site. Put this line in a file called <span className="mono">stellar.toml</span>, inside a folder called{" "}
                <span className="mono">.well-known</span> on your site. If you already have that file, add your account to
                its list.
              </p>
              <pre className="mono toml-line">{`ACCOUNTS = ["${result.business}"]`}</pre>
              <p>
                A customer who never paid you then sees that this account is yours. Write your website on the invoice, and
                their page asks it alone. Other pages must be allowed to read the file: your host has to send the header{" "}
                <span className="mono">Access-Control-Allow-Origin: *</span>.
              </p>
            </details>
          )}
          <details className="details">
            <summary>Details</summary>
            <p>
              Invoice address: <span className="mono">{result.address}</span>
            </p>
            <p>
              It is worked out from the account, the amount, the date, the website and the text above. Change any of them and the
              address is another one. A matching address shows the invoice wasn&apos;t edited. Your website, or a call,
              shows that the account is yours.
            </p>
            <p>
              Link: <span className="mono">{result.link}</span>
            </p>
          </details>
        </section>
      )}
    </>
  );
}
