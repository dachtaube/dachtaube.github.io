# Toolbox

Zufälliger Sitzplan für die Klasse. Eine einzige statische Seite (`index.html`), keine Abhängigkeiten, kein Server.

## Funktionen
- **Klassen:** mehrere Klassen anlegen, umbenennen, löschen. Gespeichert im Browser (localStorage). Export/Import als JSON-Datei zur Sicherung oder für einen anderen Computer; der Raum der Klasse kommt mit. Abwesende per Antippen abwählen, ohne die Namensliste zu ändern; sie werden beim Mischen, Ziehen und Gruppenbilden ausgelassen.
- **Räume:** mit + einen leeren Raum anlegen, mit Duplizieren eine Kopie zum Abändern (z. B. «Zimmer 12») und für jede Klasse wieder wählen. Export/Import als JSON-Datei.
- **Raum:** Zweiertische waagrecht oder senkrecht setzen (auch gemischt), dazu Einzelplätze. Raster mit Reihen und Spalten (Standard 7 × 9, je bis 15). Mit dem Stift und den Werkzeugen über dem Plan Tische setzen oder entfernen.
- **Regeln:** «Nicht nebeneinander» (Gruppen pro Zeile, Komma getrennt, oder gezielt «Nina: Fritz, Sofie»; gilt für denselben Tisch, den Nachbartisch über den Gang sowie davor und dahinter, wenn möglich in verschiedenen Raumhälften; beim Gruppenbilden nicht in dieselbe Gruppe), «Am selben Tisch» («Mia, Noah» oder «Lina: Nina, Peter» für eine von mehreren Personen) und «Sitzen vorne» (erste zwei Tischreihen) bzw. «Sitzen nahe beim LP-Pult» (nächste Plätze zum LP-Pult; Position links/Mitte/rechts per Klick auf die Wandtafel, gespeichert mit dem Raum). Mit der Stecknadel bleiben Personen an ihrem Platz und freie Plätze frei.
- **Mischen:** zufällige Verteilung unter Einhaltung der Regeln. Freie Plätze bleiben eher hinten. Lassen sich Regeln nicht einhalten, werden die Plätze rot gestreift markiert.
- **Anpassen:** zwei Plätze nacheinander antippen oder per Maus ziehen, um zu tauschen. Personen ohne Platz erscheinen unter dem Plan.
- **Auslosen:** einzelne Person ziehen (ohne Wiederholung, mit Zurücksetzen; aus allen oder aus einer Auswahl) und Zufallsgruppen mit wählbarer Gruppengrösse. Beides lässt sich mit «Auf Beamer» gross zeigen.
- **Timer:** Voreinstellungen (30 s, 1, 2, 5, 10 min) oder eigene Dauer, Pause, +1 Min. Am Ende ein Signal (Gong, Glockenspiel oder Harfe) und blinkende Anzeige. Das Signal wird beim Start vorausgeplant und kommt pünktlich, auch wenn die Seite im Hintergrund ist. Auch auf dem Beamer oder als Flyover (kleines schwebendes Fenster; Chrome/Edge und Safari: immer im Vordergrund, Safari ohne Adresszeile über Bild-in-Bild).
- **Klingel:** Knopf oder Taste § (auch in der Beamer-Ansicht): Tischglocke oder Ding-Dong. Als Flyover zeigt sie beim Klingeln kurz «Ding-Dong!».
- **Ansicht:** «Sicht Klasse» (Wandtafel oben) oder «Sicht Lehrperson» (Wandtafel unten), Beamer als eigenes Fenster für den zweiten Bildschirm (folgt live; Umschalttaste + Klick: Vollbild im selben Fenster; passt sich automatisch ein; mit − und + in der Beamer-Leiste kleiner/grösser, die Grösse wird pro Raum gespeichert), Drucken (A4 quer, schwarz-weiss).
