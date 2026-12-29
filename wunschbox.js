/* Wunschbox lesen: nur mit dem geheimen Link (wunschbox.html#<Schlüssel>).
   Der Schlüssel steht in der Datenbank unter «wunsch-geheim» und wird von Hand
   in der Firebase-Konsole eingetragen. */
'use strict';

const $ = id => document.getElementById(id);
const MERKEN = 'wunschbox-schluessel';
const STATUS = [['neu', 'Neu'], ['geplant', 'Geplant'], ['erledigt', 'Erledigt'], ['abgelehnt', 'Nicht geplant']];
const ART = { idee: 'Idee', fehler: 'Fehler' };
/* Für die Startseite: bis wann die Meldungen gesehen sind (wunsch-neu.js) */
const GESEHEN = 'wunschbox-gesehen';
let eintraege = [], filter = 'neu', reiter = 'wuensche', artFilter = 'alle', toolFilter = '', suche = '';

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

/* Art, Tool und Suchwort; die Zahlen auf den Status-Knöpfen rechnen damit */
function passend() {
  const wort = suche.trim().toLowerCase();
  return eintraege.filter(e => (artFilter === 'alle' || e.art === artFilter) && (!toolFilter || e.tool === toolFilter) &&
    (!wort || [e.text, e.name, e.antwort, e.notiz, e.tool, e.geraet].join(' ').toLowerCase().includes(wort)));
}

function zeichneWahl() {
  $('arten').replaceChildren(...[['alle', 'Alle Arten'], ['idee', 'Ideen'], ['fehler', 'Fehler']].map(([wert, name]) =>
    knopf(name, artFilter === wert, () => { artFilter = wert; zeichne(); })));
  const tools = [...new Set(eintraege.map(e => e.tool))].sort((a, b) => a.localeCompare(b, 'de'));
  if (!tools.includes(toolFilter)) toolFilter = '';
  const option = (wert, name) => { const o = element('option', '', name); o.value = wert; return o; };
  $('tool-wahl').replaceChildren(option('', 'Alle Tools'), ...tools.map(t => option(t, t)));
  $('tool-wahl').value = toolFilter;
}

function zeichne() {
  zeichneWahl();
  const auswahl = passend();
  $('filter').replaceChildren(...STATUS.concat([['alle', 'Alle']]).map(([wert, name]) => {
    const n = auswahl.filter(e => wert === 'alle' || e.status === wert).length;
    return knopf(name + ' · ' + n, filter === wert, () => { filter = wert; zeichne(); });
  }));
  const sichtbar = auswahl.filter(e => filter === 'alle' || e.status === filter);
  $('liste').replaceChildren(...sichtbar.map(e => {
    const karte = element('article');
    const meta = element('div', 'meta');
    meta.append(element('span', 'art ' + e.art, ART[e.art] || e.art), element('strong', '', e.tool),
      element('span', 'wann', datum(e.t) + (e.name ? ' · ' + e.name : '') + (e.geraet ? ' · ' + e.geraet : '')));
    const status = element('div', 'status');
    status.append(...STATUS.map(([wert, name]) => knopf(name, e.status === wert, () => setze(e, wert))));
    const weg = element('button', 'loeschen', 'Löschen');
    weg.type = 'button';
    weg.addEventListener('click', () => loesche(e));
    const fuss = element('div', 'fuss');
    fuss.append(status, weg);
    karte.append(meta, element('p', '', e.text),
      textFeld(e, 'antwort', 'Antwort an die Person (freiwillig)', 'wunschbox/' + e.id + '/antwort'),
      textFeld(e, 'notiz', 'Notiz, nur für dich', 'wunsch-notiz/' + e.id),
      fuss);
    return karte;
  }));
  $('meldung').textContent = sichtbar.length ? '' : 'Keine Einträge.';
}

/* Antwort (sichtbar über den Link der Person) oder private Notiz. Der Entwurf übersteht das Neuzeichnen. */
function textFeld(e, art, titel, pfad) {
  const huelle = element('form', 'antwort ' + art);
  const beschriftung = element('label', '', titel);
  const feld = element('textarea');
  feld.id = art + '-' + e.id;
  feld.rows = 1;
  feld.maxLength = 500;
  const entwurf = art + 'Entwurf';
  feld.value = e[entwurf] !== undefined ? e[entwurf] : e[art] || '';
  beschriftung.htmlFor = feld.id;
  const ok = element('button', '', 'Speichern');
  ok.type = 'submit';
  feld.addEventListener('input', () => { e[entwurf] = feld.value; ok.textContent = 'Speichern'; });
  huelle.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const wert = feld.value.trim();
    try {
      await db(pfad, wert ? 'PUT' : 'DELETE', wert || undefined);
      e[art] = wert;
      delete e[entwurf];
      ok.textContent = 'Gespeichert';
      $('meldung').textContent = '';
    } catch (f) {
      $('meldung').textContent = 'Nicht gespeichert. Sind die neuen Datenbankregeln veröffentlicht?';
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
    if (e.notiz) await db('wunsch-notiz/' + e.id, 'DELETE').catch(() => {});
    eintraege = eintraege.filter(x => x !== e);
    zeichne();
  } catch (f) {
    $('meldung').textContent = 'Nicht gelöscht. Bitte nochmals versuchen.';
  }
}

async function lade() {
  $('meldung').textContent = 'Lade …';
  const daten = await db('wunschbox') || {};
  const notizen = await db('wunsch-notiz').catch(() => null) || {};
  eintraege = Object.entries(daten).map(([id, e]) => ({ id, ...e, notiz: notizen[id] || '' })).sort((a, b) => b.t - a.t);
  try { localStorage.setItem(GESEHEN, String(eintraege.length ? eintraege[0].t : 0)); } catch (e) {}
  $('inhalt').hidden = false;
  zeichne();
}

function speichereCsv(reihen, name) {
  /* Fremde Eingaben: Excel soll nichts davon als Formel ausführen */
  const feld = t => '"' + String(t || '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
  const zeilen = reihen.map(z => z.map(feld).join(';'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + zeilen.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function csv() {
  if (reiter === 'nutzung') return speichereCsv(nutzungTabelle(), was === 'statistik' ? 'aufrufe.csv' : 'beitritte.csv');
  speichereCsv([['Datum', 'Art', 'Tool', 'Status', 'Name', 'Text', 'Antwort', 'Notiz', 'Gerät']]
    .concat(eintraege.map(e => [datum(e.t), ART[e.art] || e.art, e.tool, (STATUS.find(x => x[0] === e.status) || [e.status, e.status])[1], e.name, e.text, e.antwort, e.notiz, e.geraet])), 'wunschbox.csv');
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
  for (const id of ['filter', 'wahlen', 'liste', 'meldung']) $(id).hidden = nutzung;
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
$('tool-wahl').addEventListener('change', () => { toolFilter = $('tool-wahl').value; zeichne(); });
$('suche').addEventListener('input', () => { suche = $('suche').value; zeichne(); });
addEventListener('hashchange', start);
start();
