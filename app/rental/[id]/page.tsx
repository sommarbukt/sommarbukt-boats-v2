"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { getRental, deleteRental } from "@/lib/storage";
import { Rental, RENTAL_TERMS } from "@/lib/types";
import { blobToBase64, cn, escapeHtml, formatDate, formatDeadline, formatNok, getErrorMessage, parseNok, sanitizeFilename } from "@/lib/utils";
import { generateRentalPDF, generateReturnPDF } from "@/lib/pdf";
import Button, { IconButton } from "@/components/ui/button";
import Sheet from "@/components/ui/sheet";
import StoredImg from "@/components/stored-img";
import { ArrowLeft, Download, MoreHorizontal, Send, Trash2, X, Check } from "lucide-react";

const STATUS_LABELS: Record<Rental["status"], string> = { active: "Unterwegs", completed: "Abgeschlossen", cancelled: "Storniert" };

export default function RentalDetail() {
  const router = useRouter();
  const params = useParams();
  const [rental, setRental] = useState<Rental | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sentType, setSentType] = useState<"rental" | "return" | null>(null);
  const [menu, setMenu] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await getRental(params.id as string);
        if (!r) { router.push("/"); return; }
        setRental(r);
      } catch (error) {
        alert(getErrorMessage(error));
        router.push("/");
      }
    })();
  }, [params.id, router]);

  if (!rental) return null;

  const completed = rental.status === "completed";
  const docType: "rental" | "return" = completed ? "return" : "rental";
  const makePdf = (type: "rental" | "return") => type === "rental" ? generateRentalPDF(rental, RENTAL_TERMS) : generateReturnPDF(rental);

  const download = async (type: "rental" | "return") => {
    setBusy(type);
    try {
      const doc = await makePdf(type);
      doc.save(`sommarbukt-${type === "rental" ? "uebergabe" : "rueckgabe"}-${sanitizeFilename(rental.guestName)}-${rental.id.slice(0, 8)}.pdf`);
    } catch (e) {
      alert(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const sendPDF = async () => {
    if (!rental.guestEmail) return;
    setBusy("send");
    try {
      const doc = await makePdf(docType);
      const base64 = await blobToBase64(doc.output("blob"));
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: rental.guestEmail,
          subject: docType === "rental"
            ? `Sommarbukt Bootsmietvertrag - ${rental.boatName}`
            : `Sommarbukt Rückgabeprotokoll - ${rental.boatName}`,
          html: `<p>Hallo ${escapeHtml(rental.guestName)},</p><p>im Anhang findest du ${docType === "rental" ? "deinen Bootsmietvertrag" : "das Rückgabeprotokoll"}.</p><p>Viele Grüße<br>Dein Sommarbukt-Team</p>`,
          pdfBase64: base64,
          pdfFilename: `sommarbukt-${docType === "rental" ? "uebergabe" : "rueckgabe"}-${rental.id.slice(0, 8)}.pdf`,
        }),
      });
      if (res.ok) setSentType(docType);
      else {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Die E-Mail konnte nicht gesendet werden.");
      }
    } catch (error) {
      alert(`${getErrorMessage(error)} Lade das PDF herunter und verschicke es selbst.`);
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Diese Miete endgültig löschen? Fotos und Unterschrift werden mitgelöscht.")) return;
    try {
      await deleteRental(rental.id);
      router.push("/");
    } catch (error) {
      alert(getErrorMessage(error));
    }
  };

  const deposit = parseNok(rental.depositAmount);
  const deduction = parseNok(rental.depositDeduction);
  const licence = rental.birthYear
    ? `Jahrgang ${rental.birthYear}${rental.bornBefore1980 ? ", nicht nötig" : ""}`
    : rental.bornBefore1980 ? "vor 1980 geboren" : rental.licenceNumber || (rental.licencePhotoPath ? "Foto" : "-");
  const photos = [
    { path: rental.idPhotoPath, label: "Ausweis vorne" },
    { path: rental.idPhotoBackPath, label: "Ausweis hinten" },
    { path: rental.licencePhotoPath, label: "Führerschein" },
    { path: rental.signaturePath, label: "Unterschrift" },
  ].filter(p => p.path);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Wide screens: back · name · status · more in one row. */}
      <header className="lg:flex lg:items-center lg:gap-4 lg:px-8 lg:pb-5 lg:pt-6">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7 lg:contents">
          <IconButton label="Zurück" onClick={() => router.push("/")}><ArrowLeft className="h-5 w-5" /></IconButton>
          <IconButton label="Mehr" onClick={() => setMenu(true)} className="lg:order-2"><MoreHorizontal className="h-5 w-5" /></IconButton>
        </div>
        <div className="lg:flex lg:min-w-0 lg:flex-1 lg:items-baseline lg:gap-3">
          <h1 className="truncate px-5 pt-4 text-[32px] sm:px-8 sm:pt-6 sm:text-[40px] font-extrabold leading-tight tracking-[-0.035em] lg:p-0 lg:text-[32px]">{rental.guestName || "Ohne Namen"}</h1>
          <p className="px-5 pb-4 text-[16px] text-ink-2 sm:px-8 sm:pb-6 sm:text-[18px] lg:shrink-0 lg:p-0 lg:text-[17px]">
            {rental.boatName} · <span className={cn(rental.status === "active" && "font-semibold text-fjord")}>{STATUS_LABELS[rental.status]}</span>
          </p>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 gap-3 overflow-y-auto px-5 pb-4 sm:grid-cols-2 sm:gap-4 sm:px-8 sm:pb-5 lg:grid-cols-3">
        {/* Below lg the column wrappers dissolve (contents) and the groups flow in the 2-column grid. */}
        <div className="contents lg:flex lg:flex-col lg:gap-4">
        <Group title="Mieter" rows={[
          ["Telefon", rental.guestPhone],
          ["E-Mail", rental.guestEmail],
          ["Personen", String(rental.passengerCount)],
          ["Führerschein", licence],
        ]} />
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-4">
        <Group title="Miete" rows={[
          ["Übergabe", formatDate(rental.checkoutDate)],
          ["Rückgabe", formatDeadline(rental.returnDate)],
          ...(rental.actualReturn ? [["Zurück", formatDate(rental.actualReturn)] as [string, string]] : []),
          ...(rental.rentalFee ? [["Bootsmiete", rental.rentalFee] as [string, string]] : []),
        ]} />
        <Group title="Kaution" rows={[
          ["Kaution", `${formatNok(deposit)}${rental.depositReceived ? "" : " (nicht erhalten)"}`],
          ...(completed ? [
            ["Abzug", deduction ? `${formatNok(deduction)}${rental.depositDeductionReason ? ` · ${rental.depositDeductionReason}` : ""}` : "keiner"],
            ["Zurück an Mieter", formatNok(Math.max(deposit - deduction, 0))],
          ] as [string, string][] : []),
        ]} />
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-4">
        <Group title="Zustand" rows={[
          ["Tank Übergabe", rental.checkoutFuel || "-"],
          ["Schäden Übergabe", String(rental.checkoutDamages.length)],
          ...(completed ? [
            ["Tank Rückgabe", rental.checkinFuel || "-"],
            ["Neue Schäden", String(rental.checkinDamages.length)],
          ] as [string, string][] : []),
        ]} />
        {photos.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4 lg:gap-2">
            {photos.map(p => (
              <button key={p.path} type="button" onClick={() => setLightbox(p.path)} className="glass overflow-hidden p-2 text-left lg:p-1.5">
                <StoredImg path={p.path} className="h-24 w-full rounded-2xl bg-white object-cover lg:h-16 lg:rounded-xl" />
                <span className="block px-1 pt-1.5 text-[14px] leading-tight text-ink-2 lg:text-[12px]">{p.label}</span>
              </button>
            ))}
          </div>
        )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 px-5 pb-5 pt-1 sm:flex-nowrap sm:px-8 sm:pb-8">
        <Button size="lg" variant="glass" className="min-w-[9rem] flex-1" onClick={() => download("rental")} disabled={!!busy}>
          <Download className="h-5 w-5" /> {busy === "rental" ? "Erstellt…" : "Übergabe-PDF"}
        </Button>
        {completed && (
          <Button size="lg" variant="glass" className="min-w-[9rem] flex-1" onClick={() => download("return")} disabled={!!busy}>
            <Download className="h-5 w-5" /> {busy === "return" ? "Erstellt…" : "Rückgabe-PDF"}
          </Button>
        )}
        {rental.status === "active" ? (
          <Button size="lg" className="w-full flex-1 sm:w-auto" onClick={() => router.push(`/rental/${rental.id}/return`)}>Rückgabe starten</Button>
        ) : rental.guestEmail ? (
          <Button size="lg" className="w-full flex-1 sm:w-auto" onClick={sendPDF} disabled={!!busy || sentType === docType}>
            {sentType === docType ? <><Check className="h-5 w-5" /> Gesendet</> : busy === "send" ? "Sendet…" : <><Send className="h-5 w-5" /> An Mieter senden</>}
          </Button>
        ) : null}
      </div>

      {menu && (
        <Sheet title="Mehr" onClose={() => setMenu(false)}>
          <div className="glass divide-y divide-ink/[.07] overflow-hidden">
            {rental.status === "active" && rental.guestEmail && (
              <button type="button" onClick={() => { setMenu(false); sendPDF(); }} className="flex min-h-[64px] w-full items-center gap-4 px-5 text-left text-[18px] font-medium hover:bg-white/40">
                <Send className="h-5 w-5 text-ink-2" /> Übergabe-PDF an Mieter senden
              </button>
            )}
            <button type="button" onClick={handleDelete} className="flex min-h-[64px] w-full items-center gap-4 px-5 text-left text-[18px] font-medium text-danger hover:bg-white/40">
              <Trash2 className="h-5 w-5" /> Miete löschen
            </button>
          </div>
        </Sheet>
      )}

      {lightbox && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/90" onClick={() => setLightbox(null)}>
          <button type="button" aria-label="Schließen" className="absolute right-5 top-5 grid h-12 w-12 place-items-center rounded-full bg-white/15"><X className="h-6 w-6 text-white" /></button>
          <StoredImg path={lightbox} className="max-h-[90dvh] max-w-full bg-white object-contain" />
        </div>
      )}
    </div>
  );
}

function Group({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section className="glass overflow-hidden">
      <h2 className="px-5 pb-1 pt-4 text-[18px] font-bold">{title}</h2>
      <dl className="divide-y divide-ink/[.07]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex min-h-[48px] items-center gap-3 px-5 py-2 text-[16px]">
            <dt className="shrink-0 text-ink-2">{k}</dt>
            <dd className="flex-1 break-words text-right font-medium">{v || "-"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
