# Feedbackboard

Ein weisses Board mit farbigen Post-it-Blöcken. Die Kursleitung legt Titel und Blöcke fest und teilt einen Link oder QR-Code. Die Teilnehmenden ziehen Zettel von den Blöcken aufs Board (Maus oder Finger, Antippen legt einen Zettel in die Mitte) und beschriften sie. Alle sehen die Änderungen sofort.

- `index.html` – Vorbereitung: Titel, Blöcke (Farbe und Beschriftung, bis 6), Board erstellen, QR-Code, Link, «Meine Boards»
- `board.html?b=<id>` – das Board
- `sync.js` – Datenbankadresse (`DB_URL`) und Echtzeit-Abgleich
- `database.rules.json` – Regeln für die Firebase-Datenbank

## Bedienung auf dem Board
- Zettel vom Block ziehen und loslassen, dann schreiben. Klick daneben speichert, leere Zettel verschwinden.
- Doppelklick (Handy: gewählten Zettel nochmals antippen) zum Ändern; Entf löscht den gewählten Zettel.
- Alle dürfen Zettel verschieben. Ändern und Löschen darf nur, wer den Zettel geschrieben hat, sowie die Kursleitung (der Browser, in dem das Board erstellt wurde).
- Leere Stelle ziehen verschiebt das Board; zoomen mit −/＋, Ctrl + Mausrad oder zwei Fingern; die Prozentzahl passt alles ein.
- Die Kursleitung hat auf dem Board zusätzlich den Knopf «QR» (QR-Code und Link für den Beamer).

## Datenbank einrichten (einmalig, ca. 10 Minuten)
GitHub Pages liefert nur statische Seiten aus. Für den Abgleich zwischen den Geräten braucht es deshalb eine kleine Datenbank. Verwendet wird die Firebase Realtime Database von Google (Gratisplan «Spark»: 1 GB Speicher, 10 GB Datenverkehr pro Monat, 100 gleichzeitige Verbindungen; für eine Klasse reicht das bei Weitem).

1. Auf <https://console.firebase.google.com> mit einem Google-Konto anmelden und ein Projekt erstellen (Google Analytics braucht es nicht).
2. Links unter «Build/Erstellen» › **Realtime Database** › «Datenbank erstellen». Standort **Belgien (europe-west1)**, Modus «gesperrt».
3. Im Reiter **Regeln** den Inhalt von `database.rules.json` einfügen und veröffentlichen.
4. Im Reiter **Daten** steht oben die Adresse, z. B. `https://mein-projekt-default-rtdb.europe-west1.firebasedatabase.app`. Diese in `sync.js` bei `DB_URL` eintragen.

Ohne `DB_URL` läuft alles im **Testmodus**: Das Board lebt nur im eigenen Browser (mehrere Tabs synchronisieren sich), andere Geräte sehen nichts.

## Datenschutz und Sicherheit
- Kein Login, keine Namen. Gespeichert werden nur Titel, Blöcke und Zettel (Text, Farbe, Position, eine zufällige Gerätekennung).
- Wer den Link kennt, kann das Board lesen und Zettel hinzufügen. Die Board-Kennung ist zufällig (12 Zeichen), Boards lassen sich nicht auflisten.
- Die Regel «nur eigene Zettel ändern» wird von der Seite durchgesetzt, nicht von der Datenbank. Wer sich mit Entwicklerwerkzeugen auskennt, könnte sie umgehen. Für den Kursalltag genügt das; strengere Regeln bräuchten eine anonyme Anmeldung über Firebase Authentication.
- Boards in «Meine Boards» nach Gebrauch löschen. Die Daten liegen bei Google (Standort wie in Schritt 2 gewählt).

Der QR-Code wird über api.qrserver.com erzeugt (wie beim Partnerinterview).
