"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Which network the visitor is looking at. Two links: testnet is where everything works, mainnet is our own seven invoices. */
export default function NetSwitch({ onPick }: { onPick?: () => void }) {
  const main = usePathname().startsWith("/mainnet");
  return (
    <div className="net-switch" role="group" aria-label="Network">
      <Link href="/" aria-current={main ? undefined : "true"} onClick={onPick}>
        Testnet
      </Link>
      <Link href="/mainnet" aria-current={main ? "true" : undefined} onClick={onPick}>
        Mainnet
      </Link>
    </div>
  );
}
