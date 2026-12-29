/* Karte «Deine Antwort»: Rückmeldungen auswählen, anpassen, beantworten und
   auf dem Beamer durchblättern. Gespeichert in «meta/antwort» des Tickets.
   Nutzt «stand», «live» und «ticketId» aus index.js. */
'use strict';

let antwortSignatur = '';
const antwortTakt = {};

function zeichneAntwort() {
  const box = $('antwort-box');
  const m = ticketId && stand.meta;
  const punkte = m ? antwortPunkte(m) : [];
  const texte = [];
  if (m) {
    const liste = antwortListe(stand);
    fragenListe(m).filter(([, q]) => q.typ === 'text').forEach(([key]) => freitexte(liste, key, false).forEach(e => texte.push({ q: e.id + '_' + key, text: e.text })));
  }
  box.hidden = !m || (!punkte.length && !antwortListe(stand).length);
  if (box.hidden) { antwortSignatur = ''; $('antwort-punkte').innerHTML = ''; return; }

  /* Echte Freitexte zum Antippen */
  const wahl = $('antwort-wahl');
  const oben = wahl.scrollTop;
  wahl.innerHTML = '';
  texte.forEach(t => {
    const b = bauEl('button', 'antwort-text');
    b.type = 'button';
    const an = punkte.some(([, p]) => p.q === t.q);
    b.setAttribute('aria-pressed', an);
    b.append(bauEl('span', null, t.text), bauEl('i', null, an ? '✓' : ''));
    b.addEventListener('click', () => waehleText(t));
    wahl.appendChild(b);
  });
  if (!texte.length) wahl.appendChild(bauEl('div', 'fehlt', 'Keine Freitexte vorhanden.'));
  wahl.scrollTop = oben;

  /* Gewählte Punkte: nur neu aufbauen, wenn sich die Liste ändert, sonst ginge der Cursor verloren */
  const sig = ticketId + punkte.map(([k]) => k).join();
  const ziel = $('antwort-punkte');
  if (sig !== antwortSignatur) {
    antwortSignatur = sig;
    ziel.innerHTML = '';
    punkte.forEach(([key], i) => ziel.appendChild(punktFelder(key, i)));
  }
  punkte.forEach(([, p], i) => {
    ziel.children[i].querySelectorAll('textarea').forEach(t => {
      const wert = p[t.dataset.feld] || '';
      if (document.activeElement !== t && !antwortTakt[t.dataset.takt] && t.value !== wert) t.value = wert;
    });
  });

  const s = antwortStand(m);
  $('antwort-aus').setAttribute('aria-pressed', !s.an);
  $('antwort-an').setAttribute('aria-pressed', s.an);
  $('antwort-an').disabled = !s.punkte.length;
  $('antwort-blaettern').hidden = !s.an || s.punkte.length < 2;
  $('antwort-zurueck').disabled = s.nr === 0;
  $('antwort-weiter').disabled = s.nr >= s.punkte.length - 1;
  $('antwort-zahl').textContent = (s.nr + 1) + ' / ' + s.punkte.length;
}

function punktFelder(key, i) {
  const d = bauEl('div', 'antwort-punkt');
  const feld = (name, titel, max) => {
    const t = document.createElement('textarea');
    t.rows = 2;
    t.maxLength = max;
    t.dataset.feld = name;
    t.dataset.takt = key + name;
    t.setAttribute('aria-label', titel + ' ' + (i + 1));
    t.addEventListener('input', () => {
      clearTimeout(antwortTakt[key + name]);
      const id = ticketId;
      antwortTakt[key + name] = setTimeout(() => {
        delete antwortTakt[key + name];
        if (live && ticketId === id && antwortPunkte(stand.meta).some(([k]) => k === key)) live.ergaenze('meta/antwort/paare/' + key, { [name]: t.value.slice(0, max) });
      }, 500);
    });
    return t;
  };
  const kopf = bauEl('div', 'antwort-kopf');
  const weg = bauEl('button', 'btn btn-sec btn-klein', '✕');
  weg.type = 'button';
  weg.title = 'Punkt entfernen';
  weg.setAttribute('aria-label', 'Punkt ' + (i + 1) + ' entfernen');
  weg.addEventListener('click', () => entfernePunkt(key));
  kopf.append(bauEl('span', 'steuer-label', (i + 1) + ' · Das habt ihr gesagt'), weg);
  d.append(kopf, feld('g', 'Das habt ihr gesagt', MAX_GESAGT), bauEl('span', 'steuer-label', 'Das mache ich damit'), feld('a', 'Das mache ich damit', MAX_DAMIT));
  return d;
}

function neuerPunkt(g, q) {
  if (antwortPunkte(stand.meta).length >= 20) return toast('Höchstens 20 Punkte.');
  const p = { g, a: '', t: Date.now() };
  if (q) p.q = q;
  live.schreibe('meta/antwort/paare/p' + neueId(8), p);
}

function entfernePunkt(key) {
  const punkt = antwortPunkte(stand.meta).find(([k]) => k === key);
  if (punkt && bereinigeText(punkt[1].a) && !confirm('Diesen Punkt samt deiner Antwort entfernen?')) return;
  live.schreibe('meta/antwort/paare/' + key, null);
}

function waehleText(t) {
  const da = antwortPunkte(stand.meta).find(([, p]) => p.q === t.q);
  if (da) entfernePunkt(da[0]); else neuerPunkt(t.text.slice(0, MAX_GESAGT), t.q);
}

function blaettere(schritt) {
  const s = antwortStand(stand.meta);
  if (!live || !s.an) return;
  const nr = Math.max(0, Math.min(s.punkte.length - 1, s.nr + schritt));
  if (nr !== s.nr) live.ergaenze('meta/antwort', { nr });
}

document.getElementById('antwort-eigen').addEventListener('click', () => neuerPunkt(''));
document.getElementById('antwort-aus').addEventListener('click', () => live.ergaenze('meta/antwort', { an: false }));
document.getElementById('antwort-an').addEventListener('click', () => live.ergaenze('meta/antwort', { an: true, nr: 0 }));
document.getElementById('antwort-zurueck').addEventListener('click', () => blaettere(-1));
document.getElementById('antwort-weiter').addEventListener('click', () => blaettere(1));
document.addEventListener('keydown', e => {
  if (!ticketId || !stand.meta || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (!antwortStand(stand.meta).an) return;
  e.preventDefault();
  blaettere(e.key === 'ArrowRight' ? 1 : -1);
});
/* Pfeiltasten im Beamer-Fenster kommen hier an */
const antwortKanal = new BroadcastChannel('ticket-antwort');
antwortKanal.onmessage = e => { if (e.data && e.data.id === ticketId && stand.meta) blaettere(e.data.schritt > 0 ? 1 : -1); };
