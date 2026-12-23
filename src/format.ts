const STROOPS = 10_000_000n;

/** "1.5" from 15000000 smallest units (7 decimals). */
export function units(v: string): string {
  const n = BigInt(v);
  const neg = n < 0n;
  const a = neg ? -n : n;
  const frac = (a % STROOPS).toString().padStart(7, '0').replace(/0+$/, '');
  return `${neg ? '-' : ''}${a / STROOPS}${frac ? '.' + frac : ''}`;
}
