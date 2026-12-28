// node examples/check-before-paying.mjs "https://…/pay/#i=…"
import { checkBeforePaying } from 'memoless';

const { answer, invoice, website, payTo } = await checkBeforePaying(process.argv[2], {
  paidBefore: [], // { name, payee } of each business you already paid
});

if (answer === 'stop') {
  console.log("Don't pay it.");
} else if (answer === 'ok') {
  console.log(`Send the first payment to ${payTo[0]}`);
} else if (website?.answer === 'listed') {
  console.log(`First payment to ${invoice.from}. Did you already know ${website.host}?`);
} else {
  console.log(`First payment to ${invoice.from}. Call them on a number you already had.`);
}
