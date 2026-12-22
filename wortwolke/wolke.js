'use strict';
const $ = id => document.getElementById(id);
const param = new URLSearchParams(location.search);
const wolkeId = (param.get('w') || '').toLowerCase();
const beamer = param.get('beamer') === '1';
document.body.classList.toggle('beamer', beamer);

let ich = null, verbindung = null;
let daten = { meta: null, beitraege: {} };
let qrEcke = beamer && localStorage.getItem('wolke-qr-ecke') !== 'aus';
const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);

/* Farben der Wörter: auf hellem und dunklem Grund gut lesbar (Kontrast mindestens 5:1) */
const FARBEN_WEISS = ['#b3205f', '#8c1f6e', '#6a2a8f', '#a31d63', '#5b2a86', '#c2185b'];
const FARBEN_ROSA = ['#1c1c1c', '#ffffff', '#4a0f35', '#fff0f6'];
const FARBEN_DUNKEL = ['#ff9ec7', '#f06fae', '#c995f0', '#ffffff', '#ffc2dc'];

$('qr-btn').addEventListener('click', () => beamer ? zeigeQrEcke(!qrEcke) : zeigeGross());
$('qr-ecke').addEventListener('click', zeigeGross);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
$('eingabe').addEventListener('submit', sende);
$('eingabe-text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('eingabe').requestSubmit(); } });
addEventListener('resize', () => beamer && planeBeamer());

starte();

async function starte() {
  if (!WOLKE_ID.test(wolkeId)) return melde('Dieser Link ist unvollständig. Bitte den Link oder QR-Code der Kursleitung verwenden.');
  try { ich = await meineKennung(); }
  catch (e) { ich = null; beiStatus('Anmeldung fehlgeschlagen', false); }
  verbindung = verbinde(wolkeId, { beiAenderung, beiStatus });
}

function beiStatus(text, ok) {
  $('status').firstElementChild.textContent = text;
  $('status').classList.toggle('aus', !ok);
}

function melde(text) {
  $('meldung').hidden = false;
  $('inhalt').hidden = true;
  $('meldung').firstElementChild.textContent = text;
}

/* ── Einstellungen ────────────────────────────────────────── */
const verborgen = () => daten.meta.ergebnisse === 'verborgen';
const beendet = () => !!daten.meta.gesperrt;
const kartenModus = () => daten.meta.modus === 'karten';
const anzahl = () => Math.max(1, Math.min(10, daten.meta.anzahl || 3));
const maxLaenge = () => kartenModus() ? MAX_TEXT : MAX_WORT;
const meineBeitraege = () => beitragListe(daten, true).filter(([, o]) => o.von === ich);
const bereinige = t => bereinigeText(t).slice(0, maxLaenge()).trim();

function beiAenderung(baum) {
  daten = { meta: baum.meta || null, beitraege: baum.beitraege || {} };
  if (!daten.meta) return melde('Diese Wortwolke gibt es nicht (mehr). Vielleicht wurde sie gelöscht oder ist abgelaufen.');
  $('meldung').hidden = true;
  $('inhalt').hidden = false;
  const m = daten.meta;
  const look = m.darstellung === 'dunkel' ? 'dunkel' : m.darstellung === 'weiss' ? 'weiss' : 'rosa';   // «hell» (früher) gilt als Rosa
  ['rosa', 'weiss', 'dunkel'].forEach(k => document.body.classList.toggle('m-' + k, k === look));
  document.querySelector('meta[name=theme-color]').content = { rosa: '#d9629a', weiss: '#e66fa5', dunkel: '#2f3236' }[look];
  document.title = (m.frage || 'Wortwolke') + ' · Wortwolke';
  $('frage').textContent = m.frage || 'Wortwolke';
  $('sperre').hidden = !beendet();
  if (beamer) { $('eingabe').hidden = true; $('zaehler').hidden = true; $('meine').hidden = true; $('flaeche').hidden = false; zeigeQrEcke(qrEcke); planeBeamer(); }
  else zeichneTeilnahme();
}

/* Viele Beiträge in kurzer Zeit (Klasse sendet gleichzeitig): nur einmal pro Moment neu zeichnen */
let beamerTimer = null;
function planeBeamer() {
  if (beamerTimer) return;
  beamerTimer = setTimeout(() => { beamerTimer = null; if (daten.meta) zeichneBeamer(); }, 120);
}

/* ── Teilnehmende ─────────────────────────────────────────── */
function zeichneTeilnahme() {
  const meine = meineBeitraege();
  const rest = anzahl() - meine.length;
  const kart = kartenModus();
  const wort = $('eingabe-wort'), text = $('eingabe-text');
  wort.hidden = kart;
  text.hidden = !kart;
  wort.maxLength = MAX_WORT;
  text.maxLength = MAX_TEXT;
  wort.placeholder = 'Ein Wort oder kurzer Ausdruck';
  text.placeholder = 'Deine Antwort';
  $('eingabe').classList.toggle('karten', kart);
  const darf = !beendet() && rest > 0 && !!ich;
  $('eingabe').hidden = beendet() || rest <= 0;
  $('senden-btn').disabled = !darf || Object.keys(daten.beitraege).length >= MAX_BEITRAEGE;
  $('info').textContent = beendet() ? (meine.length ? 'Danke fürs Mitmachen!' : '')
    : rest <= 0 ? 'Danke! Du hast alles eingesendet.'
    : kart ? 'Schreib deine Antwort und tippe auf «Senden». Das Ergebnis siehst du auf dem Beamer.'
    : 'Schreib ein Wort oder einen kurzen Ausdruck. Je öfter ein Wort vorkommt, desto grösser erscheint es.';
  $('info').hidden = !$('info').textContent;
  $('zaehler').textContent = !beendet() ? (rest > 0 ? 'Noch ' + mz(rest, 'Beitrag', 'Beiträge') + ' möglich' : '') : '';
  $('zaehler').hidden = !$('zaehler').textContent;
  const box = $('meine');
  box.innerHTML = '';
  meine.forEach(([id, o]) => {
    const el = document.createElement('div');
    el.className = 'mein';
    const t = document.createElement('span');
    t.className = 'text';
    t.textContent = o.text;
    el.appendChild(t);
    if (!beendet()) {
      const weg = document.createElement('button');
      weg.className = 'weg';
      weg.textContent = '✕';
      weg.title = 'Beitrag zurückziehen';
      weg.setAttribute('aria-label', 'Beitrag zurückziehen');
      weg.addEventListener('click', () => verbindung.schreibe('beitraege/' + id, null));
      el.appendChild(weg);
    }
    box.appendChild(el);
  });
  $('fuss').textContent = '';
}

async function sende(e) {
  e.preventDefault();
  if (!ich || !verbindung || !daten.meta || beendet()) return;
  const feld = kartenModus() ? $('eingabe-text') : $('eingabe-wort');
  const text = bereinige(feld.value);
  if (!text) return feld.focus();
  if (meineBeitraege().length >= anzahl()) return toast('Du hast schon alles eingesendet.');
  if (Object.keys(daten.beitraege).length >= MAX_BEITRAEGE) return toast('Es sind schon sehr viele Beiträge eingegangen.');
  const alt = feld.value;
  feld.value = '';
  const ok = await verbindung.schreibe('beitraege/' + neueId(10), { text, von: ich, t: Date.now(), aus: false });
  if (!ok) {
    /* Eingabe nicht verlieren, falls niemand inzwischen etwas Neues getippt hat */
    if (!feld.value) feld.value = alt;
    toast('Das ging nicht – vielleicht ist das Einsenden beendet oder die Verbindung unterbrochen.');
  } else feld.focus();
}

/* ── Beamer ───────────────────────────────────────────────── */
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const wortEls = new Map();
let zuletzt = '';

let fussText = '';
/* Zeigt unten, wenn nicht alles auf die Fläche passt */
function zeigeHinweis(n, was) {
  $('fuss').textContent = fussText + (n ? ' · ' + n + (was || ' Wörter') + ' nicht gezeigt' : '');
}

const STAT_ZEILEN = 8;
function zeichneStatistik(liste, zeigen) {
  const art = daten.meta.statistik === 'aus' || daten.meta.statistik === 'klein' ? daten.meta.statistik : 'gross';
  const an = beamer && zeigen && !kartenModus() && art !== 'aus';
  $('stat').hidden = !an;
  document.body.style.setProperty('--stat-platz', an ? ($('stat').offsetWidth + 16) + 'px' : '0px');
  if (!an) return;
  let ws = woerter(liste);
  if (art === 'klein') ws = ws.slice().reverse();
  ws = ws.slice(0, STAT_ZEILEN);
  const nmax = Math.max(1, ...ws.map(w => w.n));
  const palette = document.body.classList.contains('m-dunkel') ? FARBEN_DUNKEL : document.body.classList.contains('m-weiss') ? FARBEN_WEISS : FARBEN_ROSA;
  $('stat-titel').textContent = art === 'klein' ? 'Seltenste Begriffe' : 'Top-Begriffe';
  const box = $('stat-liste');
  box.textContent = '';
  ws.forEach(w => {
    const z = document.createElement('div');
    z.className = 'stat-zeile';
    z.style.color = palette[hash(w.schluessel) % palette.length];
    const sw = document.createElement('i'), t = document.createElement('span'), n = document.createElement('b'), bar = document.createElement('em');
    t.textContent = w.text;
    t.title = w.text;
    n.textContent = w.n;
    bar.style.width = Math.max(6, Math.round(w.n / nmax * 100)) + '%';
    z.append(sw, t, n, bar);
    box.appendChild(z);
  });
}

function zeichneBeamer() {
  const liste = beitragListe(daten, false);
  const personen = teilnehmende(liste);
  const zeigen = !verborgen();
  $('info').textContent = zeigen ? '' : 'Das Ergebnis wird später aufgedeckt.';
  $('info').hidden = zeigen;
  fussText = mz(liste.length, 'Beitrag', 'Beiträge') + ' von ' + mz(personen, 'Person', 'Personen');
  $('fuss').textContent = fussText;
  zeichneStatistik(liste, zeigen);
  $('wolke').hidden = kartenModus() || !zeigen;
  $('karten').hidden = !kartenModus() || !zeigen;
  if (zeigen && kartenModus()) zeichneKarten(liste);
  beitrittsBuehne(!liste.length && qrEcke && !daten.meta.gesperrt, { titel: daten.meta.frage || 'Wortwolke', link: teilnahmeLink(), code: daten.meta.code, beschreibung: 'zur Wortwolke' });
  einpassen();
}

/* Karten: einfache Liste der Beiträge in der Reihenfolge des Eintreffens */
const kartenEls = new Map();
function zeichneKarten(liste) {
  const box = $('karten');
  for (const [id, el] of kartenEls) if (!liste.some(([i]) => i === id)) { el.remove(); kartenEls.delete(id); }
  liste.forEach(([id, o]) => {
    let el = kartenEls.get(id);
    if (!el) { el = document.createElement('div'); el.className = 'kartchen'; kartenEls.set(id, el); }
    el.textContent = o.text;
    box.appendChild(el);
  });
  let leer = box.querySelector('.leer');
  if (!liste.length) {
    if (!leer) { leer = document.createElement('p'); leer.className = 'leer'; box.appendChild(leer); }
    leer.textContent = 'Noch keine Antworten. Scannt den QR-Code und schreibt etwas!';
  } else if (leer) leer.remove();
}

/* Wolke: Schriftgrösse nach Häufigkeit, Platzierung auf einer Spirale ohne Überlappung */
const canvas = document.createElement('canvas').getContext('2d');
const MAX_WOERTER = 60;   // mehr Wörter lassen sich nicht lesbar zeigen; es erscheinen die häufigsten
function berechneWolke(ws, B, H) {
  const familie = getComputedStyle(document.body).fontFamily;
  const nmax = ws[0].n, nmin = ws[ws.length - 1].n;
  for (let s = 1; s > .12; s -= .06) {
    const letzter = s - .06 <= .12;   // kleinste Stufe: Wörter, die nicht mehr passen, weglassen
    const maxFs = Math.max(14, Math.min(H * .24, B * .12) * s);
    const minFs = Math.max(16, maxFs * .3);
    const platziert = [];
    let ok = true;
    for (let i = 0; i < ws.length && (ok || letzter); i++) {
      const w = ws[i];
      const fs = nmax === nmin ? maxFs * .55 : minFs + (maxFs - minFs) * Math.sqrt((w.n - nmin) / (nmax - nmin));
      canvas.font = '700 ' + fs + 'px ' + familie;
      const tw = canvas.measureText(w.text).width, th = fs * 1.12;
      const dreh = i > 0 && hash(w.schluessel) % 3 === 0 && ws.length > 2;
      const bw = (dreh ? th : tw) + fs * .25, bh = (dreh ? tw : th) + fs * .12;
      let gefunden = false;
      const verh = B / H;
      for (let t = 0; t < 120; t += .08) {
        const r = 2.2 * t;
        const x = B / 2 + r * Math.cos(t) * verh, y = H / 2 + r * Math.sin(t);
        if (x - bw / 2 < 0 || x + bw / 2 > B || y - bh / 2 < 0 || y + bh / 2 > H) { if (r > B + H) break; continue; }
        if (platziert.every(p => Math.abs(x - p.x) * 2 >= bw + p.bw || Math.abs(y - p.y) * 2 >= bh + p.bh)) {
          platziert.push({ w, x, y, fs, dreh, bw, bh });
          gefunden = true;
          break;
        }
      }
      if (!gefunden) ok = false;
    }
    if (ok || (letzter && platziert.length)) return platziert;
  }
  return null;
}

function zeichneWolke(liste) {
  const box = $('wolke');
  const alle = woerter(liste);
  const ws = alle.slice(0, MAX_WOERTER);
  const B = box.clientWidth, H = box.clientHeight;
  let leer = box.querySelector('.leer');
  if (!ws.length) {
    for (const el of wortEls.values()) el.remove();
    wortEls.clear();
    if (!leer) { leer = document.createElement('p'); leer.className = 'leer'; box.appendChild(leer); }
    leer.textContent = 'Noch keine Wörter. Scannt den QR-Code und schreibt etwas!';
    return;
  }
  if (leer) leer.remove();
  if (!B || !H) return;
  const pl = berechneWolke(ws, B, H) || [];
  zeigeHinweis(alle.length > pl.length ? alle.length - pl.length : 0);
  const jetzt = new Set(pl.map(p => p.w.schluessel));
  for (const [k, el] of wortEls) if (!jetzt.has(k)) { el.remove(); wortEls.delete(k); }
  const palette = document.body.classList.contains('m-dunkel') ? FARBEN_DUNKEL : document.body.classList.contains('m-weiss') ? FARBEN_WEISS : FARBEN_ROSA;
  pl.forEach(p => {
    let el = wortEls.get(p.w.schluessel);
    if (!el) {
      el = document.createElement('span');
      el.className = 'wort neu';
      el.style.left = p.x + 'px';
      el.style.top = p.y + 'px';
      el.style.fontSize = p.fs + 'px';
      wortEls.set(p.w.schluessel, el);
      box.appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('neu')));
    }
    el.textContent = p.w.text;
    el.style.color = palette[hash(p.w.schluessel) % palette.length];
    el.style.transform = 'translate(-50%,-50%) rotate(' + (p.dreh ? -90 : 0) + 'deg)';
    el.style.left = p.x + 'px';
    el.style.top = p.y + 'px';
    el.style.fontSize = p.fs + 'px';
    el.title = p.w.n > 1 ? p.w.n + '×' : '';
  });
}

/* Karten so gross wie möglich, ohne Scrollen; die Wolke füllt ihre Fläche selbst */
function einpassen() {
  if (!beamer) return;
  const root = document.documentElement;
  const main = $('inhalt');
  /* Frage möglichst auf einer Zeile; die Top-Begriffe beginnen darunter */
  const frage = () => { einzeilig($('frage')); $('stat').style.top = Math.round($('frage').getBoundingClientRect().bottom + 16) + 'px'; };
  if (!kartenModus()) {
    root.style.setProperty('--s', 1);
    frage();
    /* Wolke neu berechnen, sobald die Fläche ihre Grösse kennt */
    if (!verborgen() && daten.meta) zeichneWolke(beitragListe(daten, false));
    return;
  }
  let s = 1.6;
  root.style.setProperty('--s', s);
  frage();
  const fl = $('flaeche'), kb = $('karten');
  const gemerkt = kb.scrollTop;
  kb.classList.remove('scrollt');
  const zuVoll = () => fl.scrollHeight > fl.clientHeight + 1 || main.scrollHeight > main.clientHeight + 1;
  while (s > .75 && zuVoll()) {
    s -= .05;
    root.style.setProperty('--s', s.toFixed(2));
    frage();
  }
  /* Passt es auch bei kleinster Schrift nicht: Karten scrollen langsam von selbst, Rollbalken zum Zurückblättern */
  if (zuVoll()) { kb.classList.add('scrollt'); kb.scrollTop = gemerkt; }
  zeigeHinweis(0);
}

/* Automatisches Scrollen: abwärts, am Ende kurz warten, sanft nach oben, weiter. Bedienen pausiert es. */
let scrollPause = 0, scrollRichtung = 'ab', scrollPos = 0, scrollZeit = 0;
['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(e => addEventListener(e, () => { scrollPause = performance.now() + 8000; }, { passive: true }));
function scrollSchritt(t) {
  const k = $('karten'), dt = Math.min(.1, (t - scrollZeit) / 1000 || 0);
  scrollZeit = t;
  if (beamer && k.classList.contains('scrollt') && !k.hidden) {
    if (t < scrollPause) scrollPos = k.scrollTop;
    else {
      const max = k.scrollHeight - k.clientHeight;
      if (scrollRichtung === 'ab') {
        if (scrollPos >= max - 1) { scrollRichtung = 'auf'; scrollPause = t + 4000; }
        else { scrollPos = Math.min(max, scrollPos + 45 * dt); k.scrollTop = scrollPos; }
      } else { k.scrollTo({ top: 0, behavior: 'smooth' }); scrollRichtung = 'ab'; scrollPause = t + 5500; }
    }
  }
  requestAnimationFrame(scrollSchritt);
}
requestAnimationFrame(scrollSchritt);

/* ── QR-Code ──────────────────────────────────────────────── */
const teilnahmeLink = () => new URL('wolke.html?w=' + wolkeId, location.href).href;

function qrBild(px) { return qrBildFuer(teilnahmeLink(), 'zur Wortwolke'); }

function zeigeQrEcke(an) {
  qrEcke = an;
  localStorage.setItem('wolke-qr-ecke', an ? 'an' : 'aus');
  const e = $('qr-ecke');
  if (an && !e.firstChild) e.appendChild(qrBild(480));
  /* Kurzcode unter dem QR-Code, für den Beitritt am Laptop */
  const code = daten.meta && daten.meta.code;
  let el = e.querySelector('.eck-code');
  if (code && !el) { el = document.createElement('div'); el.className = 'eck-code'; e.appendChild(el); }
  if (el && !code) el.remove();
  if (code && el.dataset.code !== code) {
    el.dataset.code = code;
    el.innerHTML = '';
    el.append(kurzcodeAdresse(), codeFett(code));
  }
  e.hidden = !an;
  document.body.style.setProperty('--qr-h', an ? (e.offsetHeight + 14) + 'px' : '0px');
  document.body.style.setProperty('--qr-platz', an ? (e.offsetWidth + 16) + 'px' : '0px');
}

function zeigeGross() {
  $('overlay-titel').textContent = (daten.meta && daten.meta.frage) || 'Wortwolke';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(800));
  $('overlay-link').textContent = teilnahmeLink();
  const code = daten.meta && daten.meta.code;
  $('overlay').classList.toggle('mit-code', !!code);
  $('overlay-code').hidden = !code;
  $('overlay-code').innerHTML = '';
  if (code) $('overlay-code').append('Code auf ' + kurzcodeAdresse(), codeFett(code));
  $('overlay').classList.add('offen');
}

