# BB Tracker – Web-App fürs Handy

Bodybuilding-Lifestyle-Tracker im Graffiti-Look. Läuft komplett im Browser,
lässt sich wie eine App auf den Home-Bildschirm legen und funktioniert offline.

## Die drei Bereiche

- **Food** – Ernährungspläne (z.B. Trainingstag / Ruhetag) mit 4 Mahlzeiten + Snack,
  Extra-Mahlzeiten pro Tag, Abhaken aus dem Plan, Suche, Barcode-Scanner,
  Foto → Makros (Claude), schnelle Makros (kcal = P×4 + C×4 + F×9) und
  Wasserzähler mit Eingabe in ml (Ziel in den Settings, Standard 4 L).
- **Train** – dein Split (Torso A/B, Limbs A/B aus „Lasse Programm.xlsx“),
  Sätze loggen mit den Werten vom letzten Mal, Notizen pro Übung (z.B.
  Maschineneinstellung, bleibt fürs nächste Training), Pausen-Timer, Vergleich
  Training gegen Training (Woche vs. Woche) mit Progress-Rate.
- **Check-in** – täglicher Morning Check (Gewicht, Schlaf + Qualität,
  Muskelkater, Feeling, Stress) und die Schritte des Tages, die du selbst über
  die Schritte-Karte einträgst (Ziel in den Settings, Standard 10.000). Einmal pro Woche (Standard Sonntag) ein
  geführter Wochen-Check-in: alle Zahlen im Vergleich zur Vorwoche und die
  letzten 4 Wochen gegen die 4 davor, dann Rückblick aufs letzte Vorhaben und
  die Fragen „Was lief gut / schlecht / was wird gemacht?“. Alles wird gespeichert.

## Lokal starten

```powershell
powershell -ExecutionPolicy Bypass -File webapp/tools/dev-server.ps1
```

Dann http://localhost:5180 öffnen. `tools/make-icons.html` erzeugt die App-Icons neu.

## Aufs Handy bringen

Die App braucht eine HTTPS-Adresse (für Kamera & Offline-Modus), z.B. über
GitHub Pages. Danach auf dem iPhone in Safari öffnen → Teilen →
„Zum Home-Bildschirm“ (Android/Chrome: Menü → „App installieren“).

## Lebensmitteldatenbank

[Open Food Facts](https://world.openfoodfacts.org) – freie, kostenlose Datenbank
mit Millionen Barcodes, ohne Account oder Key. Fehlt ein Produkt, legst du es
einmal selbst an; es bleibt mit Barcode in deiner Bibliothek.

## Foto-Schätzung

Nutzt Claude (Anthropic API) mit deinem eigenen API-Key:
console.anthropic.com → API Keys → „Create Key“, dann in der App unter
Settings eintragen. Der Key bleibt nur auf dem Handy und ist nicht im Backup.

## Excel-Export (8 Wochen)

Check-in → „Excel · letzte 8 Wochen“ (oder Settings → Daten) erstellt eine .xlsx mit
allen Daten der 8 Wochen bis zur gewählten Check-in-Woche:

- **Übersicht** – alle Kennzahlen Woche für Woche, mit 8-Wochen-Schnitt und Veränderung
- **Tage** – Morning Check und Tagesbilanz (kcal, Makros, Plan, Training)
- **Training** – jede Einheit im Vergleich zur Vorwoche
- **Sätze** – jeder Satz mit kg, Wdh und Volumen
- **Ernährung** – alles Gegessene mit Mahlzeit, Menge und Makros
- **Check-ins** – deine Wochennotizen

Die Datei wird auf Knopfdruck erzeugt. Eine Web-App darf nicht im Hintergrund in
Dateien schreiben. Auf dem iPhone über „Teilen“ → „In Dateien sichern“ ablegen.

## Daten

Alles liegt lokal im Browser des Handys. In den Settings kannst du ein Backup
(JSON) speichern und wieder laden, z.B. beim Handywechsel.
