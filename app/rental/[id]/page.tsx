"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { getRental, deleteRental } from "@/lib/storage";
import { Rental, RENTAL_TERMS } from "@/lib/types";
import { blobToBase64, escapeHtml, formatDate, getErrorMessage, sanitizeFilename } from "@/lib/utils";
import { generateRentalPDF, generateReturnPDF } from "@/lib/pdf";
import Button from "@/components/ui/button";
import StoredImg from "@/components/stored-img";
import { ArrowLeft, Ship, User, Shield, Camera, CreditCard, FileSignature, Download, Send, CornerDownRight, Trash2 } from "lucide-react";

const STATUS_LABELS: Record<Rental["status"], string> = { active: "Unterwegs", completed: "Abgeschlossen", cancelled: "Storniert" };

export default function RentalDetail() {
  const router = useRouter();
  const params = useParams();
  const [rental, setRental] = useState<Rental | null>(null);
  const [sending, setSending] = useState(false);
  const [sentType, setSentType] = useState<"rental" | "return" | null>(null);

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

  const downloadRentalPDF = async () => {
    const doc = await generateRentalPDF(rental, RENTAL_TERMS);
    doc.save(`sommarbukt-uebergabe-${sanitizeFilename(rental.guestName)}-${rental.id.slice(0, 8)}.pdf`);
  };

  const downloadReturnPDF = async () => {
    const doc = await generateReturnPDF(rental);
    doc.save(`sommarbukt-rueckgabe-${sanitizeFilename(rental.guestName)}-${rental.id.slice(0, 8)}.pdf`);
  };

  const sendPDF = async (type: "rental" | "return") => {
    if (!rental.guestEmail) return;
    setSending(true);
    try {
      const doc = type === "rental" ? await generateRentalPDF(rental, RENTAL_TERMS) : await generateReturnPDF(rental);
      const blob = doc.output("blob");
      const base64 = await blobToBase64(blob);
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: rental.guestEmail,
          subject: type === "rental"
            ? `Sommarbukt Bootsmietvertrag - ${rental.boatName}`
            : `Sommarbukt Rückgabeprotokoll - ${rental.boatName}`,
          html: `<p>Hallo ${escapeHtml(rental.guestName)},</p><p>im Anhang findest du ${type === "rental" ? "deinen Bootsmietvertrag" : "das Rückgabeprotokoll"}.</p><p>Viele Grüße<br>Dein Sommarbukt-Team</p>`,
          pdfBase64: base64,
          pdfFilename: `sommarbukt-${type === "rental" ? "uebergabe" : "rueckgabe"}-${rental.id.slice(0, 8)}.pdf`,
        }),
      });
      if (res.ok) setSentType(type);
      else {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Die E-Mail konnte nicht gesendet werden.");
      }
    } catch (error) {
      alert(`${getErrorMessage(error)} Lade das PDF herunter und verschicke es selbst.`);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async () => {
    if (confirm("Diese Miete endgültig löschen?")) {
      try {
        await deleteRental(rental.id);
        router.push("/");
      } catch (error) {
        alert(getErrorMessage(error));
      }
    }
  };

  return (
    <div className="py-6 space-y-6 pb-24">
      <div className="flex items-center gap-3">
        <button onClick={() => router.push("/")} aria-label="Zurück" className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center"><ArrowLeft className="w-5 h-5" /></button>
        <div className="flex-1">
          <h1 className="text-xl font-bold">{rental.guestName}</h1>
          <p className="text-sm text-gray-500">{rental.boatName} · {formatDate(rental.createdAt)}</p>
        </div>
        <span className={`text-xs font-medium px-3 py-1 rounded-full ${rental.status === "active" ? "bg-blue-50 text-blue-600" : "bg-green-50 text-green-600"}`}>
          {STATUS_LABELS[rental.status]}
        </span>
      </div>

      {/* Info cards */}
      <Card icon={<User className="w-5 h-5" />} title="Gast">
        <Row label="Telefon" value={rental.guestPhone} />
        <Row label="E-Mail" value={rental.guestEmail} />
        <Row label="Nationalität" value={rental.nationality} />
        <Row label="Ausweisnr." value={rental.idNumber} />
        <Row label="Personen" value={String(rental.passengerCount)} />
        <Row label="Führerschein" value={rental.licenceNumber || "Keiner"} />
        <Row label="Vor 1980 geboren" value={rental.bornBefore1980 ? "Ja" : "Nein"} />
        {(rental.idPhotoPath || rental.idPhotoBackPath) && (
          <div className="flex gap-2 mt-3">
            {rental.idPhotoPath && <StoredImg path={rental.idPhotoPath} className="rounded-lg flex-1 max-w-[48%] object-cover" />}
            {rental.idPhotoBackPath && <StoredImg path={rental.idPhotoBackPath} className="rounded-lg flex-1 max-w-[48%] object-cover" />}
          </div>
        )}
      </Card>

      <Card icon={<Ship className="w-5 h-5" />} title="Miete">
        <Row label="Boot" value={rental.boatName} />
        <Row label="Übergabe" value={formatDate(rental.checkoutDate)} />
        <Row label="Rückgabe geplant" value={formatDate(rental.returnDate)} />
        {rental.actualReturn && <Row label="Zurückgegeben" value={formatDate(rental.actualReturn)} />}
      </Card>

      <Card icon={<Shield className="w-5 h-5" />} title="Sicherheits-Check">
        {Object.entries(rental.safetyChecklist).map(([item, ok]) => (
          <div key={item} className="flex items-center gap-2 py-1">
            <span className={ok ? "text-green-500" : "text-red-500"}>{ok ? "✓" : "✗"}</span>
            <span className="text-sm">{item}</span>
          </div>
        ))}
      </Card>

      <Card icon={<Camera className="w-5 h-5" />} title="Zustand bei Übergabe">
        <Row label="Tankstand" value={rental.checkoutFuel} />
        <Row label="Dokumentierte Schäden" value={String((rental.checkoutDamages ?? []).length)} />
      </Card>

      <Card icon={<CreditCard className="w-5 h-5" />} title="Kaution">
        {rental.rentalFee ? <Row label="Bootsmiete" value={rental.rentalFee} /> : null}
        <Row label="Kaution" value={rental.depositAmount} />
        <Row label="Kaution erhalten" value={rental.depositReceived ? "✓ Ja" : "✗ Nein"} />
        {rental.status === "completed" && <Row label="Kaution zurückgezahlt" value={rental.depositReturned ? "✓ Ja" : "✗ Nein"} />}
        {rental.status === "completed" && rental.depositDeduction ? <Row label="Abzug" value={rental.depositDeduction} /> : null}
      </Card>

      <Card icon={<FileSignature className="w-5 h-5" />} title="Unterschrift">
        {rental.signaturePath && <StoredImg path={rental.signaturePath} className="h-20 mt-2" />}
        <div className="mt-2 text-sm text-gray-500">{rental.guestName} — {formatDate(rental.createdAt)}</div>
      </Card>

      {/* Return info if completed */}
      {rental.status === "completed" && (
        <Card icon={<Camera className="w-5 h-5" />} title="Zustand bei Rückgabe">
          <Row label="Tankstand" value={rental.checkinFuel} />
          <Row label="Neue Schäden" value={String((rental.checkinDamages ?? []).length)} />
        </Card>
      )}

      {/* Actions */}
      <div className="space-y-3">
        {rental.status === "active" && (
          <Button size="lg" onClick={() => router.push(`/rental/${rental.id}/return`)}>
            <CornerDownRight className="w-5 h-5 mr-2" /> Rückgabe starten
          </Button>
        )}

        <Button size="lg" variant="secondary" onClick={downloadRentalPDF}>
          <Download className="w-5 h-5 mr-2" /> Übergabe-PDF herunterladen
        </Button>

        {rental.status === "completed" && (
          <Button size="lg" variant="secondary" onClick={downloadReturnPDF}>
            <Download className="w-5 h-5 mr-2" /> Rückgabe-PDF herunterladen
          </Button>
        )}

        {rental.guestEmail && (
          <Button size="lg" variant="secondary" onClick={() => sendPDF(rental.status === "completed" ? "return" : "rental")} disabled={sending || sentType === (rental.status === "completed" ? "return" : "rental")}>
            <Send className="w-5 h-5 mr-2" /> {sentType === (rental.status === "completed" ? "return" : "rental") ? "Gesendet ✓" : sending ? "Wird gesendet…" : "PDF an Gast senden"}
          </Button>
        )}

        <Button size="lg" variant="danger" onClick={handleDelete}>
          <Trash2 className="w-5 h-5 mr-2" /> Miete löschen
        </Button>
      </div>
    </div>
  );
}

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-100 p-5">
      <div className="flex items-center gap-2 mb-3 text-brand">
        {icon}
        <h3 className="font-semibold">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-1.5 border-b border-gray-50 last:border-0">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-right">{value || "—"}</span>
    </div>
  );
}
