"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  NETWORK_PASSPHRASE,
  buildPayment,
  explorerTxUrl,
  isInvoiceAddress,
  submitSigned,
} from "@/lib/stellar";

type Kit = typeof import("@creit.tech/stellar-wallets-kit/sdk").StellarWalletsKit;

// The wallets kit touches the DOM, so it is loaded in the browser only.
async function loadKit(): Promise<Kit> {
  const [{ StellarWalletsKit }, { defaultModules }, { Networks }] = await Promise.all([
    import("@creit.tech/stellar-wallets-kit/sdk"),
    import("@creit.tech/stellar-wallets-kit/modules/utils"),
    import("@creit.tech/stellar-wallets-kit/types"),
  ]);
  StellarWalletsKit.init({ modules: defaultModules(), network: Networks.TESTNET });
  return StellarWalletsKit;
}

export default function PayForm() {
  const kitRef = useRef<Promise<Kit> | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("1");
  const [busy, setBusy] = useState(false);
  const [hash, setHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    kitRef.current ??= loadKit();
  }, []);

  function kit(): Promise<Kit> {
    kitRef.current ??= loadKit();
    return kitRef.current;
  }

  async function connect() {
    setError(null);
    try {
      const { address: connected } = await (await kit()).authModal();
      setAddress(connected);
    } catch (e) {
      setError(messageOf(e, "No se pudo conectar la cartera."));
    }
  }

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!address) return;
    setError(null);
    setHash(null);
    if (!isInvoiceAddress(destination)) {
      setError("La dirección tiene que ser una W… válida (contrato + id de factura).");
      return;
    }
    setBusy(true);
    try {
      const unsigned = await buildPayment(address, destination, amount);
      const { signedTxXdr } = await (await kit()).signTransaction(unsigned, {
        networkPassphrase: NETWORK_PASSPHRASE,
        address,
      });
      setHash(await submitSigned(signedTxXdr));
    } catch (e) {
      setError(messageOf(e, "El pago no se completó."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section>
        {address ? (
          <p>
            Cartera (testnet): <span className="mono">{address}</span>
          </p>
        ) : (
          <button type="button" onClick={connect}>
            Conectar cartera
          </button>
        )}
      </section>

      <form onSubmit={pay} style={{ display: "grid", gap: "1rem" }}>
        <label>
          Dirección de la factura (W…)
          <input
            className="mono"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="W…"
            spellCheck={false}
            autoComplete="off"
            required
          />
        </label>
        <label>
          Monto en XLM
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            required
          />
        </label>
        <button type="submit" disabled={!address || busy}>
          {busy ? "Pagando…" : "Pagar"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {hash && (
        <p>
          Pagado. Transacción:{" "}
          <a className="mono" href={explorerTxUrl(hash)} target="_blank" rel="noreferrer">
            {hash}
          </a>
        </p>
      )}
    </>
  );
}

function messageOf(e: unknown, fallback: string): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === "object" && e !== null && "message" in e && typeof e.message === "string") {
    return e.message;
  }
  return fallback;
}
