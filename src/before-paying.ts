// What to check before paying an invoice link, in one call. For a wallet, a payments script
// or an agent. Whether it was paid already is on the network: that's `readStatus`.
import { Networks } from '@stellar/stellar-sdk';
import { TESTNET_FACTORY, paymentAddress, type Invoice } from './address.ts';
import { answerOf, websiteToAsk, type Answer } from './answer.ts';
import { checkInvoice, type KnownPayee, type Verdict } from './check.ts';
import { decodeLink } from './link.ts';
import { askWebsite, type WebsiteCheck } from './website.ts';

export interface BeforePaying {
  /** `stop`: don't pay. `ask`: a first payment, so find out who it is. `ok`: an account paid before. */
  answer: Answer;
  invoice: Invoice;
  /** The address in the link. For `checkPhoneCode`, with what the business reads on a call. */
  address: string;
  verdict: Verdict;
  /** What the website written on the invoice says. Null when there was no reason to ask one. */
  website: WebsiteCheck | null;
  /** Where to send each payment, in order. Empty when the answer is `stop`: there is nothing to pay by mistake. */
  payTo: string[];
}

export interface Options {
  /** The accounts you paid before, from your own records. Without them no invoice is `ok`. */
  paidBefore?: KnownPayee[];
  factory?: string;
  networkPassphrase?: string;
  /** Asks the website whose account it is. Yours, if you can't reach the internet from here. */
  ask?: (website: string, account: string) => Promise<WebsiteCheck>;
}

/**
 * Takes the whole link or only what comes after `#i=`. Throws, with a message a person can read, if it
 * isn't an invoice. One that pays a contract (`C…`) is `ask` at most: only the network knows who is behind it.
 */
export async function checkBeforePaying(link: string, options: Options = {}): Promise<BeforePaying> {
  const { paidBefore = [], factory = TESTNET_FACTORY, networkPassphrase = Networks.TESTNET, ask = askWebsite } = options;
  const { invoice, address } = decodeLink(link.split('#i=').at(-1) ?? '');
  const check = checkInvoice(invoice, address, paidBefore, factory, networkPassphrase);
  const named = websiteToAsk(invoice, check);
  const website = named ? await ask(named, invoice.payee) : null;
  const answer = answerOf(check, website);
  const payTo = answer === 'stop' ? [] : invoice.parts.map((_, n) => paymentAddress(address, n + 1));
  return { answer, invoice, address, verdict: check.verdict, website, payTo };
}
