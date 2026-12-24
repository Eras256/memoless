// How old is the account that would get the money? On a first payment it is a
// hint, never an answer: a new business has a new account, and a thief can use an old one.

export type AccountAge =
  | { kind: 'created'; at: Date }
  | { kind: 'missing' } // nobody has opened this account yet
  | { kind: 'unknown' }; // no answer, or a history that doesn't go back far enough

type Get = (url: string) => Promise<{ status: number; ok: boolean; json(): Promise<unknown> }>;

/**
 * Reads the account's first operation from Horizon. It only answers when that one is the
 * account's own creation: a server that dropped old history would show a later one first.
 */
export async function accountCreated(account: string, horizon: string, get: Get = fetch): Promise<AccountAge> {
  try {
    const r = await get(`${horizon}/accounts/${account}/operations?order=asc&limit=1`);
    if (r.status === 404) return { kind: 'missing' };
    if (!r.ok) return { kind: 'unknown' };
    const body = (await r.json()) as { _embedded?: { records?: { type?: string; account?: string; created_at?: string }[] } };
    const first = body._embedded?.records?.[0];
    const at = new Date(first?.created_at ?? '');
    if (first?.type !== 'create_account' || first.account !== account || Number.isNaN(at.getTime())) return { kind: 'unknown' };
    return { kind: 'created', at };
  } catch {
    return { kind: 'unknown' };
  }
}

/** Whole days since then, never negative. */
export const daysSince = (at: Date, now: Date = new Date()) => Math.max(0, Math.floor((now.getTime() - at.getTime()) / 86_400_000));
