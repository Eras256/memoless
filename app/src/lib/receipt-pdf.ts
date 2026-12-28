// Draws the receipt as a PDF, in the browser. Nothing is sent anywhere.
// The PDF library is big, so the page loads it only when someone asks for a receipt.
import type { jsPDF } from "jspdf";
import type { Receipt } from "./papers";
import { explorerTxUrl } from "./stellar";

const LIME = "#c6ff3d";
const INK = "#0b0b0b";
const M = 48;

type Font = { size: number; bold?: boolean; mono?: boolean };

// The PDF's built-in fonts only have Western European letters. Anything else
// (a customer's name in Japanese) is drawn by the browser and placed as a picture.
const BUILT_IN = /^[\x20-\x7e\xa0-\xff]*$/;

function put(doc: jsPDF, text: string, x: number, y: number, width: number, f: Font): number {
  const line = f.size * 1.35;
  doc.setFont(f.mono ? "courier" : "helvetica", f.bold ? "bold" : "normal").setFontSize(f.size).setTextColor(INK);
  if (BUILT_IN.test(text)) {
    const lines = doc.splitTextToSize(text, width) as string[];
    lines.forEach((l, i) => doc.text(l, x, y + i * line));
    return y + lines.length * line;
  }
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d")!;
  const font = `${f.bold ? 700 : 400} ${f.size}px Helvetica, Arial, sans-serif`;
  c.font = font;
  const lines = [""];
  for (const ch of text) {
    const now = lines.length - 1;
    if (lines[now] && c.measureText(lines[now] + ch).width > width) lines.push(ch.trimStart());
    else lines[now] += ch;
  }
  const scale = 3;
  canvas.width = width * scale;
  canvas.height = lines.length * line * scale;
  c.scale(scale, scale);
  c.font = font;
  c.fillStyle = INK;
  lines.forEach((l, i) => c.fillText(l, 0, f.size + i * line));
  doc.addImage(canvas.toDataURL("image/png"), "PNG", x, y - f.size, width, lines.length * line);
  return y + lines.length * line;
}

export async function receiptPdf(r: Receipt, link: string): Promise<Blob> {
  const [{ jsPDF }, QRCode] = await Promise.all([import("jspdf"), import("qrcode")]);
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  doc.setProperties({ title: `${r.title}: invoice ${r.rows[0]!.value}`, creator: "Memoless" });

  // Header: the mark, drawn like components/logo.tsx, and the title.
  doc.setFillColor(LIME).rect(0, 0, W, 104, "F");
  doc.setDrawColor(INK).setLineWidth(4).line(0, 104, W, 104);
  doc.setFillColor(INK).rect(M + 4, 34, 40, 40, "F");
  doc.setFillColor("#ffffff").setLineWidth(3).rect(M, 30, 40, 40, "FD");
  doc.setLineWidth(5).lines([[0, -17], [11, 10], [11, -10], [0, 17]], M + 9, 59, [1, 1], "S");
  put(doc, r.title, M + 60, 58, 300, { size: 26, bold: true });
  put(doc, "Practice money with no value (Stellar testnet)", M + 60, 78, 300, { size: 10, bold: true });

  // What arrived.
  const below = put(doc, r.headline, M, 152, W - 2 * M, { size: 30, bold: true });
  let y = put(doc, r.summary, M, below - 16.5, W - 2 * M, { size: 12, bold: true });
  if (r.refundNote) y = put(doc, r.refundNote, M, y, W - 2 * M, { size: 9.5 });
  y += 10;

  for (const row of r.rows) {
    doc.setDrawColor("#cccccc").setLineWidth(0.75).line(M, y - 12, W - M, y - 12);
    put(doc, row.label, M, y + 2, 130, { size: 9, bold: true });
    y = put(doc, row.value, M + 140, y + 2, W - 2 * M - 140, { size: row.mono ? 9 : 10.5, mono: row.mono }) + 8;
  }

  const list = (title: string, items: Receipt["payments"]) => {
    y = put(doc, title, M, y + 16, 300, { size: 13, bold: true }) + 2;
    for (const p of items) {
      if (y + 40 > H) {
        doc.addPage();
        y = M;
      }
      put(doc, p.text, M, y, W - 2 * M, { size: 9.5 });
      doc.setFont("courier", "normal").setFontSize(8).setTextColor("#2b4bff");
      doc.textWithLink(p.tx, M, y + 11, { url: explorerTxUrl(p.tx) });
      y += 27;
    }
  };
  if (r.refunds.length > 0) list("Sent back", r.refunds);
  list("Payments received", r.payments);
  if (r.note) y = put(doc, r.note, M, y, W - 2 * M, { size: 9.5 });

  // How to check it. A PDF can be edited too, so the page that reads the network is what counts.
  const box = 156;
  let top = Math.max(y + 14, H - 256);
  if (top + box + 60 > H) {
    doc.addPage();
    top = M;
  }
  doc.setDrawColor(INK).setLineWidth(3).rect(M, top, W - 2 * M, box, "S");
  const qr = await QRCode.toDataURL(link, { margin: 0, width: 600, errorCorrectionLevel: "L" });
  doc.addImage(qr, "PNG", M + 10, top + 10, box - 20, box - 20);
  doc.link(M + 10, top + 10, box - 20, box - 20, { url: link });
  const side = M + box + 6;
  put(doc, "Check it before you trust it", side, top + 28, 340, { size: 13, bold: true });
  const next = put(
    doc,
    "Anyone can edit a PDF. The receipt's page reads what arrived from the network each time. Scan the code, or open it here:",
    side, top + 48, W - M - side - 14, { size: 9.5 },
  );
  doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor("#2b4bff");
  doc.textWithLink("Open the receipt's page", side, next + 4, { url: link });

  put(
    doc,
    `Made on this device on ${r.madeAt}, from what the network said then. It shows what the invoice's address received. It doesn't prove who sent the money or who made the invoice, and it isn't a tax invoice.`,
    M, top + box + 22, W - 2 * M, { size: 8.5 },
  );
  return doc.output("blob");
}
