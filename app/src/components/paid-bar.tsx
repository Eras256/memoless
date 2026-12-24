// How much of an invoice arrived, drawn. The amounts are always written next to it.
import { paidPercent } from "@/lib/papers";

export default function PaidBar({ received, amount }: { received: string; amount: string }) {
  const percent = paidPercent(BigInt(received), BigInt(amount));
  return (
    <span className="paid-bar" aria-hidden="true">
      <span style={{ width: `${percent}%` }} />
    </span>
  );
}
