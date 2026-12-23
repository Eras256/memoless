"use client";

import { useState } from "react";

const TEXT = "The address is the invoice. Change the account on it and it stops matching.";

// Shares the idea with the phone's share sheet, or copies it where there is none.
export default function ShareButton() {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.origin + (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/";
    if (navigator.share) {
      try {
        await navigator.share({ text: TEXT, url });
      } catch {
        // closed the share sheet: nothing to do
      }
      return;
    }
    await navigator.clipboard.writeText(`${TEXT} ${url}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  }
  return (
    <button type="button" className="btn btn-white" onClick={share}>
      {copied ? "Copied" : "Share the idea"}
    </button>
  );
}
