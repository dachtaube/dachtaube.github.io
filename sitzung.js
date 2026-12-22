/* Sitzungen – gemeinsam für Standpunkt-Linie und Brief an mich
   ─────────────────────────────────────────────────────────
   Wird nach firebase-kern.js geladen. sitzungsArt('standpunkt', 'standpunkte')
   liefert alles rund um eine Sitzung: Echtzeit-Abgleich, Leitung,
   Steuerungs-Link, Löschen und die Liste auf diesem Gerät.

   In der Datenbank: <sammlung>/<id>/…, daneben <name>-ablauf, <name>-geheim
   und <name>-leiter. Regeln: feedbackboard/database.rules.json.
   DB_URL leer: Testmodus – alles liegt nur in diesem Browser. */
'use strict';

const SITZUNG_ID = /^[a-z0-9]{12}$/;
const UNSICHTBAR = /[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const bereinigeText = t => String(t == null ? '' : t).replace(UNSICHTBAR, ' ').replace(/\s+/g, ' ').trim();

/* ── Testmodus: ein gemeinsamer Baum im localStorage ──────── */
const TEST_DB = 'test-datenbank';
const testLies = pfad => {
  let k = {};
  try { k = JSON.parse(localStorage.getItem(TEST_DB)) || {}; } catch (e) {}
  for (const t of teile(pfad)) k = k && typeof k === 'object' ? k[t] : undefined;
  return k === undefined ? null : k;
};
const testKanal = DB_URL ? null : new BroadcastChannel(TEST_DB);
const testHoerer = new Set();
if (testKanal) testKanal.onmessage = () => testHoerer.forEach(f => f());

/* Mehrere Stellen auf einmal ändern: {'a/b': wert, 'c': null}; null löscht */
async function schreibeWurzel(aenderungen) {
  if (!DB_URL) {
    let baum = testLies('') || {};
    for (const [pfad, wert] of Object.entries(aenderungen)) baum = setzeIn(baum, pfad, ohneServerzeit(wert));
    localStorage.setItem(TEST_DB, JSON.stringify(baum));
    testKanal.postMessage(1);
    testHoerer.forEach(f => f());
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}
/* Wie schreibeWurzel, meldet Fehler nur als false */
const speichere = aenderungen => schreibeWurzel(aenderungen).then(() => true, () => false);

async function liesPfad(pfad) {
  if (!DB_URL) return testLies(pfad);
  const r = await fetch(wurzelUrl(pfad, await token()));
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return r.json();
}

/* Einen Zweig live verfolgen; liefert eine Funktion zum Trennen */
function verfolge(pfad, { beiAenderung, beiStatus = () => {} }) {
  if (!DB_URL) {
    const zeige = () => beiAenderung(testLies(pfad) || {});
    testHoerer.add(zeige);
    setTimeout(() => { beiStatus('Testmodus: nur dieser Browser', true); zeige(); }, 0);
    return () => testHoerer.delete(zeige);
  }
  let baum = {}, quelle = null, erneuern = null, aktiv = true, warte = 1000;
  async function oeffne() {
    if (!aktiv) return;
    let t = null;
    try { t = await token(); } catch (e) { beiStatus('Anmeldung fehlgeschlagen', false); }
    if (!aktiv) return;
    if (quelle) quelle.close();
    clearTimeout(erneuern);
    if (t) erneuern = setTimeout(oeffne, Math.max(60000, anmeldung.ablauf - Date.now() - 4 * 60000));
    const q = quelle = new EventSource(wurzelUrl(pfad, t));
    q.addEventListener('open', () => { warte = 1000; beiStatus('verbunden', true); });
    const anwenden = patch => e => {
      let d;
      try { d = JSON.parse(e.data); } catch (f) { return; }
      if (!d || typeof d.path !== 'string') return;
      if (!patch) baum = setzeIn(baum, d.path, d.data) || {};
      else if (d.data && typeof d.data === 'object') for (const k in d.data) baum = setzeIn(baum, d.path + '/' + k, d.data[k]);
      beiAenderung(baum);
    };
    q.addEventListener('put', anwenden(false));
    q.addEventListener('patch', anwenden(true));
    const ende = () => { aktiv = false; clearTimeout(erneuern); q.close(); beiAenderung({}); };
    q.addEventListener('cancel', ende);
    q.addEventListener('auth_revoked', () => { if (anmeldung) anmeldung.ablauf = 0; oeffne(); });
    q.addEventListener('error', () => {
      beiStatus('Verbindung unterbrochen …', false);
      if (q.readyState !== EventSource.CLOSED || quelle !== q) return;
      const pause = warte;
      warte = Math.min(warte * 2, 30000);
      liesPfad(pfad + '/meta').then(() => true, e => e.message !== 'keine Berechtigung').then(weiter => {
        if (quelle !== q) return;
        if (weiter) setTimeout(() => { if (quelle === q) oeffne(); }, pause);
        else ende();
      });
    });
  }
  oeffne();
  return () => { aktiv = false; clearTimeout(erneuern); if (quelle) quelle.close(); };
}

/* Kennung dieses Browsers: mit Anmeldung die Firebase-Kennung, sonst eine zufällige */
async function meineKennung() {
  if (DB_URL && API_KEY) { await token(); return anmeldung.uid; }
  let id = sessionStorage.getItem('test-geraet');   // pro Tab, so lassen sich mehrere Personen testen
  if (!id) { id = neueId(16); sessionStorage.setItem('test-geraet', id); }
  return id;
}

/* name: 'standpunkt' | 'brief'; sammlung: Zweig der Sitzungen */
function sitzungsArt(name, sammlung) {
  const MEINE = name + '-meine';
  const meine = () => { try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; } };
  const lege = liste => localStorage.setItem(MEINE, JSON.stringify(liste));
  /* Nur übergebene Angaben ändern: {titel, k (Steuerungs-Schlüssel), c (Kurzcode)} */
  function merke(id, daten) {
    const liste = meine();
    let u = liste.find(x => x.id === id);
    if (!u) { u = { id, t: Date.now() }; liste.unshift(u); }
    for (const [n, w] of Object.entries(daten)) if (w !== undefined) u[n] = w;
    lege(liste);
  }
  const vergiss = id => lege(meine().filter(u => u.id !== id));
  async function loesche(id) {
    const code = (meine().find(u => u.id === id) || {}).c;
    await schreibeWurzel({ [sammlung + '/' + id]: null, [name + '-ablauf/' + id]: null, [name + '-geheim/' + id]: null, [name + '-leiter/' + id]: null });
    if (code) await gibKurzcodeFrei(code, schreibeWurzel);
  }
  /* Abgelaufene eigene Sitzungen endgültig entfernen (beim Öffnen der Vorbereitung) */
  async function raeumeAuf() {
    const weg = [];
    for (const { id } of meine()) {
      try {
        const ablauf = await liesPfad(name + '-ablauf/' + id);
        if (ablauf && ablauf < Date.now() - 60000) { await loesche(id); vergiss(id); weg.push(id); }
      } catch (e) {}
    }
    return weg;
  }
  async function binLeitung(id, meta) {
    if (!DB_URL) return meine().some(u => u.id === id);
    const ich = await meineKennung();
    if (meta && meta.owner === ich) return true;
    return liesPfad(name + '-leiter/' + id + '/' + ich).then(w => w !== null, () => false);
  }
  async function werdeLeitung(id, schluessel) {
    if (!DB_URL) return true;
    const ich = await meineKennung();
    return speichere({ [name + '-leiter/' + id + '/' + ich]: schluessel });
  }
  /* Neue Sitzung: aenderungen = alle Zweige ausser Kurzcode; metaPfad = Ort von meta */
  async function erstelle(id, metaPfad, meta, weitere) {
    for (let versuch = 0; ; versuch++) {
      const code = neuerKurzcode();
      try {
        await schreibeWurzel(Object.assign({ [metaPfad]: Object.assign({}, meta, { code }), ['kurzcodes/' + code]: { typ: name, id } }, weitere));
        return code;
      } catch (e) { if (versuch >= 4) throw e; }
    }
  }
  return { meine, merke, vergiss, loesche, raeumeAuf, binLeitung, werdeLeitung, erstelle };
}
