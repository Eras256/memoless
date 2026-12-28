// Reads the XML that invoicing systems already export, so nobody types an invoice twice: CFDI 4.0,
// Mexico's, and UBL, the one Peppol uses. The file is read in this browser and sent nowhere.
const CFDI = "http://www.sat.gob.mx/cfd/4";
const UBL = "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2";

export interface FromFile {
  format: "CFDI 4.0" | "UBL";
  from: string;
  to: string;
  number: string;
  concept: string;
  /** As the file writes it, "1250.00", and in what, "USD". */
  total: string;
  currency: string;
  /** yyyy-mm-dd. A CFDI doesn't have one. */
  due?: string;
}

/** One line, as long as the form allows. */
function line(text: string | null | undefined, max: number): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Follows the names down from an element, taking the first one at each level. */
const at = (from: Element, ...names: string[]) =>
  names.reduce<Element | undefined>((e, name) => e && [...e.children].find((c) => c.localName === name), from);

const each = (list: Element | undefined, name: string) => [...(list?.children ?? [])].filter((c) => c.localName === name);

export function readInvoiceFile(xml: string): FromFile {
  const file = new DOMParser().parseFromString(xml, "application/xml");
  const root = file.documentElement;
  // Of a cut file the browser keeps what it could read, and adds this.
  const broken = file.getElementsByTagName("parsererror").length > 0;
  if (!broken && root.localName === "Comprobante" && root.namespaceURI === CFDI) return cfdi(root);
  if (!broken && root.localName === "Invoice" && root.namespaceURI === UBL) return ubl(root);
  throw new Error("We can't read that file. It has to be the XML of a CFDI 4.0 or of a UBL invoice.");
}

function cfdi(root: Element): FromFile {
  const of = (name: string) => root.getAttribute(name) ?? "";
  // The other types are credit notes, payments, payroll and transport.
  if (of("TipoDeComprobante") !== "I") throw new Error("That CFDI isn't an invoice. Its type has to be I, Ingreso.");
  return {
    format: "CFDI 4.0",
    from: line(at(root, "Emisor")?.getAttribute("Nombre"), 80),
    to: line(at(root, "Receptor")?.getAttribute("Nombre"), 80),
    number: line([of("Serie"), of("Folio")].filter(Boolean).join("-"), 40),
    concept: line(each(at(root, "Conceptos"), "Concepto").map((c) => c.getAttribute("Descripcion")).join("; "), 400),
    total: of("Total"),
    currency: of("Moneda"),
  };
}

function ubl(root: Element): FromFile {
  const text = (...names: string[]) => at(root, ...names)?.textContent;
  const party = (who: string) => line(text(who, "Party", "PartyLegalEntity", "RegistrationName") ?? text(who, "Party", "PartyName", "Name"), 80);
  const payable = at(root, "LegalMonetaryTotal", "PayableAmount");
  return {
    format: "UBL",
    from: party("AccountingSupplierParty"),
    to: party("AccountingCustomerParty"),
    number: line(text("ID"), 40),
    concept: line(each(root, "InvoiceLine").map((l) => at(l, "Item", "Name")?.textContent?.trim()).join("; "), 400),
    total: line(payable?.textContent, 40),
    currency: payable?.getAttribute("currencyID") ?? "",
    due: line(text("DueDate"), 10) || undefined,
  };
}
