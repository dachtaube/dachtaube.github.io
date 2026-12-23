/* Reiter «Nutzung» der Wunschbox: anonyme Nutzungszähler aus statistik.js.
   Braucht firebase-kern.js (wurzelUrl). */
'use strict';

const TOOLS = [
  ['startseite', 'Startseite'], ['toolbox', 'Toolbox'], ['gespraechsrunden', 'Gesprächsrunden'],
  ['feedbackboard', 'Feedbackboard'], ['checkin', 'Check-in'], ['umfrage', 'Umfrage'],
  ['warteschlange', 'Warteschlange'], ['eilemitweile', 'Eile mit Weile'],
  ['fragenwand', 'Fragenwand'], ['wortwolke', 'Wortwolke'], ['exitticket', 'Exit-Ticket'], ['bingo', 'Eisbrecher-Bingo'], ['lernkarten', 'Lernkarten-Duell'],
  ['standpunkt', 'Standpunkt-Linie'], ['brief', 'Brief an mich']
];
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

async function ladeNutzung() {
  meldung.textContent = 'Lade …';
  try {
    const r = await fetch(wurzelUrl('statistik'), { cache: 'no-store', credentials: 'omit' });
    if (!r.ok) throw new Error(r.status);
    const daten = (await r.json()) || {};
    const tage = letzteTage(30);
    const gesamt = { heute: 0, w7: 0, w30: 0, total: 0 };
    zeilen.textContent = '';
    for (const [id, name] of TOOLS) {
      const d = daten[id] || {};
      const werte = tage.map(t => d[t] || 0);
      const heute = werte[29];
      const w7 = werte.slice(23).reduce((a, b) => a + b, 0);
      const w30 = werte.reduce((a, b) => a + b, 0);
      const total = Object.values(d).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
      gesamt.heute += heute; gesamt.w7 += w7; gesamt.w30 += w30; gesamt.total += total;
      const tr = document.createElement('tr');
      tr.append(zelle(name), zelle(zahl(heute), 'z'), zelle(zahl(w7), 'z'), zelle(zahl(w30), 'z'), zelle(zahl(total), 'z'), verlauf(werte));
      zeilen.appendChild(tr);
    }
    summe.textContent = '';
    const tr = document.createElement('tr');
    tr.append(zelle('Alle'), zelle(zahl(gesamt.heute), 'z'), zelle(zahl(gesamt.w7), 'z'), zelle(zahl(gesamt.w30), 'z'), zelle(zahl(gesamt.total), 'z'), zelle(''));
    summe.appendChild(tr);
    meldung.textContent = 'Stand: ' + new Date().toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' }) + '.';
  } catch (e) {
    meldung.textContent = 'Die Zahlen konnten nicht geladen werden. Sind die Datenbankregeln für «statistik» veröffentlicht?';
  }
}
