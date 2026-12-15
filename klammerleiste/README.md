# Klammerleiste

Die digitale Version des Holzstabs mit Wäscheklammern: Beim selbstständigen Arbeiten hängen die Schüler:innen per Link oder QR-Code ihre Klammer an, wenn sie eine Frage haben oder fertig sind. Die Klammern stapeln sich von unten nach oben; die unterste ist als Nächstes dran. Alle sehen die Reihenfolge auf dem Beamer, die Lehrperson nimmt erledigte Klammern ab.

- `index.html` – Vorbereitung und Kontrollzentrum: Titel, Klassenliste (freiwillig), Auswahl («Ich bin fertig», «Dringende Frage»), Leiste erstellen, QR-Code, Link, Beamer, Klammern als erledigt abnehmen, alle abnehmen, Leiste öffnen/schliessen, Signalton, Hell/Dunkel, automatisch löschen, Kursleitungs-Link, «Meine Leisten»
- `leiste.html?l=<id>` – Seite für die Schüler:innen (`&beamer=1`: Ansicht für den Beamer, ohne Bedienelemente, mit QR-Code in der Ecke, passt sich der Fenstergrösse an)
- `stab.js`, `stab.css` – der Holzstab mit den Klammern (für alle Ansichten gleich)
- `sync.js` – Datenbankadresse und Echtzeit-Abgleich

## Bedienung
- **Schüler:innen:** Namen antippen (mit Klassenliste) oder eingeben, dann «Ich habe eine Frage», «Dringende Frage» oder «Ich bin fertig». Die Seite zeigt, wie viele noch vor einem sind. «Frage zurückziehen» nimmt die eigene Klammer wieder ab. Pro Gerät hängt höchstens eine Klammer.
- **Farben:** Holz = Frage (Fragezeichen), Rot = dringende Frage (Warnzeichen), Grün = fertig (Haken). Dringende Fragen reihen sich normal ein; sie fallen nur auf.
- **Lehrperson:** Im Kontrollzentrum «Erledigt» drücken oder im Beamer-Fenster die Klammer anklicken. Die nächste rückt nach, die Person bekommt auf dem Handy eine Meldung. Neben jeder Klammer steht die Wartezeit.
- **Signalton:** Leiser Doppelton bei jeder neuen Klammer, dreifach bei dringenden Fragen. Nur auf dem Gerät der Lehrperson (Kontrollzentrum und Beamer-Fenster, klingt nur einmal). Browser spielen Töne erst ab, nachdem man einmal auf die Seite geklickt hat.
- **Neue Lektion:** «Alle Klammern abnehmen». Link, QR-Code, Titel und Klassenliste bleiben; die Leiste lässt sich also an die Wand hängen und immer wieder verwenden.
- **Geschlossen:** Niemand kann eine neue Klammer anhängen (z. B. im Klassengespräch). Zurückziehen geht weiterhin.

## Datenbank
Die Klammerleiste nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das Feedbackboard (Einrichtung siehe `feedbackboard/README.md`). Die Regeln für alle Apps stehen gemeinsam in `feedbackboard/database.rules.json`; nach Änderungen den ganzen Inhalt in der Firebase-Konsole unter Realtime Database › Regeln einfügen und veröffentlichen.

Gespeichert wird unter `leisten/<id>` (Titel, Klassenliste, Einstellungen, Klammern), dazu `leiste-ablauf`, `leiste-geheim` und `leiste-leiter` wie beim Feedbackboard.

## Datenschutz und Sicherheit
- Kein Login. Gespeichert werden Titel, Klassenliste und die Klammern (Name, Art, Zeitpunkt, die zufällige Gerätekennung). Vornamen genügen; wer den Link kennt, kann die Namen sehen.
- Die Datenbankregeln prüfen: Titel, Klassenliste und Einstellungen nur durch die Kursleitung; eine Klammer hängen, ändern und zurückziehen nur für das eigene Gerät; abnehmen dürfen auch die Kursleitung. Die Zeit einer Klammer setzt die Datenbank selbst, niemand kann vordrängeln.
- Automatisches Löschen nach 1 Tag bis 3 Monaten (Standard 1 Monat) oder nie. Die Frist beginnt jedes Mal neu, wenn die Kursleitung die Leiste im Kontrollzentrum öffnet.

Der QR-Code wird über api.qrserver.com erzeugt (wie bei den anderen Tools).
