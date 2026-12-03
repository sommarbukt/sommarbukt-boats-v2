# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: Sommarbukt staff at the dock.** One team member hands a boat over to a guest group, or takes it back, standing on the jetty below the houses, using an **Android tablet** in a browser (PWA, shared staff login). Outdoors: daylight, wind, rain, sometimes gloves. The guest stands next to them while they type, so every second of input is felt by both.
- **Secondary: the guest.** Signs the contract on the same tablet, then receives the handover contract and later the return report as PDF by email. Guests are almost all German sea anglers (groups of 4 to 6), many of whom know Norway.

## Product Purpose

Internal tool for the boat add-on at Sommarbukt (Ullsfjord, Sjursnes, Troms). It records a boat **handover** (guest identity, licence rule, boat, times, safety briefing, pre-existing damage, fuel, deposit, signed contract) and a **return** (fuel, new damage, deposit returned or deducted), and produces legally useful PDFs for both.

Success: a handover is quick while the guest waits, the deposit outcome at return is unambiguous, and the PDFs the guest takes home look like they come from a premium provider and hold up as evidence.

## Positioning

The only record of who had which boat, in what condition, under which signed terms. It is evidence first (photos, signature, timestamps, page numbers) and the guest's last impression of Sommarbukt's quality second.

## Operating Context

- Two identical boats: Kaasbøll 660 Fisher, 150 hp, at the jetty below the houses. Three houses, so a third house can go without a boat.
- Boat rental exists only as **3 days = 8,000 NOK** or **7 days = 15,000 NOK** (booked in Lodgify). The app does not record the fee or duration; only handover and return times (decided 2026-12-02).
- Handover on arrival day from 15:00; return on departure day by 10:00. The boat is handed over full and must come back full.
- Up to **6 people** on board (6 life jackets).
- Deposit: reserved, guideline value 5,000 NOK; released after the stay unless damage is deducted. Optional payment via Stripe link/QR.
- Licence rule: born before 1980 → no boat licence needed. The handover asks for the birth year; from 1980 on, a photo of the licence is required.
- Data logged at handover (decided 2026-12-02): ID front and back (both required), name, phone, email, people on board, birth year, licence photo when needed. Nationality and ID number are not asked (they are on the ID photo). No automatic photo deletion.
- Deposit at return: release in full, or deduct an amount with a required reason (Tanken, Schaden, Reinigung, Sonstiges); the app and PDF show deposit − deduction = amount back to the guest.
- No payment link in the app (removed 2026-12-02).
- Damage is marked on five boat views (bow, stern, starboard, port, top) with photos. Damage persists per boat across rentals until marked repaired.
- Season May to October.
- Contract terms live in `lib/types.ts` (`RENTAL_TERMS`); German, Du form.

## Capabilities and Constraints

- Next.js 14 App Router, Tailwind, Supabase (Postgres, private storage buckets, auth, RLS), jsPDF client-side, nodemailer email route on Vercel.
- Android Chrome may kill the tab while the camera is open, so the handover draft persists to localStorage and must keep doing so.
- Storage has no overwrite policy: uploads use unique paths.
- German only. Guest-facing text (contract, PDF, email) uses Du; staff screens are neutral and short.
- Legacy rentals store English checklist keys and fuel levels; they are mapped for display, not migrated.

## Brand Commitments

Brand guide (`../sommarbukt_brand_guide.md`) is the **basis, not a binding spec** for this tool: Fjord Blue `#336699`, Charcoal Slate `#2C2C2C`, Arctic White `#F5F5F5`, Montserrat; logos in `../01_Brand/Logos/` (primary, wordmark, icon-only; regular and reversed). Brand line: "Dein Haus. Dein Boot. Dein Fjord." Voice: direct, concrete, confident; no "Luxus", no superlatives.

## Evidence on Hand

- Official logo files (SVG/PNG) in `../01_Brand/Logos/`.
- Boat outline drawings for damage marking in `public/boats/`.
- No guest testimonials or photography are used in this tool; do not invent any.

## Product Principles

1. **The guest is waiting.** Every handover field earns its place; prefer a tap over typing, a default over a choice.
2. **Evidence holds up.** Photos, signature, timestamps, completeness markers and the deposit outcome are never ambiguous or lost.
3. **Never lose a handover.** Drafts survive tab kills and network drops; save before generating documents.
4. **What the guest takes home is Sommarbukt.** PDFs and emails carry the premium standard of the houses.
5. **Built for the jetty.** Large targets, high contrast, readable in daylight on a tablet.
6. **The tablet never scrolls.** The Android tablet is the primary device (decided 2026-12-03): every screen fits without scrolling in portrait and landscape. Phones and small windows may scroll inside a screen, but nothing may be clipped or overlap. Exceptions: the on-screen keyboard while typing, and the full rental terms sheet.
