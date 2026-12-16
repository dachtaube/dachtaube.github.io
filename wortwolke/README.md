# Wortwolke

Eine Frage, ein Link oder QR-Code: Die Teilnehmenden schicken Wörter oder kurze Antworten vom eigenen Gerät. Auf dem Beamer erscheinen sie live, entweder als Wortwolke (gleiche Wörter wachsen) oder als Karten. Die Kursleitung steuert alles vom Kontrollzentrum aus.

- `index.html` – Vorbereitung und Kontrollzentrum: Frage, Anzeige (Wortwolke oder Karten), Beiträge pro Person (1 bis 10), Ergebnis live oder verborgen, Wortwolke erstellen, QR-Code, Code, Link, Beamer, Beiträge ausblenden oder löschen, Einsenden beenden, Rosa, Dunkel oder Weiss, automatisch löschen, Export (PDF, CSV), Kursleitungs-Link, «Meine Wortwolken»
- `wolke.html?w=<id>` – Seite für die Teilnehmenden (`&beamer=1`: Ergebnis für den Beamer, ohne Bedienelemente, mit QR-Code und Code in der Ecke, passt sich der Fenstergrösse an)
- `sync.js` – Datenbankadresse und Echtzeit-Abgleich
- `../kurzcode.js` – Kurzcode für den Beitritt ohne QR-Code (gemeinsam mit den anderen Tools, Typ `wolke`)

## Bedienung
- **Einsenden:** Wort oder kurzen Ausdruck eingeben (Wortwolke: bis 30 Zeichen, Karten: bis 200) und «Senden». Jede Person darf so viele Beiträge senden, wie die Kursleitung erlaubt, und eigene Beiträge wieder zurückziehen.
- **Wortwolke:** Gleiche Wörter werden zusammengezählt (Gross-/Kleinschreibung und Satzzeichen am Rand zählen nicht). Je häufiger, desto grösser. Die Wörter ordnen sich ohne Überlappung und passen immer auf die Fläche.
- **Karten:** Jeder Beitrag erscheint als Karte in der Reihenfolge des Eintreffens; die Schrift passt sich der Menge an.
- **Umstellen:** Zwischen Wortwolke und Karten lässt sich jederzeit wechseln, auch mitten in der Stunde.
- **Verborgen:** Der Beamer zeigt nur, wie viele Beiträge eingegangen sind, bis die Kursleitung auf «Live sichtbar» schaltet.
- **Moderation:** Einzelne Beiträge lassen sich ausblenden (weg vom Beamer, im Kontrollzentrum weiter sichtbar) oder löschen, ebenso alle auf einmal.
- **Beendet:** Niemand kann mehr etwas einsenden, das Ergebnis bleibt sichtbar.

## Datenbank
Die Wortwolke nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das Feedbackboard (Einrichtung siehe `feedbackboard/README.md`). Die Regeln für alle Apps stehen gemeinsam in `feedbackboard/database.rules.json`; nach Änderungen den ganzen Inhalt in der Firebase-Konsole unter Realtime Database › Regeln einfügen und veröffentlichen.

Gespeichert wird unter `wolken/<id>` (Frage, Einstellungen, Beiträge), dazu `wolke-ablauf`, `wolke-geheim` und `wolke-leiter` wie bei der Umfrage, sowie der Code unter `kurzcodes/<CODE>`.

## Datenschutz und Sicherheit
- Kein Login, keine Namen. Ein Beitrag ist nur mit der zufälligen, anonymen Kennung des Geräts verknüpft.
- Frage, Einstellungen, Ausblenden und Löschen nur durch die Kursleitung (wer sie erstellt oder den Kursleitungs-Link geöffnet hat); Beiträge senden nur, solange das Einsenden offen ist; eigene Beiträge zurückziehen nur die Person selbst. Das prüfen die Datenbankregeln.
- Die Höchstzahl Beiträge pro Person prüft nur die Seite. «Verborgen» blendet das Ergebnis nur in der Anzeige aus; wer Entwicklerwerkzeuge bedienen kann, könnte die Beiträge trotzdem lesen.
- Automatisches Löschen nach 1 Tag bis 3 Monaten (Standard 1 Monat) oder nie. Wortwolken nach Gebrauch unter «Meine Wortwolken» löschen.

Der QR-Code wird lokal im Browser erzeugt (`../qr.js`, Bibliothek qrcode-generator, MIT); der Link wird an keinen Drittdienst gesendet.
