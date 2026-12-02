"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { getRental, saveRental, getBoatDamages } from "@/lib/storage";
import { Rental, FUEL_LEVELS } from "@/lib/types";
import { blobToBase64, escapeHtml, formatDate, getErrorMessage, sanitizeFilename } from "@/lib/utils";
import { generateReturnPDF } from "@/lib/pdf";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Field from "@/components/ui/field";
import Checkbox from "@/components/ui/checkbox";
import DamageReport from "@/components/damage-report";
import { ArrowLeft, ArrowRight, CheckCircle, Check, Download, Send } from "lucide-react";

const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
// Only the fields this wizard edits; everything else always comes fresh from the database.
const DRAFT_FIELDS = ["checkinDamages", "checkinFuel", "depositReturned", "depositDeduction"] as const;

export default function ReturnWizard() {
  const router = useRouter();
  const params = useParams();
  const [rental, setRental] = useState<Rental | null>(null);
  const [step, setStep] = useState(0);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const draftKey = `return-draft-${params.id}`;

  useEffect(() => {
    (async () => {
      try {
        const r = await getRental(params.id as string);
        if (!r || r.status !== "active") { router.push("/"); return; }
        // Restore unfinished return input, e.g. after Android killed the tab while the camera was open.
        try {
          const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
          if (d && Date.now() - d.savedAt < DRAFT_MAX_AGE_MS) {
            setRental({ ...r, ...d.input });
            setStep(d.step);
            return;
          }
        } catch {}
        setRental(r);
      } catch (error) {
        alert(getErrorMessage(error));
        router.push("/");
      }
    })();
  }, [params.id, router]);

  const [boatDamages, setBoatDamages] = useState<import("@/lib/types").Damage[]>([]);
  const refreshBoatDamages = useCallback(async () => {
    try { setBoatDamages(rental?.boatId ? await getBoatDamages(rental.boatId) : []); }
    catch (e) { alert(getErrorMessage(e)); }
  }, [rental?.boatId]);
  useEffect(() => { refreshBoatDamages(); }, [refreshBoatDamages]);

  useEffect(() => {
    if (!rental) return;
    try {
      if (step >= 2) localStorage.removeItem(draftKey);
      else localStorage.setItem(draftKey, JSON.stringify({
        savedAt: Date.now(),
        step,
        input: Object.fromEntries(DRAFT_FIELDS.map(k => [k, rental[k]])),
      }));
    } catch {}
  }, [rental, step, draftKey]);

  if (!rental) return null;

  const update = (patch: Partial<Rental>) => setRental(prev => prev ? { ...prev, ...patch } : prev);

  const canNext = (): boolean => {
    switch (step) {
      case 0: return !!rental.checkinFuel;
      case 1: return rental.depositReturned || !!rental.depositDeduction;
      default: return true;
    }
  };

  const complete = async () => {
    if (saving) return;
    setSaving(true);
    let saved = false;
    try {
      const updated = { ...rental, status: "completed" as const, actualReturn: rental.actualReturn || new Date().toISOString() };
      // Save first: the PDF re-downloads every photo, and a network drop there must not lose the return.
      await saveRental(updated);
      saved = true;
      setRental(updated);
      const doc = await generateReturnPDF(updated);
      setPdfBlob(doc.output("blob"));
      setStep(2);
    } catch (error) {
      alert(saved
        ? `Die Rückgabe ist gespeichert, aber das PDF konnte nicht erstellt werden: ${getErrorMessage(error)} Tippe noch einmal auf „Rückgabe abschließen“.`
        : getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const downloadPDF = () => {
    if (!pdfBlob) return;
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sommarbukt-rueckgabe-${sanitizeFilename(rental.guestName)}-${rental.id.slice(0, 8)}.pdf`;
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
          subject: `Sommarbukt Rückgabeprotokoll - ${rental.boatName}`,
          html: `<p>Hallo ${escapeHtml(rental.guestName)},</p><p>dein Boot ist zurück. Im Anhang findest du das Rückgabeprotokoll.</p><p>Wir hoffen, ihr hattet eine gute Zeit auf dem Fjord. Schick uns gern deine Fangfotos!</p><p>Viele Grüße<br>Dein Sommarbukt-Team</p>`,
          pdfBase64: base64,
          pdfFilename: `sommarbukt-rueckgabe-${rental.id.slice(0, 8)}.pdf`,
        }),
      });
      if (res.ok) setSent(true);
      else {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || (res.status === 413 ? "Das PDF ist zu groß für eine E-Mail." : "Die E-Mail konnte nicht gesendet werden."));
      }
    } catch (error) {
      alert(`${getErrorMessage(error)} Du kannst das PDF herunterladen und selbst verschicken.`);
    } finally {
      setSending(false);
    }
  };

  const hasDamage = (rental.checkinDamages ?? []).length > 0;

  return (
    <div className="py-6">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => step === 0 ? router.back() : step === 2 ? router.push(`/rental/${params.id}`) : setStep(s => s - 1)}
          className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold">Rückgabe · {rental.guestName}</h1>
          {step < 2 && <p className="text-sm text-gray-500">Schritt {step + 1} von 2</p>}
        </div>
      </div>

      {step < 2 && (
        <div className="flex gap-1.5 mb-8">
          {[0, 1].map(i => (
            <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-brand" : "bg-gray-200"}`} />
          ))}
        </div>
      )}

      <div className="step-enter">
        {step === 0 && (
          <div className="space-y-5 pb-24">
            <DamageReport
              existingDamages={boatDamages}
              boatId={rental.boatId}
              damages={rental.checkinDamages ?? []}
              onChange={damages => update({ checkinDamages: damages })}
              onRepaired={refreshBoatDamages}
            />
            <Field label="Tankstand bei Rückgabe">
              <Select value={rental.checkinFuel} onChange={e => update({ checkinFuel: e.target.value })}>
                <option value="">Wählen…</option>
                {FUEL_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
              </Select>
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5 pb-24">
            <p className="text-sm text-gray-500">Kaution abrechnen.</p>

            <div className="p-4 bg-gray-50 rounded-xl">
              <div className="text-sm text-gray-500">Kaution erhalten</div>
              <div className="text-xl font-bold">{rental.depositAmount || "—"}</div>
            </div>

            {!hasDamage ? (
              <Checkbox checked={rental.depositReturned} onChange={v => update({ depositReturned: v })} label="Kaution vollständig zurückgezahlt" />
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
                  {(rental.checkinDamages ?? []).length} {(rental.checkinDamages ?? []).length === 1 ? "neuer Schaden" : "neue Schäden"} bei der Rückgabe dokumentiert.
                </p>
                <Field label="Abzug">
                  <Input value={rental.depositDeduction} onChange={e => update({ depositDeduction: e.target.value })} placeholder="z. B. 1500 NOK" />
                </Field>
                <Checkbox checked={rental.depositReturned} onChange={v => update({ depositReturned: v })} label="Restliche Kaution zurückgezahlt" />
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="text-center py-8 space-y-6">
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Rückgabe abgeschlossen</h2>
              <p className="text-gray-500 mt-1">{rental.guestName} — {rental.boatName}</p>
              <p className="text-sm text-gray-400 mt-1">Zurückgegeben {formatDate(rental.actualReturn)}</p>
            </div>
            <div className="space-y-3 max-w-sm mx-auto">
              <Button size="lg" onClick={downloadPDF}><Download className="w-5 h-5 mr-2" /> Rückgabe-PDF herunterladen</Button>
              {rental.guestEmail && (
                <Button size="lg" variant={sent ? "secondary" : "primary"} onClick={sendEmail} disabled={sending || sent}>
                  <Send className="w-5 h-5 mr-2" /> {sent ? "Gesendet ✓" : sending ? "Wird gesendet…" : `An ${rental.guestEmail} senden`}
                </Button>
              )}
              <Button size="lg" variant="secondary" onClick={() => router.push("/")}>Zur Übersicht</Button>
            </div>
          </div>
        )}
      </div>

      {step < 2 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 p-4">
          <div className="max-w-3xl mx-auto flex gap-3">
            {step > 0 && (
              <Button variant="secondary" size="lg" onClick={() => setStep(s => s - 1)} className="w-auto px-6">
                <ArrowLeft className="w-4 h-4 mr-2" /> Zurück
              </Button>
            )}
            {step < 1 ? (
              <Button size="lg" onClick={() => setStep(1)} disabled={!canNext()} className="flex-1 w-auto">
                Weiter <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button size="lg" onClick={complete} disabled={!canNext() || saving} className="flex-1 w-auto">
                {saving ? "Speichern…" : <>Rückgabe abschließen <Check className="w-4 h-4 ml-2" /></>}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
