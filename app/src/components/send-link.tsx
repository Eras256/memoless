"use client";

// Sends the link of an invoice or a receipt: the phone's own share menu, WhatsApp, email or a copy.
import { useEffect, useState } from "react";
import { mailUrl, whatsappUrl } from "@/lib/share";

export default function SendLink({ title, text, link }: { title: string; text: string; link: string }) {
  const [menu, setMenu] = useState(false);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const mail = mailUrl(title, text, link);

  // Only some browsers have a share menu, and the server's HTML can't know.
  useEffect(() => setMenu(typeof navigator.share === "function"), []);

  async function share() {
    try {
      await navigator.share({ title, text, url: link });
    } catch {
      // closed the menu: nothing to do
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopy("copied");
      window.setTimeout(() => setCopy("idle"), 2500);
    } catch {
      setCopy("failed");
    }
  }

  return (
    <div className="send-link">
      <div className="actions">
        <a className="btn" href={whatsappUrl(text, link)} target="_blank" rel="noreferrer">
          Send by WhatsApp
        </a>
        {mail && (
          <a className="btn btn-white" href={mail}>
            Send by email
          </a>
        )}
        <button type="button" className="btn-white" onClick={() => void copyLink()}>
          {copy === "copied" ? "Link copied" : "Copy the link"}
        </button>
        {menu && (
          <button type="button" className="btn-white" onClick={() => void share()}>
            More ways to send it
          </button>
        )}
      </div>
      {copy === "failed" && (
        <p className="error" role="alert">
          Couldn&apos;t copy the link. Select it here and copy it by hand: <span className="mono">{link}</span>
        </p>
      )}
    </div>
  );
}
