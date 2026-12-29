# Eile mit Weile

Brettspiel für Begegnungen: Das Brett liegt auf dem Tisch (`spielfeld.html`, druckbar), die Seite liefert Würfel und Karten.

- `index.html`: Würfel, Karten, Regeln
- `szenarien.js`: Szenarien mit Wahrheits-, Pflicht- und Satzanfangskarten (neue Szenarien einfach anhängen)
- `eigene.js`: eigene Szenarien. Ohne Schulcode nur im Browser; mit dem Schulcode der Zimmervorlagen (Toolbox) unter `szenarien/<Schule>/<id>` in der Datenbank. Die Liste braucht den Code, ein einzelnes Szenario ist über den QR-Code ohne Code lesbar. Regeln in `../feedbackboard/database.rules.json`.
- `spielfeld.html`: Spielbrett als SVG, quadratisch, zum Drucken
- `Eile_mit_Weile_Spielfeld.pdf` und `.png`: das Brett fertig zum Herunterladen (bei Änderungen an `spielfeld.html` neu erzeugen)

© dachtaube (ZoF) · Spielidee von David Halser (https://spechtur.github.io/tool-box/) · CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/deed.de)
