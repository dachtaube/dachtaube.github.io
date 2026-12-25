# Feedbackboard

Ein weisses Board mit farbigen Post-it-Blöcken. Die Leitung legt Titel und Blöcke fest und teilt einen Link oder QR-Code. Die Teilnehmenden ziehen Zettel von den Blöcken aufs Board (Maus oder Finger, Antippen legt einen Zettel in die Mitte) und beschriften sie. Alle sehen die Änderungen sofort.

- `index.html` – Vorbereitung und Kontrollzentrum: Titel, Blöcke (Farbe und Beschriftung, bis 6), Anordnung (frei oder Spalten pro Block), Board erstellen, QR-Code, Link, Beamer, Einfrieren, Hell/Dunkel, Punkte, Zettelliste (ausblenden, löschen), Export, «Meine Boards»
- `board.html?b=<id>` – das Board (`&beamer=1`: ruhige Ansicht für den Beamer)
- `sync.js` – Datenbankadresse (`DB_URL`) und Echtzeit-Abgleich
- `database.rules.json` – Regeln für die Firebase-Datenbank (gilt auch für die Umfrage, die Kurzcodes und die Warteschlange)
- `../statistik.js` und `../nutzung.js` – anonyme Nutzungszähler pro Tool und Tag; Anzeige in `/wunschbox.html`, Reiter «Nutzung» (nicht verlinkt). Regeln unter «statistik» in `database.rules.json`
- `../kurzcode.js` – Kurzcode für den Beitritt ohne QR-Code (gemeinsam mit der Umfrage)

## Beitritt mit Code (z. B. am Laptop)
Jedes Board bekommt zusätzlich zum Link einen Code aus 5 Zeichen (ohne 0/O, 1/I/L). Er steht im Kontrollzentrum unter dem QR-Code, auf dem Beamer in der Ecke und bei «QR-Code gross». Teilnehmende geben ihn auf der Startseite (dachtaube.github.io) bei «Code eingeben» ein und landen direkt auf dem Board. Der Link funktioniert weiterhin. Boards von früher erhalten ihren Code, sobald die Leitung das Kontrollzentrum öffnet.

## Bedienung auf dem Board
- Zettel vom Block ziehen und loslassen, dann schreiben. Klick daneben speichert, leere Zettel verschwinden.
- Doppelklick (Handy: gewählten Zettel nochmals antippen) zum Ändern; Entf löscht den gewählten Zettel.
- Alle dürfen Zettel verschieben. Ändern und Löschen darf nur, wer den Zettel geschrieben hat, sowie die Leitung (der Browser, in dem das Board erstellt wurde).
- Zettel lassen sich nur auf der Boardfläche (weisse Fläche) ablegen; am Rand bleiben sie hängen. Die Fläche wächst automatisch in Halbschritten mit der Zahl der Zettel und schrumpft nicht.
- Leere Stelle ziehen verschiebt das Board; zoomen mit −/＋, Ctrl + Mausrad oder zwei Fingern; die Prozentzahl passt alles ein.
- Die Leitung hat auf dem Board zusätzlich den Knopf «QR» sowie «Ausblenden» bei jedem Zettel; ausgeblendete Zettel sieht nur sie (blass).

## Kontrollzentrum
Nach «Board erstellen» (oder «Bearbeiten» unter «Meine Boards») steuert die Vorbereitungsseite das laufende Board:
- **Beamer:** öffnet das Board in einem zweiten Fenster, ohne Werkzeuge, automatisch eingepasst, mit QR-Code in der Ecke (Knopf «QR» blendet ihn aus). Zoomt oder verschiebt man selbst, bleibt die Ansicht stehen, bis man auf die Prozentzahl klickt.
- **Blöcke und Titel** lassen sich jederzeit ändern oder ergänzen.
- **Anordnung:** «Frei» oder «Spalten pro Block». In Spalten bleiben Zettel in der Spalte ihres Blocks; beim Umstellen und nach Änderungen an den Blöcken werden sie eingeordnet.
- **Zettel verschieben:** «Alle» (Standard), «Nur eigene» oder «Niemand» (die Leitung darf immer). «Nur eigene» wird auch von den Datenbankregeln erzwungen, «Niemand» nur von der Seite.
- **Aufräumen:** ordnet alle Zettel neu an (nach Block, in Reihen oder Spalten).
- **Ansicht:** Zoom und Ausschnitt richten sich nach der Boardfläche, nicht nach der Lage der Zettel; auch der Beamer springt nur, wenn die Fläche wächst.
- **Einfrieren:** Teilnehmende sehen das Board, können aber nichts mehr ändern.
- **Darstellung:** Hell oder Dunkel (anthrazit). Gilt für alle Teilnehmenden und die Beamer-Ansicht; Export und PDF bleiben hell.
- **Punkte:** jede Person verteilt 1–5 Punkte, höchstens einen pro Zettel. «Aus» beendet die Abstimmung, das Ergebnis bleibt sichtbar.
- **Zettel:** Liste aller Zettel, nach Punkten sortiert, zum Ausblenden oder Löschen.
- **Export:** Bild (PNG) oder PDF/Drucken (Board als Bild und alle Zettel als Liste nach Block). Ausgeblendete Zettel fehlen.
- **Vorlage weitergeben:** Titel, Blöcke und Anordnung als Link teilen, ohne Zettel.
- **Automatisch löschen:** nach 1 Tag, 1 Woche, 1 Monat (Standard), 3 Monaten oder nie, jeweils ab dem Zeitpunkt der Wahl. Ab Ablauf lässt sich das Board nicht mehr öffnen (Datenbankregeln); beim nächsten Öffnen der Vorbereitung wird es endgültig gelöscht.
- **Steuerungs-Link:** holt die Leitungsrechte in einen anderen Browser (oder zurück, nachdem die Browserdaten gelöscht wurden). Gut aufbewahren und nicht weitergeben.

## Datenbank einrichten (einmalig, ca. 10 Minuten)
GitHub Pages liefert nur statische Seiten aus. Für den Abgleich zwischen den Geräten braucht es deshalb eine kleine Datenbank. Verwendet wird die Firebase Realtime Database von Google (Gratisplan «Spark»: 1 GB Speicher, 10 GB Datenverkehr pro Monat, 100 gleichzeitige Verbindungen; für eine Klasse reicht das bei Weitem).

1. Auf <https://console.firebase.google.com> mit einem Google-Konto anmelden und ein Projekt erstellen (Google Analytics braucht es nicht).
2. Links unter «Build/Erstellen» › **Realtime Database** › «Datenbank erstellen». Standort **Belgien (europe-west1)**, Modus «gesperrt».
3. Im Reiter **Regeln** den Inhalt von `database.rules.json` einfügen und veröffentlichen.
4. Im Reiter **Daten** steht oben die Adresse, z. B. `https://mein-projekt-default-rtdb.europe-west1.firebasedatabase.app`. Diese in `sync.js` bei `DB_URL` eintragen.
5. Links unter «Build/Erstellen» › **Authentication** › «Jetzt starten», im Reiter «Anmeldemethode» den Anbieter **Anonym** aktivieren.
6. Projekteinstellungen (Zahnrad) › «Allgemein» › unten bei «Meine Apps» eine Web-App (</>) registrieren, ohne Hosting. Im angezeigten `firebaseConfig` steht `apiKey: "AIza…"`. Diesen Wert in `sync.js` bei `API_KEY` eintragen. Der Schlüssel ist kein Geheimnis; er kennzeichnet nur das Projekt.

Ohne `DB_URL` läuft alles im **Testmodus**: Das Board lebt nur im eigenen Browser (mehrere Tabs synchronisieren sich), andere Geräte sehen nichts.

## Datenschutz und Sicherheit
- Kein Login, keine Namen. Gespeichert werden nur Titel, Blöcke und Zettel (Text, Farbe, Position, eine zufällige Gerätekennung).
- Jeder Browser meldet sich anonym bei Firebase an (ohne Namen, ohne Passwort) und behält diese Kennung.
- Wer den Link oder den Code kennt, kann das Board lesen und Zettel hinzufügen. Codes liegen unter `kurzcodes/<CODE>` (nur Art und Kennung der Sitzung); lesbar einzeln ohne Anmeldung, nicht auflistbar; vergeben und löschen nur durch die Leitung. Nach Ablauf oder Löschen der Sitzung wird der Code wieder frei.
- Die Board-Kennung ist zufällig (12 Zeichen), Boards lassen sich nicht auflisten.
- Die Datenbankregeln prüfen die Rechte selbst: Titel, Blöcke, Einfrieren, Punkte-Einstellung, Ausblenden und Löschen des Boards nur durch die Leitung (die Kennung, mit der das Board erstellt wurde); Zettel ändern und löschen nur durch die Person, die ihn geschrieben hat, oder die Leitung; verschieben und bepunkten alle, solange das Board nicht eingefroren ist. Die Höchstzahl Punkte pro Person prüft nur die Seite.
- Die Leitungsrechte gelten im Browser, in dem das Board erstellt wurde, und in jedem Browser, der den Steuerungs-Link geöffnet hat. Der Schlüssel dazu liegt in der Datenbank unter `geheim/` und ist für niemanden lesbar; die Regeln vergleichen ihn nur.
- Boards ohne Leitung (Browserdaten gelöscht, kein Steuerungs-Link aufbewahrt) sind nach Ablauf nicht mehr lesbar, bleiben aber als Daten liegen, bis man sie in der Firebase-Konsole löscht (`boards`, `ablauf`, `geheim`, `leiter`).
- Boards in «Meine Boards» nach Gebrauch löschen. Die Daten liegen bei Google (Standort wie in Schritt 2 gewählt).

Der QR-Code wird lokal im Browser erzeugt (`../qr.js`, Bibliothek qrcode-generator, MIT); der Link wird an keinen Drittdienst gesendet.
