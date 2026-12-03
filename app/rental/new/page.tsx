"use client";
import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Rental, Damage, RENTAL_TERMS, SAFETY_ITEMS, DEPOSIT_OPTIONS, MAX_PASSENGERS, LICENCE_FROM_YEAR,
  newRental, FUEL_LEVELS,
} from "@/lib/types";
import { saveRental, getRentals, getBoatDamages, getBoats } from "@/lib/storage";
import { addDays, blobToBase64, cn, dayOf, escapeHtml, formatDate, formatDay, formatDeadline, formatNok, getErrorMessage, isValidBirthYear, isValidEmail, parseNok, sanitizeFilename } from "@/lib/utils";
import { generateRentalPDF } from "@/lib/pdf";
import { uploadDataUrl } from "@/lib/upload";
import WizardShell from "@/components/wizard-shell";
import PhotoTile from "@/components/photo-tile";
import { List, Row } from "@/components/ui/list";
import Segmented from "@/components/ui/segmented";
import Toggle from "@/components/ui/toggle";
import Sheet from "@/components/ui/sheet";
import Button from "@/components/ui/button";
import SignaturePad from "@/components/signature-pad";
import DamageReport from "@/components/damage-report";
import { FUEL_LABELS } from "@/components/fuel-gauge";
import DoneScreen from "@/components/done-screen";
import DayStrip from "@/components/day-strip";
import { Check, ChevronRight, LifeBuoy, Anchor, FireExtinguisher, BriefcaseMedical, Wind, KeyRound, Minus, Plus, type LucideIcon } from "lucide-react";

const STEPS = ["Mieter", "Sicherheit", "Zustand", "Vertrag"];
const DRAFT_KEY = "rental-draft";
const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** Contract §6.1: the boat is due back by 10:00; handover is from 15:00 on arrival day. */
const RETURN_BY = "10:00";
const PHOTO_H = "h-32 sm:h-48 short:h-28 short:sm:h-32";
const HANDOVER_FROM = "15:00";
/** Tile text with soft hyphens at the word joints, so narrow tiles break "Rettungs-westen", never mid-syllable. */
const tileLabel = (item: string) =>
  item.replace(" (6 an Bord)", "").replace("Rettungswesten", "Rettungs­westen").replace("Wetterhinweis", "Wetter­hinweis");
const SAFETY_ICONS: LucideIcon[] = [LifeBuoy, Anchor, FireExtinguisher, BriefcaseMedical, Wind, KeyRound];

type BoatOption = { id: string; name: string; available: boolean };

export default function RentalWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [rental, setRental] = useState<Rental>(newRental());
  const [boats, setBoats] = useState<BoatOption[]>([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  const [done, setDone] = useState(false);

  // Restore an unfinished rental, e.g. after Android killed the tab while the camera was open.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
      const started = d && (d.step > 0 || d.rental?.idPhotoPath || d.rental?.guestName);
      if (started && Date.now() - d.savedAt < DRAFT_MAX_AGE_MS && d.step < STEPS.length) {
        setRental({ ...newRental(), ...d.rental });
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
      if (done) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), step, rental, signatureDataUrl }));
    } catch {}
  }, [draftLoaded, done, step, rental, signatureDataUrl]);

  const startOver = () => {
    try { localStorage.removeItem(DRAFT_KEY); } catch {}
    setRental(newRental());
    setStep(0);
    setSignatureDataUrl("");
    setRestored(false);
  };

  useEffect(() => {
    if (!draftLoaded) return;
    (async () => {
      try {
        const [allBoats, storedRentals] = await Promise.all([getBoats(), getRentals()]);
        const out = new Set(storedRentals.filter(r => r.status === "active").map(r => r.boatId).filter(Boolean));
        const list = allBoats.map(b => ({ id: b.id, name: b.name, available: !out.has(b.id) }));
        setBoats(list);
        // The dashboard starts a handover from a boat's tile: ?boat=<id>.
        const fromTile = list.find(b => b.id === new URLSearchParams(window.location.search).get("boat") && b.available);
        if (fromTile) setRental(prev => prev.boatId ? prev : { ...prev, boatId: fromTile.id, boatName: fromTile.name });
      } catch (error) {
        alert(getErrorMessage(error));
      }
    })();
  }, [draftLoaded]);

  const update = useCallback((patch: Partial<Rental>) => setRental(prev => ({ ...prev, ...patch })), []);

  const [boatDamages, setBoatDamages] = useState<Damage[]>([]);
  const refreshBoatDamages = useCallback(async () => {
    try { setBoatDamages(rental.boatId ? await getBoatDamages(rental.boatId) : []); }
    catch (e) { alert(getErrorMessage(e)); }
  }, [rental.boatId]);
  useEffect(() => { refreshBoatDamages(); }, [refreshBoatDamages]);

  const licenceNeeded = Number(rental.birthYear) >= LICENCE_FROM_YEAR;

  const canNext = (): boolean => {
    switch (step) {
      case 0: return !!(rental.guestName.trim() && rental.guestPhone.trim() && isValidEmail(rental.guestEmail)
        && rental.idPhotoPath && rental.idPhotoBackPath && isValidBirthYear(rental.birthYear)
        && (!licenceNeeded || rental.licencePhotoPath));
      case 1: return !!(rental.boatId && rental.returnDate && rental.returnDate > rental.checkoutDate);
      case 2: return !!rental.checkoutFuel;
      case 3: return !!(rental.depositAmount && rental.depositReceived && signatureDataUrl);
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
      setPdfBlob(new Blob([doc.output("arraybuffer")], { type: "application/pdf" }));
      setDone(true);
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
          html: `<p>Hallo ${escapeHtml(rental.guestName)},</p><p>im Anhang findest du deinen Bootsmietvertrag.</p><p>Boot: ${escapeHtml(rental.boatName)}<br>Übergabe: ${escapeHtml(formatDate(rental.checkoutDate))}<br>Rückgabe: ${escapeHtml(formatDeadline(rental.returnDate))}</p><p>Denk dran: Vor der Rückgabe volltanken.</p><p>Petri Heil und eine gute Zeit auf dem Fjord!<br>Dein Sommarbukt-Team</p>`,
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

  if (done) {
    return (
      <DoneScreen
        title="Miete abgeschlossen"
        sub={`${rental.guestName} · ${rental.boatName}`}
        pdfLabel="Übergabe-PDF"
        onDownload={downloadPDF}
        email={rental.guestEmail}
        onSend={sendEmail}
        sending={sending}
        sent={sent}
      />
    );
  }

  const leave = () => {
    if (step === 0 && !rental.guestName && !rental.idPhotoPath) { router.push("/"); return; }
    if (confirm("Übergabe abbrechen? Der Entwurf bleibt 24 Stunden auf diesem Gerät gespeichert.")) router.push("/");
  };

  const subs = [
    rental.boatName || "Neue Übergabe",
    [rental.boatName, rental.guestName].filter(Boolean).join(" · "),
    "Tippe aufs Boot, wo ein Schaden ist.",
    rental.returnDate ? `${rental.boatName} · ${formatDeadline(rental.returnDate)}` : rental.boatName,
  ];

  return (
    <WizardShell
      step={step}
      total={STEPS.length}
      title={STEPS[step]}
      sub={subs[step]}
      onClose={leave}
      onBack={step > 0 ? () => setStep(s => s - 1) : undefined}
      primary={step < STEPS.length - 1
        ? { label: "Weiter", onClick: () => setStep(s => s + 1), disabled: !canNext() }
        : { label: saving ? "Speichern…" : <>Miete abschließen <Check className="h-5 w-5" /></>, onClick: complete, disabled: !canNext() || saving }}
      banner={restored && (
        <button type="button" onClick={startOver} className="truncate rounded-full border border-white/85 bg-white/70 px-3.5 py-2 text-[14px] font-semibold text-fjord">
          <span className="hidden text-ink-2 sm:inline">Entwurf wiederhergestellt · </span>Neu beginnen
        </button>
      )}
    >
      {step === 0 && <StepGuest rental={rental} update={update} licenceNeeded={licenceNeeded} />}
      {step === 1 && <StepSafety rental={rental} update={update} boats={boats} />}
      {step === 2 && (
        <>
          <List>
            <Row className="py-2 sm:py-2.5">
              <span className="w-14 shrink-0 text-[18px] font-bold tracking-tight sm:w-20 sm:text-[21px]">Tank</span>
              <Segmented
                label="Tankstand"
                slide
                className="flex-1"
                value={rental.checkoutFuel}
                onChange={v => update({ checkoutFuel: v })}
                options={FUEL_LEVELS.map(f => ({ value: f, label: FUEL_LABELS[f] }))}
              />
            </Row>
          </List>
          <DamageReport
            existingDamages={boatDamages}
            boatId={rental.boatId}
            damages={rental.checkoutDamages}
            onChange={damages => update({ checkoutDamages: damages })}
            onRepaired={refreshBoatDamages}
          />
        </>
      )}
      {step === 3 && <StepContract rental={rental} update={update} signatureDataUrl={signatureDataUrl} setSignatureDataUrl={setSignatureDataUrl} />}
    </WizardShell>
  );
}

/* ─── Steps ─── */

function StepGuest({ rental, update, licenceNeeded }: { rental: Rental; update: (p: Partial<Rental>) => void; licenceNeeded: boolean }) {
  const key = (name: string) => () => `${rental.id}/${name}-${crypto.randomUUID()}.jpg`;
  const emailBad = !!rental.guestEmail && !isValidEmail(rental.guestEmail);
  const yearBad = rental.birthYear.length === 4 && !isValidBirthYear(rental.birthYear);

  return (
    <>
      <div className={cn("grid gap-3 sm:gap-4", licenceNeeded ? "grid-cols-3" : "grid-cols-2")}>
        <PhotoTile label="Ausweis vorne" path={rental.idPhotoPath} onChange={p => update({ idPhotoPath: p })} keyFor={key("id-front")} className={PHOTO_H} compact={licenceNeeded} />
        <PhotoTile label="Ausweis hinten" path={rental.idPhotoBackPath} onChange={p => update({ idPhotoBackPath: p })} keyFor={key("id-back")} className={PHOTO_H} compact={licenceNeeded} />
        {licenceNeeded && (
          <PhotoTile label="Führerschein" path={rental.licencePhotoPath} onChange={p => update({ licencePhotoPath: p, hasLicence: !!p })} keyFor={key("licence")} className={PHOTO_H} compact={licenceNeeded} />
        )}
      </div>

      <List>
        <Row label="Name" htmlFor="g-name">
          <input id="g-name" className="row-input" value={rental.guestName} onChange={e => update({ guestName: e.target.value })} placeholder="Vor- und Nachname" autoComplete="off" />
        </Row>
        <Row label="Telefon" htmlFor="g-phone">
          <input id="g-phone" type="tel" className="row-input" value={rental.guestPhone} onChange={e => update({ guestPhone: e.target.value })} placeholder="+49 …" />
        </Row>
        <Row label="E-Mail" htmlFor="g-mail">
          <input id="g-mail" type="email" className={cn("row-input", emailBad && "text-danger")} value={rental.guestEmail} onChange={e => update({ guestEmail: e.target.value })} placeholder="gast@beispiel.de" aria-invalid={emailBad} />
        </Row>
      </List>

      <List>
        <Row>
          <span className="flex-1 font-medium">Personen an Bord</span>
          <div className="flex items-center rounded-xl bg-ink/[.06]">
            <button type="button" aria-label="Eine Person weniger" className="grid h-11 w-12 place-items-center text-ink-2 disabled:opacity-30" disabled={rental.passengerCount <= 1} onClick={() => update({ passengerCount: rental.passengerCount - 1 })}><Minus className="h-5 w-5" /></button>
            <span className="w-9 text-center text-[20px] font-bold" aria-live="polite">{rental.passengerCount}</span>
            <button type="button" aria-label="Eine Person mehr" className="grid h-11 w-12 place-items-center text-ink-2 disabled:opacity-30" disabled={rental.passengerCount >= MAX_PASSENGERS} onClick={() => update({ passengerCount: rental.passengerCount + 1 })}><Plus className="h-5 w-5" /></button>
          </div>
        </Row>
        <Row label="Geburtsjahr" htmlFor="g-year">
          <input
            id="g-year"
            inputMode="numeric"
            maxLength={4}
            className={cn("row-input", yearBad && "text-danger")}
            value={rental.birthYear}
            onChange={e => {
              const birthYear = e.target.value.replace(/\D/g, "").slice(0, 4);
              const before = isValidBirthYear(birthYear) && Number(birthYear) < LICENCE_FROM_YEAR;
              update({ birthYear, bornBefore1980: before, hasLicence: !before && !!rental.licencePhotoPath });
            }}
            placeholder="z. B. 1972"
            aria-invalid={yearBad}
          />
          {isValidBirthYear(rental.birthYear) && (
            <span className="shrink-0 text-[15px] text-ink-2">{licenceNeeded ? "Führerschein nötig" : "kein Führerschein nötig"}</span>
          )}
        </Row>
      </List>

    </>
  );
}

function StepSafety({ rental, update, boats }: { rental: Rental; update: (p: Partial<Rental>) => void; boats: BoatOption[] }) {
  const pickable = boats.filter(b => b.available || b.id === rental.boatId);
  const toggle = (item: string) => update({ safetyChecklist: { ...rental.safetyChecklist, [item]: !rental.safetyChecklist[item] } });

  // Only days are picked. Handover keeps the real clock time when it is today
  // (evidence); the return is due by 10:00 on its day, as the contract says.
  const [editOut, setEditOut] = useState(false);
  const today = dayOf(new Date());
  const outDay = dayOf(rental.checkoutDate || new Date());
  const backDay = rental.returnDate ? dayOf(rental.returnDate) : "";
  const setOut = (day: string) => {
    const now = new Date();
    const time = day === today ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` : HANDOVER_FROM;
    update({ checkoutDate: `${day}T${time}`, ...(backDay && backDay <= day ? { returnDate: "" } : {}) });
  };

  return (
    <div className="flex flex-auto flex-col gap-4 sm:gap-5">
      <div className="flex flex-col gap-4 sm:gap-5">
      {/* The boat is normally chosen on the overview; only ask when it wasn't. */}
      {!rental.boatId && pickable.length > 0 && (
        <Segmented
          label="Boot"
          value={rental.boatId}
          onChange={id => update({ boatId: id, boatName: boats.find(b => b.id === id)?.name ?? "" })}
          options={pickable.map(b => ({ value: b.id, label: b.name }))}
        />
      )}
      {boats.length > 0 && pickable.length === 0 && (
        <p className="glass px-5 py-4 text-[17px] text-warn">Alle Boote sind unterwegs. Erst eine Rückgabe abschließen.</p>
      )}

      <List>
        <Row label="Übergabe">
          <span className="min-w-0 flex-1 truncate font-semibold">{outDay === today ? <>Heute<span className="hidden sm:inline">, {formatDay(outDay)}</span></> : formatDay(outDay)}</span>
          <button type="button" onClick={() => setEditOut(v => !v)} className="text-[16px] font-semibold text-fjord">
            {editOut ? "Fertig" : "Ändern"}
          </button>
        </Row>
        {editOut && (
          <div className="!border-t-0 px-4 pb-4 sm:px-5">
            <DayStrip label="Tag der Übergabe" value={outDay} from={addDays(today, -7)} count={15} onChange={setOut} />
          </div>
        )}
        <Row label="Rückgabe">
          <span className={cn("flex-1 font-semibold", !backDay && "font-normal text-ink-3")}>
            {backDay ? `${formatDay(backDay)}, bis ${Number(RETURN_BY.split(":")[0])} Uhr` : "Tag wählen"}
          </span>
        </Row>
        <div className="!border-t-0 px-4 pb-4 sm:px-5">
          <DayStrip label="Tag der Rückgabe" value={backDay} from={addDays(outDay, 1)} count={14} onChange={day => update({ returnDate: `${day}T${RETURN_BY}` })} />
        </div>
      </List>
      </div>

      {/* Phones: one iOS-style list. Wider: two columns of tiles that grow into free space. */}
      <div className="glass grid divide-y divide-ink/[.07] sm:flex-auto sm:auto-rows-fr sm:grid-cols-2 sm:gap-4 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent sm:shadow-none sm:backdrop-blur-none">
        {SAFETY_ITEMS.map((item, i) => {
          const on = !!rental.safetyChecklist[item];
          const Icon = SAFETY_ICONS[i] ?? Check;
          return (
            <button
              key={item}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(item)}
              className={cn(
                "flex min-h-[48px] items-center gap-3 px-4 py-2 text-left text-[16px] font-semibold leading-snug transition sm:gap-4 sm:rounded-3xl sm:px-5 sm:py-4 sm:text-[19px] sm:active:scale-[0.98]",
                on ? "sm:bg-navy sm:text-white sm:shadow-lift" : "sm:glass"
              )}
            >
              <Icon className={cn("h-6 w-6 shrink-0 text-fjord sm:h-10 sm:w-10", on && "sm:text-white")} strokeWidth={1.8} />
              <span className="min-w-0 flex-1 [hyphens:manual]">{tileLabel(item)}</span>
              <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full transition sm:h-8 sm:w-8", on ? "bg-navy text-white sm:bg-white sm:text-navy" : "border-2 border-ink/15")}>
                {on && <Check className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StepContract({ rental, update, signatureDataUrl, setSignatureDataUrl }: {
  rental: Rental; update: (p: Partial<Rental>) => void; signatureDataUrl: string; setSignatureDataUrl: (v: string) => void;
}) {
  const [showTerms, setShowTerms] = useState(false);

  return (
    <>
      <List>
        <Row label="Kaution">
          <Segmented
            label="Kaution"
            compact
            className="flex-1"
            value={rental.depositAmount}
            onChange={v => update({ depositAmount: v })}
            options={DEPOSIT_OPTIONS.map(o => ({ value: o, label: formatNok(parseNok(o)) }))}
          />
        </Row>
        <Toggle checked={rental.depositReceived} onChange={v => update({ depositReceived: v })} label="Kaution erhalten" />
        <Row onClick={() => setShowTerms(true)}>
          <span className="flex-1 font-medium">Mietbedingungen</span>
          <span className="text-[16px] font-semibold text-fjord">Lesen</span>
          <ChevronRight className="h-5 w-5 text-ink-3" />
        </Row>
      </List>

      <SignaturePad value={signatureDataUrl} onChange={setSignatureDataUrl} name={rental.guestName} />

      {showTerms && (
        <Sheet title="Mietbedingungen" onClose={() => setShowTerms(false)} tall>
          <div className="whitespace-pre-line text-[17px] leading-relaxed text-ink">{RENTAL_TERMS}</div>
          <Button size="lg" className="mt-6 w-full" onClick={() => setShowTerms(false)}>Gelesen</Button>
        </Sheet>
      )}
    </>
  );
}
