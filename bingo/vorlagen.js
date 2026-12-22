/* Eisbrecher-Bingo – Vorlagen
   ─────────────────────────────────────────────────────────
   Aussagen zum Kennenlernen. Bewusst ohne persönliche Angaben wie Alter,
   Familie, Wohnort oder Gesundheit: Es geht um Vorlieben, Können und
   Erfahrungen, über die man gern spricht.
   Formulierung: Satzrest mit dem Verb zuerst («spielt ein Instrument»). Angezeigt wird er als eigener Satz mit grossem Anfangsbuchstaben. */
'use strict';

const BINGO_VORLAGEN = [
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
      'spricht mehr als drei Sprachen',
      'kann ein Gedicht auswendig',
      'isst am liebsten Pasta',
      'schwimmt gern',
      'hat ein Lieblingsbuch',
      'bastelt oder baut gern'
    ]
  },
  {
    id: 'sek2',
    name: 'Sek II',
    text: 'Für Gymnasium und Berufsschule: Interessen, Können und Erfahrungen.',
    aussagen: [
      'hat schon einmal einen Preis oder ein Zertifikat gewonnen',
      'hat einen Nebenjob',
      'hört beim Lernen Musik',
      'lernt am liebsten kurz vor der Prüfung',
      'spielt ein Instrument',
      'macht Sport im Verein',
      'schaut gern Serien',
      'spielt gern Videospiele',
      'liest in der Freizeit regelmässig',
      'war freiwillig in einem Museum',
      'hat schon einmal eine Nacht durchgelernt',
      'kann etwas, das man nicht in der Schule lernt',
      'mag Mathematik',
      'schreibt Notizen lieber am Laptop als von Hand',
      'hat schon einmal einen Tag lang auf das Handy verzichtet',
      'zeichnet, fotografiert oder gestaltet gern',
      'ist heute mit dem Velo oder zu Fuss gekommen',
      'erklärt anderen gern etwas',
      'kocht gern',
      'kann einen Zauberwürfel lösen',
      'hat ein Hobby, das kaum jemand kennt',
      'kann ein Lied oder einen Songtext auswendig',
      'hat schon einmal ein Buch gelesen, das sie oder ihn beeindruckt hat',
      'hat schon einmal eine Prüfung bestanden, die als schwer galt'
    ]
  },
  {
    id: 'team',
    name: 'Team',
    text: 'Für Teams und Arbeitsgruppen: Arbeitsweise, Vorlieben und kleine Gewohnheiten.',
    aussagen: [
      'mag den Kaffee aus der Büromaschine nicht',
      'ist morgens am produktivsten',
      'notiert Aufgaben lieber auf Papier',
      'hört beim Arbeiten Musik',
      'arbeitet lieber in Stille',
      'hat schon einmal jemanden eingearbeitet',
      'kann sich Namen gut merken',
      'hat eine Pflanze am Arbeitsplatz',
      'bringt das Mittagessen meist selbst mit',
      'liest in der Freizeit Fachliteratur',
      'spielt ein Instrument',
      'bewegt sich bewusst im Arbeitsalltag (Treppe, Stehpult)',
      'hat ein Hobby, das im Team kaum jemand kennt',
      'bringt manchmal etwas Süsses zur Sitzung mit',
      'hat heute schon jemanden gelobt',
      'hat bei einer Videokonferenz schon einmal vergessen, das Mikrofon auszuschalten',
      'hat aus einem Fehler im Beruf viel gelernt',
      'kennt einen Computertrick, den andere nicht kennen',
      'geht zu Fuss oder mit dem Velo zur Arbeit',
      'spricht mehr als zwei Sprachen',
      'hat schon in einem ganz anderen Beruf gearbeitet',
      'kann gut zuhören'
    ]
  },
  {
    id: 'erwachsene',
    name: 'Erwachsenenbildung',
    text: 'Für Kurse und Weiterbildungen: Lernen, Erfahrungen und Erwartungen.',
    aussagen: [
      'lernt am liebsten durch Ausprobieren',
      'macht sich beim Lernen Notizen von Hand',
      'lernt gern mit Podcasts oder Hörbüchern',
      'hat im letzten Jahr etwas Neues gelernt',
      'hat einen Kurs durchgezogen, obwohl er zäh war',
      'hat sich für diesen Kurs etwas Bestimmtes vorgenommen',
      'möchte hier neue Kontakte knüpfen',
      'hat schon vor mehr als 40 Personen gesprochen',
      'hatte schon einmal einen Mentor oder eine Mentorin',
      'kennt hier schon jemanden',
      'lernt am liebsten am Morgen',
      'hat eine Frage mitgebracht',
      'mag Gruppenarbeit',
      'ist zum ersten Mal an diesem Ort',
      'liest gern Fachbücher',
      'macht Pausen lieber draussen',
      'hat in der Schule ein Fach gehasst, das heute nützlich ist',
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
