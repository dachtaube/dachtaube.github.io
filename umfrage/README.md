# Umfrage

Eine Frage, ein Link oder QR-Code: Die Teilnehmenden stimmen auf dem eigenen Gerät ab, schlagen auf Wunsch eigene Antworten vor und sehen das Ergebnis live. Die Leitung steuert alles vom Kontrollzentrum aus und zeigt das Ergebnis auf dem Beamer.

- `index.html` – Vorbereitung und Kontrollzentrum: Frage, Antworten (vorgeben, ändern, ordnen, ausblenden, löschen), eigene Vorschläge erlauben, Stimmen pro Person, Ergebnis live oder verborgen, Umfrage erstellen, QR-Code, Link, Beamer, Abstimmung beenden, Stimmen zurücksetzen, Hell/Dunkel, automatisch löschen, Export (PDF, CSV), Steuerungs-Link, «Meine Umfragen»
- `umfrage.html?u=<id>` – Abstimmungsseite für die Teilnehmenden (`&beamer=1`: Ergebnis für den Beamer, ohne Bedienelemente, mit QR-Code in der Ecke, passt sich der Fenstergrösse an)
- `sync.js` – Datenbankadresse und Echtzeit-Abgleich
- `../kurzcode.js` – Kurzcode für den Beitritt ohne QR-Code (gemeinsam mit dem Feedbackboard)

**Vorlage weitergeben:** Frage, Antworten und Einstellungen als Link teilen, ohne Stimmen.

Jede Umfrage bekommt zusätzlich einen Code aus 5 Zeichen (Kontrollzentrum, Beamer-Ecke, «QR-Code gross»). Auf der Startseite bei «Code eingeben» eintippen führt direkt zur Umfrage, z. B. am Laptop ohne Kamera. Der Link funktioniert weiterhin.

## Bedienung
- **Abstimmen:** Antwort antippen. Mit «1 Stimme» wechselt ein weiteres Antippen die Wahl. Mit mehreren Stimmen verteilt jede Person ihre Stimmen auf verschiedene Antworten, höchstens eine pro Antwort. Nochmals antippen nimmt die Stimme zurück.
- **Vorschlagen** (wenn erlaubt): Eigene Antwort eingeben. Sie erscheint sofort bei allen. Solange nur die eigene Stimme darauf liegt, kann man sie wieder zurückziehen. Doppelte Antworten werden erkannt.
- **Ergebnis:** Balken und Prozent wachsen live, die Antworten ordnen sich nach Stimmen. Mit «Verborgen» sehen Teilnehmende und Beamer nur, wie viele abgestimmt haben, bis die Leitung auf «Live sichtbar» schaltet.
- **Beendet:** Niemand kann mehr abstimmen oder vorschlagen, das Ergebnis bleibt sichtbar.

## Datenbank
Die Umfrage nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das Feedbackboard (Einrichtung siehe `feedbackboard/README.md`). Die Regeln für beide Apps stehen gemeinsam in `feedbackboard/database.rules.json`; nach Änderungen den ganzen Inhalt in der Firebase-Konsole unter Realtime Database › Regeln einfügen und veröffentlichen.

Gespeichert wird unter `umfragen/<id>` (Frage, Einstellungen, Antworten mit Stimmen), dazu `umfrage-ablauf`, `umfrage-geheim` und `umfrage-leiter` wie beim Feedbackboard, sowie der Code unter `kurzcodes/<CODE>`.

## Datenschutz und Sicherheit
- Kein Login, keine Namen. Eine Stimme ist nur mit der zufälligen, anonymen Kennung des Geräts verknüpft.
- Frage, Einstellungen, Ausblenden und Löschen nur durch die Leitung (wer sie erstellt oder den Steuerungs-Link geöffnet hat); Vorschläge nur, wenn erlaubt und solange die Abstimmung offen ist; jede Person kann nur ihre eigene Stimme setzen oder zurücknehmen. Das prüfen die Datenbankregeln.
- Die Höchstzahl Stimmen pro Person prüft nur die Seite. «Verborgen» blendet das Ergebnis nur in der Anzeige aus; wer Entwicklerwerkzeuge bedienen kann, könnte die Zahlen trotzdem lesen.
- Automatisches Löschen nach 1 Tag bis 3 Monaten (Standard 1 Monat) oder nie. Umfragen nach Gebrauch unter «Meine Umfragen» löschen.

Der QR-Code wird lokal im Browser erzeugt (`../qr.js`, Bibliothek qrcode-generator, MIT); der Link wird an keinen Drittdienst gesendet.
