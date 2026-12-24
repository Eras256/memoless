// Does the business's own website say this account is theirs? Many Stellar
// businesses publish their accounts in https://their-site/.well-known/stellar.toml
// (SEP-1). An invoice can name its website, and then the customer's page asks it
// alone. Whoever forges an invoice can name a website of their own, so a yes is
// only worth something if the customer already knew that website: the page asks.
import { StellarToml } from '@stellar/stellar-sdk';

export type WebsiteAnswer =
  | 'listed' // the website lists this account
  | 'not_listed' // it lists accounts, and this isn't one of them
  | 'no_list' // it has the file, with no accounts in it
  | 'unreadable'; // no file, no answer, or a file a browser isn't allowed to read

export interface WebsiteCheck {
  /** The host that was asked. Letters from other alphabets show as xn--…, so a lookalike stands out. */
  host: string;
  answer: WebsiteAnswer;
}

type Resolve = (host: string) => Promise<{ ACCOUNTS?: unknown }>;
const resolveToml: Resolve = (host) => StellarToml.Resolver.resolve(host, { timeout: 8000 });

/** `https://www.Acme.com/about` → `www.acme.com`. Throws with a message a person can read. */
export function websiteHost(text: string): string {
  const t = text.trim();
  try {
    const url = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    const named = /^([a-z0-9-]+\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/.test(url.hostname);
    if (named && !url.port && !url.username && !url.password) return url.hostname;
  } catch {
    // Not a URL: the message below covers it.
  }
  throw new Error("That isn't a website. Type it like acme.com.");
}

export async function askWebsite(text: string, account: string, resolve: Resolve = resolveToml): Promise<WebsiteCheck> {
  const typed = websiteHost(text);
  // The file may be on acme.com or on www.acme.com, and a redirect between them isn't followed.
  const twin = typed.startsWith('www.') ? typed.slice(4) : `www.${typed}`;
  for (const host of [typed, twin]) {
    let accounts: unknown;
    try {
      accounts = (await resolve(host)).ACCOUNTS;
    } catch {
      continue;
    }
    if (!Array.isArray(accounts) || accounts.length === 0) return { host, answer: 'no_list' };
    return { host, answer: accounts.includes(account) ? 'listed' : 'not_listed' };
  }
  return { host: typed, answer: 'unreadable' };
}
