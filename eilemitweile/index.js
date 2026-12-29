'use strict';
const $ = id => document.getElementById(id);
const SPEICHER = 'eilemitweile.szenario';

/* Felder und ihre Farben */
const FELDER = {
  wahrheit: { label: 'Wahrheit', sym: '?', farbe: 'var(--c-wahrheit)', fg: '#1c1c1c', hex: '#f3f7b5' },
  pflicht:  { label: 'Pflicht',  sym: '!', farbe: 'var(--c-pflicht)',  fg: '#1c1c1c', hex: '#e0ea4e' },
  wahl:     { label: 'Wahl',     ic: 'stern',   farbe: 'var(--c-wahl)',    fg: '#c7d200', hex: '#1c1c1c' },
  wechsel:  { label: 'Wechsel',  ic: 'wechsel', farbe: 'var(--c-wechsel)', fg: '#ffffff', hex: '#c2410c' },
  begegnung:{ label: 'Begegnung', ic: 'herz',   farbe: 'var(--c-begegnung)', fg: '#1c1c1c', hex: '#ffffff' },
  zone:     { label: 'Zone', ic: 'zone', farbe: 'var(--c-zone)', fg: '#ffffff', hex: '#5d6500' }
};

let szenario = SZENARIEN[0];
let EIGENE = [];   // eigene Szenarien (eigene.js)
try {
  const gemerkt = localStorage.getItem(SPEICHER);
  szenario = SZENARIEN.find(s => s.id === gemerkt) || SZENARIEN[0];
} catch (e) { /* Speicher nicht verfügbar */ }

/* Zufall */
function zufall(n) {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
}
function mischen(liste) {
  const a = liste.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = zufall(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* Stapel: jede Karte kommt einmal, dann wird neu gemischt */
const stapel = {};
function ziehe(art) {
  const quelle = art === 'wahrheit' ? szenario.wahrheit
    : art === 'pflicht' ? szenario.pflicht
    : art === 'begegnung' ? szenario.begegnung.saetze
    : szenario.zone.saetze;
  const schluessel = szenario.id + ':' + art;
  let s = stapel[schluessel];
  if (!s || s.rest.length === 0) {
    const letzte = s && s.letzte;
    const rest = mischen(quelle);
    /* Nach dem Neumischen nicht dieselbe Karte zweimal hintereinander */
    if (rest.length > 1 && rest[rest.length - 1] === letzte) rest.unshift(rest.pop());
    s = stapel[schluessel] = { rest, n: 0, gesamt: quelle.length, letzte };
  }
  s.n = s.n % s.gesamt + 1;
  s.letzte = s.rest.pop();
  return { text: s.letzte, n: s.n, gesamt: s.gesamt };
}

/* Ansichten */
function zeige(id) {
  for (const v of ['start', 'zug', 'regeln', 'editor', 'teilen']) $(v).hidden = v !== id;
  $('karte').classList.remove('offen');
  setzeFarbe();
  window.scrollTo(0, 0);
}
function setzeFarbe() { $('theme-color').content = '#c7d200'; }

/* Szenario-Auswahl */
function baueAuswahl() {
  const box = $('szenarien');
  box.innerHTML = '';
  SZENARIEN.concat(EIGENE).forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'szenario';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(s === szenario));
    b.innerHTML = '<span class="nr"></span><span><span class="name"></span><span class="sub"></span></span>';
    b.querySelector('.nr').textContent = String(i + 1).padStart(2, '0');
    b.querySelector('.name').textContent = s.name;
    b.querySelector('.sub').textContent = s.sub;
    b.addEventListener('click', () => {
      szenario = s;
      try { localStorage.setItem(SPEICHER, s.id); } catch (e) { /* ignorieren */ }
      baueAuswahl();
    });
    box.appendChild(b);
  });
  $('sz-intro').textContent = szenario.intro;
  $('sz-intro').hidden = !szenario.intro;
  if (window.zeichneEigeneKnoepfe) zeichneEigeneKnoepfe();
}

/* Spielfelder-Knöpfe (die Beschriftung der Begegnung hängt vom Szenario ab) */
function baueFelder() {
  const box = $('felder');
  box.innerHTML = '';
  for (const art of ['wahrheit', 'pflicht', 'wahl', 'wechsel', 'begegnung', 'zone']) {
    const f = FELDER[art];
    const b = document.createElement('button');
    b.className = 'feld ' + art;
    const label = art === 'begegnung' ? szenario.begegnung.label : art === 'zone' ? 'Begegnungs\u00ADzone' : f.label;
    b.innerHTML = '<span class="sym"></span><span class="txt"></span>';
    const sym = b.firstChild;
    if (f.sym) sym.textContent = f.sym; else sym.innerHTML = '<span class="ic ic-' + f.ic + '" aria-hidden="true"></span>';
    b.lastChild.textContent = label;
    b.addEventListener('click', () => oeffneKarte(art));
    box.appendChild(b);
  }
  $('zug-szenario').textContent = szenario.name;
}

/* Würfel */
const PUNKTE = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]]
};
let augen = [0, 0];
function zeichneWuerfel(el, n) {
  el.innerHTML = n
    ? '<svg viewBox="0 0 100 100" aria-hidden="true">' + PUNKTE[n].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="9"/>').join('') + '</svg>'
    : '';
  el.setAttribute('aria-label', n ? 'Würfel: ' + n : 'Würfel');
}
let rollt = false;
function wuerfeln() {
  if (rollt) return;
  rollt = true;
  $('wuerfel').classList.add('rollt');
  for (const id of ['w1', 'w2']) $(id).setAttribute('aria-pressed', 'false');
  $('wurfhinweis').textContent = '…';
  const reduziert = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let schritte = reduziert ? 1 : 9;
  const takt = setInterval(() => {
    augen = [1 + zufall(6), 1 + zufall(6)];
    zeichneWuerfel($('w1'), augen[0]);
    zeichneWuerfel($('w2'), augen[1]);
    if (--schritte <= 0) {
      clearInterval(takt);
      rollt = false;
      $('wuerfel').classList.remove('rollt');
      $('wurfhinweis').textContent = 'Wähle einen Würfel und ziehe im Uhrzeigersinn.';
    }
  }, 75);
}
function waehleWuerfel(i) {
  if (rollt || !augen[i]) return;
  $('w1').setAttribute('aria-pressed', String(i === 0));
  $('w2').setAttribute('aria-pressed', String(i === 1));
  const n = augen[i];
  $('wurfhinweis').textContent = 'Ziehe ' + n + (n === 1 ? ' Feld' : ' Felder') + ' im Uhrzeigersinn.';
}

/* Karten */
let aktuelleArt = null;
function kartenKopf(art, zaehler) {
  const f = FELDER[art];
  const k = $('karte');
  k.style.setProperty('--k-bg', f.farbe);
  k.style.setProperty('--k-fg', f.fg);
  const marke = $('k-marke');
  if (f.sym) marke.textContent = f.sym; else marke.innerHTML = '<span class="ic ic-' + f.ic + '" aria-hidden="true"></span>';
  $('k-was').textContent = art === 'begegnung' ? szenario.begegnung.label : art === 'zone' ? 'Begegnungszone' : f.label;
  $('k-zaehler').textContent = zaehler || '';
  const meta = $('theme-color');
  meta.content = f.hex;
  k.classList.add('offen');
}
function taste(text, klasse, fn) {
  const b = document.createElement('button');
  b.className = 'btn ' + klasse;
  b.textContent = text;
  b.addEventListener('click', fn);
  $('k-tasten').appendChild(b);
  return b;
}
function schliesseKarte() {
  aktuelleArt = null;
  $('karte').classList.remove('offen');
  setzeFarbe();
}
function setzeText(text, art, erklaerung) {
  const t = $('k-text');
  t.textContent = text;
  t.classList.remove('rein'); void t.offsetWidth; t.classList.add('rein');
  $('k-art').textContent = art || '';
  $('k-art').hidden = !art;
  $('k-erklaerung').textContent = erklaerung || '';
  $('k-erklaerung').hidden = !erklaerung;
}
function oeffneKarte(art) {
  aktuelleArt = art;
  $('k-tasten').innerHTML = '';
  if (art === 'wahrheit' || art === 'pflicht') {
    const z = ziehe(art);
    kartenKopf(art, z.n + ' / ' + z.gesamt);
    setzeText(z.text);
    taste('Fertig →', 'btn-voll', schliesseKarte);
    taste('Andere Karte', '', () => oeffneKarte(art));
  } else if (art === 'wahl') {
    kartenKopf(art);
    setzeText('Du hast die Wahl.', '', 'Wahrheit oder Pflicht: Was passt dir gerade besser?');
    const w = taste('Wahrheit', 'btn-wahl w', () => oeffneKarte('wahrheit'));
    taste('Pflicht', 'btn-wahl p', () => oeffneKarte('pflicht'));
    w.focus();
  } else if (art === 'wechsel') {
    kartenKopf(art);
    setzeText('Wechsel!', '', 'Nimm Figur und Punktekarte und gehe im Uhrzeigersinn an den nächsten Tisch, aufs gleiche Feld. Stehen dort schon fünf Figuren, dann einen Tisch weiter.');
    taste('Fertig →', 'btn-voll', schliesseKarte);
  } else { /* begegnung oder zone */
    const b = art === 'begegnung' ? szenario.begegnung : szenario.zone;
    const z = ziehe(art);
    kartenKopf(art, z.n + ' / ' + z.gesamt);
    const titel = art === 'begegnung' ? szenario.begegnung.label + ' – ein Satzanfang' : 'Begegnungszone – ein Satzanfang';
    setzeText(z.text, titel, b.hinweis);
    taste('Fertig →', 'btn-voll', schliesseKarte);
    taste('Anderer Satzanfang', '', () => oeffneKarte(art));
  }
}

/* Regeln */
function baueRegeln() {
  const sym = (t) => '<span class="sym-i">' + t + '</span>';
  const ic = (n) => sym('<span class="ic ic-' + n + '" aria-hidden="true"></span>');
  const b = szenario.begegnung.label;
  const teile = [
    'Alle stellen ihre Figur auf ein <b>freies weisses Feld</b>. Es gibt keinen Start und kein Ziel. Die Punkte werden auf der Punktekarte notiert.',
    'Würfle mit <b>zwei Würfeln</b> und wähle nur einen davon. Gezogen wird im Uhrzeigersinn. <b>Wer eine Figur überholt</b>, verhilft ihr zu einem Punkt und sich selbst auch.',
    'Landest du auf einem Feld, auf dem schon jemand steht: <b>Begegnung!</b> Tippe ' + ic('herz') + ' an: Die App zeigt einen Satzanfang (' + b + '). Beide bekommen einen Punkt. Das Symbol des Feldes entfällt.',
    'Sonst gilt das <b>Symbol des Feldes</b>: ' + sym('?') + ' Wahrheit, ' + sym('!') + ' Pflicht, ' + ic('stern') + ' Wahl (Wahrheit oder Pflicht) oder ' + ic('wechsel') + ' Wechsel (siehe unten). Tippe das Symbol in der App an und befolge die Anweisung.',
    '<b>Treppe:</b> Am dunklen Feld mit dem Pfeil am Ende eines Arms darfst du die Treppe zur Begegnungszone in der Mitte nehmen.',
    '<b>Begegnungszone:</b> Tippe den Knopf ' + ic('zone') + ' an und befolge die Anweisung an die ganze Gruppe. Im nächsten Zug verlässt du die Mitte über eine beliebige Treppe.',
    '<b>Wechsel:</b> Nimm Figur und Punktekarte und gehe im Uhrzeigersinn an den nächsten Tisch, aufs gleiche Feld.',
    'Gespielt wird, bis die Zeit um ist.'
  ];
  $('regeln-liste').innerHTML = teile.map(t => '<li><span>' + t + '</span></li>').join('');
}

/* Vollbild */
const vb = document.documentElement.requestFullscreen ? true : false;
document.querySelectorAll('.vollbild-btn').forEach(b => {
  if (!vb) { b.hidden = true; return; }
  b.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  });
});

/* Verdrahtung */
let vorherige = 'start';
$('los-btn').addEventListener('click', () => { baueFelder(); zeige('zug'); });
$('regeln-btn').addEventListener('click', () => { vorherige = 'start'; baueRegeln(); zeige('regeln'); });
$('zug-regeln-btn').addEventListener('click', () => { vorherige = 'zug'; baueRegeln(); zeige('regeln'); });
$('regeln-zurueck-btn').addEventListener('click', () => zeige(vorherige));
$('einleitung-btn').addEventListener('click', () => zeige('start'));
$('wuerfeln-btn').addEventListener('click', wuerfeln);
$('w1').addEventListener('click', () => waehleWuerfel(0));
$('w2').addEventListener('click', () => waehleWuerfel(1));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && aktuelleArt) { schliesseKarte(); return; }
  if (e.key === ' ' && !$('zug').hidden && !aktuelleArt && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); wuerfeln(); }
});

baueAuswahl();
