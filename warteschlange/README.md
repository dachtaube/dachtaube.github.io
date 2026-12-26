# Warteschlange

Fragen beim selbstständigen Arbeiten: Die Schüler:innen melden sich per Link, QR-Code oder Code, wenn sie eine Frage haben oder fertig sind. Auf dem Beamer (hell in Dunkelblau, wie die Vorbereitung) steht gross, wer als Nächstes dran ist, darunter die ganze Reihenfolge als Zeitstrahl. Die Leitung markiert erledigte Meldungen, die nächste Person rückt nach.

- `index.html` – Vorbereitung und Kontrollzentrum: Titel, Klassenliste (freiwillig), Auswahl («Ich bin fertig», «Dringende Frage»), Warteschlange erstellen, QR-Code, Code, Link, Beamer, «Als Nächstes» mit «Erledigt», alle entfernen, Anmelden offen/geschlossen, Signalton, Hell/Dunkel, automatisch löschen, Steuerungs-Link, «Meine Warteschlangen»
- `schlange.html?s=<id>` – Seite für die Schüler:innen (`&beamer=1`: reine Anzeige für den Beamer, ohne Bedienelemente, mit QR-Code und Code in der Ecke, passt sich der Fenstergrösse an)
- `strahl.js`, `strahl.css` – der Zeitstrahl (für alle Ansichten gleich: quer auf dem Beamer, untereinander auf dem Handy und im Kontrollzentrum)
- `sync.js` – Datenbankadresse und Echtzeit-Abgleich

## Bedienung
- **Klassenliste:** Wie in der Toolbox unter «Klasse»: Klasse wählen, neu, umbenennen, löschen, exportieren, importieren (Toolbox-Export .json, oder .txt/.csv mit einem Namen pro Zeile). Es sind dieselben Klassen wie in der Toolbox (localStorage `sitzplan-v1`, gleicher Browser); Änderungen an den Namen gelten in beiden Tools. «Ohne Klassenliste»: Alle schreiben ihren Namen selbst.
- **Schüler:innen:** Den eigenen Namen antippen (mit Klassenliste, die Namen kommen aus dem Link bzw. QR-Code) oder einen Namen eingeben (ohne Klassenliste), dann «Ich habe eine Frage», «Dringende Frage» oder «Ich bin fertig». Die Seite zeigt die eigene Position («Nr. 3 von 7»). «Frage zurückziehen» meldet wieder ab. Pro Gerät gibt es höchstens eine Meldung.
- **Zeitstrahl:** Jede Meldung ist ein Kreis mit der Nummer in der Reihenfolge; der erste ist gefüllt. Dringende Fragen zeigen ein rotes Warnzeichen, fertige Arbeiten einen grünen Haken. Dringende Fragen rutschen nach vorne: vor alle anderen, untereinander in der Reihenfolge der Meldung.
- **Leitung:** Das Kontrollzentrum bleibt auf dem eigenen Bildschirm, das Beamer-Fenster ist reine Anzeige. «Erledigt» drückt man im Kontrollzentrum. Die Person bekommt auf dem Handy eine Meldung. Nur im Kontrollzentrum steht neben jedem Namen die Wartezeit; Beamer und Handy zeigen sie nicht.
- **Signalton:** Leiser Doppelton bei jeder neuen Meldung, dreifach bei dringenden Fragen. Nur im Kontrollzentrum. Browser spielen Töne erst ab, nachdem man einmal auf die Seite geklickt hat.
- **Neue Lektion:** «Alle entfernen». Link, QR-Code, Code, Titel und Klassenliste bleiben; die Warteschlange lässt sich also immer wieder verwenden.
- **Geschlossen:** Niemand kann sich neu melden (z. B. im Klassengespräch). Zurückziehen geht weiterhin.

## Schutz vor Namensmissbrauch (nur mit Namensliste)
- **Ein Gerät, ein Name:** Das Gerät bindet sich mit der ersten Meldung an seinen Namen, ein Name gehört nur einem Gerät. Die Leitung gibt unter «Angemeldete Geräte» wieder frei.
- **Versuche:** Wählt ein Gerät einen weiteren oder schon vergebenen Namen, steht das im Kontrollzentrum.
- **Zufallswort** (schaltbar): Beim ersten Anmelden braucht es das Wort vom Zettel, beim Beitritt per Code zusätzlich die Nummer. Gesamtliste und Zettel kommen aus `../drucken/`. Die Datenbank prüft das Wort, lesen kann die Wörter nur die Leitung.
- **Grenzen:** Ohne Zufallswort umgeht ein privates Fenster oder ein zweites Gerät die Bindung, mit noch freiem Namen oder per Code.

## Datenbank
Die Warteschlange nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das Feedbackboard (Einrichtung siehe `feedbackboard/README.md`). Die Regeln für alle Apps stehen gemeinsam in `feedbackboard/database.rules.json`; nach Änderungen den ganzen Inhalt in der Firebase-Konsole unter Realtime Database › Regeln einfügen und veröffentlichen.

Gespeichert wird unter `schlangen/<id>` (Titel, Klassenliste, Einstellungen, Meldungen), dazu `schlange-bindung`, `schlange-namen`, `schlange-worte`, `schlange-versuche`, `schlange-ablauf`, `schlange-geheim` und `schlange-leiter` wie beim Feedbackboard sowie der Kurzcode unter `kurzcodes/` (Typ `schlange`, siehe `kurzcode.js`).

## Datenschutz und Sicherheit
- Kein Login. Mit Klassenliste liegen die Namen nur im Browser der Leitung (localStorage `schlange-namenliste-<id>`). In der Datenbank stehen nur Nummern (1, 2, 3 …), die Meldungen (Nummer, Art, Zeitpunkt, die zufällige Gerätekennung) und der Titel. Die Namen stehen im Link bzw. QR-Code hinter dem «#» (`#n=…`); Browser senden diesen Teil nie an einen Server. Handys merken die Liste in ihrem localStorage. Kontrollzentrum und Beamer-Fenster (gleicher Browser) lösen die Nummern lokal in Namen auf. Wer nur den Kurzcode benutzt, hat keine Namensliste und tippt den eigenen Vornamen selbst ein; dieser steht dann in der Datenbank. Ohne Klassenliste tippen die Schüler:innen selbst einen Namen ein; dieser liegt dann in der Datenbank.
- Ältere Warteschlangen mit Namen in der Datenbank werden beim ersten Öffnen im Kontrollzentrum auf Nummern umgestellt.
- Die Datenbankregeln prüfen: Titel, Klassenliste und Einstellungen nur durch die Leitung; melden, ändern und zurückziehen nur für das eigene Gerät; erledigen auch die Leitung. Die Zeit einer Meldung setzt die Datenbank selbst, niemand kann vordrängeln.
- Automatisches Löschen nach 1 Tag bis 3 Monaten (Standard 1 Monat) oder nie. Die Frist beginnt jedes Mal neu, wenn die Leitung die Warteschlange im Kontrollzentrum öffnet.

Der QR-Code wird lokal im Browser erzeugt (`../qr.js`, Bibliothek qrcode-generator, MIT); der Link wird an keinen Drittdienst gesendet.
