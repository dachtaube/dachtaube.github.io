# Gesprächsrunden

Zwei Modi: das **Partnerinterview** und das **Speeddating** (siehe unten).

**Partnerinterview:** Zu zweit, mit wechselnden Rollen: Die befragte Person streicht auf dem Handy die Fragen, die sie nicht gestellt bekommen möchte, fixiert die Auswahl und startet einen Timer (Halbzeit- und Schlussmeldung, Gong am Ende).

- `presenter.html` – Vorbereitung: Fragensatz wählen/bearbeiten, Dauer, QR-Code, Vorschau, JSON-Export
- `join.html` – Ansicht der Teilnehmenden (`join.html?set=<slug>` oder `join.html#d=…`)
- `speeddating.html` – Modus «Speeddating»: Handy-Ansicht der Teilnehmenden, mit `&b=1` die Beamer-Ansicht
- `speeddating-sync.js` – gemeinsame Sitzung (Firebase)
- `saetze/` – Fragensätze als JSON; neue Datei ablegen **und** in `saetze/index.json` eintragen

**Vorlage weitergeben:** Titel, Fragen und Einstellungen als Link teilen.

## Speeddating
In der Vorbereitung «Speeddating» einschalten und die Sitzung starten. Zwei Reihen sitzen sich gegenüber, Reihe A bleibt, Reihe B rückt nach jeder Runde einen Platz weiter, bis alle Paare aus A und B sich getroffen haben. Jede Runde hat eine Leitfrage (der Reihe nach aus dem Fragensatz, z. B. «Kennenlernen»).

- Die Teilnehmenden öffnen den QR-Code oder geben den Kurzcode auf der Startseite ein, wählen Reihe und Platz und sehen pro Runde ihr Gegenüber und ihren Platz.
- Die Beamer-Ansicht (`speeddating.html?s=<id>&b=1`) zeigt nur an: Leitfrage, Timer, Paare und den Wechsel, ohne Knöpfe.
- Gesteuert wird in der Vorbereitung (Abschnitt Speeddating, im Browser der Leitung): Los, Stopp, Runde vor und zurück. Alle Handys und der Beamer folgen live.
- Gespeichert wird nur die Sitzung (Fragen, Einstellungen, Startzeit) in der Firebase-Datenbank, 24 Stunden lang (`speeddating-sync.js`, Regeln in `feedbackboard/database.rules.json`). Platz und Stichworte bleiben im Browser der Teilnehmenden.
- Die Vorschau in der Vorbereitung läuft lokal ohne Sitzung.

## Veröffentlichen
Ordner auf einen beliebigen statischen Webserver laden (z. B. GitHub Pages). Kein Backend, kein Login, keine gespeicherten Daten (ausser beim Speeddating, siehe Speeddating).

## Optionale Einstellungen (oben im Skript von presenter.html)
- `PUBLIC_BASE` – öffentliche Adresse, falls die Vorbereitung lokal (file://) geöffnet wird
- `GITHUB_REPO` – `besitzer/repo`; dann liest die Auswahlliste `saetze/` direkt über die GitHub-API (index.json wird nicht mehr nötig)

Der QR-Code wird lokal im Browser erzeugt (`../qr.js`, Bibliothek qrcode-generator, MIT); der Link wird an keinen Drittdienst gesendet.

## Herkunft und Lizenz
Teilweise nach Material von David Halser, PH Graubünden (https://spechtur.github.io/tool-box/).
© dachtaube (ZoF) · CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/deed.de).
