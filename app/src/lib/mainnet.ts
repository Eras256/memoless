// Our seven invoices on Stellar's main network: our own money, between two accounts we hold.
// Pages only read it. Nothing here can build, sign or send a mainnet transaction.
// mainnet.test.ts compares it with spec/vectors.json and docs/evidence.md, and src/spec.test.ts
// checks that each invoice there gives the address it was paid at.
import type { Invoice } from "../../../src/address.ts";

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

/** The same token and account in all of them. */
const OURS = { token: MAINNET_INVOICE.token, payee: MAINNET_INVOICE.payee };

/** 28 Dec 2026: one invoice for each case, 0.2 XLM each. The names on them are invented. */
export const MAINNET_MORE: { title: string; text: string; invoice: Invoice; run: { label: string; hash: string }[] }[] = [
  {
    title: "A deposit and the balance",
    text: "Two payments of 0.1 XLM, to payment numbers 1 and 2 of the same invoice.",
    invoice: {
      ...OURS,
      number: "MAIN-2",
      from: "Invented Studio",
      to: "Invented Customer",
      concept: "TEST: deposit and balance",
      due: 1799082947,
      parts: ["1000000", "1000000"],
      secret: "644f8a3522d7b5a8ed0c6e61fddbcf0d",
    },
    run: [
      { label: "Deposit", hash: "2ca07f8f0e984879196790e91eda2093d83c80b80e03a3f52bd9f5ccc73ccea1" },
      { label: "Balance", hash: "14dbe42dd89730d8bdb17b0c558bc0ac6a1cf81811587b9722bec06162d4f260" },
      { label: "Collected", hash: "a59b4cbad4be3c98dcbe4d5d73142ed2c60bb98331809754038851c1f7374b66" },
    ],
  },
  {
    title: "Paid too much",
    text: "0.3 XLM arrived for 0.2. The business sent the extra 0.1 back.",
    invoice: {
      ...OURS,
      number: "MAIN-3",
      from: "Invented Studio",
      to: "Invented Customer",
      concept: "TEST: paid too much, the extra goes back",
      due: 1799082947,
      parts: ["2000000"],
      secret: "31f6f8beac8a163e694158c72702a07d",
    },
    run: [
      { label: "Paid", hash: "ea1e750cafb3a2f0661bcbc42e80b84dbdc4292bbb772dcf622d86656122d382" },
      { label: "Collected", hash: "e2f6a3b1d1337ef3ee3f367fd200820dd82ac01db14693e123529bdc9bef9329" },
      { label: "Sent back", hash: "12e38cbc26f4f0c8433bbb0b22e730bc2e069c525aeca7f6abdb36102454d595" },
    ],
  },
  {
    title: "Refunded in full",
    text: "Paid, collected, and then the business sent the whole 0.2 XLM back.",
    invoice: {
      ...OURS,
      number: "MAIN-4",
      from: "Invented Studio",
      to: "Invented Customer",
      concept: "TEST: paid, collected and refunded in full",
      due: 1799082947,
      parts: ["2000000"],
      secret: "292abd2afa8c03f7ca06ecac468223b8",
    },
    run: [
      { label: "Paid", hash: "a2f0a8d8ce4527eb54eea1c2d9f16813709b93ab853e9a6379b4093a5b4ec4bf" },
      { label: "Collected", hash: "315a5daf03096beca2b1a54f6da47ddfb1d99bde082aaeb1dfc54d0987ee3c96" },
      { label: "Sent back", hash: "fb105b7da99222744634be3fd75a6f973bb3593b907c9c35942527f03f1b6032" },
    ],
  },
  {
    title: "Collected by the business",
    text: "In the others the customer’s account sends the collect. The money ends up in the same place.",
    invoice: {
      ...OURS,
      number: "MAIN-5",
      from: "Invented Studio",
      to: "Invented Customer",
      concept: "TEST: the business collects it itself",
      due: 1799082947,
      parts: ["2000000"],
      secret: "c1d28b77237c902ee5d0a3fa9a4e1490",
    },
    run: [
      { label: "Paid", hash: "121cd644dee2b640c6497e60d46fa0be8edb65f3974f642c7ceca032b2f995e3" },
      { label: "Collected", hash: "fd5305b6a7daa80ae841135feddba8250e39bf01cd07812a25a32de60f0be955" },
    ],
  },
  {
    title: "Paid after its due date",
    text: "It was due on 1 December 2026. It still gets paid and collected.",
    invoice: {
      ...OURS,
      number: "MAIN-6",
      from: "Invented Studio",
      to: "Invented Customer",
      concept: "TEST: paid after its due date",
      due: 1796083200,
      parts: ["2000000"],
      secret: "e19119a4538a536e280a97db3106c27a",
    },
    run: [
      { label: "Paid", hash: "ade442559e640484026819b0ca47eb1c29d449554719bca3f6924b5abf897e1e" },
      { label: "Collected", hash: "7b8363a3135540361ac4b6cdbeb1c1e65c2f8c85f6744e05a7ba8ecbfeb07515" },
    ],
  },
  {
    title: "Accents and ñ",
    text: "Names and text in Spanish. This page works out the same address the factory gave.",
    invoice: {
      ...OURS,
      number: "MAIN-7",
      from: "Compañía Ñandú Inventada",
      to: "Cliente inventado número uno",
      concept: "TEST: diseño de menú, café, piñata y año nuevo",
      due: 1799082947,
      parts: ["2000000"],
      secret: "ddf2b4fa1ae7625e27b3ae1621f6aa0f",
    },
    run: [
      { label: "Paid", hash: "eb6a122217ebd7acb02cea4ef7927f53229d8d17e8d99ddf455fdc57f0a5b650" },
      { label: "Collected", hash: "4d83231cf8b805bd7b7a0e9bc46a0c6044f6b66149859cecb5d21573a6899391" },
    ],
  },
];

export const mainnetTx = (hash: string) => `https://stellar.expert/explorer/public/tx/${hash}`;
export const mainnetContract = (id: string) => `https://stellar.expert/explorer/public/contract/${id}`;

export const MAINNET_RUN = {
  paid: "01fa44dd6153cb7c291d453ecc7b91624177f71cc2d2c2d9a2f7e0d413f02268",
  collected: "4c1ba4dbde6186f95bd137216956107cf9d6006d3a29a2f1e1316a390da0f924",
  factory: "d1b1b886906b72ee4a79ffb3568052ef7bd05e29b9c99d70b16082adec3db3a7",
};
