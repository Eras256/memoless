# What it doesn't do

- **It can't tell a real website from a lookalike.** It says which website stands behind the account. Knowing that website is the customer's part, so the page asks before the first payment.
- **It says who gets paid, not who typed the invoice.** Anyone can write an invoice that pays the studio, and the money still goes to the studio.
- **The website check needs the business to publish the file.** Few small businesses do today, so without it a first payment needs a call. If someone breaks into the website itself, it can list the thief's account.
- **The code for a call only helps if the customer calls the right number.** One from the invoice or the email may be the thief's. The page asks for one they already had, and can't check it. Nobody outside our team has used the code yet.
- **It can't warn about a copy of this site.** A forger can send a link to a lookalike page that always says the invoice is fine, whatever code is typed. The check only helps on the real site, so open it from your own bookmark and paste the link there.
- **It doesn't catch every imitated name.** Swapped letters, accents and invisible characters in the name of a business you already paid are caught. A different spelling shows up as a business you never paid, and the page asks you to compare the account.
- **It only covers payments to the address.** A customer who pays an account copied from an email isn't covered. If they stop to check, [the pay page](https://eras256.github.io/memoless/pay/) can ask the business's website about that account too.
- **Classic payments can't reach it.** Many exchanges send those; a `C…` or `W…` address needs a token transfer.
- **Nothing is refunded on its own.** Collecting sends everything to the business. A refund is a normal payment that the business decides and signs, and the customer can't force it. The button needs the payment's history (about 7 days) and one ordinary account that paid. Otherwise it says why, and the business does it by hand. It can't tell whether that account belongs to an exchange, so it says to ask the customer where to send the money.
- **Being paid early is for people who already know each other.** Memoless has no list of invoices, introduces nobody, holds none of that money, charges nothing and suggests no price. It is on testnet only, and nobody outside our team has reviewed that contract. If the customer never pays, or pays the business some other way, whoever paid early loses their money.
- **It has to be chosen when the invoice is made,** and for one person only. A tiny payment by a stranger to the invoice's address, before that person pays, blocks the early payment, and the business has to make another invoice. The dashboard can't send refunds on these invoices, and the receipt can't see them.
- **It only sees refunds from about the last 7 days.** After that, or if the business paid it back some other way, the receipt can't show the refund. It says so instead of saying there was none.
- **Collecting makes the account and amount public,** like any transfer. Each invoice has its own contract, so one customer's address doesn't lead to another's.
- **A receipt shows what arrived, not who sent it.** It doesn't prove who made the invoice either, and it isn't a tax invoice. Each payment is listed only while the network keeps its history (about 7 days); the total stays.
- **The businesses in the examples aren't real.** Estudio Nopal, Example studio and Acme are made-up names, and every payment listed here is a test, not a customer.
- **You can't pay on mainnet from our pages.** They only show the seven invoices we ran there.
- **It isn't audited.** We reviewed it ourselves and wrote down [what we found and fixed](self-review.md).
