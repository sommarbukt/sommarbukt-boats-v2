# App auf Deutsch – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Alle sichtbaren Texte (UI, PDF, Mail, Fehlermeldungen) auf Deutsch, Vertrag an die Overview angeglichen.

**Architecture:** Strings direkt in den Dateien ersetzen. Alt-Werte (englische Checklisten-Keys und Tankstände) werden beim Lesen in `rowToRental` auf Deutsch normalisiert, so sehen Detailseite, Rückgabe und PDF automatisch deutsch aus.

**Tech Stack:** Next.js 14, TypeScript, jsPDF (Helvetica, Latin-1 – Umlaute ok), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-deutsche-ui-design.md`

## Global Constraints
- Gast-Texte (Vertrag, PDF, Mail) in Du-Form; Mitarbeiter-UI neutral/kurz.
- Mail-Betreff muss mit `Sommarbukt` beginnen (Server-Validierung in `app/api/send-email/route.ts`).
- Kontakt-Mail laut Overview: `info@sommarbukt.no`. Keine Sommarbukt-Telefonnummer im Vertrag.
- Kaution vorausgefüllt `5000 NOK`.

## Review Focus
- Alte Miete mit englischen Checklisten-Keys / `Full` → Detailseite und PDF zeigen deutsche Labels und korrekte Haken.
- Unbekannter Alt-Key → bleibt unverändert erhalten (kein Datenverlust).
- Mail-Betreff deutsch, aber beginnt weiterhin mit `Sommarbukt`.

---

### Task 1: Deutsche Konstanten + Alt-Daten-Normalisierung
**Files:** Modify `lib/types.ts`, `lib/mappers.ts`; Test `lib/mappers.test.ts`
**Produces:** `SAFETY_ITEMS` (deutsch), `FUEL_LEVELS = ["Voll","3/4","Halb","1/4","Leer"]`, `LEGACY_LABELS: Record<string,string>` (en→de für Checkliste + Tank), `newRental().depositAmount = "5000 NOK"`, `checkoutFuel = "Voll"`.
- [ ] Test: `rowToRental` mit `safety_checklist: {"Fire extinguisher": true, "Foo": false}` und `checkout_fuel: "Full"` → `{"Feuerlöscher": true, "Foo": false}`, `checkoutFuel: "Voll"`; deutsche Werte bleiben unverändert.
- [ ] Test läuft rot, dann Normalisierung in `rowToRental` implementieren, Test grün.

### Task 2: Vertrag (`RENTAL_TERMS`) deutsch
§6 Volltanken vor Rückgabe, Rückgabe am Abreisetag bis 10 Uhr, kein Stundensatz; §7 Buchungsbedingungen 31 Tage + Sicherheitsabsage; §8 112 / 02016 / UKW 16, keine Sommarbukt-Nummer.

### Task 3: UI-Texte
`app/layout.tsx` (`lang="de"`), `app/page.tsx`, `app/login/page.tsx`, `app/config/page.tsx`, `app/rental/new/page.tsx`, `app/rental/[id]/page.tsx`, `app/rental/[id]/return/page.tsx`, `components/*`, `public/manifest.json`, Fehlermeldungen in `lib/storage.ts`, `lib/upload.ts`, `lib/image.ts`, `lib/utils.ts`.

### Task 4: PDF, Mail, API
`lib/pdf.ts` (alle Labels, Footer), Mail-Betreffe/HTML in den drei Seiten, Fehlermeldungen + Absendername in `app/api/send-email/route.ts`.

### Task 5: Verifizieren + Commit
`npm test`, `npm run build`, grep nach verbliebenen englischen UI-Strings, commit + push auf `main`.
