/* Kursstart-Bingo – Vorlagen
   ─────────────────────────────────────────────────────────
   Aussagen zum Kennenlernen. Bewusst ohne persönliche Angaben wie Alter,
   Familie, Wohnort oder Gesundheit: Es geht um Vorlieben, Können und
   Erfahrungen, über die man gern spricht.
   Formulierung: «Person, die …» – die Aussage ergänzt diesen Satzanfang. */
'use strict';

const VORLAGEN = [
  {
    id: 'schule',
    name: 'Schulklasse',
    text: 'Für Kinder und Jugendliche: Hobbys, Können und Vorlieben.',
    aussagen: [
      'spielt ein Instrument',
      'treibt regelmässig Sport',
      'liest gern Bücher',
      'zeichnet oder malt gern',
      'kann pfeifen',
      'kann jonglieren',
      'backt oder kocht gern',
      'wandert gern',
      'spielt gern Brettspiele',
      'schreibt gern Geschichten',
      'mag Mathematik',
      'macht gern Experimente',
      'hat schon einmal in einem Zelt übernachtet',
      'ist schon einmal mit dem Zug quer durch die Schweiz gefahren',
      'kann einen Zaubertrick',
      'singt gern',
      'spricht mehr als zwei Sprachen',
      'kann ein Gedicht auswendig',
      'isst am liebsten Pasta',
      'schwimmt gern',
      'hat ein Lieblingsbuch',
      'bastelt oder baut gern'
    ]
  },
  {
    id: 'team',
    name: 'Team',
    text: 'Für Teams und Arbeitsgruppen: Arbeitsweise, Vorlieben und kleine Gewohnheiten.',
    aussagen: [
      'trinkt am liebsten Tee statt Kaffee',
      'ist morgens am produktivsten',
      'notiert Aufgaben lieber auf Papier',
      'hört beim Arbeiten Musik',
      'arbeitet lieber in Stille',
      'hat schon einmal eine Sitzung geleitet',
      'hat im Ausland gearbeitet',
      'hat eine Pflanze am Arbeitsplatz',
      'bringt das Mittagessen meist selbst mit',
      'liest in der Freizeit Fachliteratur',
      'spielt ein Instrument',
      'treibt nach der Arbeit Sport',
      'hat ein Hobby, das im Team kaum jemand kennt',
      'stellt gern Fragen in Sitzungen',
      'hat heute schon jemanden gelobt',
      'arbeitet gern im Homeoffice',
      'hat schon einmal ein Projekt gerettet',
      'hat eine Lieblings-App für die Arbeit',
      'geht zu Fuss oder mit dem Velo zur Arbeit',
      'spricht mehr als zwei Sprachen',
      'hat schon in einem ganz anderen Beruf gearbeitet',
      'kocht gern für andere'
    ]
  },
  {
    id: 'erwachsene',
    name: 'Erwachsenenbildung',
    text: 'Für Kurse und Weiterbildungen: Lernen, Erfahrungen und Erwartungen.',
    aussagen: [
      'lernt am liebsten durch Ausprobieren',
      'macht sich beim Lernen Notizen von Hand',
      'schaut gern Lernvideos',
      'hat im letzten Jahr etwas Neues gelernt',
      'hat schon einmal einen Onlinekurs abgeschlossen',
      'hat sich für diesen Kurs etwas Bestimmtes vorgenommen',
      'freut sich auf den Austausch mit der Gruppe',
      'hat schon einmal einen Vortrag gehalten',
      'hat Erfahrung als Kursleitung oder Lehrperson',
      'kennt hier schon jemanden',
      'lernt am liebsten am Morgen',
      'hat eine Frage mitgebracht',
      'mag Gruppenarbeit',
      'ist zum ersten Mal an diesem Ort',
      'liest gern Fachbücher',
      'trinkt beim Lernen Tee oder Kaffee',
      'spricht mehr als zwei Sprachen',
      'hat schon einmal einen Kurs abgebrochen und es nicht bereut',
      'ist mit dem öffentlichen Verkehr angereist',
      'hat heute schon etwas Neues gelernt',
      'plant, das Gelernte gleich anzuwenden',
      'spielt ein Instrument'
    ]
  },
  {
    id: 'eigene',
    name: 'Eigene Aussagen',
    text: 'Leer starten und die Aussagen selbst schreiben.',
    aussagen: []
  }
];

/* Aussagen aus einem Textfeld (eine pro Zeile), bereinigt und ohne Doppelte */
function aussagenAusText(text, maxLaenge, maxAnzahl) {
  const gesehen = new Set();
  return String(text || '').split('\n').map(z => z.replace(/\s+/g, ' ').trim().slice(0, maxLaenge))
    .filter(z => z && !gesehen.has(z.toLowerCase()) && gesehen.add(z.toLowerCase())).slice(0, maxAnzahl);
}
