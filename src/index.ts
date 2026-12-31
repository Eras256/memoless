// What a wallet or another app needs. Start with checkBeforePaying, which puts the checks
// together. The format is written down in spec/README.md.
export { checkBeforePaying, type BeforePaying, type Options } from './before-paying.ts';
export { answerOf, type Answer } from './answer.ts';
export { TESTNET_FACTORY, addressOfTerms, contractAddress, invoiceContract, paymentAddress, termsOf, total, type Invoice, type Terms } from './address.ts';
export { checkInvoice, type Check, type KnownPayee, type Verdict } from './check.ts';
export { checkPhoneCode, phoneCode } from './phone-code.ts';
export { decodeLink, encodeLink, type InvoiceLink } from './link.ts';
export { askWebsite, type WebsiteAnswer, type WebsiteCheck } from './website.ts';
export { accountCreated, type AccountAge } from './account.ts';
// What an invoice received, read from the network: whether it was paid already.
export { readStatus } from './status.ts';
// An account that refuses fake invoices, on testnet: payInvoice pays from it, or throws Refused.
export {
  Refused, approveBusiness, approvedAmong, changeKey, makeGuard, payInvoice, readGuard, removeBusiness, withdraw, type GuardState, type Payer, type Refusal,
} from './guard.ts';
