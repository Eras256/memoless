// The tokens an invoice can be billed in, on testnet. USDC comes first: it's
// what most people invoice in. Both use 7 decimals.
import { Asset, Keypair, rpc, xdr } from "@stellar/stellar-sdk";
import { spendable, type HorizonAccount } from "@/lib/pay-state";
import { NETWORK_PASSPHRASE, RPC_URL } from "@/lib/stellar";

/** Circle's testnet USDC issuer. */
const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

export interface Token {
  code: "USDC" | "XLM";
  asset: Asset;
  /** The token's contract, the one written in the invoice. */
  contract: string;
}

const usdc = new Asset("USDC", USDC_ISSUER);

export const TOKENS: Token[] = [
  { code: "USDC", asset: usdc, contract: usdc.contractId(NETWORK_PASSPHRASE) },
  { code: "XLM", asset: Asset.native(), contract: Asset.native().contractId(NETWORK_PASSPHRASE) },
];

export function tokenByContract(contract: string): Token | undefined {
  return TOKENS.find((t) => t.contract === contract);
}

/** Only for the date an account was made. What it holds is read from the RPC node, below. */
export const HORIZON = "https://horizon-testnet.stellar.org";

const node = new rpc.Server(RPC_URL);

export interface NetAccount extends HorizonAccount {
  sequence: string;
}

/** Smallest units as Horizon writes them: 7 decimals. */
const decimal = (v: bigint | string) => {
  const s = String(v).padStart(8, "0");
  return `${s.slice(0, -7)}.${s.slice(-7)}`;
};

/**
 * What an account holds: its XLM and, with a trustline, its USDC. null when it doesn't exist; throws when
 * the network can't be reached. It asks the node that takes the payments, not Horizon: on 28 Dec 2026
 * Horizon answered every account with an error, and the test wallet stopped.
 */
export async function readAccount(address: string): Promise<NetAccount | null> {
  const accountId = Keypair.fromPublicKey(address).xdrPublicKey();
  const { entries } = await node.getLedgerEntries(
    xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId })),
    xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({ accountId, asset: usdc.toTrustLineXDRObject() })),
  );
  let found: NetAccount | null = null;
  const lines: HorizonAccount["balances"] = [];
  for (const { val } of entries) {
    if (val.type === "account") {
      const a = val.value;
      const v1 = a.ext.type === "v1" ? a.ext.value : null;
      const v2 = v1?.ext.type === "v2" ? v1.ext.value : null;
      found = {
        sequence: String(a.seqNum),
        subentry_count: a.numSubEntries,
        num_sponsoring: v2?.numSponsoring ?? 0,
        num_sponsored: v2?.numSponsored ?? 0,
        balances: [{ asset_type: "native", balance: decimal(a.balance), selling_liabilities: decimal(v1?.liabilities.selling ?? 0n) }],
      };
    } else if (val.type === "trustline") {
      const t = val.value;
      const v1 = t.ext.type === "v1" ? t.ext.value : null;
      lines.push({
        asset_type: "credit_alphanum4",
        asset_code: usdc.getCode(),
        asset_issuer: usdc.getIssuer()!,
        balance: decimal(t.balance),
        selling_liabilities: decimal(v1?.liabilities.selling ?? 0n),
      });
    }
  }
  found?.balances.push(...lines);
  return found;
}

/**
 * Whether a G… account can receive this token today: it exists on testnet and,
 * for USDC, has a trustline. null when the network can't be reached or the account is a C….
 */
export async function canReceive(account: string, token: Token): Promise<"yes" | "no_account" | "no_trustline" | null> {
  if (!account.startsWith("G")) return null;
  try {
    const found = await readAccount(account);
    if (!found) return "no_account";
    if (token.asset.isNative()) return "yes";
    const has = found.balances.some((b) => b.asset_code === token.asset.getCode() && b.asset_issuer === token.asset.getIssuer());
    return has ? "yes" : "no_trustline";
  } catch {
    return null;
  }
}

/** What a G… account can send of this token now, or null when the network can't be reached. */
export async function canSend(account: string, token: Token): Promise<bigint | null> {
  try {
    const found = await readAccount(account);
    if (!found) return null;
    const asset = token.asset.isNative() ? null : { code: token.asset.getCode(), issuer: token.asset.getIssuer()! };
    return spendable(found, asset);
  } catch {
    return null;
  }
}
