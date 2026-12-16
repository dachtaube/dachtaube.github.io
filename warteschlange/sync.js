/* Warteschlange – gemeinsame Daten und Echtzeit-Abgleich
   ─────────────────────────────────────────────────────────
   Nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das
   Feedbackboard (DB_URL und API_KEY wie in feedbackboard/sync.js).
   Die Warteschlangen liegen unter «schlangen/<id>», daneben «schlange-ablauf»,
   «schlange-geheim» und «schlange-leiter» (Ablauf, Kursleitungs-Schlüssel,
   weitere Kursleitungen). Regeln: feedbackboard/database.rules.json.
   DB_URL leer: Testmodus – die Warteschlange lebt nur in diesem Browser,
   synchronisiert aber zwischen mehreren Tabs. */
'use strict';

const DB_URL = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
const API_KEY = 'AIzaSyBALMwZTVq0FdjoVch6k-KY_VjWLEIns64';
/* Nur zum Testen mit dem Firebase-Emulator ändern */
const AUTH_BASIS = 'https://identitytoolkit.googleapis.com';
const TOKEN_BASIS = 'https://securetoken.googleapis.com';

const SCHLANGE_ID = /^[a-z0-9]{12}$/;
const MAX_TITEL = 120, MAX_NAME = 30, MAX_NAMEN = 4000;

/* Zeitstempel der Datenbank (damit niemand vordrängeln kann) */
const SERVERZEIT = { '.sv': 'timestamp' };
/* Für die sofortige Anzeige ersetzt die Seite den Platzhalter durch die eigene Uhr */
function ohneServerzeit(w) {
  if (w && typeof w === 'object') {
    if (w['.sv'] === 'timestamp') return Date.now();
    const k = Array.isArray(w) ? [] : {};
    for (const n in w) k[n] = ohneServerzeit(w[n]);
    return k;
  }
  return w;
}

/* Adresse eines Pfads ab der Wurzel (ein ?ns=… am Ende bleibt erhalten) */
function wurzelUrl(pfad, token, query) {
  const [b, q] = DB_URL.split('?');
  const parameter = [q, query, token ? 'auth=' + encodeURIComponent(token) : ''].filter(Boolean).join('&');
  return b.replace(/\/+$/, '') + '/' + (pfad ? pfad + '.json' : '.json') + (parameter ? '?' + parameter : '');
}
const schlangeUrl = (id, pfad, token) => wurzelUrl('schlangen/' + id + (pfad ? '/' + pfad : ''), token);

/* ── Anonyme Anmeldung (dieselbe Kennung wie beim Feedbackboard) ── */
const ANMELDUNG = 'feedbackboard-anmeldung';
let anmeldung = null, anmeldungLaeuft = null;
try { anmeldung = JSON.parse(localStorage.getItem(ANMELDUNG)); } catch (e) {}

async function token() {
  if (!DB_URL || !API_KEY) return null;
  /* Ein anderer Tab hat das Token vielleicht schon erneuert */
  try { const g = JSON.parse(localStorage.getItem(ANMELDUNG)); if (g && g.ablauf > (anmeldung && anmeldung.ablauf || 0)) anmeldung = g; } catch (e) {}
  if (anmeldung && anmeldung.idToken && anmeldung.ablauf - Date.now() > 5 * 60000) return anmeldung.idToken;
  if (!anmeldungLaeuft) anmeldungLaeuft = holeToken().finally(() => { anmeldungLaeuft = null; });
  return anmeldungLaeuft;
}

async function holeToken() {
  let r, d;
  if (anmeldung && anmeldung.refreshToken) {
    r = await fetch(TOKEN_BASIS + '/v1/token?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(anmeldung.refreshToken)
    });
    if (r.ok) {
      d = await r.json();
      anmeldung = { uid: d.user_id, idToken: d.id_token, refreshToken: d.refresh_token, ablauf: Date.now() + d.expires_in * 1000 };
    }
  }
  /* Server kurz gestört: nicht gleich eine neue Kennung anlegen, sonst gehen
     Kursleitung und eigene Beiträge verloren. Neu nur bei ungültiger Kennung (400). */
  if (r && !r.ok && r.status !== 400) throw new Error('Anmeldung fehlgeschlagen (' + r.status + ')');
  if (!r || !r.ok) {
    r = await fetch(AUTH_BASIS + '/v1/accounts:signUp?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true })
    });
    if (!r.ok) throw new Error('Anmeldung fehlgeschlagen (' + r.status + ')');
    d = await r.json();
    anmeldung = { uid: d.localId, idToken: d.idToken, refreshToken: d.refreshToken, ablauf: Date.now() + d.expiresIn * 1000 };
  }
  try { localStorage.setItem(ANMELDUNG, JSON.stringify(anmeldung)); } catch (e) {}   // privater Modus: nur für diese Sitzung
  return anmeldung.idToken;
}

function neueId(n) {
  const z = 'abcdefghijkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of r) s += z[b % z.length];
  return s;
}

/* Kennung dieses Browsers: mit Anmeldung die Firebase-Kennung, sonst eine zufällige */
async function meineKennung() {
  if (DB_URL && API_KEY) { await token(); return anmeldung.uid; }
  let id = localStorage.getItem('schlange-geraet');
  if (!id) { id = neueId(16); localStorage.setItem('schlange-geraet', id); }
  return id;
}

/* Warteschlangen, die auf diesem Gerät erstellt wurden (Kursleitung) */
const MEINE = 'schlange-meine';
function meineSchlangen() {
  try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; }
}
function merkeSchlange(id, titel, schluessel) {
  const alt = meineSchlangen().find(u => u.id === id);
  const liste = meineSchlangen().filter(u => u.id !== id);
  liste.unshift({ id, titel, t: alt ? alt.t : Date.now(), k: schluessel || (alt && alt.k) || undefined, c: (alt && alt.c) || undefined });
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
/* Kurzcode merken, damit er nach dem Löschen freigegeben werden kann */
function merkeSchlangeCode(id, code) {
  const liste = meineSchlangen();
  const u = liste.find(x => x.id === id);
  if (!u || u.c === code) return;
  u.c = code;
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
/* Klassenliste: nur lokal im Browser der Lehrperson. In der Datenbank stehen nur Nummern (1, 2, 3 …). */
const NAMENLISTE = id => 'schlange-namenliste-' + id;
function lokaleNamen(id) {
  try { const l = JSON.parse(localStorage.getItem(NAMENLISTE(id))); return Array.isArray(l) ? l.map(String) : []; } catch (e) { return []; }
}
function speichereLokaleNamen(id, liste) {
  try { localStorage.setItem(NAMENLISTE(id), JSON.stringify(liste)); } catch (e) {}
}
const nummernListe = n => Array.from({ length: n }, (_, i) => String(i + 1)).join('\n');
/* Nummer in den lokal gespeicherten Namen auflösen; ohne lokale Liste bleibt die Nummer stehen */
function aufloesen(id, name) {
  const l = id ? lokaleNamen(id) : [];
  return /^\d+$/.test(name) && l[Number(name) - 1] ? l[Number(name) - 1] : name;
}
/* Namen im Link: hinter dem «#» (wird von Browsern nie an einen Server gesendet). So können die Schüler:innen
   ihren Namen antippen, ohne dass die Namen in der Datenbank stehen. */
function packeNamen(liste) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(liste)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function entpackeNamen(text) {
  try {
    const l = JSON.parse(decodeURIComponent(escape(atob(String(text).replace(/-/g, '+').replace(/_/g, '/')))));
    return Array.isArray(l) ? l.map(n => String(n).slice(0, 30)).slice(0, 200) : [];
  } catch (e) { return []; }
}
const namenFragment = id => { const l = lokaleNamen(id); return l.length ? '#n=' + packeNamen(l) : ''; };
function vergissSchlange(id) {
  localStorage.removeItem(NAMENLISTE(id));
  localStorage.setItem(MEINE, JSON.stringify(meineSchlangen().filter(u => u.id !== id)));
  localStorage.removeItem('schlange-klasse-' + id);
}
const schluesselVon = id => (meineSchlangen().find(u => u.id === id) || {}).k || null;

/* ── Hilfen für den Datenbaum ─────────────────────────────── */
const teile = pfad => pfad.split('/').filter(Boolean);
function setzeIn(baum, pfad, wert) {
  const p = teile(pfad);
  if (!p.length) return wert === null ? {} : wert;
  let k = baum;
  for (let i = 0; i < p.length - 1; i++) {
    if (typeof k[p[i]] !== 'object' || k[p[i]] === null) {
      if (wert === null) return baum;
      k[p[i]] = {};
    }
    k = k[p[i]];
  }
  if (wert === null) delete k[p[p.length - 1]];
  else k[p[p.length - 1]] = wert;
  return baum;
}

/* ── Verbindung zu einer Warteschlange───────────────────────────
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
    quelle = new EventSource(schlangeUrl(id, '', t));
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
        token().then(t => fetch(schlangeUrl(id, 'meta', t))).then(r => r.status).catch(() => 0).then(status => {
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
        const r = await fetch(schlangeUrl(id, auftrag.pfad, await token()), {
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
    for (const e of eintraege) { e[1] = ohneServerzeit(e[1]); offen.set(e[0], e[1]); baum = setzeIn(baum, e[0], e[1]) || {}; }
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
  const schluessel = 'schlange-test-' + id;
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
    wert = ohneServerzeit(wert);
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

/* Mehrere Stellen auf einmal ändern: {'schlangen/<id>/meta': {...}, 'schlange-ablauf/<id>': 123}; null löscht */
async function schreibeWurzel(aenderungen) {
  if (!DB_URL) {
    for (const [pfad, wert] of Object.entries(aenderungen)) {
      const t = teile(pfad);
      const k = t[0] === 'schlangen' ? 'schlange-test-' + t[1] : 'schlange-test-' + t[0];
      const rest = (t[0] === 'schlangen' ? t.slice(2) : t.slice(1)).join('/');
      let baum = {};
      try { baum = JSON.parse(localStorage.getItem(k)) || {}; } catch (e) {}
      baum = setzeIn(baum, rest, wert);
      if (Object.keys(baum).length) localStorage.setItem(k, JSON.stringify(baum)); else localStorage.removeItem(k);
      if (t[0] === 'schlangen') { const c = new BroadcastChannel(k); c.postMessage({ pfad: rest, wert, art: 'put' }); c.close(); }
    }
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

async function loescheSchlange(id) {
  const code = (meineSchlangen().find(u => u.id === id) || {}).c;
  await schreibeWurzel({ ['schlangen/' + id]: null, ['schlange-ablauf/' + id]: null, ['schlange-geheim/' + id]: null, ['schlange-leiter/' + id]: null });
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

/* Abgelaufene eigene Warteschlangen endgültig entfernen (beim Öffnen der Vorbereitung) */
async function raeumeAuf() {
  const weg = [];
  for (const { id } of meineSchlangen()) {
    let ablauf = null;
    try {
      if (!DB_URL) ablauf = (JSON.parse(localStorage.getItem('schlange-test-schlange-ablauf')) || {})[id];
      else {
        const r = await fetch(wurzelUrl('schlange-ablauf/' + id, await token()));
        if (r.ok) ablauf = await r.json();
      }
      if (ablauf && ablauf < Date.now() - 60000) { await loescheSchlange(id); weg.push(id); }
    } catch (e) {}
  }
  return weg;
}

/* Kursleitung: Ersteller oder wer den Kursleitungs-Link geöffnet hat */
async function binLeitung(id, meta, ich) {
  if (meta && meta.owner && meta.owner === ich) return true;
  if (!DB_URL || !API_KEY) return meineSchlangen().some(u => u.id === id);
  try {
    const r = await fetch(wurzelUrl('schlange-leiter/' + id + '/' + ich, await token()));
    return r.ok && (await r.json()) !== null;
  } catch (e) { return false; }
}

async function werdeLeitung(id, schluessel) {
  if (!DB_URL || !API_KEY) return true;
  const ich = await meineKennung();
  const r = await fetch(wurzelUrl('schlange-leiter/' + id + '/' + ich, await token()), { method: 'PUT', body: JSON.stringify(schluessel) });
  return r.ok;
}

/* ── Meldungen ────────────────────────────────────────────
   meldungen/<Gerätekennung>: {name, art: 'frage'|'fertig', dringend, t}
   Eine Meldung pro Gerät. Reihenfolge nach Zeit: die älteste ist als Nächstes dran. */
function meldungListe(baum, id) {
  // Dringende Fragen rutschen nach vorne (untereinander nach Zeit), dann alle übrigen nach Zeit
  const dringend = k => k.dringend === true && k.art !== 'fertig' ? 0 : 1;
  return Object.entries((baum && baum.meldungen) || {})
    .filter(([, k]) => k && typeof k.name === 'string' && typeof k.t === 'number')
    .sort((a, b) => dringend(a[1]) - dringend(b[1]) || a[1].t - b[1].t || (a[0] < b[0] ? -1 : 1))
    .map(([kid, k]) => [kid, id ? Object.assign({}, k, { name: aufloesen(id, k.name) }) : k]);
}

/* Wartezeit in Worten */
function wartezeit(t, jetzt) {
  const min = Math.floor(Math.max(0, (jetzt || Date.now()) - t) / 60000);
  if (min < 1) return 'jetzt';
  if (min < 60) return 'seit ' + min + ' Min.';
  const h = Math.floor(min / 60);
  return 'seit ' + h + ' Std.' + (min % 60 ? ' ' + (min % 60) + ' Min.' : '');
}

/* Namen aus der Klassenliste (eine Zeile oder ein Komma pro Name) */
function namenListe(text) {
  const gesehen = new Set();
  return String(text || '').split(/[\n,;]+/).map(n => n.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME))
    .filter(n => n && !gesehen.has(n.toLowerCase()) && gesehen.add(n.toLowerCase()));
}

/* ── Leiser Signalton (Web Audio, ohne Tondatei) ─────────── */
let tonKontext = null;
function tonFreigeben() {
  try {
    if (!tonKontext) tonKontext = new (window.AudioContext || window.webkitAudioContext)();
    if (tonKontext.state === 'suspended') tonKontext.resume();
  } catch (e) {}
}
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, tonFreigeben, { capture: true }));
function signalton(dringend) {
  /* Ist die Warteschlange in zwei Fenstern offen, klingt es nur einmal */
  const jetzt = Date.now();
  if (jetzt - Number(localStorage.getItem('schlange-ton') || 0) < 1500) return;
  localStorage.setItem('schlange-ton', jetzt);
  tonFreigeben();
  if (!tonKontext || tonKontext.state !== 'running') return;
  const toene = dringend ? [880, 660, 880] : [784, 1047];
  toene.forEach((f, i) => {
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
