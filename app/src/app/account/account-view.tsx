"use client";

// /account/: the customer's own account, the one that refuses forged invoices. The wallet that opens it
// owns it, and this browser pays from it. With #a=C… it opens one of someone else's, to pay from it.
import { useEffect, useState } from "react";
import { StrKey } from "@stellar/stellar-sdk";
import { TESTNET_FACTORY, invoiceContract } from "@memoless/address.ts";
import { changeKey, removeBusiness, withdraw } from "@memoless/guard.ts";
import { decodeLink, encodeLink, type InvoiceLink } from "@memoless/link.ts";
import { friendbot } from "@memoless/testnet.ts";
import SendLink from "@/components/send-link";
import { TaskNote, useTask } from "@/components/task";
import {
  accountFor, examplePair, openAccount, paysHere, putIn, readOwnAccount, readyToSign, sendAsOwner, type OwnAccount,
} from "@/lib/own-account";
import { accountFromHash, makePayKey, payKeyOf } from "@/lib/pay-key";
import { codeFrom, units } from "@/lib/pay-state";
import { accountLink, nameApproved } from "@/lib/saved";
import { NETWORK_PASSPHRASE, explorerAccountUrl, xlmToStroops } from "@/lib/stellar";
import { madeBefore, testAccount, testKeyFor } from "@/lib/test-wallet";
import { TOKENS } from "@/lib/tokens";
import { connectWallet, errorMessage, getKit } from "@/lib/wallet";
import InvoiceBox from "./invoice-box";

/** What every part of the page needs once there is an account and a wallet. */
export interface Mine {
  account: OwnAccount;
  wallet: string;
  /** This browser has the key that pays from it. */
  pays: boolean;
  /** Reads the account again, after something changed in it. */
  refresh: () => Promise<void>;
}

export default function AccountView() {
  /** The account in the link, when someone sent theirs, and the key of whoever asks its owner to let them pay. */
  const [sent, setSent] = useState<ReturnType<typeof accountFromHash>>(null);
  const [wallet, setWallet] = useState<string | null>(null);
  const [account, setAccount] = useState<OwnAccount | null>(null);
  const task = useTask();

  useEffect(() => {
    void getKit();
    const link = accountFromHash(window.location.hash);
    setSent(link);
    // This browser's test wallet may have one open from before.
    const before = madeBefore("customer");
    if (!link && before) {
      void readOwnAccount(accountFor(before)).then(
        (found) => {
          if (!found) return;
          setWallet(before);
          setAccount(found);
        },
        () => undefined, // The button below does the same, and says what went wrong.
      );
    }
    // Another account's link, opened in this same tab: start again.
    const onHash = () => {
      if (accountFromHash(window.location.hash)) window.location.reload();
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const enterSent = (link: NonNullable<typeof sent>, test: boolean) =>
    task.run("Reading the account from the network.", async (say) => {
      const found = await readOwnAccount(link.address);
      if (!found) throw new Error("There is no account at that link. The test network gets wiped now and then: ask for a new link.");
      if (test) say("Making a test wallet and getting it practice money.");
      // A link with a key in it is for the owner, and the owner may be this browser's test wallet.
      const signer = !test ? await connectWallet() : link.key && testKeyFor(found.owner) ? found.owner : await testAccount("payer");
      await readyToSign(signer);
      if (signer !== found.owner) makePayKey(link.address, signer);
      setWallet(signer);
      setAccount(found);
    });

  const useTestWallet = () =>
    task.run("Making a test wallet and getting it practice money.", async (say) => {
      const signer = await testAccount("customer");
      let found = await readOwnAccount(accountFor(signer));
      if (!found) {
        say("Opening your account. The network takes a few seconds.");
        await openAccount(signer);
        found = await readOwnAccount(accountFor(signer));
      }
      setWallet(signer);
      setAccount(found);
    });

  const useMyWallet = () =>
    task.run("Pick your wallet, set to Testnet.", async (say) => {
      const signer = await connectWallet();
      say("Looking for your account.");
      // The wallet pays the fees. One never used on testnet gets its practice money now, to have it by the time it signs.
      await readyToSign(signer);
      setAccount(await readOwnAccount(accountFor(signer)));
      setWallet(signer);
    });

  const openMine = (owner: string) =>
    task.run("Approve it in your wallet.", async () => {
      const hash = await openAccount(owner);
      setAccount(await readOwnAccount(accountFor(owner)));
      return { text: "Your account is open.", hash };
    });

  if (!wallet || !account) {
    return (
      <section className="tool-step" aria-labelledby="open-title">
        <h2 className="tool-step-title" id="open-title">
          {sent ? "Open the account you were sent" : "Open your account"}
        </h2>
        {sent ? (
          <p>
            {sent.key ? "Someone asks you to let them pay from it. Use the wallet that owns it: " : "To pay from it, use a wallet of yours: "}
            <span className="mono">{sent.address}</span>
          </p>
        ) : (
          <p>
            The wallet that opens it owns it. Only that wallet can approve a business or take the money out. Use the same
            wallet in any browser and your account is there.
          </p>
        )}
        {wallet && !sent ? (
          <>
            <p>
              Your wallet: <span className="mono">{wallet}</span>
            </p>
            <button type="button" className="btn-orange" onClick={() => void openMine(wallet)} disabled={Boolean(task.doing)}>
              Open the account
            </button>
          </>
        ) : (
          <div className="actions">
            <button type="button" className="btn-orange" onClick={() => void (sent ? enterSent(sent, true) : useTestWallet())} disabled={Boolean(task.doing)}>
              Use a test wallet
            </button>
            <button type="button" className="btn-white" onClick={() => void (sent ? enterSent(sent, false) : useMyWallet())} disabled={Boolean(task.doing)}>
              Connect wallet
            </button>
          </div>
        )}
        <TaskNote task={task} />
        <p className="hint">
          {sent
            ? "Only its owner can approve a business, take money out or change who pays."
            : "The test wallet is made in this browser: nothing to install. The account starts with 10,000 test XLM."}
        </p>
      </section>
    );
  }

  const refresh = async () => {
    const now = await readOwnAccount(account.address);
    if (now) setAccount(now);
  };
  const owner = wallet === account.owner;
  const pays = paysHere(account, wallet);
  const mine: Mine = { account, wallet, pays, refresh };

  return (
    <>
      <section className="result-box" aria-labelledby="mine-title">
        <h2 id="mine-title">{owner ? "Your account" : "The account you were sent"}</h2>
        <dl className="detail-list">
          <div>
            <dt>It holds</dt>
            <dd>{units(account.money.XLM)} XLM</dd>
          </div>
          {account.money.USDC > 0n && (
            <div>
              <dt>And</dt>
              <dd>{units(account.money.USDC)} USDC</dd>
            </div>
          )}
          <div>
            <dt>Who approves businesses</dt>
            <dd>{owner ? "You" : "Its owner"}</dd>
          </div>
          <div>
            <dt>Who pays</dt>
            <dd>{pays ? "This browser" : "Another browser"}</dd>
          </div>
        </dl>
        <p className="mono">{account.address}</p>
        <TaskNote task={task} />
        <p>
          <a href={explorerAccountUrl(account.address)} target="_blank" rel="noreferrer">
            See it on the network
          </a>
        </p>
      </section>

      {owner && sent?.key && <LetThemPay {...mine} theirs={sent.key} />}
      {!owner && !pays && <AskToPay {...mine} />}
      {(owner || pays) && <PayAnInvoice {...mine} />}
      {owner && <Approved {...mine} />}
      {owner && <WhoPays {...mine} />}
      {(owner || pays) && <Money {...mine} />}
    </>
  );
}

function PayAnInvoice(mine: Mine) {
  const [text, setText] = useState("");
  const [link, setLink] = useState<InvoiceLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** How many real examples were opened: each one is the studio's next invoice. */
  const [real, setReal] = useState(0);

  function open(code: string) {
    setLink(null);
    setError(null);
    try {
      setLink(decodeLink(code));
    } catch (e) {
      setError(errorMessage(e, "This link is cut or damaged. Ask for it again."));
    }
  }

  function example(which: "real" | "forged") {
    const invoice = examplePair(which === "real" ? real : Math.max(real - 1, 0))[which];
    if (which === "real") setReal(real + 1);
    const code = encodeLink({ invoice, address: invoiceContract(invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE) });
    setText(`${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/pay/#i=${code}`);
    open(code);
  }

  return (
    <>
      <section className="tool-step" aria-labelledby="pay-title">
        <h2 className="tool-step-title" id="pay-title">
          Pay an invoice
        </h2>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            open(codeFrom(text));
          }}
        >
          <div className="field">
            <label htmlFor="link">Paste the invoice link</label>
            <input
              id="link"
              className="mono"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                // Another link needs another answer.
                setLink(null);
                setError(null);
              }}
              placeholder="https://…/pay/#i=…"
              spellCheck={false}
              autoComplete="off"
              required
            />
          </div>
          <button type="submit">Check it</button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
        <p>
          <strong>No invoice at hand?</strong> Try with our example studio&apos;s. The forged one is the same invoice with a
          thief&apos;s account on it.
        </p>
        <div className="actions">
          <button type="button" className="btn-orange" onClick={() => example("real")}>
            {real === 0 ? "Try a real invoice" : "Try the studio's next one"}
          </button>
          <button type="button" className="btn-white" onClick={() => example("forged")}>
            Try a forged one
          </button>
        </div>
      </section>
      {link && <InvoiceBox key={link.address} link={link} {...mine} />}
    </>
  );
}

function Approved({ account, wallet, refresh }: Mine) {
  const task = useTask();
  const remove = (payee: string, name: string) =>
    task.run(`Removing ${name}.`, async () => {
      const hash = await sendAsOwner(wallet, removeBusiness(account.address, payee));
      nameApproved(account.address, payee, null);
      await refresh();
      return { text: `Removed. Your account doesn't pay ${name} any more.`, hash };
    });

  return (
    <section className="tool-step" aria-labelledby="approved-title">
      <h2 className="tool-step-title" id="approved-title">
        Businesses you approved
      </h2>
      {account.approved.length === 0 ? (
        <p>None yet. Open an invoice above, check who sent it and approve them, once.</p>
      ) : (
        <ul className="batch-list approved">
          {account.approved.map((b) => (
            <li key={b.payee}>
              <strong>{b.name}</strong>
              <span className="mono">{b.payee}</span>
              <button type="button" className="btn-white" onClick={() => void remove(b.payee, b.name)} disabled={Boolean(task.doing)}>
                Remove {b.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <TaskNote task={task} />
      <p className="hint">The network keeps their Stellar accounts. The names are kept in this browser only.</p>
    </section>
  );
}

/** For someone who was sent the account: its owner has to let this browser's key pay. */
function AskToPay({ account, wallet, refresh }: Mine) {
  const task = useTask();
  const key = payKeyOf(account.address, wallet)?.publicKey();

  return (
    <section className="tool-step" aria-labelledby="ask-title">
      <h2 className="tool-step-title" id="ask-title">
        Ask its owner to let you pay
      </h2>
      <p>
        This browser made a key for you. Once the owner says yes, it pays invoices of the businesses they approved, and
        nothing else: <span className="mono">{key}</span>
      </p>
      <SendLink
        title="Let me pay invoices from our account"
        text="Open this link with the wallet that owns our account to let me pay invoices from it. I can only pay businesses you approved. Practice money (Stellar testnet)."
        link={accountLink(account.address, key)}
      />
      <button type="button" className="btn-white" onClick={() => void task.run("Asking the network.", refresh)} disabled={Boolean(task.doing)}>
        They said yes: check again
      </button>
      <TaskNote task={task} />
    </section>
  );
}

/** For the owner, who opened the link of someone who asks to pay. */
function LetThemPay({ account, wallet, refresh, theirs }: Mine & { theirs: string }) {
  const task = useTask();
  return (
    <section className="tool-step" aria-labelledby="let-title">
      <h2 className="tool-step-title" id="let-title">
        {theirs === account.key ? "They can pay now" : "Let this person pay?"}
      </h2>
      <p>
        {theirs === account.key
          ? "Tell them to check again on their page. "
          : "You opened their link. Before you say yes, check with them that this key is theirs: "}
        <span className="mono">{theirs}</span>
      </p>
      {theirs !== account.key && (
        <button type="button" className="btn-orange" onClick={() => void task.run("Approve it in your wallet.", () => letPay(account.address, wallet, theirs, refresh))} disabled={Boolean(task.doing)}>
          Let them pay
        </button>
      )}
      <TaskNote task={task} />
      <p className="hint">They only pay invoices of businesses you approved. They can&apos;t approve anyone, take money out or change this.</p>
    </section>
  );
}

/** From now on this key pays, and the one before can't any more. */
async function letPay(account: string, owner: string, key: string, refresh: Mine["refresh"]) {
  if (!StrKey.isValidEd25519PublicKey(key)) throw new Error("That isn't a whole key. It starts with G and has 56 characters.");
  const hash = await sendAsOwner(owner, changeKey(account, key));
  await refresh();
  return { text: "Changed. The key that paid before can't any more.", hash };
}

function WhoPays({ account, wallet, pays, refresh }: Mine) {
  const [theirs, setTheirs] = useState("");
  const task = useTask();
  const busy = Boolean(task.doing);
  const tester = madeBefore("payer");
  const give = (text: string, key: () => string | Promise<string>) =>
    void task.run(text, async () => letPay(account.address, wallet, (await key()).trim(), refresh));

  return (
    <section className="tool-step" aria-labelledby="who-title">
      <h2 className="tool-step-title" id="who-title">
        Who pays
      </h2>
      {pays ? (
        <p>
          This browser, with a key that stays in it. Whoever steals that key can only pay invoices of businesses you
          approved. In a company it can be another person: you approve, and they only pay.
        </p>
      ) : (
        <>
          <p>
            Another browser, with this key: <span className="mono">{account.key}</span>. It can only pay invoices of
            businesses you approved.
          </p>
          <div className="actions">
            <button type="button" className="btn-white" onClick={() => give("Changing who pays.", () => makePayKey(account.address, wallet).publicKey())} disabled={busy}>
              Pay from this browser
            </button>
            {tester && payKeyOf(account.address, tester)?.publicKey() === account.key && (
              <a className="btn btn-white" href={accountLink(account.address)} target="_blank" rel="noreferrer">
                Open the account as them
              </a>
            )}
          </div>
        </>
      )}
      <details className="details">
        <summary>Let someone else pay</summary>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            give("Changing who pays.", () => theirs);
          }}
        >
          <p>Send them this account&apos;s link. Their browser makes a key, and they send it to you.</p>
          <SendLink
            title="Pay invoices from our account"
            text="Open this link to pay invoices from our account. Your browser makes a key: send it to me. Practice money (Stellar testnet)."
            link={accountLink(account.address)}
          />
          <div className="field">
            <label htmlFor="theirs">The key they sent you</label>
            <input
              id="theirs"
              className="mono"
              value={theirs}
              onChange={(e) => setTheirs(e.target.value)}
              placeholder="G…"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              required
            />
          </div>
          <div className="actions">
            <button type="submit" disabled={busy}>
              Let them pay
            </button>
            <button
              type="button"
              className="btn-white"
              onClick={() => give("Making a test wallet for them, and changing who pays.", async () => makePayKey(account.address, await testAccount("payer")).publicKey())}
              disabled={busy}
            >
              Try it with a test person
            </button>
          </div>
        </form>
      </details>
      <TaskNote task={task} />
    </section>
  );
}

function Money({ account, wallet, refresh }: Mine) {
  const [code, setCode] = useState<"XLM" | "USDC">("XLM");
  const [amount, setAmount] = useState("");
  const task = useTask();
  const busy = Boolean(task.doing);
  const token = TOKENS.find((t) => t.code === code)!;

  const move = (what: "in" | "out") =>
    task.run(what === "in" ? "Putting it in." : "Taking it out.", async () => {
      let smallest: bigint;
      try {
        smallest = BigInt(xlmToStroops(amount));
      } catch {
        throw new Error("Type an amount, like 25 or 25.50.");
      }
      const hash =
        what === "in"
          ? await putIn(account.address, wallet, token, smallest)
          : await sendAsOwner(wallet, withdraw(account.address, token.contract, wallet, smallest));
      await refresh();
      setAmount("");
      const moved = `${units(smallest)} ${code}`;
      return { text: what === "in" ? `Your account has ${moved} more.` : `${moved} went back to your wallet.`, hash };
    });

  return (
    <section className="tool-step" aria-labelledby="money-title">
      <h2 className="tool-step-title" id="money-title">
        Its money
      </h2>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          void move("in");
        }}
      >
        <fieldset className="choice">
          <legend>Which money</legend>
          <div className="actions">
            {TOKENS.map((t) => (
              <label key={t.code} className="choice-row">
                <input type="radio" name="money" checked={code === t.code} onChange={() => setCode(t.code)} />
                {t.code}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="amount">Amount</label>
          <input id="amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" maxLength={20} required />
        </div>
        <div className="actions">
          <button type="submit" disabled={busy}>
            Put it in
          </button>
          {wallet === account.owner && (
            <button type="button" className="btn-white" onClick={() => void move("out")} disabled={busy}>
              Take it out
            </button>
          )}
          <button
            type="button"
            className="btn-white"
            onClick={() =>
              void task.run("Asking Friendbot for test money.", async () => {
                await friendbot(account.address);
                await refresh();
                return { text: "Your account has 10,000 more test XLM." };
              })
            }
            disabled={busy}
          >
            Get 10,000 test XLM
          </button>
        </div>
      </form>
      <TaskNote task={task} />
      <p className="hint">Only the owner can take money out, and it goes to the owner&apos;s wallet. Nobody else can move it except to pay an invoice.</p>
    </section>
  );
}
