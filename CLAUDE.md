# Webtools für die Schule: Stilregeln

Diese Regeln gelten für alle bestehenden und alle neuen Webtools in diesem Repo.

## Symbole: schlicht, schwarz-weiss, keine Emojis

- Keine Emojis und keine emoji-artigen Unicode-Zeichen als Symbole (z.B. 🔗 📂 👁 ⚠ ⛶ ▣ ☀ ☾ ⭳ ⎙ ✎ ▶ ■). Sie sehen je nach Gerät bunt und uneinheitlich aus.
- Stattdessen schlichte Strichsymbole als Inline-SVG, die der Textfarbe folgen (`currentColor`), damit sie in hellen, dunklen und farbigen Ansichten passen.
- Mechanismus (in jedem Tool im `<style>` am Ende): eine Basisklasse `.ic` plus pro Symbol eine Klasse `.ic-<name>`, die das SVG als Data-URL in `--i` setzt. Die Farbe kommt über `background:currentColor` und `mask`.

```css
/* Schlichte Strichsymbole (folgen der Textfarbe) */
.ic{display:inline-block;width:1.05em;height:1.05em;vertical-align:-.17em;flex:none;background:currentColor;-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat}
.ic-link{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E ... %3C/svg%3E")}
```

```html
<button class="btn"><span class="ic ic-link" aria-hidden="true"></span> Link kopieren</button>
```

- SVG-Vorgaben: `viewBox='0 0 24 24'`, `fill='none'`, `stroke='black'`, `stroke-width='2'`, runde Enden und Ecken. Nur für Start, Pause und Stopp gefüllte Formen.
- Vorhandene Symbole aus einem anderen Tool kopieren, statt neue zu zeichnen, damit alles gleich aussieht. Bestehende Namen: `link`, `schluessel`, `schloss`, `eimer`, `auge`, `auge-zu`, `beamer`, `vollbild`, `download`, `drucker`, `sonne`, `mond`, `warnung`, `haken`, `stift`, `ordner`, `import`, `export`, `weitergeben`, `neu-laden`, `zuruecksetzen`, `start`, `pause`, `stopp`.
- Symbol-Spans immer mit `aria-hidden="true"`; der Text daneben trägt die Bedeutung (bei reinen Symbolknöpfen `title` und `aria-label` setzen).
- Erlaubt bleiben typografische Zeichen im Text: Pfeile (← → ↑ ↓), ✓, ✕, ＋, −.

## Seitenkopf und «Teilen»

- Der Link «← Holodeck» zeigt zwischen Pfeil und Wort klein den Würfel (`favicon.svg`). Bei neuen Seiten den `<img>` von einer bestehenden Seite kopieren.
- In der Karte «Teilen» ist alles zentriert, auch vor dem Erstellen.

## Schrift

- Eine einzige Schrift: IBM Plex Sans (`--sans`), selbst gehostet in `schriften/`. Jede Seite bindet `schriften/schrift.css` ein, neue Seiten ebenso. Keine Schriften von fremden Servern laden (Datenschutz).
- Keine Kursive und keine Serifenschrift.
- Vorhanden sind nur die Gewichte 400 und 700 (600 bis 900 nutzen 700).

## Texte

- Schweizer Rechtschreibung: kein ß, immer ss.
- Anführungszeichen: Guillemets «…».
- Kurz und einfach, keine Verdoppelungen.
- Die Tools sollen auch für Teams, Kurse und Weiterbildungen passen: «Leitung» statt Lehr- oder Kursperson, «Steuerungs-Link», «Liste» statt Klasse, «Personen» oder «Teilnehmende» statt Schüler:innen. Schulische Inhalte (Vorlagen, Fragensätze) dürfen schulisch bleiben.
- Nicht «Handy», wenn jedes Gerät gemeint ist: «Gerät» oder weglassen.

## QR-Code und Beamer

- Gesteuert wird nur auf der Vorbereitungsseite. Das Beamer-Fenster hat keine Schalter ausser «Vollbild», das sich ausblendet (die Ersatzansicht im selben Fenster nur «Schliessen»); neue Beamer-Seiten binden dafür `beamer-vollbild.js` im `<head>` ein. Was man am Beamer einstellen will (z. B. die Grösse), steht in einer eigenen Zeile auf der Vorbereitungsseite.
- Jedes Tool mit Beitritt hat dort «QR-Code auf Beamer ausblenden» (`meta/qr`, Standard an).
- Bis zum ersten Beitrag füllt der QR-Code die Beamer-Fläche (`beitrittsBuehne` in `gemeinsam.js`).
- «Beamer» öffnet immer ein eigenes Fenster.

## Aufbau und gemeinsamer Code

- Grössere Seiten haben ihre Teile in eigenen Dateien: `<seite>.html` (Struktur), `<seite>.css`, `<seite>.js`. Die Vorbereitungsseite eines Tools heisst `index`, die Seite für Teilnehmende z. B. `wolke`, `ticket`, `duell`.
- `gemeinsam.css` (Wurzel): gemeinsames Aussehen der Vorbereitungsseiten. Wird vor dem `index.css` des Tools geladen; dort steht nur, was abweicht. Neue Symbole, die viele Seiten brauchen, kommen hierher.
- `firebase-kern.js` (Wurzel): Adresse und Schlüssel der Datenbank, anonyme Anmeldung, Zeitstempel, Datenbaum-Hilfen. Wird vor dem `sync.js` des Tools geladen. `DB_URL` leer = Testmodus ohne Datenbank.
- `echtzeit.js` (Wurzel): Abgleich einer Sitzung mit der Datenbank (und im Testmodus über `localStorage`). Wird vor dem `sync.js` des Tools geladen; dessen `verbinde` ruft `echtzeit(...)` auf.
- Datenströme mit `datenstrom(url)` statt `new EventSource` öffnen. Neue Teilnahmeseiten bekommen `<body data-sparsam>`: Sie trennen nach einer Minute im Hintergrund. Sie binden `statistik.js` mit `data-beitritt` ein (Zählung der Beitritte; Tool-Name auch in den Datenbankregeln unter `statistik` und `beitritte` und in `nutzung.js`).
- `gemeinsam.js` (Wurzel): `toast`, `codeFett`, `qrBildFuer`. Braucht ein Element mit der Kennung `toast`.
- `teilen.js` (Wurzel): «QR-Code gross», Kurzcode, Link und Steuerungs-Link kopieren, Löschfrist. Für die Vorbereitungsseiten.
- `sitzung.js`, `leitung.js`, `teilnahme.js`: Sitzungen, Vorbereitungsseite und Teilnahmeseite für `standpunkt/` und `brief/`.
- `vorlage-teilen.js`: Knopf «Vorlage weitergeben» (`vorlageKnopf`) und Empfang (`vorlageEmpfang`). Der Inhalt reist im Link; neue Tools mit aufwendiger Vorbereitung binden ihn vor ihrem Skript ein. Empfangenes immer prüfen wie eine fremde Datei.
- `kurzcode.js`, `qr.js`, `statistik.js`: Kurzcode, QR-Code, Nutzungszähler.
- `wunsch.js`: Knopf «Idee oder Fehler?» auf den Vorbereitungsseiten, neue Seiten binden ihn nach `statistik.js` ein (Name auch in dessen `TOOLS`). Gelesen wird in `wunschbox.html` mit geheimem Link. Meldende sehen Stand und Antwort zu ihrer Meldung in `stand.html#<Kennung>` und im Fenster unter «Meine Meldungen».
- Datenbankregeln für alle Tools: `feedbackboard/database.rules.json`. Nach jeder Änderung müssen sie in der Firebase-Konsole neu veröffentlicht werden.

## Auf Papier

- `drucken/` setzt die Druckvorlagen (Bingo, Lernkarten-Duell, Standpunkt-Linie, Brief an mich, Exit-Ticket). Die Vorbereitungsseite übergibt ihren Inhalt mit `druckVorlage` (`gemeinsam.js`).
- Farbsparend, schwarze durchgezogene Linien zum Schneiden, keine Anleitungen zum Falten oder Kleben auf dem Blatt.

## Ablauf

- `ablauf/` reiht Tools zu einem Ablauf mit einem Beitritt. Die Tool-Seiten werden eingebettet; Änderungen an ihren Vorbereitungs-, Beamer- und Teilnahmeseiten wirken auch dort (siehe `ablauf/README.md`).
