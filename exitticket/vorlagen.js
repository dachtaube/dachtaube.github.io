/* Vorlagen für das Exit-Ticket (auch für den Ablauf-Planer) */
'use strict';

const VORLAGEN = {
  ampel: {
    name: 'Ampel', info: 'Wie sicher bin ich, und was ist noch unklar?',
    titel: 'Wie sicher fühlst du dich?',
    fragen: [
      { typ: 'ampel', text: 'Wie sicher fühle ich mich mit dem heutigen Thema?' },
      { typ: 'text', text: 'Was ist mir noch unklar?' }
    ]
  },
  drei21: {
    name: '3-2-1', info: 'Drei Erkenntnisse, zwei Fragen, ein Wunsch.',
    titel: 'Exit-Ticket 3-2-1',
    fragen: [
      { typ: 'text', text: '3 Dinge, die ich heute gelernt habe' },
      { typ: 'text', text: '2 Fragen, die ich noch habe' },
      { typ: 'text', text: '1 Wunsch für die nächste Lektion' }
    ]
  },
  lernziel: {
    name: 'Lernziel erreicht?', info: 'Einschätzung auf einer Skala, dazu was geholfen hat und was fehlt.',
    titel: 'Lernziel erreicht?',
    fragen: [
      { typ: 'skala', text: 'Ich habe das Lernziel der Lektion erreicht.' },
      { typ: 'text', text: 'Das hat mir geholfen:' },
      { typ: 'text', text: 'Das ist noch unklar:' }
    ]
  },
  eigene: {
    name: 'Eigene Fragen', info: 'Leer starten und selbst Fragen wählen.',
    titel: '',
    fragen: [{ typ: 'text', text: '' }]
  }
};
