# Lernkarten-Duell

Teams treten mit Lernkarten gegeneinander an. Die Frage erscheint auf dem Beamer, geantwortet wird auf dem Handy. Gesteuert wird nur im Kontrollzentrum.

- `index.html` – Kontrollzentrum: Duell wählen, neu, umbenennen, löschen, exportieren, importieren; Karten als Liste «Frage; richtige Antwort; falsch 1; falsch 2; falsch 3» (CSV-Vorlage zum Herunterladen); Spielweise; Runde steuern; Teamwertung und schwierigste Karten; QR-Code, Code, Beamer, Übungslink, Steuerungs-Link
- `duell.html?d=<id>` – Teilnahme auf dem Handy (`&beamer=1`: Anzeige für den Beamer, ohne Bedienelemente, mit QR-Code und Code in der Ecke)
- `ueben.html?d=<id>` – Üben allein, ohne Teams und ohne Speicherung der Antworten
- `sync.js` – Datenbankadresse, Echtzeit-Abgleich, Karten, Vergleich der Eingabe, Auswertung

## Ablauf
Alle wählen auf dem Handy ein Team (2 bis 6, keine Namen). Die Leitung startet die Runde. Pro Frage gibt es drei Antwortarten:
- **Mehrfachauswahl:** die richtige Antwort und bis zu drei eigene falsche Antworten je Karte. Nur wenn «Fehlende falsche Antworten aus den anderen Karten ergänzen» gewählt ist, werden fehlende aus anderen Karten gezogen (ähnlich lang, Zahlen zu Zahlen, nie doppelt). Karten ohne falsche Antworten kommen sonst nicht dran.
- **Freie Eingabe:** Gross- und Kleinschreibung, Akzente, Satzzeichen und ein vorangestellter Artikel zählen nicht; ab 5 Zeichen ist ein Tippfehler erlaubt (ab 11 zwei), Zahlen müssen stimmen; Alternativen mit `|`
- **Selbsteinschätzung:** Die Antwort erscheint, alle melden «gewusst» oder «nicht gewusst» (Ehrensache, nicht überprüfbar)

Die Frage wird automatisch aufgelöst, wenn die Zeit abläuft oder alle geantwortet haben. Dafür muss das Kontrollzentrum offen bleiben. Gewertet werden die Punkte je Person (Durchschnitt im Team), damit ungleich grosse Teams fair verglichen werden. Es gibt keine Einzelrangliste.

**Bilder:** höchstens 20 pro Duell, eines je Frage. Der Browser verkleinert sie auf höchstens 800 Pixel und 60 KB; sie liegen unter `duell-bilder/<id>` und werden erst geladen, wenn sie gezeigt werden. Export-Datei und Druck enthalten sie, CSV nicht; «Vorlage weitergeben» ist dann gesperrt.

**Vorlage weitergeben:** Titel, Karten und Einstellungen als Link teilen.

**Auf Papier:** Anleitung, Fragen, Antwortkarten und Punktetabelle drucken, ohne Geräte.

## Datenbank
Gespeichert wird unter `duelle/<id>` (`meta` mit Karten und Einstellungen, `spieler` mit dem Team, `lauf` mit dem Stand der Runde, `antw` mit den Antworten), dazu `duell-ablauf`, `duell-geheim`, `duell-leiter` und der Code unter `kurzcodes/<CODE>`. Die Regeln stehen in `feedbackboard/database.rules.json`; nach Änderungen den ganzen Inhalt in der Firebase-Konsole unter Realtime Database › Regeln einfügen und veröffentlichen. **Ohne diese Regeln kann das Lernkarten-Duell nicht speichern.**

Die Datenbank erzwingt: Steuerung und Karten nur durch die Leitung; pro Person und Frage nur eine Antwort, nur während die Frage offen ist; Teamwechsel nur zwischen den Runden. Karten und Lösungen sind für alle mit dem Link lesbar (wer Entwicklerwerkzeuge bedient, sieht die Lösungen).
