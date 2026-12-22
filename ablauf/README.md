# Ablauf

Mehrere Aktivitäten hintereinander mit einem einzigen Beitritt. Auf der Startseite
«Ablauf zusammenstellen» wählen, Kacheln antippen, «Los».

| Datei | Wofür |
| --- | --- |
| `auswahl.js` | Auswahl auf der Startseite |
| `index.html` | Planung: ordnen, einstellen, speichern, starten |
| `raum.html` | Steuerung im Raum |
| `beamer.html` | Beamer |
| `mit.html` | Geräte der Teilnehmenden |
| `sync.js` | Raum in der Datenbank, Sitzungen der Tools anlegen |
| `sortieren.js` | Ordnen durch Ziehen |

Die Aktivitäten sind gewöhnliche Sitzungen der Tools. Steuerung, Beamer und Gerät
zeigen die Seiten des jeweiligen Tools eingebettet (`?imraum=1`, `&raum=`, `&ablauf=1`,
siehe `gemeinsam.js`). Die Toolbox ist ebenso eingebettet und nutzt dieselben Listen.

**Weitere Aktivität anschliessen:** in `ARTEN` und `neueSitzung()` (`sync.js`), in
`index.js` (Einstellungen), in den Datenbankregeln unter `raeume/…/typ` und mit
`data-ablauf` an der Kachel.
