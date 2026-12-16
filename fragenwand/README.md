# Fragenwand

Rückfragen im Unterricht: Die Schüler:innen stellen ihre Fragen per Link, QR-Code oder Code auf dem Handy und bewerten die Fragen der anderen. Die Lehrperson sieht, was am meisten interessiert, markiert Fragen als beantwortet, schreibt eine kurze Antwort und zeigt die wichtigste Frage gross auf dem Beamer. Orange wie die Kachel auf der Startseite.

- `index.html` – Vorbereitung und Kontrollzentrum: Titel, Regeln, Fragenwand erstellen, QR-Code, Code, Link, Beamer, Fragen verwalten (beantwortet, Antwort, wichtig, Beamer, löschen), Freigabe, als Datei sichern, Signalton, Hell/Dunkel, automatisch löschen, Kursleitungs-Link, «Meine Fragenwände»
- `frage.html?w=<id>` – Seite für die Schüler:innen (`&beamer=1`: reine Anzeige für den Beamer, ohne Bedienelemente, mit QR-Code und Code in der Ecke, passt sich der Fenstergrösse an)
- `frage.js`, `frage.css` – die Fragenkarte (für alle Ansichten gleich)
- `sync.js` – Datenbankadresse und Echtzeit-Abgleich

## Bedienung
- **Fragen stellen:** Text eingeben (bis 500 Zeichen), «Frage stellen». Standardmässig anonym; die Lehrperson kann ein freiwilliges Namensfeld einschalten.
- **Bewerten:** Mit dem Pfeil nach oben («Will ich auch wissen») rücken Fragen nach oben. Wahlweise gibt es auch den Pfeil nach unten. Die eigene Frage lässt sich nicht selbst bewerten, pro Gerät zählt eine Stimme. Fragen von den Schüler:innen lassen sich nach «Beliebt» oder «Neu» sortieren und auf «Offen» filtern. Die eigene Frage kann man löschen. Die beantworteten Fragen (mit Antwort) lassen sich auf dem eigenen Gerät als Textdatei herunterladen.
- **Freigabe:** «Sofort sichtbar» oder «Erst prüfen». Bei «Erst prüfen» landen neue Fragen im Eingang (nur für die Kursleitung lesbar) und erscheinen mit «Freigeben» für alle; «Ablehnen» entfernt sie. Wer gefragt hat, sieht die eigene Frage mit «Wartet auf Freigabe».
- **Neue Fragen geschlossen:** Niemand kann neue Fragen stellen (z. B. in der Pause), Bewerten geht weiter.
- **Lehrperson:** Pro Frage «Beantwortet», «Antwort» (kurzer Text, für alle sichtbar), «Wichtig» (Hervorhebung), «Beamer» (Frage gross zeigen, bis man zur Liste zurückkehrt) und «Löschen». «Als Datei sichern» speichert alle Fragen mit Punkten und Antworten als Textdatei. «Alle löschen» leert die Wand für die nächste Lektion; Link, QR-Code und Code bleiben.
- **Beamer:** Zweites Fenster mit den beliebtesten offenen Fragen so gross, dass alles ohne Scrollen passt, oder mit der einen Frage im Fokus. Gesteuert wird im Kontrollzentrum.
- **Signalton:** Leiser Doppelton bei jeder neuen oder wartenden Frage, nur im Kontrollzentrum.

## Datenbank
Die Fragenwand nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das Feedbackboard (Einrichtung siehe `feedbackboard/README.md`). Die Regeln für alle Apps stehen gemeinsam in `feedbackboard/database.rules.json`; nach Änderungen den ganzen Inhalt in der Firebase-Konsole unter Realtime Database › Regeln einfügen und veröffentlichen.

Gespeichert wird unter `waende/<id>` (Titel, Regeln, Fragen mit Stimmen), `wand-eingang/<id>` (Fragen, die auf Freigabe warten), dazu `wand-ablauf`, `wand-geheim` und `wand-leiter` wie beim Feedbackboard sowie der Kurzcode unter `kurzcodes/` (Typ `wand`, siehe `kurzcode.js`).

## Datenschutz und Sicherheit
- Kein Login. Gespeichert werden Titel, Regeln und die Fragen (Text, freiwilliger Name, Zeitpunkt, die zufällige Gerätekennung, Stimmen). Wer den Link kennt, kann die Fragen lesen. In der Voreinstellung gibt es keine Namen.
- Die Datenbankregeln prüfen: Titel und Regeln nur durch die Kursleitung; Fragen stellen und zurückziehen nur für das eigene Gerät; «beantwortet», «wichtig» und die Antwort nur durch die Kursleitung; eine Stimme pro Gerät, nicht für die eigene Frage; wartende Fragen sind nur für die Kursleitung und die fragende Person lesbar. Die Zeit einer Frage setzt die Datenbank selbst.
- Automatisches Löschen nach 1 Tag bis 3 Monaten (Standard 1 Monat) oder nie. Die Frist beginnt jedes Mal neu, wenn die Kursleitung die Fragenwand im Kontrollzentrum öffnet.

Der QR-Code wird lokal im Browser erzeugt (`../qr.js`, Bibliothek qrcode-generator, MIT); der Link wird an keinen Drittdienst gesendet.
