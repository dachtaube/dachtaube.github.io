/* Umfrage – gemeinsame Daten und Echtzeit-Abgleich
   ─────────────────────────────────────────────────────────
   Nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das
   Feedbackboard (Adresse und Schlüssel in ../firebase-kern.js).
   Die Umfragen liegen unter «umfragen/<id>», daneben «umfrage-ablauf»,
   «umfrage-geheim» und «umfrage-leiter» (Ablauf, Steuerungs-Schlüssel,
   weitere Leitungen). Regeln: feedbackboard/database.rules.json.
   DB_URL leer: Testmodus – die Umfrage lebt nur in diesem Browser,
   synchronisiert aber zwischen mehreren Tabs. */
'use strict';

const UMFRAGE_ID = /^[a-z0-9]{12}$/;
const MAX_FRAGE = 200, MAX_ANTWORT = 140, MAX_ANTWORTEN = 40;

const umfrageUrl = (id, pfad, token) => wurzelUrl('umfragen/' + id + (pfad ? '/' + pfad : ''), token);

/* Kennung dieses Browsers: mit Anmeldung die Firebase-Kennung, sonst eine zufällige */
async function meineKennung() {
  if (DB_URL && API_KEY) { await token(); return anmeldung.uid; }
  let id = localStorage.getItem('umfrage-geraet');
  if (!id) { id = neueId(16); localStorage.setItem('umfrage-geraet', id); }
  return id;
}

/* Umfragen, die auf diesem Gerät erstellt wurden (Leitung) */
const MEINE = 'umfrage-meine';
function meineUmfragen() {
  try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; }
}
function merkeUmfrage(id, frage, schluessel) {
  const alt = meineUmfragen().find(u => u.id === id);
  const liste = meineUmfragen().filter(u => u.id !== id);
  liste.unshift({ id, frage, t: alt ? alt.t : Date.now(), k: schluessel || (alt && alt.k) || undefined, c: (alt && alt.c) || undefined });
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
function vergissUmfrage(id) {
  localStorage.setItem(MEINE, JSON.stringify(meineUmfragen().filter(u => u.id !== id)));
}
/* Kurzcode merken, damit er nach dem Löschen freigegeben werden kann */
function merkeUmfrageCode(id, code) {
  const liste = meineUmfragen();
  const u = liste.find(x => x.id === id);
  if (!u || u.c === code) return;
  u.c = code;
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
const schluesselVon = id => (meineUmfragen().find(u => u.id === id) || {}).k || null;

/* ── Verbindung zu einer Umfrage ──────────────────────────────
   verbinde(id, {beiAenderung(baum), beiStatus(text, ok)})
   liefert {schreibe(pfad, wert), ergaenze(pfad, objekt), lies(), trenne()} */
function verbinde(id, cb) {
  return DB_URL ? firebaseVerbindung(id, cb) : lokaleVerbindung(id, cb);
}

function firebaseVerbindung(id, cb) {
  let baum = {};
  let quelle = null, warte = 1000, erneuern = null, aktiv = true;
  /* Eigene Änderungen erscheinen sofort und gelten, bis die Datenbank sie bestätigt */
  const offen = new Map();
  const ueberlagere = () => { for (const [p, w] of offen) baum = setzeIn(baum, p, w) || {}; };

  async function oeffne() {
    if (!aktiv) return;
    if (quelle) quelle.close();
    clearTimeout(erneuern);
    let t = null;
    try { t = await token(); } catch (e) { cb.beiStatus && cb.beiStatus('Anmeldung fehlgeschlagen', false); }
    if (!aktiv) return;
    /* Lief oeffne() inzwischen ein zweites Mal, dessen Datenstrom schliessen */
    if (quelle) quelle.close();
    clearTimeout(erneuern);
    if (t) erneuern = setTimeout(oeffne, Math.max(60000, anmeldung.ablauf - Date.now() - 4 * 60000));
    quelle = datenstrom(umfrageUrl(id, '', t));
    quelle.addEventListener('open', () => { warte = 1000; cb.beiStatus && cb.beiStatus('verbunden', true); });
    const anwenden = art => e => {
      let d;
      try { d = JSON.parse(e.data); } catch (f) { return; }
      if (!d || typeof d.path !== 'string') return;
      if (art === 'put') baum = setzeIn(baum, d.path, d.data) || {};
      else for (const k in d.data) baum = setzeIn(baum, d.path + '/' + k, d.data[k]);
      ueberlagere();
      cb.beiAenderung(baum, d.path);
    };
    quelle.addEventListener('put', anwenden('put'));
    quelle.addEventListener('patch', anwenden('patch'));
    quelle.addEventListener('cancel', () => verweigert());
    quelle.addEventListener('auth_revoked', () => { if (anmeldung) anmeldung.ablauf = 0; oeffne(); });
    quelle.addEventListener('error', () => {
      cb.beiStatus && cb.beiStatus('Verbindung unterbrochen …', false);
      if (quelle.readyState === EventSource.CLOSED) {
        const q = quelle, pause = warte;
        warte = Math.min(warte * 2, 30000);
        token().then(t => fetch(umfrageUrl(id, 'meta', t))).then(r => r.status).catch(() => 0).then(status => {
          if (quelle !== q) return;
          if (status === 401) verweigert();
          else setTimeout(() => { if (quelle === q) oeffne(); }, pause);
        });
      }
    });
  }
  function verweigert() {
    aktiv = false;
    clearTimeout(erneuern);
    if (quelle) quelle.close();
    baum = {};
    cb.beiAenderung(baum, '/');
  }
  oeffne();

  /* Schreibvorgänge der Reihe nach senden */
  const schlange = [];
  let laeuft = false;
  async function abarbeiten() {
    if (laeuft) return;
    laeuft = true;
    while (schlange.length) {
      const auftrag = schlange[0];
      let ok = false, netzfehler = false;
      try {
        const r = await fetch(umfrageUrl(id, auftrag.pfad, await token()), {
          method: auftrag.methode, body: auftrag.methode === 'DELETE' ? undefined : JSON.stringify(auftrag.wert)
        });
        ok = r.ok;
      } catch (e) { netzfehler = true; }
      /* WLAN kurz weg: bis zu 8-mal erneut versuchen */
      if (netzfehler && (auftrag.versuche = (auftrag.versuche || 0) + 1) <= 8 && aktiv) {
        cb.beiStatus && cb.beiStatus('Keine Verbindung – versuche erneut …', false);
        await new Promise(r => setTimeout(r, Math.min(1000 * auftrag.versuche, 5000)));
        continue;
      }
      schlange.shift();
      if (!ok) {
        cb.beiStatus && cb.beiStatus('Nicht gespeichert', false);
        for (const [p] of auftrag.eintraege) offen.delete(p);
        oeffne();
      } else if (netzfehler === false) cb.beiStatus && cb.beiStatus('verbunden', true);
      for (const [p, w] of auftrag.eintraege) if (offen.get(p) === w) offen.delete(p);
      auftrag.fertig(ok);
    }
    laeuft = false;
  }
  function sende(pfad, methode, wert) {
    const eintraege = methode === 'PATCH'
      ? Object.keys(wert).map(k => [pfad + '/' + k, wert[k]])
      : [[pfad, methode === 'DELETE' ? null : wert]];
    for (const [p, w] of eintraege) { offen.set(p, w); baum = setzeIn(baum, p, w) || {}; }
    cb.beiAenderung(baum, '/' + pfad);
    const auftrag = { pfad, methode, wert, eintraege };
    auftrag.versprechen = new Promise(r => { auftrag.fertig = r; });
    schlange.push(auftrag);
    abarbeiten();
    return auftrag.versprechen;
  }
  return {
    schreibe: (pfad, wert) => wert === null ? sende(pfad, 'DELETE') : sende(pfad, 'PUT', wert),
    ergaenze: (pfad, obj) => sende(pfad, 'PATCH', obj),
    lies: () => baum,
    trenne: () => { aktiv = false; clearTimeout(erneuern); quelle && quelle.close(); quelle = null; }
  };
}

function lokaleVerbindung(id, cb) {
  const schluessel = 'umfrage-test-' + id;
  const kanal = new BroadcastChannel(schluessel);
  let baum = {};
  try { baum = JSON.parse(localStorage.getItem(schluessel)) || {}; } catch (e) {}
  const speichere = () => {
    if (Object.keys(baum).length) localStorage.setItem(schluessel, JSON.stringify(baum));
    else localStorage.removeItem(schluessel);
  };
  kanal.onmessage = e => {
    const { pfad, wert, art } = e.data;
    if (art === 'patch') for (const k in wert) baum = setzeIn(baum, pfad + '/' + k, wert[k]);
    else baum = setzeIn(baum, pfad, wert);
    cb.beiAenderung(baum, '/' + pfad);
  };
  setTimeout(() => {
    cb.beiStatus && cb.beiStatus('Testmodus: nur dieser Browser', true);
    cb.beiAenderung(baum, '/');
  }, 0);
  function aendere(pfad, wert, art) {
    if (art === 'patch') for (const k in wert) baum = setzeIn(baum, pfad + '/' + k, wert[k]);
    else baum = setzeIn(baum, pfad, wert);
    speichere();
    kanal.postMessage({ pfad, wert, art });
    cb.beiAenderung(baum, '/' + pfad);
    return Promise.resolve(true);
  }
  return {
    schreibe: (pfad, wert) => aendere(pfad, wert, 'put'),
    ergaenze: (pfad, obj) => aendere(pfad, obj, 'patch'),
    lies: () => baum,
    trenne: () => kanal.close()
  };
}

/* Mehrere Stellen auf einmal ändern: {'umfragen/<id>/meta': {...}, 'umfrage-ablauf/<id>': 123}; null löscht */
async function schreibeWurzel(aenderungen) {
  if (!DB_URL) {
    for (const [pfad, wert] of Object.entries(aenderungen)) {
      const t = teile(pfad);
      const k = t[0] === 'umfragen' ? 'umfrage-test-' + t[1] : 'umfrage-test-' + t[0];
      const rest = (t[0] === 'umfragen' ? t.slice(2) : t.slice(1)).join('/');
      let baum = {};
      try { baum = JSON.parse(localStorage.getItem(k)) || {}; } catch (e) {}
      baum = setzeIn(baum, rest, wert);
      if (Object.keys(baum).length) localStorage.setItem(k, JSON.stringify(baum)); else localStorage.removeItem(k);
      if (t[0] === 'umfragen') { const c = new BroadcastChannel(k); c.postMessage({ pfad: rest, wert, art: 'put' }); c.close(); }
    }
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

async function loescheUmfrage(id) {
  const code = (meineUmfragen().find(u => u.id === id) || {}).c;
  await schreibeWurzel({ ['umfragen/' + id]: null, ['umfrage-ablauf/' + id]: null, ['umfrage-geheim/' + id]: null, ['umfrage-leiter/' + id]: null });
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

/* Abgelaufene eigene Umfragen endgültig entfernen (beim Öffnen der Vorbereitung) */
async function raeumeAuf() {
  const weg = [];
  for (const { id } of meineUmfragen()) {
    let ablauf = null;
    try {
      if (!DB_URL) ablauf = (JSON.parse(localStorage.getItem('umfrage-test-umfrage-ablauf')) || {})[id];
      else {
        const r = await fetch(wurzelUrl('umfrage-ablauf/' + id, await token()));
        if (r.ok) ablauf = await r.json();
      }
      if (ablauf && ablauf < Date.now() - 60000) { await loescheUmfrage(id); weg.push(id); }
    } catch (e) {}
  }
  return weg;
}

/* Leitung: Ersteller oder wer den Steuerungs-Link geöffnet hat */
async function binLeitung(id, meta, ich) {
  if (meta && meta.owner && meta.owner === ich) return true;
  if (!DB_URL || !API_KEY) return meineUmfragen().some(u => u.id === id);
  try {
    const r = await fetch(wurzelUrl('umfrage-leiter/' + id + '/' + ich, await token()));
    return r.ok && (await r.json()) !== null;
  } catch (e) { return false; }
}

async function werdeLeitung(id, schluessel) {
  if (!DB_URL || !API_KEY) return true;
  const ich = await meineKennung();
  const r = await fetch(wurzelUrl('umfrage-leiter/' + id + '/' + ich, await token()), { method: 'PUT', body: JSON.stringify(schluessel) });
  return r.ok;
}

/* ── Auswertung ───────────────────────────────────────────── */
const stimmenVon = o => o && o.stimmen ? Object.keys(o.stimmen).length : 0;

/* Antworten in fester Reihenfolge (Erstellungszeit) */
function antwortListe(baum, mitAusgeblendeten) {
  return Object.entries((baum && baum.antworten) || {})
    .filter(([, o]) => o && typeof o.text === 'string' && (mitAusgeblendeten || !o.aus) && (o.f || 'a') === fidVon(baum.meta))
    .sort((a, b) => (a[1].t || 0) - (b[1].t || 0) || (a[0] < b[0] ? -1 : 1));
}

/* ── Mehrere Fragen mit einem Code ────────────────────────────
   Die Felder der Frage am Beamer stehen direkt in meta, so bleibt alles Übrige gleich.
   meta/fid: ihre Kennung (fehlt = 'a', die erste); meta/fragen/<fid>: {nr, …} alle Fragen.
   Antworten einer weiteren Frage tragen «f». Mit nur einer Frage gibt es nichts davon. */
const FRAGE_FELDER = ['frage', 'art', 'punkte', 'vorschlaege', 'ergebnisse', 'links', 'rechts', 'loesung', 'gesperrt'];
const fidVon = m => (m && m.fid) || 'a';
const frageFelder = q => Object.fromEntries(FRAGE_FELDER.filter(k => q[k] !== undefined && q[k] !== null).map(k => [k, q[k]]));
/* [fid, Frage] in der Reihenfolge; leer, wenn es nur eine gibt */
function fragenListe(meta) {
  return Object.entries((meta && meta.fragen) || {}).filter(([, q]) => q)
    .sort((a, b) => a[1].nr - b[1].nr)
    .map(([fid, q]) => [fid, fid === fidVon(meta) ? Object.assign({ nr: q.nr }, frageFelder(meta)) : q]);
}
/* Neue Antwort zur Frage am Beamer */
const zurFrage = (meta, antwort) => (fidVon(meta) === 'a' ? antwort : Object.assign(antwort, { f: fidVon(meta) }));

/* Anzahl Personen, die mindestens eine Stimme abgegeben haben */
function teilnehmende(liste) {
  const s = new Set();
  liste.forEach(([, o]) => Object.keys(o.stimmen || {}).forEach(u => s.add(u)));
  return s.size;
}

/* ── Fragearten ───────────────────────────────────────────────
   meta/art fehlt: Auswahl. 'skala': die Stufen sind gewöhnliche Antworten «1» … «n».
   'schaetz': jede Schätzung ist eine Antwort des Geräts (von), Text = Zahl. */
const MAX_ENDE_SKALA = 30, STUFEN_MIN = 3, STUFEN_MAX = 10;
const artVon = m => (m && (m.art === 'skala' || m.art === 'schaetz') ? m.art : 'auswahl');
/* «1'000», «3,5», «-4» → Zahl, sonst null */
function zahlAus(text) {
  const t = String(text ?? '').replace(/['’\s]/g, '').replace(',', '.');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && Math.abs(n) < 1e12 ? n : null;
}
const zahlText = n => n.toLocaleString('de-CH', { maximumFractionDigits: 2 }).replace('.', ',');
const schaetzungen = liste => liste.map(([, o]) => zahlAus(o.text)).filter(n => n !== null).sort((a, b) => a - b);
function mitteVon(werte) {
  const h = werte.length >> 1;
  return werte.length % 2 ? werte[h] : (werte[h - 1] + werte[h]) / 2;
}
