# Partnerinterview

Zu zweit, mit wechselnden Rollen: Die befragte Person streicht auf dem Handy die Fragen, die sie nicht gestellt bekommen möchte, fixiert die Auswahl und startet einen Timer (Halbzeit- und Schlussmeldung, Gong am Ende).

- `presenter.html` – Vorbereitung: Fragensatz wählen/bearbeiten, Dauer, QR-Code, Vorschau, JSON-Export
- `join.html` – Ansicht der Teilnehmenden (`join.html?set=<slug>` oder `join.html#d=…`)
- `saetze/` – Fragensätze als JSON; neue Datei ablegen **und** in `saetze/index.json` eintragen

## Veröffentlichen
Ordner auf einen beliebigen statischen Webserver laden (z. B. GitHub Pages). Kein Backend, kein Login, keine gespeicherten Daten.

## Optionale Einstellungen (oben im Skript von presenter.html)
- `PUBLIC_BASE` – öffentliche Adresse, falls die Vorbereitung lokal (file://) geöffnet wird
- `GITHUB_REPO` – `besitzer/repo`; dann liest die Auswahlliste `saetze/` direkt über die GitHub-API (index.json wird nicht mehr nötig)

Der QR-Code wird lokal im Browser erzeugt (`../qr.js`, Bibliothek qrcode-generator, MIT); der Link wird an keinen Drittdienst gesendet.

## Herkunft und Lizenz
Nach dem Tool von David Halser, PH Graubünden (https://spechtur.github.io/tool-box/).
© dachtaube (ZoF) · CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/deed.de).
