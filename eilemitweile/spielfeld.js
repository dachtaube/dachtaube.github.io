'use strict';
/* Das Brett wird aus einer kleinen Tabelle gezeichnet. */
const C = 74, OFF = 14, W = 842;
const DARK = '#1c1c1c', PAPIER = '#f3f5c7', ROT = '#c7d200', TUERKIS = '#8d9800', INDIGO = '#5d6500', LIMETTE = '#e0ea4e', ORANGE = '#1c1c1c', WECHSEL = '#c2410c';
const SANS = "'IBM Plex Sans','DejaVu Sans','Verdana','Tahoma',sans-serif";
const X = col => OFF + col * C, MITTE = OFF + 5.5 * C;

/* Felder: Nummer -> [Spalte, Zeile, Symbol]; ? Wahrheit, ! Pflicht, * Wahl, ~ Wechsel, v < ^ > Treppe */
const FELDER = {
  1:[4,3,'?'], 2:[4,2,'~'], 3:[4,1,'*'], 4:[4,0,'?'], 5:[5,0,'v'], 6:[6,0,'!'], 7:[6,1,'?'], 8:[6,2,'~'], 9:[6,3,'!'],
  10:[6,4,'?'], 11:[7,4,'!'], 12:[8,4,'~'], 13:[9,4,'?'], 14:[10,4,'*'], 15:[10,5,'<'], 16:[10,6,'?'], 17:[9,6,'!'], 18:[8,6,'~'], 19:[7,6,'?'],
  20:[6,6,'!'], 21:[6,7,'?'], 22:[6,8,'~'], 23:[6,9,'!'], 24:[6,10,'?'], 25:[5,10,'^'], 26:[4,10,'!'], 27:[4,9,'?'], 28:[4,8,'~'], 29:[4,7,'*'],
  30:[4,6,'!'], 31:[3,6,'!'], 32:[2,6,'~'], 33:[1,6,'!'], 34:[0,6,'*'], 35:[0,5,'>'], 36:[0,4,'?'], 37:[1,4,'!'], 38:[2,4,'~'], 39:[3,4,'?'], 40:[4,4,'!']
};

const el = (name, attrs, inner) => {
  const a = Object.entries(attrs || {}).map(([k, v]) => ' ' + k + '="' + v + '"').join('');
  return '<' + name + a + '>' + (inner || '') + '</' + name + '>';
};

/* Symbole (Mittelpunkt cx, cy; Farbe f) */
function symbol(s, cx, cy, f, k = 1) {
  if (s === '?' || s === '!') return el('text', {x: cx, y: cy + 13, 'text-anchor': 'middle', 'font-family': SANS, 'font-weight': 400, 'font-size': 40, fill: f, stroke: f, 'stroke-width': 1.4 * k, 'paint-order': 'stroke'}, s);
  if (s === '*') {
    const p = [];
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 8.5 : 19, a = -Math.PI / 2 + i * Math.PI / 5; p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + 2 + r * Math.sin(a)).toFixed(1)); }
    return el('polygon', {points: p.join(' '), fill: 'none', stroke: f, 'stroke-width': 3.4 * k, 'stroke-linejoin': 'round'});
  }
  if (s === 'h') {
    return el('g', {transform: 'translate(' + (cx - 20) + ',' + (cy - 19) + ') scale(1.67)'},
      el('path', {d: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z', fill: 'none', stroke: f, 'stroke-width': 2.1 * k, 'stroke-linejoin': 'round'}));
  }
  if (s === '~') {
    const st = {fill: 'none', stroke: f, 'stroke-width': 2.1 * k, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'};
    return el('g', {transform: 'translate(' + (cx - 20) + ',' + (cy - 16) + ') scale(1.67)'},
      el('path', Object.assign({d: 'M8 3 4 7l4 4M4 7h16'}, st)) + el('path', Object.assign({d: 'm16 21 4-4-4-4M20 17H4'}, st)));
  }
  const rot = {v: 0, '<': 90, '^': 180, '>': 270}[s];
  return el('polygon', {points: '-17,-11 17,-11 0,15', fill: 'none', stroke: f, 'stroke-width': 3.4 * k, 'stroke-linejoin': 'round', transform: 'translate(' + cx + ',' + (cy + 1) + ') rotate(' + rot + ')'});
}

/* Textumbruch nach gemessener Breite */
const mess = document.createElement('canvas').getContext('2d');
function umbruch(text, font, breite) {
  mess.font = font;
  const zeilen = []; let z = '';
  for (const w of text.split(' ')) {
    const t = z ? z + ' ' + w : w;
    if (mess.measureText(t).width > breite && z) { zeilen.push(z); z = w; } else z = t;
  }
  if (z) zeilen.push(z);
  return zeilen;
}

function zeichne() {
  let s = '';

  /* Farbige Wege und Felder, am Kreis ausgeschnitten */
  let g = '';
  g += el('rect', {x: X(5), y: X(1), width: C, height: 4 * C, fill: ROT});
  g += el('rect', {x: X(6), y: X(5), width: 4 * C, height: C, fill: TUERKIS});
  g += el('rect', {x: X(5), y: X(6), width: C, height: 4 * C, fill: INDIGO});
  g += el('rect', {x: X(1), y: X(5), width: 4 * C, height: C, fill: LIMETTE});
  /* Seitenlinien der Wege */
  const L = (x1, y1, x2, y2) => el('line', {x1, y1, x2, y2, stroke: DARK, 'stroke-width': 3});
  g += L(X(5), X(1), X(5), X(5)) + L(X(6), X(1), X(6), X(5));
  g += L(X(5), X(6), X(5), X(10)) + L(X(6), X(6), X(6), X(10));
  g += L(X(1), X(5), X(5), X(5)) + L(X(1), X(6), X(5), X(6));
  g += L(X(6), X(5), X(10), X(5)) + L(X(6), X(6), X(10), X(6));
  /* Felder */
  for (const [nr, [c, r, sym]] of Object.entries(FELDER)) {
    const x = X(c), y = X(r), dunkel = 'v<^>'.includes(sym) || sym === '~';
    g += el('rect', {x, y, width: C, height: C, fill: sym === '~' ? WECHSEL : dunkel ? DARK : '#fff', stroke: DARK, 'stroke-width': 3});
    g += el('text', {x: x + 7, y: y + 15, 'font-family': SANS, 'font-weight': 700, 'font-size': 11, fill: dunkel ? '#fff' : DARK}, nr);
    const ecke = [0, 0];
    g += symbol(sym, x + C / 2 + ecke[0], y + C / 2 + 4 + ecke[1], dunkel ? '#fff' : DARK);
  }
  /* Begegnungszone: Kreuz aus den drei mittleren Zeilen und Spalten, so bleibt kein Feld verdeckt */
  const KREUZ = [[5, 4], [6, 4], [6, 5], [7, 5], [7, 6], [6, 6], [6, 7], [5, 7], [5, 6], [4, 6], [4, 5], [5, 5]].map(p => X(p[0]) + ',' + X(p[1]));
  s += el('clipPath', {id: 'aussen'}, el('path', {'clip-rule': 'evenodd', d: 'M0 0H' + W + 'V' + W + 'H0Z M' + KREUZ.join('L') + 'Z'}));
  s += el('g', {'clip-path': 'url(#aussen)'}, g);
  s += el('polygon', {points: KREUZ.join(' '), fill: ORANGE, stroke: DARK, 'stroke-width': 3, 'stroke-linejoin': 'miter'});
  /* Beschriftung in einer Zeile im waagrechten Arm */
  s += el('text', {x: MITTE, y: MITTE + 6, 'text-anchor': 'middle', 'font-family': SANS, 'font-weight': 800, 'font-size': 17, 'letter-spacing': 1, fill: LIMETTE}, 'BEGEGNUNGSZONE');

  /* Titel (oben links) */
  const tx = 32;
  s += el('text', {x: tx, y: 52, 'font-family': SANS, 'font-weight': 800, 'font-size': 10.5, 'letter-spacing': 2.6, fill: DARK}, 'EIN SPIEL FÜR BEGEGNUNGEN');
  s += el('text', {x: tx, y: 108, 'font-family': SANS, 'font-weight': 800, 'font-size': 52, fill: DARK}, 'EILE');
  s += el('text', {x: tx, y: 156, 'font-family': SANS, 'font-weight': 800, 'font-size': 41, fill: DARK}, 'MIT WEILE');
  s += el('rect', {x: tx, y: 168, width: 262, height: 5, fill: DARK});
  s += el('text', {x: tx, y: 204, 'font-family': SANS, 'font-size': 20, fill: DARK}, '– bloss andersrum.');

  /* QR-Code (oben rechts) */
  const q = 4.5, qs = 29 * q, bx = 678 - (qs + 28) / 2, by = 46;
  s += el('rect', {x: bx, y: by, width: qs + 28, height: qs + 28, rx: 12, fill: '#fff', stroke: DARK, 'stroke-width': 4});
  s += el('path', {transform: 'translate(' + (bx + 14) + ',' + (by + 14) + ') scale(' + q + ')', d: 'M0 0h7v1h-7zM8 0h2v1h-2zM12 0h3v1h-3zM17 0h1v1h-1zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM11 1h1v1h-1zM14 1h1v1h-1zM16 1h1v1h-1zM18 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h1v1h-1zM10 2h2v1h-2zM13 2h1v1h-1zM17 2h1v1h-1zM19 2h2v1h-2zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM9 3h1v1h-1zM11 3h4v1h-4zM16 3h4v1h-4zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h4v1h-4zM14 4h1v1h-1zM17 4h2v1h-2zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h5v1h-5zM17 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM9 7h1v1h-1zM11 7h1v1h-1zM14 7h1v1h-1zM16 7h1v1h-1zM20 7h1v1h-1zM0 8h1v1h-1zM2 8h1v1h-1zM6 8h2v1h-2zM9 8h1v1h-1zM11 8h2v1h-2zM15 8h1v1h-1zM18 8h2v1h-2zM23 8h1v1h-1zM26 8h1v1h-1zM28 8h1v1h-1zM3 9h1v1h-1zM5 9h1v1h-1zM11 9h3v1h-3zM15 9h3v1h-3zM19 9h5v1h-5zM27 9h2v1h-2zM0 10h1v1h-1zM2 10h1v1h-1zM4 10h1v1h-1zM6 10h1v1h-1zM9 10h3v1h-3zM13 10h1v1h-1zM15 10h1v1h-1zM19 10h1v1h-1zM22 10h5v1h-5zM28 10h1v1h-1zM0 11h2v1h-2zM3 11h1v1h-1zM5 11h1v1h-1zM7 11h1v1h-1zM10 11h3v1h-3zM24 11h2v1h-2zM0 12h1v1h-1zM2 12h1v1h-1zM4 12h1v1h-1zM6 12h1v1h-1zM11 12h1v1h-1zM16 12h1v1h-1zM20 12h1v1h-1zM22 12h2v1h-2zM28 12h1v1h-1zM0 13h1v1h-1zM4 13h2v1h-2zM7 13h4v1h-4zM15 13h3v1h-3zM19 13h2v1h-2zM22 13h2v1h-2zM27 13h2v1h-2zM0 14h2v1h-2zM4 14h7v1h-7zM13 14h1v1h-1zM15 14h1v1h-1zM17 14h3v1h-3zM21 14h2v1h-2zM28 14h1v1h-1zM1 15h5v1h-5zM7 15h2v1h-2zM11 15h1v1h-1zM14 15h1v1h-1zM16 15h1v1h-1zM18 15h4v1h-4zM2 16h1v1h-1zM6 16h1v1h-1zM8 16h1v1h-1zM14 16h1v1h-1zM16 16h1v1h-1zM19 16h2v1h-2zM22 16h2v1h-2zM28 16h1v1h-1zM8 17h3v1h-3zM12 17h2v1h-2zM15 17h3v1h-3zM19 17h5v1h-5zM26 17h3v1h-3zM0 18h3v1h-3zM4 18h4v1h-4zM9 18h2v1h-2zM15 18h1v1h-1zM19 18h2v1h-2zM22 18h1v1h-1zM24 18h2v1h-2zM28 18h1v1h-1zM8 19h5v1h-5zM14 19h1v1h-1zM16 19h1v1h-1zM18 19h4v1h-4zM0 20h4v1h-4zM6 20h3v1h-3zM10 20h1v1h-1zM12 20h5v1h-5zM18 20h1v1h-1zM20 20h6v1h-6zM27 20h1v1h-1zM8 21h1v1h-1zM15 21h3v1h-3zM20 21h1v1h-1zM24 21h3v1h-3zM28 21h1v1h-1zM0 22h7v1h-7zM8 22h9v1h-9zM20 22h1v1h-1zM22 22h1v1h-1zM24 22h1v1h-1zM28 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM16 23h1v1h-1zM18 23h1v1h-1zM20 23h1v1h-1zM24 23h1v1h-1zM27 23h1v1h-1zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM10 24h1v1h-1zM12 24h3v1h-3zM16 24h1v1h-1zM19 24h7v1h-7zM27 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM9 25h1v1h-1zM11 25h1v1h-1zM15 25h2v1h-2zM19 25h1v1h-1zM21 25h1v1h-1zM24 25h3v1h-3zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM8 26h2v1h-2zM11 26h3v1h-3zM15 26h1v1h-1zM17 26h1v1h-1zM20 26h2v1h-2zM24 26h1v1h-1zM27 26h2v1h-2zM0 27h1v1h-1zM6 27h1v1h-1zM13 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM25 27h1v1h-1zM0 28h7v1h-7zM8 28h1v1h-1zM10 28h1v1h-1zM12 28h1v1h-1zM16 28h1v1h-1zM20 28h2v1h-2zM24 28h2v1h-2zM28 28h1v1h-1z', fill: DARK, 'shape-rendering': 'crispEdges'});
  s += el('text', {x: 678, y: by + qs + 28 + 26, 'text-anchor': 'middle', 'font-family': SANS, 'font-weight': 800, 'font-size': 10.5, 'letter-spacing': 2.2, fill: DARK}, 'SCANNEN: WÜRFEL &amp; KARTEN');

  /* Legende (unten links) */
  const leg = [['?', 'WAHRHEIT'], ['!', 'PFLICHT'], ['*', 'WAHL'], ['~', 'WECHSEL'], ['v', 'TREPPE ZUR MITTE'], ['h', 'BEGEGNUNG (APP)']];
  const ly = 548;
  leg.forEach(([sy, name], i) => {
    const y = ly + i * 40, dunkel = sy === '~' || sy === 'v';
    s += el('rect', {x: 32, y: y, width: 32, height: 32, rx: 4, fill: sy === '~' ? WECHSEL : dunkel ? DARK : '#fff', stroke: DARK, 'stroke-width': 2.5});
    s += el('g', {transform: 'translate(' + (48) + ',' + (y + 16) + ') scale(.42)'}, symbol(sy, 0, 0, dunkel ? '#fff' : DARK, 2.2));
    s += el('text', {x: 78, y: y + 21, 'font-family': SANS, 'font-weight': 800, 'font-size': 11, 'letter-spacing': 1.8, fill: DARK}, name);
  });

  /* Regeln (unten rechts) */
  const regeln = [
    'Figur auf ein freies weisses Feld stellen.',
    'Zwei Würfel, nur einen davon wählen. Im Uhrzeigersinn ziehen. Wer eine Figur überholt, verhilft ihr zu einem Punkt und sich selbst auch.',
    'Auf einer Figur gelandet: In der App das Herz antippen. Kompliment! Beide bekommen 1 Punkt.',
    'Sonst gilt das Symbol: In der App antippen, Anweisung befolgen. Wechsel: Mit Figur und Punktekarte im Uhrzeigersinn an den nächsten Tisch.',
    'Am dunklen Feld darfst du die Treppe zur Begegnungszone nehmen.',
    'In der Zone: Entsprechenden Button antippen, Anweisung befolgen. Nächster Zug über eine beliebige Treppe wieder raus.'
  ];
  let ry = 546;
  s += el('text', {x: 538, y: ry, 'font-family': SANS, 'font-weight': 800, 'font-size': 12.5, 'letter-spacing': 2.4, fill: DARK}, 'DIE REGELN IN KURZFORM');
  ry += 10;
  regeln.forEach((t, i) => {
    const zeilen = umbruch(t, '11px ' + SANS, 262);
    ry += 5;
    s += el('rect', {x: 538, y: ry + 1, width: 24, height: 16, rx: 3, fill: DARK});
    s += el('text', {x: 550, y: ry + 13, 'text-anchor': 'middle', 'font-family': SANS, 'font-weight': 800, 'font-size': 10.5, fill: PAPIER}, String(i + 1).padStart(2, '0'));
    zeilen.forEach((z, k) => { s += el('text', {x: 572, y: ry + 12 + k * 13.5, 'font-family': SANS, 'font-size': 11, fill: DARK}, z.replace(/&/g, '&amp;')); });
    ry += 13.5 * zeilen.length + 3;
  });

  s += el('text', {x: W / 2, y: W - 5, 'text-anchor': 'middle', 'font-family': SANS, 'font-size': 7, fill: DARK, opacity: .6}, 'Spielidee: David Halser · © dachtaube (ZoF) · CC BY-SA 4.0');

  document.getElementById('blatt').innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + W + '" role="img" aria-label="Spielfeld Eile mit Weile">' + el('rect', {width: W, height: W, fill: PAPIER}) + s + '</svg>';
}

/* Erst zeichnen, wenn die Schrift da ist: Zeilenumbrüche werden daran gemessen */
Promise.all(['400 11px "IBM Plex Sans"', '700 11px "IBM Plex Sans"'].map(f => document.fonts.load(f))).then(zeichne, zeichne);
document.getElementById('druck-btn').addEventListener('click', () => window.print());
