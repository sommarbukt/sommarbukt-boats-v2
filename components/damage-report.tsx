"use client";
import { useState, useCallback, type ReactNode } from "react";
import { Camera, X, Trash2, ChevronRight } from "lucide-react";
import { readAndCompressImage } from "@/lib/image";
import { Damage } from "@/lib/types";
import Button from "@/components/ui/button";
import Sheet from "@/components/ui/sheet";
import StoredImg from "@/components/stored-img";
import { uploadDataUrl } from "@/lib/upload";
import { markDamageRepaired } from "@/lib/storage";
import { cn, getErrorMessage } from "@/lib/utils";

export type { Damage };

const VIEWS: { key: Damage["view"]; label: string; src: string }[] = [
  { key: "front", label: "Bug", src: "/boats/bug.png" },
  { key: "rear", label: "Heck", src: "/boats/heck.png" },
  // Soft hyphens so narrow phones break "Steuer-bord", not mid-syllable.
  { key: "stb", label: "Steuer­bord", src: "/boats/steuerbord.png" },
  { key: "bb", label: "Back­bord", src: "/boats/backbord.png" },
  { key: "top", label: "Oben", src: "/boats/top.png" },
];

interface SheetState {
  mode: "new" | "view";
  view: Damage["view"];
  px: number;
  py: number;
  damage?: Damage;
  photos: string[];
  desc: string;
  damageId: string;
}

interface Props {
  existingDamages: Damage[];
  boatId: string;
  damages: Damage[];
  onChange: (damages: Damage[]) => void;
  onRepaired?: (id: string) => void;
  /** Shown beside the damage list, e.g. the fuel dial. */
  aside?: ReactNode;
}

const shortDate = (ts: number) => new Date(ts).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });

export default function DamageReport({ existingDamages, boatId, damages, onChange, onRepaired, aside }: Props) {
  const [view, setView] = useState<Damage["view"]>("stb");
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const current = VIEWS.find(v => v.key === view)!;
  const existingHere = existingDamages.filter(d => d.view === view);
  const newHere = damages.filter(d => d.view === view);
  const countFor = (k: Damage["view"]) => existingDamages.filter(d => d.view === k).length + damages.filter(d => d.view === k).length;

  const handleImageTap = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    setSheet({ mode: "new", view, px, py, photos: [], desc: "", damageId: crypto.randomUUID() });
  }, [view]);

  const openDamage = (damage: Damage) =>
    setSheet({ mode: "view", view: damage.view, px: damage.px, py: damage.py, damage, photos: damage.photoPaths, desc: damage.desc, damageId: damage.id });

  const saveDamage = () => {
    if (!sheet) return;
    onChange([...damages, {
      id: sheet.damageId, view: sheet.view, px: sheet.px, py: sheet.py,
      photoPaths: sheet.photos, desc: sheet.desc, date: Date.now(), repairedAt: null,
    }]);
    setSheet(null);
  };

  const deleteDamage = (id: string) => {
    onChange(damages.filter(d => d.id !== id));
    setSheet(null);
  };

  const isExisting = (d: Damage) => existingDamages.some(e => e.id === d.id);

  const marker = (d: Damage, known: boolean) => (
    <button
      key={d.id}
      type="button"
      aria-label={known ? "Bekannter Schaden" : "Neuer Schaden"}
      className={cn(
        "absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] shadow-[0_4px_10px_rgba(0,0,0,.28)]",
        known ? "border-navy bg-white" : "border-white bg-danger"
      )}
      style={{ left: `${d.px}%`, top: `${d.py}%` }}
      onClick={e => { e.stopPropagation(); openDamage(d); }}
    />
  );

  const rows = [...existingHere.map(d => ({ d, known: true })), ...newHere.map(d => ({ d, known: false }))];

  return (
    <div className="flex flex-auto flex-col gap-4 lg:grid lg:grid-cols-[3fr_2fr] lg:gap-6 [&>*]:shrink-0">
      <div className="flex flex-auto flex-col gap-3 [&>*]:shrink-0">
        {/* The stage: the chosen view, large. */}
        <div className="relative flex min-h-[200px] flex-auto items-center justify-center rounded-3xl bg-white p-5 pt-10 shadow-glass short:min-h-[140px]">
          <span className="absolute left-5 top-4 text-[13px] font-bold uppercase tracking-wide text-ink-2">{current.label.replace("­", "")}</span>
          {rows.length > 0 && <span className="absolute right-5 top-4 text-[13px] text-ink-3">{rows.length} {rows.length === 1 ? "Schaden" : "Schäden"}</span>}
          <div className="relative max-h-full cursor-crosshair select-none" onClick={handleImageTap}>
            {/* Box must equal the drawn image: marker positions are stored as % of it. */}
            <img src={current.src} alt={`Boot, Ansicht ${current.label}`} className="pointer-events-none block h-auto max-h-[38dvh] w-auto max-w-full short:max-h-[30dvh]" draggable={false} />
            {existingHere.map(d => marker(d, true))}
            {newHere.map(d => marker(d, false))}
          </div>
        </div>
        {/* The five views as picture tiles, with a damage count. */}
        <div role="radiogroup" aria-label="Bootsansicht" className="grid grid-cols-5 gap-2">
          {VIEWS.map(v => {
            const n = countFor(v.key);
            const on = v.key === view;
            return (
              <button
                key={v.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setView(v.key)}
                className={cn("relative flex min-w-0 flex-col items-center gap-1 rounded-2xl border px-1 pb-1.5 pt-2 transition",
                  on ? "border-white bg-white shadow-[0_0_0_3px_#1B2A4A]" : "border-white/85 bg-white/60 hover:bg-white/80")}
              >
                <img src={v.src} alt="" className="h-9 max-w-full object-contain sm:h-11" />
                <span className={cn("max-w-full text-center text-[12px] font-semibold leading-tight sm:text-[13px]", on ? "text-ink" : "text-ink-2")}>{v.label}</span>
                {n > 0 && <span data-badge className="absolute -right-1 -top-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-warn px-1.5 text-[12px] font-bold text-white">{n}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_minmax(0,280px)] lg:flex lg:flex-col [&>*]:shrink-0">
      {aside && <div className="sm:order-last lg:order-first">{aside}</div>}
      <div className="glass self-start divide-y divide-ink/[.07] overflow-hidden">
        {rows.length === 0 && <p className="px-5 py-5 text-[17px] text-ink-3">Keine Schäden auf dieser Seite</p>}
        {rows.map(({ d, known }) => (
          <button key={d.id} type="button" onClick={() => openDamage(d)} className="flex min-h-[60px] w-full items-center gap-4 px-5 text-left text-[18px] transition hover:bg-white/40">
            <span className={cn("h-3.5 w-3.5 shrink-0 rounded-full", known ? "border-[3px] border-navy" : "bg-danger")} />
            <span className="flex-1 truncate font-medium">{d.desc || "Schaden ohne Beschreibung"}</span>
            <span className="shrink-0 text-[15px] text-ink-2">{known ? <><span className="hidden sm:inline">bekannt seit </span>{shortDate(d.date)}</> : "heute"}</span>
            <ChevronRight className="h-5 w-5 text-ink-3" />
          </button>
        ))}
      </div>
      </div>

      {sheet && (
        <Sheet title={sheet.mode === "new" ? "Neuer Schaden" : "Schaden"} onClose={() => setSheet(null)}>
          {sheet.mode === "new" ? (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3">
                {sheet.photos.map((p, i) => (
                  <div key={p} className="relative overflow-hidden rounded-2xl">
                    <StoredImg path={p} className="h-32 w-full object-cover" />
                    <button
                      type="button"
                      aria-label="Foto entfernen"
                      className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-ink/60"
                      onClick={() => setSheet(prev => prev ? { ...prev, photos: prev.photos.filter((_, j) => j !== i) } : null)}
                    >
                      <X className="h-4 w-4 text-white" />
                    </button>
                  </div>
                ))}
                <label className="relative flex h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-fjord/35 text-[16px] font-semibold text-fjord">
                  <Camera className="h-7 w-7" />
                  {uploading ? "Lädt hoch…" : "Foto"}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    disabled={uploading}
                    onChange={async e => {
                      const input = e.target;
                      const file = input.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      try {
                        const dataUrl = await readAndCompressImage(file, { maxSize: 1000, quality: 0.72 });
                        const path = await uploadDataUrl(dataUrl, "damage-photos", `${boatId}/${sheet.damageId}/${crypto.randomUUID()}.jpg`);
                        setSheet(prev => (prev ? { ...prev, photos: [...prev.photos, path] } : null));
                      } catch (err) {
                        alert(`Foto-Upload fehlgeschlagen: ${getErrorMessage(err)} Bitte noch einmal versuchen.`);
                      } finally {
                        setUploading(false);
                        input.value = "";
                      }
                    }}
                  />
                </label>
              </div>
              <textarea
                aria-label="Beschreibung"
                className="glass min-h-[90px] w-full px-5 py-4 text-[18px] placeholder:text-ink-3 focus:outline-none"
                rows={2}
                value={sheet.desc}
                onChange={e => setSheet(prev => (prev ? { ...prev, desc: e.target.value } : null))}
                placeholder="Was ist beschädigt? z. B. Kratzer am Rumpf"
              />
              <Button size="lg" className="w-full" onClick={saveDamage} disabled={uploading || (sheet.photos.length === 0 && !sheet.desc.trim())}>
                {uploading ? "Warte auf Foto…" : "Schaden speichern"}
              </Button>
            </div>
          ) : sheet.damage ? (
            <div className="space-y-5">
              {sheet.damage.photoPaths.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {sheet.damage.photoPaths.map(p => (
                    <button key={p} type="button" aria-label="Foto vergrößern" className="overflow-hidden rounded-2xl" onClick={() => setLightbox(p)}>
                      <StoredImg path={p} className="h-44 w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
              <p className={cn("text-[18px]", !sheet.damage.desc && "italic text-ink-3")}>{sheet.damage.desc || "Keine Beschreibung"}</p>
              <p className="text-[15px] text-ink-2">{new Date(sheet.damage.date).toLocaleString("de-DE")}</p>
              {isExisting(sheet.damage) ? (
                <Button
                  variant="glass"
                  size="lg"
                  className="w-full"
                  onClick={async () => {
                    if (!sheet.damage) return;
                    if (!confirm("Schaden als repariert markieren? Er wird bei neuen Mieten nicht mehr angezeigt.")) return;
                    try {
                      await markDamageRepaired(sheet.damage.id);
                    } catch (err) {
                      alert(getErrorMessage(err));
                      return;
                    }
                    setSheet(null);
                    onRepaired?.(sheet.damage.id);
                  }}
                >
                  Als repariert markieren
                </Button>
              ) : (
                <Button variant="danger" size="lg" className="w-full" onClick={() => sheet.damage && deleteDamage(sheet.damage.id)}>
                  <Trash2 className="h-5 w-5" /> Schaden löschen
                </Button>
              )}
            </div>
          ) : null}
        </Sheet>
      )}

      {lightbox && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/90" onClick={() => setLightbox(null)}>
          <button type="button" aria-label="Schließen" className="absolute right-5 top-5 grid h-12 w-12 place-items-center rounded-full bg-white/15" onClick={() => setLightbox(null)}>
            <X className="h-6 w-6 text-white" />
          </button>
          <div onClick={e => e.stopPropagation()}>
            <StoredImg path={lightbox} className="max-h-[90dvh] max-w-full object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
