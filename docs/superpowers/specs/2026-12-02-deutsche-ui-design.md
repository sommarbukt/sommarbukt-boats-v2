# App auf Deutsch – Kurzentwurf

**Warum:** Gäste sind fast alle Deutsche. Sie sehen und unterschreiben auf dem iPad und bekommen PDF und Mail.

**Umfang**
- Alle UI-Texte deutsch: Dashboard, Login, Einstellungen, Übergabe- und Rückgabe-Wizard, Schadensprotokoll, Fehlermeldungen, `confirm`/`alert`, PDF, E-Mail, `<html lang="de">`.
- Datum/Uhrzeit im deutschen Format.
- Ton: Gast-Texte (Vertrag, PDF, Mail) in Du-Form laut Brand Guide; Mitarbeiter-Screens neutral und kurz.

**Vertrag (an Overview angeglichen)**
- Deutsch, „Bootsmietvertrag“, Sommarbukt.
- §6: Gast tankt vor der Rückgabe voll. Rückgabe am Abreisetag bis 10 Uhr. Kein Stundensatz bei Spätrückgabe.
- §7: Es gelten die Buchungsbedingungen (bis 31 Tage vor Anreise 100 %, danach 0 %). Absage aus Sicherheitsgründen mit voller Erstattung bleibt.
- §8: Notfall 112, Redningsselskapet 02016, UKW Kanal 16. Keine Sommarbukt-Nummer.
- Kaution standardmäßig 5.000 NOK vorausgefüllt.

**Alt-Daten:** Checklisten-Punkte und Tankstände werden neu deutsch gespeichert. Alte englische Werte werden per Zuordnung deutsch angezeigt. Keine DB-Migration.

**Ansätze**
- Texte direkt ersetzen (gewählt): eine Sprache, kein Überbau.
- i18n-Bibliothek / Wörterbuch: verworfen, nur sinnvoll bei mehreren Sprachen.

**Nicht dabei:** Layout, Farben, Schrift, Logo (kommt danach, mit deutschen Texten als Grundlage), Englisch als Option.
