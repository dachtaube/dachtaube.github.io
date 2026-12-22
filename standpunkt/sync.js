/* Standpunkt-Linie – Daten
   standpunkte/<id>/meta   {frage, links, rechts, owner, t, runde 1|2, zeigen, ansicht, qr, frist, ablauf, code}
   standpunkte/<id>/punkte/<Gerätekennung> = {a, b}   (0 = Nein … 10 = Ja, a: 1. Runde, b: 2. Runde)
   Daneben «standpunkt-ablauf», «-geheim», «-leiter» (siehe ../sitzung.js). */
'use strict';

const SP = sitzungsArt('standpunkt', 'standpunkte');
const MAX_FRAGE = 160, MAX_ENDE = 30;
const ANSICHT_NAMEN = { huegel: 'Hügel', stroemung: 'Strömung', wege: 'Wege', kometen: 'Kometen' };
const ansichtVon = m => (m && ANSICHT_NAMEN[m.ansicht] ? m.ansicht : 'huegel');
const FRISTEN = [['1t', '1 Tag', 1], ['1w', '1 Woche', 7], ['1m', '1 Monat', 30], ['3m', '3 Monate', 91]];
const istPunkt = w => Number.isInteger(w) && w >= 0 && w <= 10;

/* Punkte als Liste; in der 2. Runde gilt: wer nicht neu setzt, bleibt stehen */
function punkteListe(punkte) {
  return Object.keys(punkte || {}).sort().map(k => punkte[k]).filter(Boolean);
}
const ersteRunde = liste => liste.filter(p => istPunkt(p.a)).map(p => p.a);
const paare = liste => liste.filter(p => istPunkt(p.a)).map(p => [p.a, istPunkt(p.b) ? p.b : p.a]);
