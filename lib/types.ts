export interface Rental {
  id: string;
  createdAt: string;
  status: "active" | "completed" | "cancelled";

  // Guest
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  nationality: string;
  idNumber: string;
  idPhotoPath: string;     // Storage path in id-photos bucket
  idPhotoBackPath: string; // Storage path in id-photos bucket
  passengerCount: number;
  hasLicence: boolean;
  licenceNumber: string;
  licencePhotoPath: string; // Storage path in id-photos bucket
  birthYear: string;        // "1972"; decides the licence rule
  bornBefore1980: boolean;  // derived from birthYear, kept for older rentals

  // Rental
  boatId: string;
  boatName: string;
  checkoutDate: string;
  returnDate: string;
  actualReturn: string;

  // Safety
  safetyChecklist: Record<string, boolean>;

  // Damage documentation
  checkoutDamages: Damage[];
  checkinDamages: Damage[];

  // Condition
  checkoutFuel: string;

  // Return
  checkinFuel: string;

  // Payment
  rentalFee: string;
  depositAmount: string;
  depositReceived: boolean;
  depositReturned: boolean;
  depositDeduction: string;
  depositDeductionReason: string;

  // Signature
  signaturePath: string; // Storage path in signatures bucket
}

export interface Damage {
  id: string;
  view: 'stb' | 'bb' | 'front' | 'rear' | 'top';
  px: number;
  py: number;
  photoPaths: string[];      // Storage paths in damage-photos bucket
  desc: string;
  date: number;              // timestamp
  repairedAt: string | null; // ISO string when marked repaired, else null
}


export interface Boat {
  id: string;
  name: string;
  registration: string;
  available: boolean;
}

export const RENTAL_TERMS = `BOOTSMIETVERTRAG
SOMMARBUKT
9030 Sjursnes, Troms, Norwegen



1. VERTRAGSPARTEIEN

Vermieter:
Sommarbukt, 9030 Sjursnes, Troms, Norwegen

Mieter: Laut dem bei der Übergabe vorgelegten Ausweis


2. MIETGEGENSTAND

Du mietest das Boot in dem Zustand, den du bei der Übergabe selbst geprüft und akzeptiert hast. Vorhandene Schäden sind in diesem Vertrag festgehalten.


3. VERANTWORTUNG DES MIETERS

3.1 Ab der Übergabe bis zur Rückgabe an Sommarbukt bist du voll verantwortlich für das Boot, die gesamte Ausrüstung an Bord und alle Personen an Bord.

3.2 Du führst das Boot sorgfältig und hältst alle geltenden Gesetze und Vorschriften der Seefahrt ein.

3.3 Du bestätigst, dass du genug Erfahrung und Wissen hast, um das Boot sicher und verantwortungsvoll zu führen.

3.4 Wo das norwegische Recht einen Bootsführerschein verlangt, ist er Pflicht. Du bestätigst, dass du alle geltenden Vorgaben dazu erfüllst.


4. SICHERHEIT

4.1 Auf offenem Wasser tragen alle Personen an Bord jederzeit eine Rettungsweste.

4.2 Das Boot unter Einfluss von Alkohol oder Drogen zu führen, ist streng verboten. Der Vertrag endet in diesem Fall sofort und ohne Erstattung.

4.3 Geschwindigkeitsbegrenzungen in Häfen, in Ufernähe und in allen geregelten Zonen sind jederzeit einzuhalten.

4.4 Die am Boot angegebene Höchstzahl an Personen darf nie überschritten werden.

4.5 Bei schlechtem Wetter, starkem Wind (über 5 Beaufort) oder anderen Bedingungen, die dich, deine Mitfahrer oder andere gefährden, bleibt das Boot am Steg.


5. SCHÄDEN UND HAFTUNG

5.1 Du haftest finanziell voll für alle Schäden am Boot oder an der Ausrüstung während der Mietzeit. Ausgenommen sind technische Mängel, die bei der Übergabe schon bestanden und dokumentiert wurden.

5.2 Jeder Schaden ist Sommarbukt sofort zu melden. Wer einen Schaden nicht meldet, kann weitergehend haften.

5.3 Die Kaution wird einbehalten, bis das Boot zurückgegeben und geprüft ist. Bei einem Schaden kann die Kaution für die Reparaturkosten verwendet werden.

5.4 Übersteigen die Reparaturkosten die Kaution, haftest du für den vollen Restbetrag.

5.5 Sommarbukt haftet nicht für Personenschäden, den Verlust persönlicher Gegenstände oder Schäden Dritter während der Mietzeit.


6. RÜCKGABE

6.1 Du gibst das Boot zur vereinbarten Zeit am Steg von Sommarbukt zurück, spätestens am Abreisetag bis 10 Uhr.

6.2 Das Boot wird vollgetankt übergeben. Vor der Rückgabe tankst du es wieder voll.

6.3 Das Boot wird im selben Zustand wie bei der Übergabe zurückgegeben: sauber und mit der gesamten Ausrüstung an Bord.


7. STORNIERUNG

7.1 Für die Stornierung gelten die Buchungsbedingungen deines Aufenthalts: Bei Stornierung bis 31 Tage vor Anreise werden 100 % der gezahlten Anzahlungen erstattet, bei späterer Stornierung nichts.

7.2 Sommarbukt darf eine Miete aus Sicherheitsgründen absagen, zum Beispiel bei Unwetter oder technischem Defekt, ohne dafür zu haften. In diesem Fall wird die Bootsmiete voll erstattet.


8. NOTFALL

Im Notfall auf See:

  Notruf: 112
  Seenotrettung (Redningsselskapet): 02016
  Küstenwache UKW: Kanal 16


9. DATENSCHUTZ

Personenbezogene Daten aus diesem Vertrag werden nach dem norwegischen Datenschutzrecht (DSGVO) verarbeitet und nicht länger gespeichert, als es für ihren Zweck nötig ist.

10. STREITIGKEITEN

Streitigkeiten werden zuerst gütlich zwischen den Parteien geklärt. Gelingt das nicht, ist der Gerichtsstand Troms, Norwegen.

Mit deiner Unterschrift bestätigst du, dass du alle Bedingungen dieses Vertrags gelesen und verstanden hast und sie akzeptierst.`;

export const SAFETY_ITEMS = [
  "Rettungswesten (6 an Bord)",
  "Anker und Leine an Bord",
  "Feuerlöscher",
  "Erste-Hilfe-Set",
  "Wetterhinweis besprochen",
  "Schlüssel übergeben",
];

/** Empty to full, the way a fuel gauge reads. */
export const FUEL_LEVELS = ["Leer", "1/4", "Halb", "3/4", "Voll"];

/** The boat is only rented for these two durations. */
export const BOAT_RATES = [
  { days: 3, label: "3 Tage", fee: "8.000 NOK" },
  { days: 7, label: "7 Tage", fee: "15.000 NOK" },
];
export const rateValue = (r: (typeof BOAT_RATES)[number]) => `${r.label} · ${r.fee}`;

export const DEPOSIT_OPTIONS = ["5000 NOK", "10000 NOK"];
export const DEDUCTION_REASONS = ["Tanken", "Schaden", "Reinigung", "Sonstiges"];
export const MAX_PASSENGERS = 6;
/** Norway: anyone born 1980 or later needs a boat licence for this boat. */
export const LICENCE_FROM_YEAR = 1980;

/** Rentals saved before the German UI stored English checklist keys and fuel levels. */
export const LEGACY_LABELS: Record<string, string> = {
  "Life jackets (6 on board)": "Rettungswesten (6 an Bord)",
  "Anchor and rope present": "Anker und Leine an Bord",
  "Fire extinguisher": "Feuerlöscher",
  "First aid kit": "Erste-Hilfe-Set",
  "Weather advisory acknowledged": "Wetterhinweis besprochen",
  "Key handed over": "Schlüssel übergeben",
  Full: "Voll",
  Half: "Halb",
  Empty: "Leer",
};

function localNow(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function newRental(): Rental {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    status: "active",
    guestName: "", guestPhone: "", guestEmail: "", nationality: "", idNumber: "",
    idPhotoPath: "", idPhotoBackPath: "", passengerCount: 1, hasLicence: false, licenceNumber: "", licencePhotoPath: "",
    birthYear: "", bornBefore1980: false,
    boatId: "", boatName: "",
    checkoutDate: localNow(), returnDate: "", actualReturn: "",
    safetyChecklist: Object.fromEntries(SAFETY_ITEMS.map(i => [i, false])),
    checkoutDamages: [], checkinDamages: [],
    checkoutFuel: "Voll",
    checkinFuel: "",
    rentalFee: "", depositAmount: "5000 NOK", depositReceived: false,
    depositReturned: false, depositDeduction: "", depositDeductionReason: "",
    signaturePath: "",
  };
}
