"use client";
import { useEffect, useState, useCallback, type ReactNode } from "react";
import { useRouter, useParams } from "next/navigation";
import { getRental, saveRental, getBoatDamages } from "@/lib/storage";
import { Rental, Damage, DEDUCTION_REASONS, FUEL_LEVELS, FUEL_LABELS } from "@/lib/types";
import { blobToBase64, cn, escapeHtml, formatDate, formatNok, getErrorMessage, parseNok, sanitizeFilename } from "@/lib/utils";
import { generateReturnPDF } from "@/lib/pdf";
import WizardShell from "@/components/wizard-shell";
import DamageReport from "@/components/damage-report";
import DoneScreen from "@/components/done-screen";
import Segmented, { type SegOption } from "@/components/ui/segmented";
import { List, Row } from "@/components/ui/list";
import { Check } from "lucide-react";

const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
// Only the fields this wizard edits; everything else always comes fresh from the database.
const DRAFT_FIELDS = ["checkinDamages", "checkinFuel", "depositReturned", "depositDeduction", "depositDeductionReason"] as const;
const NOTE_SEP = " – ";

export default function ReturnWizard() {
  const router = useRouter();
  const params = useParams();
  const [rental, setRental] = useState<Rental | null>(null);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fuelAnswer, setFuelAnswer] = useState("");
  const [damageAnswer, setDamageAnswer] = useState("");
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
            setStep(Math.min(d.step, 1));
            return;
          }
        } catch {}
        setRental(r);
      } catch (error) {
        alert(getErrorMessage(error));
        router.push("/");
      }
    })();
  }, [params.id, router, draftKey]);

  const [boatDamages, setBoatDamages] = useState<Damage[]>([]);
  const refreshBoatDamages = useCallback(async () => {
    try { setBoatDamages(rental?.boatId ? await getBoatDamages(rental.boatId) : []); }
    catch (e) { alert(getErrorMessage(e)); }
  }, [rental?.boatId]);
  useEffect(() => { refreshBoatDamages(); }, [refreshBoatDamages]);

  useEffect(() => {
    if (!rental) return;
    try {
      if (done) localStorage.removeItem(draftKey);
      else localStorage.setItem(draftKey, JSON.stringify({
        savedAt: Date.now(),
        step,
        input: Object.fromEntries(DRAFT_FIELDS.map(k => [k, rental[k]])),
      }));
    } catch {}
  }, [rental, step, done, draftKey]);

  if (!rental) return null;

  const update = (patch: Partial<Rental>) => setRental(prev => prev ? { ...prev, ...patch } : prev);

  const deposit = parseNok(rental.depositAmount);
  const deduction = parseNok(rental.depositDeduction);
  const deducting = !!rental.depositDeduction || (!!rental.depositDeductionReason && !rental.depositReturned);
  const settled = rental.depositReturned || deducting;

  const newDamages = rental.checkinDamages ?? [];
  // "no" is a deliberate answer, "" means not answered yet; recorded damages imply "yes".
  const hasDamages = newDamages.length ? "yes" : damageAnswer;
  const fullTank = fuelAnswer || (rental.checkinFuel === "Voll" ? "yes" : rental.checkinFuel ? "no" : "");

  const canNext = (): boolean => {
    if (step === 0) return !!rental.checkinFuel && (hasDamages === "no" || newDamages.length > 0);
    if (!settled) return false;
    if (!deducting) return true;
    return deduction > 0 && deduction <= deposit && !!rental.depositDeductionReason.split(NOTE_SEP)[0];
  };

  const complete = async () => {
    if (saving) return;
    setSaving(true);
    let saved = false;
    try {
      const updated: Rental = { ...rental, depositReturned: true, status: "completed", actualReturn: rental.actualReturn || new Date().toISOString() };
      // Save first: the PDF re-downloads every photo, and a network drop there must not lose the return.
      await saveRental(updated);
      saved = true;
      setRental(updated);
      const doc = await generateReturnPDF(updated);
      setPdfBlob(doc.output("blob"));
      setDone(true);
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

  if (done) {
    return (
      <DoneScreen
        title="Rückgabe abgeschlossen"
        sub={`${rental.guestName} · ${rental.boatName} · ${formatNok(deposit - deduction)} zurück`}
        pdfLabel="Rückgabe-PDF"
        onDownload={downloadPDF}
        email={rental.guestEmail}
        onSend={sendEmail}
        sending={sending}
        sent={sent}
      />
    );
  }

  const [reason, note = ""] = rental.depositDeductionReason.split(NOTE_SEP);
  const setReason = (r: string, n: string) => update({ depositDeductionReason: n.trim() ? `${r}${NOTE_SEP}${n}` : r });

  return (
    <WizardShell
      step={step}
      total={2}
      title={step === 0 ? "Zustand" : "Kaution"}
      sub={step === 0
        ? `${rental.boatName} · ${rental.guestName}`
        : [rental.guestName, rental.boatName, rental.checkinFuel && `Tank ${rental.checkinFuel === "Voll" ? "voll" : `${rental.checkinFuel} (nicht voll)`}`,
          (rental.checkinDamages ?? []).length ? `${(rental.checkinDamages ?? []).length} neue Schäden` : "keine neuen Schäden"].filter(Boolean).join(" · ")}
      onClose={() => router.push(`/rental/${rental.id}`)}
      onBack={step > 0 ? () => setStep(0) : undefined}
      primary={step === 0
        ? { label: "Weiter", onClick: () => setStep(1), disabled: !canNext() }
        : { label: saving ? "Speichern…" : <><span className="sm:hidden">Abschließen</span><span className="hidden sm:inline">Rückgabe abschließen</span> <Check className="h-5 w-5" /></>, onClick: complete, disabled: !canNext() || saving }}
    >
      {step === 0 && (
        <>
          <Question
            label="Voll getankt?"
            value={fullTank}
            options={[{ value: "yes", label: "Ja" }, { value: "no", label: "Nein" }]}
            onChange={v => { setFuelAnswer(v); update({ checkinFuel: v === "yes" ? "Voll" : "" }); }}
          >
            {fullTank === "no" && (
              <Row className="py-2 sm:py-2.5">
                <Segmented
                  label="Tankstand"
                  slide
                  className="flex-1"
                  value={rental.checkinFuel}
                  onChange={v => update({ checkinFuel: v })}
                  options={FUEL_LEVELS.filter(f => f !== "Voll").map(f => ({ value: f, label: FUEL_LABELS[f] }))}
                />
              </Row>
            )}
          </Question>

          <Question
            label="Neue Schäden?"
            value={hasDamages}
            options={[{ value: "no", label: "Nein" }, { value: "yes", label: "Ja" }]}
            onChange={v => {
              if (v === "no" && newDamages.length) {
                if (!confirm("Die eingetragenen Schäden verwerfen?")) return;
                update({ checkinDamages: [] });
              }
              setDamageAnswer(v);
            }}
          />
          {hasDamages === "yes" && (
            <DamageReport
              existingDamages={boatDamages}
              boatId={rental.boatId}
              damages={newDamages}
              onChange={damages => update({ checkinDamages: damages })}
              onRepaired={refreshBoatDamages}
            />
          )}
        </>
      )}

      {step === 1 && (
        <div className="flex flex-col gap-4 sm:gap-5">
          <div className="flex flex-col gap-4 sm:gap-5">
          <Segmented
            label="Abrechnung"
            value={!settled ? "" : deducting ? "deduct" : "full"}
            onChange={v => v === "full"
              ? update({ depositReturned: true, depositDeduction: "", depositDeductionReason: "" })
              : update({ depositReturned: false, depositDeductionReason: reason || DEDUCTION_REASONS[0] })}
            options={[{ value: "full", label: "Voll freigeben" }, { value: "deduct", label: "Mit Abzug" }]}
          />

          {deducting && (
            <List>
              <Row label="Abzug" htmlFor="d-amount">
                <input
                  id="d-amount"
                  inputMode="numeric"
                  className={cn("row-input text-[22px] font-bold", deduction > deposit && "text-danger")}
                  value={rental.depositDeduction ? deduction.toLocaleString("de-DE") : ""}
                  onChange={e => update({ depositDeduction: e.target.value.replace(/\D/g, "") })}
                  placeholder="0"
                  aria-invalid={deduction > deposit}
                />
                <span className="font-semibold text-ink-2">NOK</span>
              </Row>
              <Row className="py-2">
                <Segmented label="Grund" compact className="flex-1" value={reason} onChange={r => setReason(r, note)} options={DEDUCTION_REASONS.map(r => ({ value: r, label: r }))} />
              </Row>
              <Row label="Notiz" htmlFor="d-note">
                <input id="d-note" className="row-input" value={note} onChange={e => setReason(reason, e.target.value)} placeholder="optional, steht im PDF" />
              </Row>
            </List>
          )}
          </div>

          {settled && (
            <div className="glass px-5 py-5 sm:px-8 sm:py-7">
              <div className="flex justify-between py-1.5 text-[17px] text-ink-2 sm:text-[19px]"><span>Kaution</span><span>{formatNok(deposit)}</span></div>
              {deducting && <div className="flex justify-between gap-3 py-1.5 text-[17px] text-ink-2 sm:text-[19px]"><span>Abzug{reason ? ` · ${reason}` : ""}</span><span>- {formatNok(deduction)}</span></div>}
              <div className="my-4 border-t border-ink/[.12]" />
              <div className="flex items-baseline justify-between">
                <span className="text-[17px] font-semibold sm:text-[20px]">Zurück an Mieter</span>
                <span className={cn("text-[38px] font-extrabold tracking-[-0.03em] sm:text-[48px]", deduction > deposit && "text-danger")}>
                  {Math.max(deposit - deduction, 0).toLocaleString("de-DE")} <span className="text-[22px]">NOK</span>
                </span>
              </div>
              {deduction > deposit && <p className="mt-2 text-[16px] text-danger">Der Abzug ist höher als die Kaution.</p>}
            </div>
          )}
        </div>
      )}
    </WizardShell>
  );
}

function Question({ label, value, options, onChange, children }: {
  label: string; value: string; options: SegOption[]; onChange: (v: string) => void; children?: ReactNode;
}) {
  return (
    <List>
      <Row className="py-2 sm:py-2.5">
        <span className="flex-1 text-[18px] font-bold tracking-tight sm:text-[21px]">{label}</span>
        <Segmented label={label} className="w-[150px] sm:w-[240px]" value={value} onChange={onChange} options={options} />
      </Row>
      {children}
    </List>
  );
}
