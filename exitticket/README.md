# Exit-Ticket

**Deine Antwort** (`antwort.js`, `meta/antwort`): Freitexte auswählen und anpassen, je eine Antwort dazu schreiben; der Beamer zeigt Punkt für Punkt (Knöpfe oder Pfeiltasten).

Zum Schluss der Lektion beantwortet die Klasse 2 bis 4 kurze Fragen auf dem eigenen Gerät. Die Leitung sieht die Auswertung im Kontrollzentrum und zeigt sie anonym und gruppiert auf dem Beamer.

- `index.html` – Vorbereitung und Kontrollzentrum: Vorlage wählen, Thema und Fragen (Ampel, Skala 1–5, Freitext) bearbeiten, Exit-Ticket erstellen, QR-Code, Link, Beamer, Antworten abschliessen, Auswertung mit Moderation, Hell/Dunkel, automatisch löschen, Export (PDF, CSV), Steuerungs-Link, «Meine Exit-Tickets»
- `ticket.html?t=<id>` – Antwortseite für die Klasse (`&beamer=1`: Auswertung für den Beamer, ohne Bedienelemente, mit QR-Code in der Ecke, passt sich der Fenstergrösse an)
- `sync.js` – Datenbankadresse, Echtzeit-Abgleich, Vorlagen und Auswertung
- `../kurzcode.js` – Kurzcode für den Beitritt ohne QR-Code (gemeinsam mit den anderen Tools)

## Vorlagen
- **Ampel:** «Wie sicher fühle ich mich?» (drei Stufen) und «Was ist mir noch unklar?» (Freitext)
- **3-2-1:** drei Erkenntnisse, zwei Fragen, ein Wunsch (je Freitext)
- **Lernziel erreicht?:** Skala 1–5, dazu «Das hat mir geholfen» und «Das ist noch unklar»
- **Eigene Fragen:** leer starten

Fragen lassen sich auch nach dem Erstellen ändern, hinzufügen und entfernen (höchstens 4).

## Bedienung
- **Antworten:** Jede Person beantwortet, was sie möchte; mindestens eine Frage genügt. Die eigene Antwort lässt sich ändern oder zurückziehen, solange das Ticket offen ist.
- **Auswertung:** Ampel und Skala erscheinen als Verteilung (Skala mit Mittelwert). Freitexte werden nach häufigen Stichwörtern gruppiert: Eine Antwort kommt zum häufigsten ihrer Wörter, das mindestens zwei Antworten nennen; der Rest steht unter «Weitere». Das ist eine einfache Wortzählung im Browser, keine inhaltliche Analyse.
- **Beamer:** Erst ab 1, 3 oder 5 Antworten (Standard 3) erscheint die Auswertung, damit niemand an einer einzelnen Antwort erkannt wird. Freitexte lassen sich zeigen, nur als Stichwörter zeigen oder ausblenden. Einzelne Freitexte kann die Leitung im Kontrollzentrum ausblenden oder löschen.
- **Verborgen:** Der Beamer zeigt nur, wie viele Antworten eingegangen sind, bis auf «Live sichtbar» geschaltet wird.
- **Abgeschlossen:** Niemand kann mehr antworten oder ändern, die Auswertung bleibt sichtbar.
- **Vorlage weitergeben:** Thema, Fragen und Einstellungen als Link teilen, ohne Antworten.
- **Auf Papier:** Zettel zum Ausfüllen drucken, ohne Geräte.

Noch nicht enthalten: ein Verlauf über mehrere Lektionen. Dafür lassen sich die Ergebnisse als PDF oder Tabelle exportieren.

## Datenbank
Dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das Feedbackboard (Einrichtung siehe `feedbackboard/README.md`). Die Regeln stehen gemeinsam in `feedbackboard/database.rules.json`; nach Änderungen den ganzen Inhalt in der Firebase-Konsole unter Realtime Database › Regeln einfügen und veröffentlichen. **Ohne diese Regeln kann das Exit-Ticket nicht speichern.**

Gespeichert wird unter `tickets/<id>` (`meta` mit Thema, Einstellungen und Fragen `f1`–`f4`; `antworten/<id>` mit den Antworten `f1`–`f4`), dazu `ticket-ablauf`, `ticket-geheim` und `ticket-leiter` wie bei der Umfrage, sowie der Code unter `kurzcodes/<CODE>`.

## Datenschutz und Sicherheit
- Kein Login, keine Namen. Eine Antwort ist nur mit der zufälligen, anonymen Kennung des Geräts verknüpft; die Leitung sieht diese Kennung nicht.
- Thema, Fragen und Einstellungen nur durch die Leitung; jede Person kann nur ihre eigene Antwort schreiben, ändern oder zurückziehen. Das prüfen die Datenbankregeln.
- «Verborgen» und die Mindestanzahl blenden das Ergebnis nur in der Anzeige aus; wer Entwicklerwerkzeuge bedienen kann, könnte die Antworten trotzdem lesen.
- Freitext kann Angaben über Personen enthalten. Die Leitung kann Antworten ausblenden oder löschen.
- Automatisches Löschen nach 1 Tag bis 3 Monaten (Standard 1 Monat) oder nie. Exit-Tickets nach Gebrauch unter «Meine Exit-Tickets» löschen.

Der QR-Code wird lokal im Browser erzeugt (`../qr.js`, Bibliothek qrcode-generator, MIT); der Link wird an keinen Drittdienst gesendet.
