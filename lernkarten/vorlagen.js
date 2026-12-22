/* Lernkarten-Duell: Vorlagen (auch für den Ablauf) */
'use strict';

const DUELL_VORLAGEN = [
  { id: 'eigene', name: 'Eigene Karten', text: 'Leer beginnen und die Karten selbst eintragen.', karten: '' },
  { id: 'hauptstaedte', name: 'Hauptstädte Europas', text: 'Beispiel mit zwölf Karten.', karten: [
    ['Hauptstadt von Frankreich', 'Paris', 'Lyon', 'Brüssel', 'Genf'], ['Hauptstadt von Italien', 'Rom', 'Mailand', 'Neapel', 'Turin'],
    ['Hauptstadt von Spanien', 'Madrid', 'Barcelona', 'Lissabon', 'Sevilla'], ['Hauptstadt von Österreich', 'Wien', 'Salzburg', 'Graz', 'Budapest'],
    ['Hauptstadt von Polen', 'Warschau', 'Krakau', 'Prag', 'Danzig'], ['Hauptstadt von Portugal', 'Lissabon', 'Porto', 'Madrid', 'Faro'],
    ['Hauptstadt von Griechenland', 'Athen', 'Sparta', 'Thessaloniki', 'Rom'], ['Hauptstadt von Schweden', 'Stockholm', 'Göteborg', 'Oslo', 'Malmö'],
    ['Hauptstadt von Norwegen', 'Oslo', 'Bergen', 'Stockholm', 'Helsinki'], ['Hauptstadt von Irland', 'Dublin', 'Cork', 'Belfast', 'Galway'],
    ['Hauptstadt von Ungarn', 'Budapest', 'Wien', 'Bukarest', 'Debrecen'], ['Hauptstadt von Tschechien', 'Prag', 'Brünn', 'Bratislava', 'Warschau']
  ].map(c => c.join('; ')).join('\n') },
  { id: 'einmaleins', name: 'Kleines Einmaleins', text: 'Beispiel mit zwölf Rechnungen.', karten: [
    ['6 × 7', '42', '36', '48', '49'], ['8 × 9', '72', '63', '81', '64'], ['7 × 8', '56', '54', '48', '63'], ['9 × 6', '54', '56', '63', '48'],
    ['12 × 12', '144', '124', '132', '148'], ['11 × 11', '121', '111', '110', '131'], ['4 × 13', '52', '42', '56', '48'], ['15 × 6', '90', '80', '96', '84'],
    ['14 × 5', '70', '75', '64', '60'], ['9 × 9', '81', '72', '99', '90'], ['7 × 7', '49', '42', '56', '47'], ['8 × 12', '96', '86', '108', '92']
  ].map(c => c.join('; ')).join('\n') }
];
