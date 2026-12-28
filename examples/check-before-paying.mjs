// node examples/check-before-paying.mjs "https://…/pay/#i=…"
import { checkBeforePaying } from 'memoless';

const { answer, invoice, website, payTo } = await checkBeforePaying(process.argv[2], {
  paidBefore: [], // { name, payee } of each business you already paid
});

if (answer === 'stop') {
  console.log("Don't pay it.");
} else if (answer === 'ask') {
  const known = website?.answer === 'listed' ? `Did you already know ${website.host}?` : 'Call them on a number you had.';
  console.log(`First payment to ${invoice.from}. ${known}`);
} else {
  console.log(`Send the first payment to ${payTo[0]}`);
}
