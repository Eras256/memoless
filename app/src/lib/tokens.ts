// The tokens an invoice can be billed in, on testnet. USDC comes first: it's
// what most people invoice in. Both use 7 decimals.
import { Asset } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "@/lib/stellar";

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

export const HORIZON = "https://horizon-testnet.stellar.org";

/**
 * Whether a G… account can receive this token today: it exists on testnet and,
 * for USDC, has a trustline. null when Horizon can't be reached or the account is a C….
 */
export async function canReceive(account: string, token: Token): Promise<"yes" | "no_account" | "no_trustline" | null> {
  if (!account.startsWith("G")) return null;
  try {
    const r = await fetch(`${HORIZON}/accounts/${account}`);
    if (r.status === 404) return "no_account";
    if (!r.ok) return null;
    if (token.asset.isNative()) return "yes";
    const body = (await r.json()) as { balances?: { asset_code?: string; asset_issuer?: string }[] };
    const has = body.balances?.some((b) => b.asset_code === token.asset.getCode() && b.asset_issuer === token.asset.getIssuer());
    return has ? "yes" : "no_trustline";
  } catch {
    return null;
  }
}
