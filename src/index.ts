// What a wallet or another app needs to check an invoice. No network except in
// askWebsite. The format is written down in spec/README.md.
export { TESTNET_FACTORY, addressOfTerms, invoiceContract, paymentAddress, termsOf, total, type Invoice, type Terms } from './address.ts';
export { checkInvoice, type Check, type KnownPayee, type Verdict } from './check.ts';
export { checkPhoneCode, phoneCode } from './phone-code.ts';
export { decodeLink, encodeLink, type InvoiceLink } from './link.ts';
export { askWebsite, type WebsiteAnswer, type WebsiteCheck } from './website.ts';
export { accountCreated, type AccountAge } from './account.ts';
