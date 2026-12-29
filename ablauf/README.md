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
| `ergebnisse.html` | Alle Ergebnisse, Drucken oder PDF |
| `einstellungen.js` | Felder eines Schritts (Planung und Raum) |
| `sortieren.js` | Ordnen durch Ziehen |

Die Aktivitäten sind gewöhnliche Sitzungen der Tools. Steuerung, Beamer und Gerät
zeigen die Seiten des jeweiligen Tools eingebettet (`?imraum=1`, `&raum=`, `&ablauf=1`,
siehe `gemeinsam.js`). Die Toolbox ist ebenso eingebettet und nutzt dieselben Listen.

**Weitere Aktivität anschliessen:** in `ARTEN` und `neueSitzung()` (`sync.js`), in
`index.js` (Einstellungen), in den Datenbankregeln unter `raeume/…/typ` und mit
`data-ablauf` an der Kachel.

**Standpunkt-Linie und Brief an mich:** eigenes «meta» (`neueSitzung`), beim Brief unter `stand/`. Solange der Code nicht gesichert ist, lässt `mit.js` die Seite offen (`data-halten`, Nachricht `frei`).

**Auswahl auf der Startseite:** Toolbox und Warteschlange laufen nur nebenbei; die Fragenwand schaltet beim Antippen durch: Schritt, nebenbei, abgewählt (`auswahl.js`).

**Nebenbei** (`NEBEN` in `sync.js`): Fragenwand und Warteschlange, je eine Sitzung pro Raum (`meta/wand`, `meta/schlange`); `…zeigen` legt eine davon auf den Beamer.

**Beenden und löschen:** in der Planung unter «Gestartet». Beenden stellt ans Ende, Löschen entfernt Raum und Sitzungen (nur auf dem Gerät, das gestartet hat). Versiegelte Briefe bleiben. Der Kurzcode des Raums verfällt erst mit der Zeit bzw. wird neu vergeben.

**Auftrag:** Schritt nur in der Planung, ohne eigene Sitzung (wie Check-in): Text und Zeit auf Beamer und Geräten. Pausen: Toolbox.

**Timer:** `min` am Schritt, im Raum `meta/uhr` (Ende in ms, negativ: angehalten).

**Vorlage weitergeben:** Die Planung teilt den ganzen Ablauf als Link, ohne Ergebnisse und Steuerung (`../vorlage-teilen.js`).

**Zweites Gerät:** Der Steuerungs-Link trägt den Schlüssel aus `raum-geheim`; die
Schlüssel der Sitzungen liegen in `raum-schluessel` (nur für die Leitung lesbar).
