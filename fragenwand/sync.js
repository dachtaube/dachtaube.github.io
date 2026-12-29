/* Fragenwand – gemeinsame Daten und Echtzeit-Abgleich
   ─────────────────────────────────────────────────────────
   Nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das
   Feedbackboard (Adresse und Schlüssel in ../firebase-kern.js).
   Die Fragenwände liegen unter «waende/<id>», daneben «wand-eingang»
   (Fragen, die auf Freigabe warten), «wand-ablauf», «wand-geheim» und
   «wand-leiter» (Ablauf, Steuerungs-Schlüssel, weitere Leitungen).
   Regeln: feedbackboard/database.rules.json.
   DB_URL leer: Testmodus – die Fragenwand lebt nur in diesem Browser,
   synchronisiert aber zwischen mehreren Tabs. */
'use strict';

const WAND_ID = /^[a-z0-9]{12}$/;
const FRAGE_ID = /^[a-z0-9]{8,24}$/;
const MAX_TITEL = 120, MAX_NAME = 30, MAX_FRAGE = 500, MAX_ANTWORT = 1000;

/* Kennung dieses Browsers: mit Anmeldung die Firebase-Kennung, sonst eine zufällige */
async function meineKennung() {
  if (DB_URL && API_KEY) { await token(); return anmeldung.uid; }
  let id = localStorage.getItem('wand-geraet');
  if (!id) { id = neueId(16); localStorage.setItem('wand-geraet', id); }
  return id;
}

/* Fragenwände, die auf diesem Gerät erstellt wurden (Leitung) */
const MEINE = 'wand-meine';
function meineWaende() {
  try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; }
}
function merkeWand(id, titel, schluessel) {
  const alt = meineWaende().find(u => u.id === id);
  const liste = meineWaende().filter(u => u.id !== id);
  liste.unshift({ id, titel, t: alt ? alt.t : Date.now(), k: schluessel || (alt && alt.k) || undefined, c: (alt && alt.c) || undefined });
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
/* Kurzcode merken, damit er nach dem Löschen freigegeben werden kann */
function merkeWandCode(id, code) {
  const liste = meineWaende();
  const u = liste.find(x => x.id === id);
  if (!u || u.c === code) return;
  u.c = code;
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
function vergissWand(id) {
  localStorage.setItem(MEINE, JSON.stringify(meineWaende().filter(u => u.id !== id)));
}
const schluesselVon = id => (meineWaende().find(u => u.id === id) || {}).k || null;

/* ── Verbindung zu einem Pfad ───────────────────────────────
   verbinde('waende/<id>' oder 'wand-eingang/<id>', {beiAenderung(baum), beiStatus(text, ok)})
   liefert {schreibe(pfad, wert), ergaenze(pfad, objekt), lies(), trenne()} */
function verbinde(basis, cb) {
  const url = (pfad, t) => wurzelUrl(basis + (pfad ? '/' + pfad : ''), t);
  /* Zugriffsprobe ohne den ganzen Inhalt zu laden */
  const pruefUrl = t => url('', t) + (url('', t).includes('?') ? '&' : '?') + 'shallow=true';
  return echtzeit('wand-test-' + basis, url, cb, { pruefUrl });
}

/* Mehrere Stellen auf einmal ändern: {'waende/<id>/meta': {...}, 'wand-ablauf/<id>': 123}; null löscht */
async function schreibeWurzel(aenderungen) {
  if (!DB_URL) {
    for (const [pfad, wert] of Object.entries(aenderungen)) {
      const t = teile(pfad);
      const zwei = t[0] === 'waende' || t[0] === 'wand-eingang';
      const k = 'wand-test-' + (zwei ? t[0] + '/' + t[1] : t[0]);
      const rest = (zwei ? t.slice(2) : t.slice(1)).join('/');
      let baum = {};
      try { baum = JSON.parse(localStorage.getItem(k)) || {}; } catch (e) {}
      baum = setzeIn(baum, rest, ohneServerzeit(wert));
      if (Object.keys(baum).length) localStorage.setItem(k, JSON.stringify(baum)); else localStorage.removeItem(k);
      if (zwei) { const c = new BroadcastChannel(k); c.postMessage({ pfad: rest, wert: ohneServerzeit(wert), art: 'put' }); c.close(); }
    }
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

/* Einen Pfad einmal lesen (z. B. die eigene Frage im Eingang) */
async function liesPfad(pfad) {
  if (!DB_URL) {
    const t = teile(pfad);
    let baum = {};
    try { baum = JSON.parse(localStorage.getItem('wand-test-' + t[0] + '/' + t[1])) || {}; } catch (e) {}
    for (const s of t.slice(2)) baum = baum && typeof baum === 'object' ? baum[s] : undefined;
    return baum === undefined ? null : baum;
  }
  const r = await fetch(wurzelUrl(pfad, await token()));
  if (!r.ok) throw new Error('Datenbank antwortet mit ' + r.status);
  return r.json();
}

async function loescheWand(id) {
  const code = (meineWaende().find(u => u.id === id) || {}).c;
  await schreibeWurzel({ ['waende/' + id]: null, ['wand-eingang/' + id]: null, ['wand-ablauf/' + id]: null, ['wand-geheim/' + id]: null, ['wand-leiter/' + id]: null });
  /* Kurzcode erst danach freigeben: Schlägt das fehl, bleibt das Löschen gültig */
  if (code && typeof gibKurzcodeFrei === 'function') await gibKurzcodeFrei(code, schreibeWurzel);
  return true;
}

/* Frist für automatisches Löschen */
const FRISTEN = [
  { id: '1t', name: '1 Tag', ms: 864e5 },
  { id: '1w', name: '1 Woche', ms: 7 * 864e5 },
  { id: '1m', name: '1 Monat', ms: 30 * 864e5 },
  { id: '3m', name: '3 Monate', ms: 91 * 864e5 },
  { id: 'nie', name: 'Nie', ms: 0 }
];
const STANDARD_FRIST = '1m';

/* Abgelaufene eigene Fragenwände endgültig entfernen (beim Öffnen der Vorbereitung) */
async function raeumeAuf() {
  const weg = [];
  for (const { id } of meineWaende()) {
    let ablauf = null;
    try {
      ablauf = await liesPfad('wand-ablauf/' + id);
      if (ablauf && ablauf < Date.now() - 60000) { await loescheWand(id); weg.push(id); }
    } catch (e) {}
  }
  return weg;
}

/* Leitung: Ersteller oder wer den Steuerungs-Link geöffnet hat */
async function binLeitung(id, meta, ich) {
  if (meta && meta.owner && meta.owner === ich) return true;
  if (!DB_URL || !API_KEY) return meineWaende().some(u => u.id === id);
  try {
    const r = await fetch(wurzelUrl('wand-leiter/' + id + '/' + ich, await token()));
    return r.ok && (await r.json()) !== null;
  } catch (e) { return false; }
}

async function werdeLeitung(id, schluessel) {
  if (!DB_URL || !API_KEY) return true;
  const ich = await meineKennung();
  const r = await fetch(wurzelUrl('wand-leiter/' + id + '/' + ich, await token()), { method: 'PUT', body: JSON.stringify(schluessel) });
  return r.ok;
}

/* ── Fragen ───────────────────────────────────────────────
   waende/<id>/fragen/<fid>: {text, von, name?, t, beantwortet?, stern?, antwort?, stimmen: {<uid>: 1|-1}}
   wand-eingang/<id>/<fid>: dieselbe Form, solange die Frage auf Freigabe wartet */
function punkte(f) {
  let p = 0;
  for (const v of Object.values((f && f.stimmen) || {})) if (v === 1 || v === -1) p += v;
  return p;
}
const gueltig = f => f && typeof f.text === 'string' && typeof f.t === 'number';

/* Fremde Texte säubern: Steuerzeichen (ausser Zeilenumbruch), unsichtbare Zeichen und
   Umkehrzeichen (Bidi) entfernen; die Datenbank prüft nur Länge und Typ.
   Emoji-Verbinder (U+200D) und U+200C bleiben erhalten. */
const UNSICHTBAR = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const sauber = t => String(t == null ? '' : t).replace(UNSICHTBAR, ' ');

/* Von der Leitung zusammengelegt: Eine Frage mit «zu» gehört zur genannten Hauptfrage.
   Die Hauptfrage erhält die Stimmen aller (pro Person eine), «auch» und «kinder». */
function zusammengefuehrt(fragen) {
  const alle = fragen || {}, haupt = {}, kinder = [];
  for (const [fid, f] of Object.entries(alle)) {
    if (!FRAGE_ID.test(fid) || !gueltig(f)) continue;
    let ziel = f.zu, n = 0;
    while (alle[ziel] && alle[ziel].zu && n++ < 8) ziel = alle[ziel].zu;
    if (ziel && ziel !== fid && gueltig(alle[ziel]) && !alle[ziel].zu) kinder.push([ziel, fid, f]);
    else haupt[fid] = f;
  }
  kinder.sort((a, b) => a[2].t - b[2].t);
  for (const [ziel, fid, f] of kinder) {
    const h = haupt[ziel];
    haupt[ziel] = Object.assign({}, h, {
      stimmen: Object.assign({}, f.stimmen, h.stimmen),
      auch: (h.auch || []).concat(sauber(f.text).trim()),
      kinder: (h.kinder || []).concat(fid)
    });
  }
  return haupt;
}

/* sortierung: 'beliebt' (Punkte, dann älteste zuerst) oder 'neu' (neueste zuerst) */
function fragenListe(fragen, sortierung) {
  const l = Object.entries(zusammengefuehrt(fragen))
    .map(([fid, f]) => {
      const k = Object.assign({}, f, { text: sauber(f.text).trim() });
      if (typeof f.thema === 'string') k.thema = sauber(f.thema).replace(/\s+/g, ' ').trim();
      if (typeof f.name === 'string') k.name = sauber(f.name).replace(/\s+/g, ' ').trim();
      if (typeof f.antwort === 'string') k.antwort = sauber(f.antwort).trim();
      return [fid, k];
    })
    .filter(([, f]) => f.text);
  if (sortierung === 'neu') l.sort((a, b) => b[1].t - a[1].t || (a[0] < b[0] ? -1 : 1));
  else l.sort((a, b) => punkte(b[1]) - punkte(a[1]) || a[1].t - b[1].t || (a[0] < b[0] ? -1 : 1));
  return l;
}

/* Zeit in Worten */
function vorZeit(t, jetzt) {
  const min = Math.floor(Math.max(0, (jetzt || Date.now()) - t) / 60000);
  if (min < 1) return 'gerade eben';
  if (min < 60) return 'vor ' + min + ' Min.';
  const h = Math.floor(min / 60);
  if (h < 24) return 'vor ' + h + ' Std.';
  return new Date(t).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' });
}

const text1 = (s, max) => sauber(s).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

/* ── Leiser Signalton (Web Audio, ohne Tondatei) ─────────── */
let tonKontext = null;
function tonFreigeben() {
  try {
    if (!tonKontext) tonKontext = new (window.AudioContext || window.webkitAudioContext)();
    if (tonKontext.state === 'suspended') tonKontext.resume();
  } catch (e) {}
}
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, tonFreigeben, { capture: true }));
function signalton() {
  /* Ist die Fragenwand in zwei Fenstern offen, klingt es nur einmal */
  const jetzt = Date.now();
  if (jetzt - Number(localStorage.getItem('wand-ton') || 0) < 1500) return;
  localStorage.setItem('wand-ton', jetzt);
  tonFreigeben();
  if (!tonKontext || tonKontext.state !== 'running') return;
  [659, 988].forEach((f, i) => {
    const o = tonKontext.createOscillator(), g = tonKontext.createGain();
    const t0 = tonKontext.currentTime + i * 0.16;
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.07, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
    o.connect(g).connect(tonKontext.destination);
    o.start(t0);
    o.stop(t0 + 0.42);
  });
}
