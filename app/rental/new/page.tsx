"use client";
import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Rental, RENTAL_TERMS, SAFETY_ITEMS, FUEL_LEVELS, newRental } from "@/lib/types";
import { saveRental, getRentals, getBoatDamages, getBoats } from "@/lib/storage";
import { blobToBase64, escapeHtml, formatDate, getErrorMessage, isValidEmail, sanitizeFilename } from "@/lib/utils";
import { readAndCompressImage } from "@/lib/image";
import { generateRentalPDF } from "@/lib/pdf";
import { uploadDataUrl } from "@/lib/upload";
import StoredImg from "@/components/stored-img";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Field from "@/components/ui/field";
import Checkbox from "@/components/ui/checkbox";
import SignaturePad from "@/components/signature-pad";
import DamageReport from "@/components/damage-report";
import PaymentQR from "@/components/payment-qr";
import { ArrowLeft, ArrowRight, User, Ship, Shield, AlertCircle, CreditCard, FileSignature, Check, Send, Download, Camera } from "lucide-react";

const STEPS = [
  { title: "Gast", icon: User },
  { title: "Miete", icon: Ship },
  { title: "Sicherheit", icon: Shield },
  { title: "Zustand", icon: AlertCircle },
  { title: "Kaution", icon: CreditCard },
  { title: "Unterschrift", icon: FileSignature },
  { title: "Fertig", icon: Check },
];
const DRAFT_KEY = "rental-draft";
const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export default function RentalWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [rental, setRental] = useState<Rental>(newRental());
  const [boats, setBoats] = useState<{id:string;name:string;available:boolean}[]>([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [restored, setRestored] = useState(false);

  // Restore an unfinished rental, e.g. after Android killed the tab while the camera was open.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
      const started = d && (d.step > 0 || d.rental?.idPhotoPath || d.rental?.guestName);
      if (started && Date.now() - d.savedAt < DRAFT_MAX_AGE_MS && d.step < 6) {
        setRental(d.rental);
        setStep(d.step);
        setSignatureDataUrl(d.signatureDataUrl ?? "");
        setRestored(true);
      }
    } catch {}
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    try {
      if (step >= 6) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), step, rental, signatureDataUrl }));
    } catch {}
  }, [draftLoaded, step, rental, signatureDataUrl]);

  const startOver = () => {
    try { localStorage.removeItem(DRAFT_KEY); } catch {}
    setRental(newRental());
    setStep(0);
    setSignatureDataUrl("");
    setRestored(false);
  };

  useEffect(() => {
    (async () => {
      try {
        const [allBoats, storedRentals] = await Promise.all([getBoats(), getRentals()]);

        const activeBoatIds = new Set(
          storedRentals
            .filter(r => r.status === "active")
            .map(r => r.boatId)
            .filter(Boolean)
        );

        const boatsWithAvailability = allBoats.map(b => ({
          ...b,
          available: !activeBoatIds.has(b.id),
        }));

        setBoats(boatsWithAvailability);
      } catch (error) {
        alert(getErrorMessage(error));
      }
    })();
  }, []);


  const update = useCallback((patch: Partial<Rental>) => {
    setRental(prev => ({ ...prev, ...patch }));
  }, []);

  const updateChecklist = useCallback((item: string, val: boolean) => {
    setRental(prev => ({ ...prev, safetyChecklist: { ...prev.safetyChecklist, [item]: val } }));
  }, []);

  const [boatDamages, setBoatDamages] = useState<import("@/lib/types").Damage[]>([]);
  const refreshBoatDamages = useCallback(async () => {
    try { setBoatDamages(rental.boatId ? await getBoatDamages(rental.boatId) : []); }
    catch (e) { alert(getErrorMessage(e)); }
  }, [rental.boatId]);
  useEffect(() => { refreshBoatDamages(); }, [refreshBoatDamages]);

  const canNext = (): boolean => {
    switch (step) {
      case 0: return !!(rental.guestName && rental.guestPhone && isValidEmail(rental.guestEmail) && rental.idPhotoPath && (rental.bornBefore1980 || rental.licenceNumber));
      case 1: return !!(rental.boatId && rental.returnDate && rental.returnDate > rental.checkoutDate);
      case 2: return true;
      case 3: return true;
      case 4: return !!(rental.depositAmount && rental.depositReceived);
      case 5: return !!signatureDataUrl;
      default: return true;
    }
  };

  const complete = async () => {
    if (saving) return;
    setSaving(true);
    let saved = false;
    try {
      let toSave = rental;
      // Skip re-upload on retry: storage has no overwrite (UPDATE) policy.
      if (signatureDataUrl && !rental.signaturePath) {
        const signaturePath = await uploadDataUrl(signatureDataUrl, "signatures", `${rental.id}.png`);
        toSave = { ...rental, signaturePath };
        setRental(toSave);
      }
      // Save first: the PDF re-downloads every photo, and a network drop there must not lose the rental.
      await saveRental(toSave);
      saved = true;
      const doc = await generateRentalPDF(toSave, RENTAL_TERMS);
      const blob = new Blob([doc.output("arraybuffer")], { type: "application/pdf" });
      setPdfBlob(blob);
      setStep(6);
    } catch (err) {
      console.error("Could not complete rental:", err);
      alert(saved
        ? `Die Miete ist gespeichert, aber das PDF konnte nicht erstellt werden: ${getErrorMessage(err)} Tippe noch einmal auf „Miete abschließen“.`
        : getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const downloadPDF = () => {
    if (!pdfBlob) return;
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sommarbukt-uebergabe-${sanitizeFilename(rental.guestName)}-${rental.id.slice(0, 8)}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const sendEmail = async () => {
    if (!pdfBlob || !rental.guestEmail) return;
    setSending(true);
    try {
      const base64 = await blobToBase64(pdfBlob);
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: rental.guestEmail,
          subject: `Sommarbukt Bootsmietvertrag - ${rental.boatName}`,
          html: `<p>Hallo ${escapeHtml(rental.guestName)},</p><p>im Anhang findest du deinen Bootsmietvertrag.</p><p>Boot: ${escapeHtml(rental.boatName)}<br>Übergabe: ${escapeHtml(formatDate(rental.checkoutDate))}<br>Rückgabe: ${escapeHtml(formatDate(rental.returnDate))}</p><p>Denk dran: Vor der Rückgabe volltanken.</p><p>Petri Heil und eine gute Zeit auf dem Fjord!<br>Dein Sommarbukt-Team</p>`,
          pdfBase64: base64,
          pdfFilename: `sommarbukt-uebergabe-${rental.id.slice(0, 8)}.pdf`,
        }),
      });
      if (res.ok) setSent(true);
      else {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || (res.status === 413 ? "Das PDF ist zu groß für eine E-Mail." : "Die E-Mail konnte nicht gesendet werden."));
      }
    } catch (e) {
      alert(`${getErrorMessage(e)} Du kannst das PDF herunterladen und selbst verschicken.`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="py-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => step === 0 ? router.push("/") : setStep(s => s - 1)} className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center transition">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold">Neue Miete</h1>
          {step < 6 && <p className="text-sm text-gray-500">Schritt {step + 1} von 6 · {STEPS[step].title}</p>}
        </div>
      </div>

      {restored && step < 6 && (
        <div className="flex items-center justify-between gap-3 mb-4 px-4 py-3 rounded-xl bg-amber-50 text-sm text-amber-800">
          <span>Angefangene Miete wiederhergestellt.</span>
          <button onClick={startOver} className="font-medium underline">Neu beginnen</button>
        </div>
      )}

      {/* Progress */}
      {step < 6 && (
        <div className="flex gap-1.5 mb-8">
          {STEPS.slice(0, 6).map((_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full transition-all ${i <= step ? "bg-brand" : "bg-gray-200"}`} />
          ))}
        </div>
      )}

      {/* Steps */}
      <div className="step-enter">
        {step === 0 && <StepGuest rental={rental} update={update} />}
        {step === 1 && <StepRental rental={rental} update={update} boats={boats} />}
        {step === 2 && <StepSafety rental={rental} updateChecklist={updateChecklist} />}
        {step === 3 && <StepCondition rental={rental} update={update} boatDamages={boatDamages} onRepaired={refreshBoatDamages} />}
        {step === 4 && <StepPayment rental={rental} update={update} />}
        {step === 5 && <StepSign rental={rental} update={update} terms={RENTAL_TERMS} signatureDataUrl={signatureDataUrl} setSignatureDataUrl={setSignatureDataUrl} />}
        {step === 6 && <StepDone rental={rental} downloadPDF={downloadPDF} sendEmail={sendEmail} sending={sending} sent={sent} />}
      </div>

      {/* Navigation */}
      {step < 6 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 p-4">
          <div className="max-w-3xl mx-auto flex gap-3">
            {step > 0 && (
              <Button variant="secondary" size="lg" onClick={() => setStep(s => s - 1)} className="w-auto px-6">
                <ArrowLeft className="w-4 h-4 mr-2" /> Zurück
              </Button>
            )}
            {step < 5 ? (
              <Button size="lg" onClick={() => setStep(s => s + 1)} disabled={!canNext()} className="flex-1 w-auto">
                Weiter <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button size="lg" onClick={complete} disabled={!canNext() || saving} className="flex-1 w-auto">
                {saving ? "Speichern…" : <>Miete abschließen <Check className="w-4 h-4 ml-2" /></>}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Step Components ─── */

function StepGuest({ rental, update }: { rental: Rental; update: (p: Partial<Rental>) => void }) {
  const [uploading, setUploading] = useState<"front" | "back" | null>(null);

  const uploadId = async (input: HTMLInputElement, side: "front" | "back") => {
    const file = input.files?.[0];
    if (!file) return;
    setUploading(side);
    try {
      const dataUrl = await readAndCompressImage(file, { maxSize: 1000, quality: 0.72 });
      // Unique name per shot: storage has no overwrite (UPDATE) policy, so "Neu aufnehmen" to the same name fails.
      const path = await uploadDataUrl(dataUrl, "id-photos", `${rental.id}/id-${side}-${crypto.randomUUID()}.jpg`);
      update(side === "front" ? { idPhotoPath: path } : { idPhotoBackPath: path });
    } catch (err) {
      alert(`Foto-Upload fehlgeschlagen: ${getErrorMessage(err)} Bitte noch einmal versuchen.`);
    } finally {
      setUploading(null);
      input.value = "";
    }
  };

  return (
    <div className="space-y-5 pb-24">
      <p className="text-sm text-gray-500">Fotografiere den Ausweis des Gastes, damit sind Name und Adresse erfasst. Dann nur noch Telefon und E-Mail eintragen.</p>

      {/* ID Photo Front */}
      <div>
        <label className="block text-sm font-medium text-gray-600 mb-2">Ausweis / Reisepass – Vorderseite *</label>
        {rental.idPhotoPath ? (
          <div className="relative rounded-xl overflow-hidden border border-gray-200">
            <StoredImg path={rental.idPhotoPath} className="w-full h-48 object-cover" />
            <button
              onClick={() => update({ idPhotoPath: "" })}
              className="absolute top-3 right-3 px-3 py-1.5 bg-black/60 text-white text-sm rounded-lg"
            >
              Neu aufnehmen
            </button>
          </div>
        ) : (
          <label className="flex flex-col items-center justify-center h-40 rounded-xl border-2 border-dashed border-brand/30 bg-brand/5 cursor-pointer hover:bg-brand/10 transition">
            <Camera className="w-8 h-8 text-brand mb-2" />
            <span className="text-brand font-medium">{uploading === "front" ? "Lädt hoch…" : "Tippen, um die Vorderseite zu fotografieren"}</span>
            <input type="file" accept="image/*" capture="environment" className="hidden" disabled={!!uploading} onChange={e => uploadId(e.target, "front")} />
          </label>
        )}
      </div>

      {/* ID Photo Back */}
      <div>
        <label className="block text-sm font-medium text-gray-600 mb-2">Ausweis – Rückseite <span className="text-gray-400 font-normal">(optional, bei Personalausweisen empfohlen)</span></label>
        {rental.idPhotoBackPath ? (
          <div className="relative rounded-xl overflow-hidden border border-gray-200">
            <StoredImg path={rental.idPhotoBackPath} className="w-full h-48 object-cover" />
            <button
              onClick={() => update({ idPhotoBackPath: "" })}
              className="absolute top-3 right-3 px-3 py-1.5 bg-black/60 text-white text-sm rounded-lg"
            >
              Neu aufnehmen
            </button>
          </div>
        ) : (
          <label className="flex flex-col items-center justify-center h-40 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 cursor-pointer hover:bg-gray-100 transition">
            <Camera className="w-8 h-8 text-gray-400 mb-2" />
            <span className="text-gray-500 font-medium">{uploading === "back" ? "Lädt hoch…" : "Tippen, um die Rückseite zu fotografieren"}</span>
            <input type="file" accept="image/*" capture="environment" className="hidden" disabled={!!uploading} onChange={e => uploadId(e.target, "back")} />
          </label>
        )}
      </div>

      <Field label="Vollständiger Name *">
        <Input value={rental.guestName} onChange={e => update({ guestName: e.target.value })} placeholder="Wie im Ausweis" />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Telefon *">
          <Input type="tel" value={rental.guestPhone} onChange={e => update({ guestPhone: e.target.value })} placeholder="+49..." />
        </Field>
        <Field label="E-Mail *">
          <Input type="email" value={rental.guestEmail} onChange={e => update({ guestEmail: e.target.value })} placeholder="gast@beispiel.de" />
          {rental.guestEmail && !isValidEmail(rental.guestEmail) && (
            <p className="mt-1 text-xs text-red-500">Bitte eine gültige E-Mail-Adresse eingeben.</p>
          )}
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Nationalität">
          <Input value={rental.nationality} onChange={e => update({ nationality: e.target.value })} placeholder="z. B. deutsch" />
        </Field>
        <Field label="Ausweisnummer" optional>
          <Input value={rental.idNumber} onChange={e => update({ idNumber: e.target.value })} placeholder="Pass- / Ausweisnr." />
        </Field>
      </div>

      <Field label="Personen an Bord (inkl. Mieter)">
        <div className="flex items-center gap-4">
          <button className="w-12 h-12 rounded-xl border border-gray-200 text-xl font-bold hover:bg-gray-100 transition" onClick={() => update({ passengerCount: Math.max(1, rental.passengerCount - 1) })}>−</button>
          <span className="text-2xl font-bold w-10 text-center">{rental.passengerCount}</span>
          <button className="w-12 h-12 rounded-xl border border-gray-200 text-xl font-bold hover:bg-gray-100 transition" onClick={() => update({ passengerCount: Math.min(4, rental.passengerCount + 1) })}>+</button>
        </div>
      </Field>

      <Checkbox
        checked={rental.bornBefore1980}
        onChange={v => update({ bornBefore1980: v })}
        label="Vor 1980 geboren (kein Bootsführerschein nötig)"
      />

      <Field label="Bootsführerschein">
        <Input
          value={rental.licenceNumber}
          onChange={e => update({ licenceNumber: e.target.value, hasLicence: e.target.value.length > 0 })}
          placeholder="Führerscheinnummer (leer lassen, wenn keiner)"
        />
      </Field>

      {!rental.bornBefore1980 && !rental.licenceNumber && (
        <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
          Zum Weitermachen „Vor 1980 geboren“ ankreuzen oder eine Führerscheinnummer eintragen.
        </p>
      )}
    </div>
  );
}

function StepRental({ rental, update, boats }: { rental: Rental; update: (p: Partial<Rental>) => void; boats: {id:string;name:string;available:boolean}[] }) {
  return (
    <div className="space-y-5 pb-24">
      <Field label="Boot *">
        <Select value={rental.boatId} onChange={e => {
          const boat = boats.find(b => b.id === e.target.value);
          update({ boatId: e.target.value, boatName: boat?.name || "" });
        }}>
          <option value="">Boot wählen…</option>
          {boats
  .filter(b => b.available)
  .map(b => (
    <option key={b.id} value={b.id}>
      {b.name}
    </option>
  ))}
        </Select>
      </Field>

      <Field label="Übergabe (Datum und Uhrzeit)">
        <Input type="datetime-local" value={rental.checkoutDate} onChange={e => update({ checkoutDate: e.target.value })} />
      </Field>

      <Field label="Rückgabe *">
        <Input type="datetime-local" value={rental.returnDate} onChange={e => update({ returnDate: e.target.value })} />
      </Field>
    </div>
  );
}

function StepSafety({ rental, updateChecklist }: { rental: Rental; updateChecklist: (item: string, val: boolean) => void }) {
  const allChecked = Object.values(rental.safetyChecklist).every(Boolean);
  return (
    <div className="space-y-2 pb-24">
      <p className="text-sm text-gray-500 mb-4">Jeden Punkt vor der Abfahrt mit dem Gast durchgehen.</p>
      {SAFETY_ITEMS.map(item => (
        <Checkbox key={item} checked={rental.safetyChecklist[item] || false} onChange={v => updateChecklist(item, v)} label={item} />
      ))}
      {allChecked && (
        <div className="mt-4 p-3 rounded-xl bg-green-50 text-green-700 text-sm font-medium text-center">✓ Alle Sicherheitspunkte bestätigt</div>
      )}
    </div>
  );
}

function StepCondition({ rental, update, boatDamages, onRepaired }: { rental: Rental; update: (p: Partial<Rental>) => void; boatDamages: import("@/lib/types").Damage[]; onRepaired: () => void }) {
  return (
    <div className="space-y-5 pb-24">
      <DamageReport
        existingDamages={boatDamages}
        boatId={rental.boatId}
        damages={rental.checkoutDamages}
        onChange={(damages) => update({ checkoutDamages: damages })}
        onRepaired={onRepaired}
      />
      <Field label="Tankstand">
        <Select value={rental.checkoutFuel} onChange={e => update({ checkoutFuel: e.target.value })}>
          {FUEL_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
        </Select>
      </Field>
    </div>
  );
}

function StepPayment({ rental, update }: { rental: Rental; update: (p: Partial<Rental>) => void }) {
  return (
    <div className="space-y-5 pb-24">
      <p className="text-sm text-gray-500">Bootsmiete eintragen und bestätigen, dass die Kaution eingegangen ist.</p>

      <Field label="Bootsmiete" optional>
        <Input value={rental.rentalFee} onChange={e => update({ rentalFee: e.target.value })} placeholder="z. B. 8000 NOK" />
      </Field>

      <Field label="Kaution">
        <Select value={rental.depositAmount} onChange={e => update({ depositAmount: e.target.value })}>
          <option value="">Kaution wählen…</option>
          <option value="5000 NOK">5.000 NOK</option>
          <option value="10000 NOK">10.000 NOK</option>
        </Select>
      </Field>

      <div className="space-y-1 mt-4 p-4 bg-gray-50 rounded-xl">
        <Checkbox checked={rental.depositReceived} onChange={v => update({ depositReceived: v })} label="Kaution erhalten" />
      </div>

      <PaymentQR />
    </div>
  );
}

function StepSign({ rental, update, terms, signatureDataUrl, setSignatureDataUrl }: { rental: Rental; update: (p: Partial<Rental>) => void; terms: string; signatureDataUrl: string; setSignatureDataUrl: (v: string) => void }) {
  const [showFullContract, setShowFullContract] = useState(false);

  return (
    <div className="space-y-5 pb-24">
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-medium text-gray-600">Mietbedingungen</label>
          <button
            onClick={() => setShowFullContract(true)}
            className="text-xs text-brand font-medium underline"
          >
            Vollbild
          </button>
        </div>
        <div className="max-h-48 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700 whitespace-pre-line">
          {terms}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-600 mb-2">Unterschrift des Gastes *</label>
        <SignaturePad value={signatureDataUrl} onChange={setSignatureDataUrl} />
      </div>

      {showFullContract && (
        <div className="fixed inset-0 z-50 bg-white flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white sticky top-0">
            <span className="font-semibold text-base">Mietbedingungen</span>
            <button
              onClick={() => setShowFullContract(false)}
              className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-xl font-bold text-gray-500"
            >
              ✕
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5 text-sm text-gray-700 whitespace-pre-line leading-relaxed">
            {terms}
          </div>
        </div>
      )}
    </div>
  );
}

function StepDone({ rental, downloadPDF, sendEmail, sending, sent }: {
  rental: Rental; downloadPDF: () => void; sendEmail: () => void; sending: boolean; sent: boolean;
}) {
  return (
    <div className="text-center py-8 space-y-6">
      <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto">
        <Check className="w-10 h-10 text-green-600" size={40} />
      </div>
      <div>
        <h2 className="text-2xl font-bold">Miete abgeschlossen</h2>
        <p className="text-gray-500 mt-1">{rental.guestName} — {rental.boatName}</p>
      </div>

      <div className="space-y-3 max-w-sm mx-auto">
        <Button size="lg" onClick={downloadPDF}>
          <Download className="w-5 h-5 mr-2" /> Übergabe-PDF herunterladen
        </Button>

        {rental.guestEmail && (
          <Button size="lg" variant={sent ? "secondary" : "primary"} onClick={sendEmail} disabled={sending || sent}>
            <Send className="w-5 h-5 mr-2" /> {sent ? "E-Mail gesendet ✓" : sending ? "Wird gesendet…" : `An ${rental.guestEmail} senden`}
          </Button>
        )}

        <Button size="lg" variant="secondary" onClick={() => window.location.href = "/"}>
          Zur Übersicht
        </Button>
      </div>
    </div>
  );
}

/* ─── Helpers ─── */
