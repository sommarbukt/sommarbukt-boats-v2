import jsPDF from "jspdf";
import { Damage, Rental } from "./types";
import { formatDate, formatDeadline, formatNok, parseNok } from "./utils";
import { dataUrlFromPath } from "./upload";

type RGB = [number, number, number];
const INK: RGB = [11, 20, 38];
const INK2: RGB = [90, 101, 120];
const INK3: RGB = [151, 160, 175];
const PANEL: RGB = [244, 246, 249];
const NAVY: RGB = [27, 42, 74];
const WARN: RGB = [194, 87, 10];

const PAGE_W = 210;
const M = 18;               // page margin
const CW = PAGE_W - 2 * M;  // content width
const BOTTOM = 276;         // last usable y before the footer
const LH = 4.9;             // line height for 9pt

const VIEW_LABELS: Record<string, string> = {
  stb: "Steuerbord",
  bb: "Backbord",
  front: "Bug",
  rear: "Heck",
  top: "Draufsicht",
};

type ResolvedDamage = Damage & { _photos: string[] };
type Rows = [string, string][];

/** Prefixes a free-text amount with the currency unless one was already typed,
 * so a bare "500" in a contract is never ambiguous. */
function amount(value: string): string {
  const v = (value ?? "").trim();
  if (!v) return "-";
  return /^[\d.\s]+(NOK)?$/i.test(v) ? formatNok(parseNok(v)) : v;
}

/** Fetches an image as base64; on failure returns "" so a missing/expired image
 * degrades gracefully instead of aborting the whole PDF. */
async function safeResolve(path: string): Promise<string> {
  try {
    return await dataUrlFromPath(path);
  } catch (e) {
    console.error("Could not load image for PDF:", path, e);
    return "";
  }
}

async function resolveDamages(ds: Damage[]): Promise<ResolvedDamage[]> {
  return Promise.all(ds.map(async d => ({ ...d, _photos: await Promise.all(d.photoPaths.map(safeResolve)) })));
}

let logoCache: string | null = null;
async function loadLogo(): Promise<string> {
  if (logoCache !== null) return logoCache;
  // Rasterized by the browser: jsPDF misreads some encoders' JPEG headers, but canvas output is reliable.
  try {
    const img = new Image();
    img.src = "/brand/logo-icon.svg";
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 300;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 300, 300);
    ctx.drawImage(img, 0, 0, 300, 300);
    logoCache = c.toDataURL("image/jpeg", 0.92);
  } catch {
    logoCache = "";
  }
  return logoCache;
}

/* ─── Drawing primitives ─── */

const color = (doc: jsPDF, c: RGB) => doc.setTextColor(c[0], c[1], c[2]);
const font = (doc: jsPDF, size: number, style: "normal" | "bold" = "normal", c: RGB = INK) => {
  doc.setFont("helvetica", style);
  doc.setFontSize(size);
  color(doc, c);
};

/** Draws a placeholder so a failed image load is visible in the document
 * instead of silently leaving a gap in the evidence. */
function drawImage(doc: jsPDF, data: string, fmt: "JPEG" | "PNG", x: number, y: number, w: number, h: number): void {
  const placeholder = () => {
    doc.setFillColor(232, 236, 241);
    doc.roundedRect(x, y, w, h, 2, 2, "F");
    font(doc, 7, "normal", INK3);
    doc.text("Foto nicht verfügbar", x + w / 2, y + h / 2, { align: "center" });
  };
  if (!data) { placeholder(); return; }
  try {
    // Without a compression mode jsPDF stores transparent PNGs (the signature) as raw pixels: a 10 KB signature became 4 MB.
    doc.addImage(data, fmt, x, y, w, h, undefined, "FAST");
  } catch {
    placeholder();
  }
}

function ensure(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > BOTTOM) { doc.addPage(); return M + 4; }
  return y;
}

function header(doc: jsPDF, logo: string, title: string, subtitle: string, date: string, ref: string): number {
  if (logo) {
    try { doc.addImage(logo, "JPEG", M, 14, 15, 15); } catch {}
  }
  font(doc, 9, "bold");
  doc.setCharSpace(0.8);
  doc.text("SOMMARBUKT", M + 19, 20.5);
  doc.setCharSpace(0);
  font(doc, 7.5, "normal", INK2);
  doc.text("9030 Sjursnes · Troms · Norwegen", M + 19, 25);
  doc.text(date, PAGE_W - M, 20.5, { align: "right" });
  doc.text(`Ref. ${ref}`, PAGE_W - M, 25, { align: "right" });

  font(doc, 24, "bold");
  doc.text(title, M, 47);
  font(doc, 10.5, "normal", INK2);
  doc.text(subtitle, M, 54);
  return 64;
}

function panelHeight(doc: jsPDF, w: number, rows: Rows): number {
  doc.setFontSize(9);
  const valueW = w * 0.58;
  return 13 + rows.reduce((h, [, v]) => h + Math.max(doc.splitTextToSize(v || "-", valueW).length, 1) * LH + 1.2, 0) + 2;
}

/** A light rounded panel with a title and label/value rows. */
function panel(doc: jsPDF, x: number, y: number, w: number, title: string, rows: Rows, h = panelHeight(doc, w, rows)): number {
  doc.setFillColor(...PANEL);
  doc.roundedRect(x, y, w, h, 3, 3, "F");
  font(doc, 10, "bold");
  doc.text(title, x + 6, y + 8.5);
  let ry = y + 15;
  const valueW = w * 0.58;
  for (const [label, value] of rows) {
    font(doc, 9, "normal", INK2);
    doc.text(label, x + 6, ry);
    font(doc, 9, "normal", INK);
    const lines = doc.splitTextToSize(value || "-", valueW);
    doc.text(lines, x + w - 6, ry, { align: "right" });
    ry += Math.max(lines.length, 1) * LH + 1.2;
  }
  return h;
}

function panelPair(doc: jsPDF, y: number, a: [string, Rows], b: [string, Rows]): number {
  const w = (CW - 5) / 2;
  const h = Math.max(panelHeight(doc, w, a[1]), panelHeight(doc, w, b[1]));
  y = ensure(doc, y, h);
  panel(doc, M, y, w, a[0], a[1], h);
  panel(doc, M + w + 5, y, w, b[0], b[1], h);
  return y + h + 5;
}

function checkMark(doc: jsPDF, x: number, y: number, on: boolean) {
  if (on) {
    doc.setFillColor(...NAVY);
    doc.circle(x, y, 2.1, "F");
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.5);
    doc.lines([[0.75, 0.75], [1.4, -1.6]], x - 1.05, y + 0.05);
  } else {
    doc.setDrawColor(...WARN);
    doc.setLineWidth(0.4);
    doc.circle(x, y, 2, "S");
  }
}

function safetyPanel(doc: jsPDF, y: number, checklist: Record<string, boolean>): number {
  const items = Object.entries(checklist);
  const rowsN = Math.ceil(items.length / 3);
  const h = 15 + rowsN * 7 + 2;
  y = ensure(doc, y, h);
  doc.setFillColor(...PANEL);
  doc.roundedRect(M, y, CW, h, 3, 3, "F");
  font(doc, 10, "bold");
  doc.text("Sicherheits-Check", M + 6, y + 8.5);
  const colW = (CW - 12) / 3;
  items.forEach(([item, on], i) => {
    const cx = M + 6 + (i % 3) * colW;
    const cy = y + 16 + Math.floor(i / 3) * 7;
    checkMark(doc, cx + 2, cy - 1.2, on);
    font(doc, 9, "normal", on ? INK : WARN);
    doc.text(item, cx + 6, cy);
  });
  return y + h + 5;
}

function photoPanel(doc: jsPDF, y: number, title: string, photos: { data: string; label: string; fmt?: "JPEG" | "PNG" }[]): number {
  const h = 15 + 44 + 8;
  y = ensure(doc, y, h);
  doc.setFillColor(...PANEL);
  doc.roundedRect(M, y, CW, h, 3, 3, "F");
  font(doc, 10, "bold");
  doc.text(title, M + 6, y + 8.5);
  const w = 52;
  photos.forEach((p, i) => {
    const x = M + 6 + i * (w + 5);
    drawImage(doc, p.data, p.fmt ?? "JPEG", x, y + 13, w, 39);
    font(doc, 7.5, "normal", INK2);
    doc.text(p.label, x, y + 57);
  });
  return y + h + 5;
}

function damageSection(doc: jsPDF, title: string, damages: ResolvedDamage[], y: number): number {
  if (damages.length === 0) {
    y = ensure(doc, y, 20);
    doc.setFillColor(...PANEL);
    doc.roundedRect(M, y, CW, 16, 3, 3, "F");
    font(doc, 10, "bold");
    doc.text(title, M + 6, y + 9.8);
    font(doc, 9, "normal", INK2);
    doc.text("Keine Schäden dokumentiert", PAGE_W - M - 6, y + 9.8, { align: "right" });
    return y + 21;
  }

  doc.setFontSize(9);
  const heights = damages.map(d => 15 + (d.desc ? doc.splitTextToSize(d.desc, CW - 24).length * LH : 0) + Math.ceil(d._photos.length / 3) * 37);
  // Keep the heading on the same page as its first damage.
  y = ensure(doc, y, 10 + heights[0]);
  font(doc, 12, "bold");
  doc.text(`${title} · ${damages.length}`, M, y + 4);
  y += 10;

  let n = 0;
  for (const d of damages) {
    const h = heights[n];
    n++;
    font(doc, 9);
    const descLines: string[] = d.desc ? doc.splitTextToSize(d.desc, CW - 24) : [];
    y = ensure(doc, y, Math.min(h, BOTTOM - M));
    doc.setFillColor(...PANEL);
    doc.roundedRect(M, y, CW, h, 3, 3, "F");

    doc.setFillColor(...NAVY);
    doc.circle(M + 9, y + 7.5, 3, "F");
    font(doc, 8, "bold", [255, 255, 255]);
    doc.text(String(n), M + 9, y + 8.6, { align: "center" });
    font(doc, 9.5, "bold");
    doc.text(VIEW_LABELS[d.view] ?? d.view, M + 15, y + 8.6);
    font(doc, 8.5, "normal", INK2);
    doc.text(formatDate(new Date(d.date).toISOString()), PAGE_W - M - 6, y + 8.6, { align: "right" });

    let iy = y + 15;
    if (descLines.length) {
      font(doc, 9, "normal");
      doc.text(descLines, M + 15, iy);
      iy += descLines.length * LH;
    }
    d._photos.forEach((p, i) => {
      drawImage(doc, p, "JPEG", M + 15 + (i % 3) * 52, iy - 2 + Math.floor(i / 3) * 37, 48, 33);
    });
    y += h + 4;
  }
  return y + 2;
}

/** Sets the terms in two columns; returns where the text ended. */
function termsColumns(doc: jsPDF, terms: string, y: number): { col: number; y: number; colW: number; gap: number } {
  const gap = 8;
  const colW = (CW - gap) / 2;
  const lh = 3.6;
  font(doc, 7.6, "normal", INK);
  const lines: string[] = doc.splitTextToSize(terms, colW);
  let col = 0;
  let top = y;
  for (const line of lines) {
    if (y + lh > BOTTOM) {
      if (col === 0) { col = 1; y = top; }
      else { doc.addPage(); col = 0; top = y = M + 4; font(doc, 7.6, "normal", INK); }
    }
    const heading = /^\d+\.\s+[A-ZÄÖÜ ]+$/.test(line.trim());
    doc.setFont("helvetica", heading ? "bold" : "normal");
    doc.text(line, M + col * (colW + gap), y);
    y += lh;
  }
  return { col, y, colW, gap };
}

function footer(doc: jsPDF): void {
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 230, 236);
    doc.setLineWidth(0.3);
    doc.line(M, 283, PAGE_W - M, 283);
    font(doc, 7, "normal", INK3);
    doc.text("Sommarbukt · 9030 Sjursnes · Troms · Norwegen · info@sommarbukt.no", M, 288);
    // Page numbers make it provable that a multi-page contract is complete.
    doc.text(`Seite ${i} von ${pages}`, PAGE_W - M, 288, { align: "right" });
  }
}

function licenceText(r: Rental): string {
  if (r.birthYear) return r.bornBefore1980 ? `Jahrgang ${r.birthYear}, nicht nötig` : `Jahrgang ${r.birthYear}, Foto liegt vor`;
  if (r.bornBefore1980) return "Vor 1980 geboren, nicht nötig";
  return r.licenceNumber || (r.licencePhotoPath ? "Foto liegt vor" : "Keiner");
}

function signatureHeight(doc: jsPDF, w: number, confirmation: string, note: string): number {
  doc.setFontSize(9);
  const lines = doc.splitTextToSize(confirmation, w - 12).length + (note ? doc.splitTextToSize(note, w - 12).length : 0);
  return 14 + lines * LH + 46;
}

function signatureBlock(doc: jsPDF, y: number, x: number, w: number, confirmation: string, note: string, signature: string | null, caption: string) {
  const h = signatureHeight(doc, w, confirmation, note);
  doc.setFillColor(...PANEL);
  doc.roundedRect(x, y, w, h, 3, 3, "F");
  font(doc, 10, "bold");
  doc.text("Unterschrift", x + 6, y + 8.5);
  let sy = y + 15;
  font(doc, 9, "normal");
  const conf: string[] = doc.splitTextToSize(confirmation, w - 12);
  doc.text(conf, x + 6, sy);
  sy += conf.length * LH;
  if (note) {
    font(doc, 9, "normal", WARN);
    const n: string[] = doc.splitTextToSize(note, w - 12);
    doc.text(n, x + 6, sy);
    sy += n.length * LH;
  }
  if (signature !== null) drawImage(doc, signature, "PNG", x + 6, sy, 64, 30);
  doc.setDrawColor(...INK3);
  doc.setLineWidth(0.3);
  doc.line(x + 6, sy + 32, x + w - 6, sy + 32);
  font(doc, 8.5, "normal", INK2);
  doc.text(caption, x + 6, sy + 37);
}

/* ─── Documents ─── */

export async function generateRentalPDF(rental: Rental, terms?: string): Promise<jsPDF> {
  const [logo, idFront, idBack, licence, signature] = await Promise.all([
    loadLogo(),
    safeResolve(rental.idPhotoPath),
    safeResolve(rental.idPhotoBackPath),
    safeResolve(rental.licencePhotoPath),
    safeResolve(rental.signaturePath),
  ]);
  const checkout = await resolveDamages(rental.checkoutDamages ?? []);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let y = header(
    doc, logo, "Bootsmietvertrag",
    [rental.boatName, rental.rentalFee.split(" · ")[0], rental.guestName].filter(Boolean).join(" · "),
    formatDate(rental.createdAt), rental.id.slice(0, 8).toUpperCase(),
  );

  const guest: Rows = [
    ["Name", rental.guestName],
    ["Telefon", rental.guestPhone],
    ["E-Mail", rental.guestEmail],
    ["Personen an Bord", String(rental.passengerCount)],
    ["Bootsführerschein", licenceText(rental)],
  ];
  // Older rentals carry these; new ones read them from the ID photo.
  if (rental.nationality) guest.push(["Nationalität", rental.nationality]);
  if (rental.idNumber) guest.push(["Ausweisnummer", rental.idNumber]);

  y = panelPair(doc, y, ["Mieter", guest], ["Miete", [
    ["Boot", rental.boatName],
    ["Übergabe", formatDate(rental.checkoutDate)],
    ["Rückgabe", formatDeadline(rental.returnDate)],
    ["Tankstand", rental.checkoutFuel],
    ...(rental.rentalFee ? [["Bootsmiete", amount(rental.rentalFee)] as [string, string]] : []),
    ["Kaution", `${amount(rental.depositAmount)} · ${rental.depositReceived ? "erhalten" : "nicht erhalten"}`],
  ]]);

  y = safetyPanel(doc, y, rental.safetyChecklist);

  const photos = [
    rental.idPhotoPath && { data: idFront, label: "Ausweis vorne" },
    rental.idPhotoBackPath && { data: idBack, label: "Ausweis hinten" },
    rental.licencePhotoPath && { data: licence, label: "Bootsführerschein" },
  ].filter(Boolean) as { data: string; label: string }[];
  if (photos.length) y = photoPanel(doc, y, "Ausweis", photos);

  y = damageSection(doc, "Schäden bei Übergabe", checkout, y);

  const normalized = (terms ?? "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n");
  // The page header already names the document; start at §1.
  const cleanedTerms = normalized.slice(Math.max(normalized.indexOf("1. "), 0)).trim();

  // Only claim a safety briefing took place if the checklist actually backs it up.
  const unchecked = Object.entries(rental.safetyChecklist).filter(([, c]) => !c).map(([i]) => i);
  const confirmation = unchecked.length === 0
    ? "Der Mieter bestätigt die Mietbedingungen, den Haftungsausschluss und die Sicherheitseinweisung."
    : "Der Mieter bestätigt die Mietbedingungen und den Haftungsausschluss.";
  const note = unchecked.length ? `Bei der Übergabe nicht bestätigt: ${unchecked.join(", ")}.` : "";

  // The signature follows the terms directly: in the column where they end when it fits, else full width.
  let sx = M, sw = CW;
  if (cleanedTerms) {
    doc.addPage();
    font(doc, 16, "bold");
    doc.text("Mietbedingungen", M, M + 6);
    const end = termsColumns(doc, cleanedTerms, M + 15);
    sx = M + end.col * (end.colW + end.gap);
    sw = end.colW;
    y = end.y + 5;
    if (y + signatureHeight(doc, sw, confirmation, note) > BOTTOM) { sx = M; sw = CW; y = BOTTOM; }
  }
  signatureBlock(doc, ensure(doc, y, signatureHeight(doc, sw, confirmation, note)), sx, sw, confirmation, note, rental.signaturePath ? signature : null, `${rental.guestName} · ${formatDate(rental.createdAt)} · Sjursnes`);

  footer(doc);
  return doc;
}

export async function generateReturnPDF(rental: Rental): Promise<jsPDF> {
  const [logo, checkout, checkin] = await Promise.all([
    loadLogo(),
    resolveDamages(rental.checkoutDamages ?? []),
    resolveDamages(rental.checkinDamages ?? []),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let y = header(
    doc, logo, "Rückgabeprotokoll",
    [rental.boatName, rental.guestName].filter(Boolean).join(" · "),
    formatDate(rental.actualReturn || new Date().toISOString()), rental.id.slice(0, 8).toUpperCase(),
  );

  y = panelPair(doc, y, ["Miete", [
    ["Übergabe", formatDate(rental.checkoutDate)],
    ["Rückgabe geplant", formatDeadline(rental.returnDate)],
    ["Zurückgegeben", formatDate(rental.actualReturn)],
    ...(rental.rentalFee ? [["Bootsmiete", amount(rental.rentalFee)] as [string, string]] : []),
  ]], ["Zustand", [
    ["Tank bei Übergabe", rental.checkoutFuel || "-"],
    ["Tank bei Rückgabe", rental.checkinFuel || "-"],
    ["Neue Schäden", checkin.length ? String(checkin.length) : "Keine"],
  ]]);

  // Deposit settlement, set like a receipt.
  const deposit = parseNok(rental.depositAmount);
  const deduction = parseNok(rental.depositDeduction);
  const reason = rental.depositDeductionReason;
  const legacyOpen = !rental.depositReturned && !deduction; // returns saved before settlements existed
  const h = deduction ? 44 : 38;
  y = ensure(doc, y, h);
  doc.setFillColor(...PANEL);
  doc.roundedRect(M, y, CW, h, 3, 3, "F");
  font(doc, 10, "bold");
  doc.text("Kaution", M + 6, y + 8.5);
  let ky = y + 16;
  font(doc, 9.5, "normal", INK2);
  doc.text("Kaution erhalten", M + 6, ky);
  doc.text(formatNok(deposit), PAGE_W - M - 6, ky, { align: "right" });
  if (deduction) {
    ky += 6;
    doc.text(`Abzug${reason ? ` · ${reason}` : ""}`, M + 6, ky);
    doc.text(`- ${formatNok(deduction)}`, PAGE_W - M - 6, ky, { align: "right" });
  }
  ky += 4;
  doc.setDrawColor(214, 219, 227);
  doc.setLineWidth(0.3);
  doc.line(M + 6, ky, PAGE_W - M - 6, ky);
  ky += 9;
  font(doc, 11, "bold");
  doc.text(legacyOpen ? "Noch nicht zurückgezahlt" : "Zurück an Mieter", M + 6, ky);
  font(doc, 17, "bold");
  doc.text(formatNok(Math.max(deposit - deduction, 0)), PAGE_W - M - 6, ky + 0.5, { align: "right" });
  y += h + 6;

  if (checkout.length) y = damageSection(doc, "Bekannte Schäden (Übergabe)", checkout, y);
  damageSection(doc, "Neue Schäden bei Rückgabe", checkin, y);

  footer(doc);
  return doc;
}
