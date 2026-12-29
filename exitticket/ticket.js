'use strict';
const $ = id => document.getElementById(id);
const param = new URLSearchParams(location.search);
const ticketId = (param.get('t') || '').toLowerCase();
const beamer = param.get('beamer') === '1';
document.body.classList.toggle('beamer', beamer);

let ich = null, verbindung = null;
let daten = { meta: null, antworten: {} };
let qrEcke = beamer;         // auf dem Beamer steuert die Kontrollseite (meta/qr), Standard: an
let eingabe = {};            // Entwurf der Teilnehmenden: { f1: 2, f2: 'Text' }
let bearbeitet = false;      // true: eigene Antwort wird gerade geändert
let formSignatur = '';
const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);

$('qr-btn').addEventListener('click', zeigeGross);
$('qr-ecke').addEventListener('click', zeigeGross);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
$('formular').addEventListener('submit', sende);
$('aendern-btn').addEventListener('click', () => { const m = meineAntwort(); eingabe = m ? kopieAntwort(m[1]) : {}; bearbeitet = true; zeichneTeilnahme(true); });
$('abbruch-btn').addEventListener('click', () => { bearbeitet = false; eingabe = {}; zeichneTeilnahme(true); });
$('zurueck-btn').addEventListener('click', () => {
  const m = meineAntwort();
  if (m && verbindung) verbindung.schreibe('antworten/' + m[0], null);
  eingabe = {};
  bearbeitet = false;
});
addEventListener('resize', () => beamer && planeBeamer());

starte();

async function starte() {
  if (!TICKET_ID.test(ticketId)) return melde('Dieser Link ist unvollständig. Bitte den Link oder QR-Code der Leitung verwenden.');
  try { ich = await meineKennung(); }
  catch (e) { ich = null; beiStatus('Anmeldung fehlgeschlagen', false); }
  verbindung = verbinde(ticketId, { beiAenderung, beiStatus });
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

const verborgen = () => daten.meta.ergebnisse === 'verborgen';
const beendet = () => !!daten.meta.gesperrt;
const meineAntwort = () => antwortListe(daten).find(([, o]) => o.von === ich) || null;
const kopieAntwort = o => Object.fromEntries(FRAGE_KEYS.filter(k => o[k] !== undefined).map(k => [k, o[k]]));

function beiAenderung(baum) {
  daten = { meta: baum.meta || null, antworten: baum.antworten || {} };
  raumMeta(daten.meta);
  if (!daten.meta) return melde('Dieses Exit-Ticket gibt es nicht (mehr). Vielleicht wurde es gelöscht oder ist abgelaufen.');
  $('meldung').hidden = true;
  $('inhalt').hidden = false;
  const m = daten.meta;
  const look = m.darstellung === 'dunkel' ? 'dunkel' : m.darstellung === 'weiss' ? 'weiss' : 'lila';
  ['lila', 'weiss', 'dunkel'].forEach(k => document.body.classList.toggle('m-' + k, k === look));
  document.querySelector('meta[name=theme-color]').content = { lila: '#9b8bea', weiss: '#a99bf0', dunkel: '#2f3236' }[look];
  document.title = (m.frage || 'Exit-Ticket') + ' · Exit-Ticket';
  $('titel').textContent = m.frage || 'Exit-Ticket';
  $('sperre').hidden = !beendet();
  if (beamer) { $('formular').hidden = true; $('danke').hidden = true; $('flaeche').hidden = false; qrEcke = m.qr !== false; planeBeamer(); }
  else zeichneTeilnahme(false);
}

/* ── Teilnehmende ─────────────────────────────────────────── */
function zeichneTeilnahme(erzwingen) {
  const fragen = fragenListe(daten.meta);
  const mein = meineAntwort();
  const zeigeForm = !beendet() && (!mein || bearbeitet) && fragen.length > 0;
  $('formular').hidden = !zeigeForm;
  $('danke').hidden = zeigeForm || !mein || fragen.length === 0;
  $('aendern-btn').hidden = $('zurueck-btn').hidden = beendet();
  $('abbruch-btn').hidden = !(bearbeitet && mein);
  $('info').textContent = zeigeForm ? 'Antworte kurz und ehrlich.'
    : beendet() ? (mein ? 'Danke fürs Mitmachen!' : '')
    : !fragen.length ? 'Die Fragen werden gerade vorbereitet …' : '';
  $('info').hidden = !$('info').textContent;
  if (!zeigeForm) { formSignatur = ''; return; }
  const sig = JSON.stringify(fragen);
  if (sig !== formSignatur || erzwingen) { formSignatur = sig; baueFormular(fragen); }
  $('senden-btn').disabled = !ich || Object.keys(daten.antworten).length >= MAX_ANTWORTEN;
}

function baueFormular(fragen) {
  const box = $('fragen');
  box.innerHTML = '';
  box.style.cssText = 'display:flex;flex-direction:column;gap:1rem';
  fragen.forEach(([key, q], i) => {
    const el = document.createElement('div');
    el.className = 'frage';
    const t = document.createElement('div');
    t.className = 'frage-text';
    const nr = document.createElement('span');
    nr.className = 'frage-nr';
    nr.textContent = i + 1;
    t.append(nr, q.text);
    el.appendChild(t);
    if (q.typ === 'ampel') {
      const stufen = document.createElement('div');
      stufen.className = 'stufen';
      AMPEL_STUFEN.slice().reverse().forEach(s => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'stufe';
        b.style.setProperty('--c', s.farbe);
        b.setAttribute('aria-pressed', eingabe[key] === s.n);
        b.innerHTML = '<i aria-hidden="true"></i>';
        b.append(s.name);
        b.addEventListener('click', () => {
          eingabe[key] = eingabe[key] === s.n ? undefined : s.n;
          stufen.querySelectorAll('.stufe').forEach((x, j) => x.setAttribute('aria-pressed', eingabe[key] === AMPEL_STUFEN[2 - j].n));
        });
        stufen.appendChild(b);
      });
      el.appendChild(stufen);
    } else if (q.typ === 'skala') {
      const sk = document.createElement('div');
      sk.className = 'skala';
      for (let n = 1; n <= 5; n++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'zahl';
        b.textContent = n;
        b.setAttribute('aria-label', n + ' von 5');
        b.setAttribute('aria-pressed', eingabe[key] === n);
        b.addEventListener('click', () => {
          eingabe[key] = eingabe[key] === n ? undefined : n;
          sk.querySelectorAll('.zahl').forEach((x, j) => x.setAttribute('aria-pressed', eingabe[key] === j + 1));
        });
        sk.appendChild(b);
      }
      const enden = document.createElement('div');
      enden.className = 'enden';
      enden.innerHTML = '<span></span><span></span>';
      enden.children[0].textContent = '1 = ' + SKALA_ENDEN[0];
      enden.children[1].textContent = '5 = ' + SKALA_ENDEN[1];
      el.append(sk, enden);
    } else {
      const ta = document.createElement('textarea');
      ta.maxLength = MAX_TEXT;
      ta.rows = 3;
      ta.placeholder = 'Deine Antwort';
      ta.value = typeof eingabe[key] === 'string' ? eingabe[key] : '';
      ta.setAttribute('aria-label', q.text);
      ta.addEventListener('input', () => { eingabe[key] = ta.value; });
      el.appendChild(ta);
    }
    box.appendChild(el);
  });
}

async function sende(e) {
  e.preventDefault();
  if (!ich || !verbindung || !daten.meta || beendet()) return;
  const rec = { von: ich, t: Date.now() };
  let n = 0;
  for (const [key, q] of fragenListe(daten.meta)) {
    const w = eingabe[key];
    if (q.typ === 'text') {
      const t = bereinigeText(w || '').slice(0, MAX_TEXT);
      if (t) { rec[key] = t; n++; }
    } else if (Number.isInteger(w) && w >= 1 && w <= FRAGETYPEN[q.typ].max) { rec[key] = w; n++; }
  }
  if (!n) return toast('Bitte beantworte mindestens eine Frage.');
  const mein = meineAntwort();
  if (!mein && Object.keys(daten.antworten).length >= MAX_ANTWORTEN) return toast('Es sind schon sehr viele Antworten eingegangen.');
  $('senden-btn').disabled = true;
  const ok = await verbindung.schreibe('antworten/' + (mein ? mein[0] : neueId(10)), rec);
  if (!ok) { toast('Das ging nicht – vielleicht ist das Ticket abgeschlossen oder die Verbindung unterbrochen.'); $('senden-btn').disabled = false; return; }
  eingabe = {};
  bearbeitet = false;
  zeichneTeilnahme(true);
}

/* ── Beamer ───────────────────────────────────────────────── */
/* Viele Antworten in kurzer Zeit (Klasse sendet gleichzeitig): nur einmal pro Moment neu zeichnen */
let beamerTimer = null;
function planeBeamer() {
  if (beamerTimer) return;
  beamerTimer = setTimeout(() => { beamerTimer = null; if (daten.meta) zeichneBeamer(); }, 150);
}

const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

function zeichneBeamer() {
  const m = daten.meta;
  const liste = antwortListe(daten);
  const fragen = fragenListe(m);
  const mindest = MINDEST_ANTWORTEN.includes(m.mindest) ? m.mindest : STANDARD_MINDEST;
  const flaeche = $('flaeche');
  $('fuss').textContent = mz(liste.length, 'Antwort', 'Antworten');
  $('fuss').hidden = verborgen() || liste.length < mindest;
  flaeche.innerHTML = '';
  $('info').hidden = true;
  if (zeichneAntwortBuehne()) { beitrittsBuehne(false, {}); zeigeQrEcke(false); qrEcke = m.qr !== false; return; }
  beitrittsBuehne(!liste.length && m.qr !== false && !beendet(), { titel: m.frage || 'Exit-Ticket', link: teilnahmeLink(), code: m.code, beschreibung: 'zum Exit-Ticket' });
  zeigeQrEcke(qrEcke);
  /* Warten: eine grosse Zahl und ein kurzer Satz, auch von hinten im Raum lesbar */
  const warte = (zahl, einheit, satz) => {
    flaeche.style.setProperty('--spalten', 1);
    const w = el('div', 'warte');
    w.append(el('div', 'warte-zahl', zahl), el('div', 'warte-einheit', einheit), el('p', 'warte-satz', satz));
    flaeche.appendChild(w);
  };
  if (verborgen()) return warte(liste.length, liste.length === 1 ? 'Antwort bisher' : 'Antworten bisher', 'Das Ergebnis wird später aufgedeckt.');
  if (liste.length < mindest) return warte(liste.length + ' von ' + mindest, liste.length === 1 ? 'Antwort' : 'Antworten', 'Die Auswertung erscheint ab ' + mz(mindest, 'Antwort', 'Antworten') + ', damit niemand erkennbar ist.');
  flaeche.style.setProperty('--spalten', fragen.length <= 3 ? Math.max(1, fragen.length) : 2);
  fragen.forEach(([key, q], i) => {
    const tafel = el('section', 'tafel');
    const titel = el('div', 'tafel-titel');
    titel.append(el('span', 'frage-nr', i + 1), q.text);
    tafel.appendChild(titel);
    if (q.typ === 'ampel') zeichneAmpel(tafel, verteilung(liste, key, 'ampel'));
    else if (q.typ === 'skala') zeichneSkala(tafel, verteilung(liste, key, 'skala'));
    else zeichneText(tafel, freitexte(liste, key, false), m.texte === 'stichwoerter' || m.texte === 'aus' ? m.texte : 'zeigen');
    flaeche.appendChild(tafel);
  });
  /* Texte zuschneiden, bis alles auf die Fläche passt */
  flaeche.querySelectorAll('.gruppen').forEach(passeEin);
}

/* Antwort der Leitung: ein Punkt füllt die ganze Fläche */
function zeichneAntwortBuehne() {
  const s = antwortStand(daten.meta);
  let b = $('antwort-buehne');
  if (!s.an) { if (b) b.remove(); return false; }
  if (!b) { b = el('div'); b.id = 'antwort-buehne'; document.body.appendChild(b); }
  const p = s.punkte[s.nr];
  const kopf = el('div', 'ab-kopf');
  if (s.punkte.length > 1) s.punkte.forEach((_, i) => kopf.appendChild(el('i', i <= s.nr ? 'an' : '')));
  kopf.appendChild(el('span', null, (daten.meta.frage || 'Exit-Ticket') + (s.punkte.length > 1 ? ' · ' + (s.nr + 1) + ' / ' + s.punkte.length : '')));
  const teil = (klasse, titel, text) => {
    const d = el('div', klasse);
    d.append(el('span', 'ab-titel', titel), el('p', text.length > 110 ? 'lang' : '', klasse === 'ab-gesagt' ? '«' + text + '»' : text));
    return d;
  };
  b.replaceChildren(kopf, p.g ? teil('ab-gesagt', 'Das habt ihr gesagt', p.g) : el('div', 'ab-gesagt'));
  if (p.a) b.appendChild(teil('ab-damit', 'Das mache ich damit', p.a));
  return true;
}
if (beamer) document.addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || !$('antwort-buehne')) return;
  e.preventDefault();
  const k = new BroadcastChannel('ticket-antwort');
  k.postMessage({ id: ticketId, schritt: e.key === 'ArrowRight' ? 1 : -1 });
  k.close();
});

function zeichneAmpel(tafel, v) {
  tafel.appendChild(el('div', 'tafel-info', mz(v.anzahl, 'Antwort', 'Antworten')));
  const reihen = el('div', 'reihen');
  const nmax = Math.max(1, ...v.n);
  AMPEL_STUFEN.slice().reverse().forEach(s => {
    const r = el('div', 'reihe');
    const punkt = el('i');
    punkt.style.setProperty('--c', s.farbe);
    const em = el('em');
    em.style.width = v.n[s.n - 1] ? Math.max(2, Math.round(v.n[s.n - 1] / nmax * 100)) + '%' : '0';
    if (!v.n[s.n - 1]) em.style.visibility = 'hidden';
    r.append(punkt, el('span', null, s.name), el('b', null, v.n[s.n - 1]), em);
    reihen.appendChild(r);
  });
  tafel.appendChild(reihen);
}

function zeichneSkala(tafel, v) {
  tafel.appendChild(el('div', 'tafel-info', 'Ø ' + (v.anzahl ? v.mittel.toFixed(1).replace('.', ',') : '–') + ' · ' + mz(v.anzahl, 'Antwort', 'Antworten')));
  const box = el('div', 'saeulen');
  const nmax = Math.max(1, ...v.n);
  v.n.forEach((n, i) => {
    const s = el('div', 'saeule');
    const pegel = el('div', 'pegel');
    const f = el('div', 'fuell');
    f.style.height = n ? Math.max(3, Math.round(n / nmax * 100)) + '%' : '0';
    if (!n) f.style.visibility = 'hidden';
    pegel.appendChild(f);
    s.append(el('span', null, n), pegel, el('span', null, i + 1));
    box.appendChild(s);
  });
  tafel.appendChild(box);
  const enden = el('div', 'enden');
  enden.append(el('span', null, '1 = ' + SKALA_ENDEN[0]), el('span', null, '5 = ' + SKALA_ENDEN[1]));
  tafel.appendChild(enden);
}

function zeichneText(tafel, eintraege, modus) {
  tafel.appendChild(el('div', 'tafel-info', mz(eintraege.length, 'Antwort', 'Antworten')));
  if (modus === 'aus') { tafel.appendChild(el('div', 'tafel-leer', 'Die Antworten sind ausgeblendet.')); return; }
  if (!eintraege.length) { tafel.appendChild(el('div', 'tafel-leer', 'Keine Antworten.')); return; }
  const g = gruppiere(eintraege);
  if (modus === 'stichwoerter') {
    const box = el('div', 'rangliste');
    const nmax = Math.max(1, ...g.gruppen.map(x => x.eintraege.length));
    g.gruppen.slice(0, 8).forEach(x => {
      const r = el('div', 'rang');
      const em = el('em');
      em.style.width = Math.max(4, Math.round(x.eintraege.length / nmax * 100)) + '%';
      r.append(el('span', null, x.stichwort), el('b', null, x.eintraege.length), em);
      box.appendChild(r);
    });
    if (g.weitere.length) box.appendChild(el('div', 'tafel-info', mz(g.weitere.length, 'weitere Antwort', 'weitere Antworten')));
    tafel.appendChild(box);
    return;
  }
  const box = el('div', 'gruppen');
  const gruppe = (name, es) => {
    const k = el('div', 'gruppe');
    if (name) {
      const kopf = el('div', 'gruppe-kopf');
      kopf.append(el('span', null, name), el('b', null, es.length));
      k.appendChild(kopf);
    }
    es.forEach(e => k.appendChild(el('div', 'zettel', e.text)));
    box.appendChild(k);
  };
  g.gruppen.forEach(x => gruppe(x.stichwort, x.eintraege));
  if (g.weitere.length) gruppe(g.gruppen.length ? 'Weitere' : '', g.weitere);
  tafel.appendChild(box);
}

/* Entfernt von hinten Zettel, bis alles auf die Fläche passt, und nennt die Zahl der nicht gezeigten */
function passeEin(box) {
  const zettel = [...box.querySelectorAll('.zettel')];
  const info = box.parentElement.querySelector('.tafel-info');
  const basis = info.textContent;
  /* Zeile für den Hinweis vorab belegen, damit sich die Höhe danach nicht mehr ändert */
  info.textContent = basis + ' · 000 nicht gezeigt';
  let weg = 0;
  for (let i = zettel.length - 1; i >= 0 && box.scrollHeight > box.clientHeight + 1; i--) {
    const g = zettel[i].parentElement;
    zettel[i].remove();
    weg++;
    if (g && !g.querySelector('.zettel')) g.remove();
  }
  info.textContent = weg ? basis + ' · ' + weg + ' nicht gezeigt' : basis;
}

/* ── QR-Code ──────────────────────────────────────────────── */
const teilnahmeLink = () => raumLink(new URL('ticket.html?t=' + ticketId, location.href).href);

function qrBild() { return qrBildFuer(teilnahmeLink(), 'zum Exit-Ticket'); }

function zeigeQrEcke(an) {
  qrEcke = an;
  const e = $('qr-ecke');
  if (an && !e.firstChild) e.appendChild(qrBild());
  /* Kurzcode unter dem QR-Code, für den Beitritt am Laptop */
  const code = daten.meta && daten.meta.code;
  let c = e.querySelector('.eck-code');
  if (code && !c) { c = document.createElement('div'); c.className = 'eck-code'; e.appendChild(c); }
  if (c && !code) c.remove();
  if (code && c.dataset.code !== code) {
    c.dataset.code = code;
    c.innerHTML = '';
    c.append(kurzcodeAdresse(), codeFett(code));
  }
  e.hidden = !an;
  document.body.style.setProperty('--qr-platz', an ? (e.offsetWidth + 16) + 'px' : '0px');
}

function zeigeGross() {
  $('overlay-titel').textContent = (daten.meta && daten.meta.frage) || 'Exit-Ticket';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild());
  $('overlay-link').textContent = teilnahmeLink();
  const code = daten.meta && daten.meta.code;
  $('overlay').classList.toggle('mit-code', !!code);
  $('overlay-code').hidden = !code;
  $('overlay-code').innerHTML = '';
  if (code) $('overlay-code').append('Code auf ' + kurzcodeAdresse(), codeFett(code));
  $('overlay').classList.add('offen');
}

