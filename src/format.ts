import type { Report } from './reconcile.js';

const STROOPS = 10_000_000n;
export function units(v: string): string {
  const n = BigInt(v);
  const neg = n < 0n;
  const a = neg ? -n : n;
  const frac = (a % STROOPS).toString().padStart(7, '0').replace(/0+$/, '');
  return `${neg ? '-' : ''}${a / STROOPS}${frac ? '.' + frac : ''}`;
}

const short = (tx: string) => `${tx.slice(0, 8)}…`;

function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? '').length)));
  return rows.map((r) => r.map((c, i) => c.padEnd(widths[i]!)).join('  ')).join('\n');
}

export function printReport(r: Report): string {
  const inv = [['invoice', 'status', 'amount', 'paid', 'refunded', 'to refund', 'missing', 'payments']];
  for (const x of r.invoices) {
    inv.push([x.id, x.status, units(x.amount), units(x.paid), units(x.refunded), units(x.toRefund), units(x.missing), x.payments.map(short).join(' ') || '-']);
  }
  let out = table(inv);
  if (r.unmatched.length) {
    const un = [['unmatched', 'id', 'amount', 'from', 'tx']];
    for (const u of r.unmatched) un.push([u.reason, u.muxedId ?? '-', units(u.amount), `${u.from.slice(0, 6)}…`, short(u.tx)]);
    out += '\n\n' + table(un);
  }
  if (r.withdrawals.length) {
    const w = [['withdrawn', 'amount', 'to', 'tx']];
    for (const x of r.withdrawals) w.push(['', units(x.amount), `${x.to.slice(0, 6)}…`, short(x.tx)]);
    out += '\n\n' + table(w);
  }
  return out;
}
