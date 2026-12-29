"use client";

// "Already in your invoicing system?": opens the XML it exports and fills in the form with it.
import { useState } from "react";
import { readInvoiceFile, type FromFile } from "@/lib/invoice-file";
import { errorMessage } from "@/lib/wallet";

interface Props {
  disabled: boolean;
  onRead: (file: FromFile) => void;
}

/** Digital dollars for dollars. For any other currency, the two of them agree on the amount. */
const amountNote = ({ total, currency }: FromFile) =>
  currency === "USD"
    ? `It says ${total} USD, so the amount is ${total} USDC.`
    : `It says ${total} ${currency}, so write the amount you agreed on, in USDC or XLM.`;

export default function InvoiceFile({ disabled, onRead }: Props) {
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function read(xml: () => Promise<string>) {
    setNote(null);
    setError(null);
    try {
      const file = readInvoiceFile(await xml());
      onRead(file);
      setNote(`Filled in from your ${file.format}. ${amountNote(file)} Then add where you get paid.`);
    } catch (e) {
      setError(errorMessage(e, "We couldn't open that file. Try again."));
    }
  }

  return (
    <div className="try-box">
      <p>
        <strong>Already in your invoicing system?</strong> Open the XML it exports and the form fills itself in. We read
        CFDI 4.0 (Mexico) and UBL, the format of Peppol. The file stays in this browser. The names and what it&apos;s for
        go inside the link you send: anyone who has it can read them.
      </p>
      <div className="actions">
        <label className="btn btn-white file-button">
          Open an XML
          <input
            type="file"
            accept=".xml,text/xml,application/xml"
            disabled={disabled}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void read(() => file.text());
              // The same file can be opened again after fixing it.
              e.target.value = "";
            }}
          />
        </label>
        <button
          type="button"
          className="btn-white"
          disabled={disabled}
          onClick={() => void read(async () => (await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sample-cfdi.xml`)).text())}
        >
          Try a sample
        </button>
      </div>
      <div aria-live="polite">
        {note && <p className="saved-line">{note}</p>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
