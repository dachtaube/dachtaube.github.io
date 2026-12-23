/* Wunschbox lesen: nur mit dem geheimen Link (wunschbox.html#<Schlüssel>).
   Der Schlüssel steht in der Datenbank unter «wunsch-geheim» und wird von Hand
   in der Firebase-Konsole eingetragen. */
'use strict';

const $ = id => document.getElementById(id);
const MERKEN = 'wunschbox-schluessel';
const STATUS = [['neu', 'Neu'], ['geplant', 'Geplant'], ['erledigt', 'Erledigt']];
const ART = { idee: 'Idee', fehler: 'Fehler' };
let eintraege = [], filter = 'neu', reiter = 'wuensche';

const datum = t => new Date(t).toLocaleDateString('de-CH', { timeZone: 'Europe/Zurich', day: '2-digit', month: '2-digit', year: 'numeric' });

async function db(pfad, methode, wert) {
  const r = await fetch(wurzelUrl(pfad, await token()), methode ? { method: methode, body: JSON.stringify(wert) } : undefined);
  if (!r.ok) { const f = new Error('Fehler ' + r.status); f.status = r.status; throw f; }
  return r.json();
}

function element(name, klasse, text) {
  const e = document.createElement(name);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  return e;
}

function knopf(text, gedrueckt, klick) {
  const b = element('button', '', text);
  b.type = 'button';
  b.setAttribute('aria-pressed', String(gedrueckt));
  b.addEventListener('click', klick);
  return b;
}

function zeichne() {
  $('filter').replaceChildren(...STATUS.concat([['alle', 'Alle']]).map(([wert, name]) => {
    const n = eintraege.filter(e => wert === 'alle' || e.status === wert).length;
    return knopf(name + ' · ' + n, filter === wert, () => { filter = wert; zeichne(); });
  }));
  const sichtbar = eintraege.filter(e => filter === 'alle' || e.status === filter);
  $('liste').replaceChildren(...sichtbar.map(e => {
    const karte = element('article');
    const meta = element('div', 'meta');
    meta.append(element('span', 'art ' + e.art, ART[e.art] || e.art), element('strong', '', e.tool),
      element('span', 'wann', datum(e.t) + (e.name ? ' · ' + e.name : '')));
    const status = element('div', 'status');
    status.append(...STATUS.map(([wert, name]) => knopf(name, e.status === wert, () => setze(e, wert))));
    const weg = element('button', 'loeschen', 'Löschen');
    weg.type = 'button';
    weg.addEventListener('click', () => loesche(e));
    const fuss = element('div', 'fuss');
    fuss.append(status, weg);
    karte.append(meta, element('p', '', e.text), antwortFeld(e), fuss);
    return karte;
  }));
  $('meldung').textContent = sichtbar.length ? '' : 'Keine Einträge.';
}

/* Antwort an die Person: sichtbar über ihren Link. Der Entwurf übersteht das Neuzeichnen. */
function antwortFeld(e) {
  const huelle = element('form', 'antwort');
  const beschriftung = element('label', '', 'Antwort an die Person (freiwillig)');
  const feld = element('textarea');
  feld.id = 'antwort-' + e.id;
  feld.rows = 1;
  feld.maxLength = 500;
  feld.value = e.entwurf !== undefined ? e.entwurf : e.antwort || '';
  beschriftung.htmlFor = feld.id;
  const ok = element('button', '', 'Speichern');
  ok.type = 'submit';
  feld.addEventListener('input', () => { e.entwurf = feld.value; ok.textContent = 'Speichern'; });
  huelle.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const wert = feld.value.trim();
    try {
      await db('wunschbox/' + e.id + '/antwort', wert ? 'PUT' : 'DELETE', wert || undefined);
      e.antwort = wert;
      delete e.entwurf;
      ok.textContent = 'Gespeichert';
      $('meldung').textContent = '';
    } catch (f) {
      $('meldung').textContent = 'Nicht gespeichert. Bitte nochmals versuchen.';
    }
  });
  const zeile = element('div');
  zeile.append(feld, ok);
  huelle.append(beschriftung, zeile);
  return huelle;
}

async function setze(e, status) {
  if (e.status === status) return;
  try {
    await db('wunschbox/' + e.id + '/status', 'PUT', status);
    e.status = status;
    zeichne();
  } catch (f) {
    $('meldung').textContent = 'Nicht gespeichert. Bitte nochmals versuchen.';
  }
}

async function loesche(e) {
  if (!confirm('Diesen Eintrag endgültig löschen?')) return;
  try {
    await db('wunschbox/' + e.id, 'DELETE');
    eintraege = eintraege.filter(x => x !== e);
    zeichne();
  } catch (f) {
    $('meldung').textContent = 'Nicht gelöscht. Bitte nochmals versuchen.';
  }
}

async function lade() {
  $('meldung').textContent = 'Lade …';
  const daten = await db('wunschbox') || {};
  eintraege = Object.entries(daten).map(([id, e]) => ({ id, ...e })).sort((a, b) => b.t - a.t);
  $('inhalt').hidden = false;
  zeichne();
}

function csv() {
  /* Fremde Eingaben: Excel soll nichts davon als Formel ausführen */
  const feld = t => '"' + String(t || '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
  const zeilen = [['Datum', 'Art', 'Tool', 'Status', 'Name', 'Text', 'Antwort']]
    .concat(eintraege.map(e => [datum(e.t), ART[e.art] || e.art, e.tool, e.status, e.name, e.text, e.antwort]))
    .map(z => z.map(feld).join(';'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + zeilen.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
  a.download = 'wunschbox.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function start() {
  let schluessel = location.hash.slice(1);
  try { schluessel = schluessel || localStorage.getItem(MERKEN) || ''; } catch (e) {}
  $('inhalt').hidden = true;
  $('liste').replaceChildren();
  if (!schluessel) { $('meldung').textContent = 'Diese Seite braucht den geheimen Link.'; return; }
  try {
    await token();
    await db('wunsch-leiter/' + anmeldung.uid, 'PUT', schluessel);
    try { localStorage.setItem(MERKEN, schluessel); } catch (e) {}
    await lade();
  } catch (f) {
    $('meldung').textContent = f.status === 401 ? 'Der Link stimmt nicht.' : 'Keine Verbindung. Bitte neu laden.';
  }
}

function zeige(neu) {
  reiter = neu;
  const nutzung = reiter === 'nutzung';
  $('reiter-wuensche').setAttribute('aria-pressed', String(!nutzung));
  $('reiter-nutzung').setAttribute('aria-pressed', String(nutzung));
  for (const id of ['filter', 'csv', 'liste', 'meldung']) $(id).hidden = nutzung;
  $('filter').style.display = nutzung ? 'none' : 'contents';
  $('nutzung').hidden = !nutzung;
  if (nutzung) ladeNutzung();
}

$('reiter-wuensche').addEventListener('click', () => zeige('wuensche'));
$('reiter-nutzung').addEventListener('click', () => zeige('nutzung'));
$('neu').addEventListener('click', () => {
  if (reiter === 'nutzung') ladeNutzung();
  else lade().catch(() => { $('meldung').textContent = 'Keine Verbindung.'; });
});
$('csv').addEventListener('click', csv);
addEventListener('hashchange', start);
start();
