/* Reiter «Nutzung» der Wunschbox: anonyme Nutzungszähler aus statistik.js.
   Braucht firebase-kern.js (wurzelUrl). */
'use strict';

const TOOLS = [
  ['startseite', 'Startseite'], ['toolbox', 'Toolbox'], ['gespraechsrunden', 'Gesprächsrunden'],
  ['feedbackboard', 'Feedbackboard'], ['checkin', 'Check-in'], ['umfrage', 'Umfrage'],
  ['warteschlange', 'Warteschlange'], ['eilemitweile', 'Eile mit Weile'],
  ['fragenwand', 'Fragenwand'], ['wortwolke', 'Wortwolke'], ['exitticket', 'Exit-Ticket'], ['bingo', 'Eisbrecher-Bingo'], ['lernkarten', 'Lernkarten-Duell'],
  ['standpunkt', 'Standpunkt-Linie'], ['brief', 'Brief an mich'], ['ablauf', 'Ablauf']
];
const spalten = document.getElementById('spalten');
const zeilen = document.getElementById('zeilen');
const summe = document.getElementById('summe');
const meldung = document.getElementById('nutzung-meldung');

/* Die letzten n Tage als JJJJ-MM-TT (Schweizer Zeit), heute zuletzt */
function letzteTage(n) {
  const f = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' });
  const t = [];
  for (let i = n - 1; i >= 0; i--) t.push(f.format(new Date(Date.now() - i * 864e5)));
  return t;
}
const zelle = (text, klasse) => { const td = document.createElement('td'); td.textContent = text; if (klasse) td.className = klasse; return td; };
const zahl = n => n.toLocaleString('de-CH');

function verlauf(werte) {
  const td = document.createElement('td');
  td.className = 'verlauf';
  const box = document.createElement('div');
  box.className = 'balken';
  const max = Math.max(1, ...werte);
  for (const w of werte) {
    const i = document.createElement('i');
    i.style.height = Math.max(w ? 6 : 0, w / max * 100) + '%';
    if (!w) i.className = 'null';
    box.appendChild(i);
  }
  td.appendChild(box);
  return td;
}

/* Eigene Besuche ausnehmen: gilt für diesen Browser, statistik.js liest den Merker */
const nichtZaehlen = document.getElementById('nicht-zaehlen');
try {
  nichtZaehlen.checked = !!localStorage.getItem('statistik-nicht-zaehlen');
  nichtZaehlen.addEventListener('change', () => {
    if (nichtZaehlen.checked) localStorage.setItem('statistik-nicht-zaehlen', '1');
    else localStorage.removeItem('statistik-nicht-zaehlen');
  });
} catch (e) { nichtZaehlen.disabled = true; }

const summeVon = werte => werte.reduce((a, b) => a + b, 0);
let alleDaten = { statistik: {}, beitritte: {} }, nutzungDaten = {}, zeitraum = 'tage', was = 'statistik';

/* Meistgenutzte zuoberst: nach den letzten 30 Tagen, bei Gleichstand nach dem Total */
function sortiert() {
  const tage = letzteTage(60);
  return TOOLS.map(([id, name]) => {
    const d = nutzungDaten[id] || {};
    const alle = tage.map(t => d[t] || 0), werte = alle.slice(30);
    return { id, name, d, werte, heute: werte[29], w7: summeVon(werte.slice(23)), w30: summeVon(werte), davor: summeVon(alle.slice(0, 30)),
      total: summeVon(Object.values(d).filter(w => typeof w === 'number')) };
  }).sort((a, b) => b.w30 - a.w30 || b.total - a.total);
}
/* Alle Monate mit Zahlen, ältester zuerst */
function monate() {
  return [...new Set(TOOLS.flatMap(([id]) => Object.keys(nutzungDaten[id] || {}).map(t => t.slice(0, 7))))].sort();
}
const imMonat = (d, m) => summeVon(Object.entries(d).filter(([t, w]) => t.startsWith(m) && typeof w === 'number').map(([, w]) => w));
const monatsName = m => new Date(m + '-15T12:00:00Z').toLocaleDateString('de-CH', { month: 'short', year: '2-digit' });
const vergleich = n => n > 0 ? '+' + zahl(n) : n < 0 ? '−' + zahl(-n) : '±0';

function reihe(werte, kopf) {
  const tr = document.createElement('tr');
  werte.forEach((w, i) => {
    if (w instanceof Node) return tr.appendChild(w);
    const e = zelle(w, i ? 'z' : '');
    if (kopf) { const th = document.createElement('th'); th.textContent = w; th.className = e.className; return tr.appendChild(th); }
    tr.appendChild(e);
  });
  return tr;
}

function zeichneNutzung() {
  nutzungDaten = alleDaten[was];
  document.querySelectorAll('[data-was]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.was === was)));
  document.getElementById('nutzung-was').textContent = was === 'statistik' ? 'Aufrufe der Vorbereitungsseiten, pro Browser-Tab und Tag, anonym.' : 'Beitritte über Teilnahmeseiten, pro Browser-Tab und Tag, anonym.';
  const tools = sortiert();
  document.querySelectorAll('[data-zeitraum]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.zeitraum === zeitraum)));
  if (zeitraum === 'monate') {
    const m = monate().slice(-12);
    spalten.replaceChildren(reihe(['Tool', ...m.map(monatsName), 'Total'], true));
    zeilen.replaceChildren(...tools.map(t => reihe([t.name, ...m.map(x => zahl(imMonat(t.d, x))), zahl(t.total)])));
    summe.replaceChildren(reihe(['Alle', ...m.map(x => zahl(summeVon(tools.map(t => imMonat(t.d, x))))), zahl(summeVon(tools.map(t => t.total)))]));
    return;
  }
  if (zeitraum === 'wochentage') {
    const namen = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    const jeTag = d => namen.map((_, i) => summeVon(Object.entries(d).filter(([t, w]) => (new Date(t + 'T12:00:00Z').getUTCDay() + 6) % 7 === i && typeof w === 'number').map(([, w]) => w)));
    const alle = namen.map((_, i) => summeVon(tools.map(t => jeTag(t.d)[i])));
    spalten.replaceChildren(reihe(['Tool', ...namen, 'Total'], true));
    zeilen.replaceChildren(...tools.map(t => reihe([t.name, ...jeTag(t.d).map(zahl), zahl(t.total)])));
    summe.replaceChildren(reihe(['Alle', ...alle.map(zahl), zahl(summeVon(alle))]), reihe(['Verteilung', verlauf(alle), ...Array(7).fill('')]));
    const zelleBalken = summe.lastChild.children[1];
    zelleBalken.colSpan = 7;
    while (summe.lastChild.children.length > 2) summe.lastChild.lastChild.remove();
    summe.lastChild.appendChild(zelle(''));
    return;
  }
  const s = k => summeVon(tools.map(t => t[k]));
  spalten.replaceChildren(reihe(['Tool', 'Heute', '7 Tage', '30 Tage', 'zu davor', 'Total', 'Letzte 30 Tage'], true));
  spalten.querySelector('th:last-child').className = '';
  spalten.querySelector('th:nth-child(5)').title = 'Unterschied zu den 30 Tagen davor';
  zeilen.replaceChildren(...tools.map(t => reihe([t.name, zahl(t.heute), zahl(t.w7), zahl(t.w30), vergleich(t.w30 - t.davor), zahl(t.total), verlauf(t.werte)])));
  summe.replaceChildren(reihe(['Alle', zahl(s('heute')), zahl(s('w7')), zahl(s('w30')), vergleich(s('w30') - s('davor')), zahl(s('total')), zelle('')]));
}

/* Für den CSV-Export: eine Zeile pro Tool, eine Spalte pro Monat */
function nutzungTabelle() {
  const m = monate();
  return [['Tool', ...m, 'Total']].concat(sortiert().map(t => [t.name, ...m.map(x => imMonat(t.d, x)), t.total]));
}

document.querySelectorAll('[data-zeitraum]').forEach(b => b.addEventListener('click', () => { zeitraum = b.dataset.zeitraum; zeichneNutzung(); }));

document.querySelectorAll('[data-was]').forEach(b => b.addEventListener('click', () => { was = b.dataset.was; zeichneNutzung(); }));

async function ladeNutzung() {
  meldung.textContent = 'Lade …';
  const hole = async zweig => {
    const r = await fetch(wurzelUrl(zweig), { cache: 'no-store', credentials: 'omit' });
    if (!r.ok) throw new Error(r.status);
    return (await r.json()) || {};
  };
  try {
    alleDaten.statistik = await hole('statistik');
    alleDaten.beitritte = await hole('beitritte').catch(() => ({}));   // bis die neuen Regeln veröffentlicht sind
    zeichneNutzung();
    meldung.textContent = 'Stand: ' + new Date().toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' }) + '.';
  } catch (e) {
    meldung.textContent = 'Die Zahlen konnten nicht geladen werden. Sind die Datenbankregeln für «statistik» veröffentlicht?';
  }
}
