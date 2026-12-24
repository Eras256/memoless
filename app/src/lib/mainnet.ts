// Our one invoice on Stellar's main network: 1 XLM of our own, between two accounts we hold.
// Pages only read it. Nothing here can build, sign or send a mainnet transaction.
// mainnet.test.ts compares it with spec/vectors.json and the README.
import { invoiceContract, paymentAddress, type Invoice } from "../../../src/address.ts";

export const MAINNET_PASSPHRASE = "Public Global Stellar Network ; September 2015";
export const MAINNET_FACTORY = "CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4";
/** Public nodes, asked in order: the second one only when the first doesn't answer. */
export const MAINNET_RPCS = ["https://mainnet.sorobanrpc.com", "https://rpc.lightsail.network"];

export const MAINNET_INVOICE: Invoice = {
  number: "MAIN-1",
  from: "Memoless",
  to: "Memoless team",
  concept: "Our own mainnet test",
  token: "CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA",
  payee: "GAHINPAAYVKADY4NC27AOZ6WLMIGOCFHMKTA4DH5D2N734GGTDQSHVF3",
  due: 1798745872,
  parts: ["10000000"],
  secret: "4f0e3764b60404ca11b3a2e81b2c7830",
};

/** Worked out here from the invoice, never written by hand. */
export const mainnetAddress = () => invoiceContract(MAINNET_INVOICE, MAINNET_FACTORY, MAINNET_PASSPHRASE);
export const mainnetPaymentAddress = () => paymentAddress(mainnetAddress(), 1);

export const mainnetTx = (hash: string) => `https://stellar.expert/explorer/public/tx/${hash}`;
export const mainnetContract = (id: string) => `https://stellar.expert/explorer/public/contract/${id}`;

export const MAINNET_RUN = {
  paid: "01fa44dd6153cb7c291d453ecc7b91624177f71cc2d2c2d9a2f7e0d413f02268",
  collected: "4c1ba4dbde6186f95bd137216956107cf9d6006d3a29a2f1e1316a390da0f924",
  factory: "d1b1b886906b72ee4a79ffb3568052ef7bd05e29b9c99d70b16082adec3db3a7",
};
