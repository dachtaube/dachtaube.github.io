/* Lernkarten-Duell – gemeinsame Daten und Echtzeit-Abgleich
   ─────────────────────────────────────────────────────────
   Nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das
   Feedbackboard (DB_URL und API_KEY wie in feedbackboard/sync.js).
   Die Duelle liegen unter «duelle/<id>» (meta mit Karten und Einstellungen, spieler mit dem Team,
   lauf mit dem Stand der Runde, antw mit den Antworten), daneben «duell-ablauf»,
   «duell-geheim» und «duell-leiter» (Ablauf, Kursleitungs-Schlüssel,
   weitere Kursleitungen). Regeln: feedbackboard/database.rules.json.
   DB_URL leer: Testmodus – das Duell lebt nur in diesem Browser,
   synchronisiert aber zwischen mehreren Tabs. */
'use strict';

const DB_URL = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
const API_KEY = 'AIzaSyBALMwZTVq0FdjoVch6k-KY_VjWLEIns64';
/* Nur zum Testen mit dem Firebase-Emulator ändern */
const AUTH_BASIS = 'https://identitytoolkit.googleapis.com';
const TOKEN_BASIS = 'https://securetoken.googleapis.com';

const DUELL_ID = /^[a-z0-9]{12}$/;
const MAX_TITEL = 120, MAX_FRAGE = 160, MAX_ANTWORT = 100, MAX_KARTEN = 100, MIN_KARTEN = 2;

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
const duellUrl = (id, pfad, token) => wurzelUrl('duelle/' + id + (pfad ? '/' + pfad : ''), token);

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
  let id = localStorage.getItem('duell-geraet');
  if (!id) { id = neueId(16); localStorage.setItem('duell-geraet', id); }
  return id;
}

/* Duelle, die auf diesem Gerät erstellt wurden (Kursleitung) */
const MEINE = 'duell-meine';
function meineDuelle() {
  try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; }
}
function merkeDuell(id, titel, schluessel) {
  const alt = meineDuelle().find(u => u.id === id);
  const liste = meineDuelle().filter(u => u.id !== id);
  liste.unshift({ id, titel, t: alt ? alt.t : Date.now(), k: schluessel || (alt && alt.k) || undefined, c: (alt && alt.c) || undefined });
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
/* Kurzcode merken, damit er nach dem Löschen freigegeben werden kann */
function merkeDuellCode(id, code) {
  const liste = meineDuelle();
  const u = liste.find(x => x.id === id);
  if (!u || u.c === code) return;
  u.c = code;
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
function vergissDuell(id) {
  localStorage.setItem(MEINE, JSON.stringify(meineDuelle().filter(u => u.id !== id)));
}
const schluesselVon = id => (meineDuelle().find(u => u.id === id) || {}).k || null;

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

/* ── Verbindung zu einer Duell───────────────────────────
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
    quelle = new EventSource(duellUrl(id, '', t));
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
        token().then(t => fetch(duellUrl(id, 'meta', t))).then(r => r.status).catch(() => 0).then(status => {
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
  const duell = [];
  let laeuft = false;
  async function abarbeiten() {
    if (laeuft) return;
    laeuft = true;
    while (duell.length) {
      const auftrag = duell[0];
      let ok = false, netzfehler = false;
      try {
        const r = await fetch(duellUrl(id, auftrag.pfad, await token()), {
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
      duell.shift();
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
    duell.push(auftrag);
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
  const schluessel = 'duell-test-' + id;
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

/* Mehrere Stellen auf einmal ändern: {'duelle/<id>/meta': {...}, 'duell-ablauf/<id>': 123}; null löscht */
async function schreibeWurzel(aenderungen) {
  if (!DB_URL) {
    for (const [pfad, wert] of Object.entries(aenderungen)) {
      const t = teile(pfad);
      const k = t[0] === 'duelle' ? 'duell-test-' + t[1] : 'duell-test-' + t[0];
      const rest = (t[0] === 'duelle' ? t.slice(2) : t.slice(1)).join('/');
      let baum = {};
      try { baum = JSON.parse(localStorage.getItem(k)) || {}; } catch (e) {}
      baum = setzeIn(baum, rest, wert);
      if (Object.keys(baum).length) localStorage.setItem(k, JSON.stringify(baum)); else localStorage.removeItem(k);
      if (t[0] === 'duelle') { const c = new BroadcastChannel(k); c.postMessage({ pfad: rest, wert, art: 'put' }); c.close(); }
    }
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

async function loescheDuell(id) {
  const code = (meineDuelle().find(u => u.id === id) || {}).c;
  await schreibeWurzel({ ['duelle/' + id]: null, ['duell-ablauf/' + id]: null, ['duell-geheim/' + id]: null, ['duell-leiter/' + id]: null });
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

/* Abgelaufene eigene Duelle endgültig entfernen (beim Öffnen der Vorbereitung) */
async function raeumeAuf() {
  const weg = [];
  for (const { id } of meineDuelle()) {
    let ablauf = null;
    try {
      if (!DB_URL) ablauf = (JSON.parse(localStorage.getItem('duell-test-duell-ablauf')) || {})[id];
      else {
        const r = await fetch(wurzelUrl('duell-ablauf/' + id, await token()));
        if (r.ok) ablauf = await r.json();
      }
      if (ablauf && ablauf < Date.now() - 60000) { await loescheDuell(id); weg.push(id); }
    } catch (e) {}
  }
  return weg;
}

/* Kursleitung: Ersteller oder wer den Kursleitungs-Link geöffnet hat */
async function binLeitung(id, meta, ich) {
  if (meta && meta.owner && meta.owner === ich) return true;
  if (!DB_URL || !API_KEY) return meineDuelle().some(u => u.id === id);
  try {
    const r = await fetch(wurzelUrl('duell-leiter/' + id + '/' + ich, await token()));
    return r.ok && (await r.json()) !== null;
  } catch (e) { return false; }
}

async function werdeLeitung(id, schluessel) {
  if (!DB_URL || !API_KEY) return true;
  const ich = await meineKennung();
  const r = await fetch(wurzelUrl('duell-leiter/' + id + '/' + ich, await token()), { method: 'PUT', body: JSON.stringify(schluessel) });
  return r.ok;
}



/* ── Karten, Teams, Lauf und Auswertung ───────────────────────
   meta/karten: {0: {f: 'Frage', a: 'Antwort'}, 1: …}
   meta: modus (wahl | eingabe | selbst), teams (2–6), anzahl (Fragen je Runde, 0 = alle), zeit (Sekunden)
   spieler/<Gerätekennung>: {team: 1–6}   (keine Namen)
   lauf: {runde, phase: bereit | frage | aufloesung | ende, nr, n, q, reihe: '3,0,5', k, opt: '7,3,1,9', m, dauer, start}
   antw/<q>/<Gerätekennung>: 'w7' (Mehrfachauswahl: Nummer der gewählten Karte) | 'e<Text>' (freie Eingabe) | 's1' / 's0' (gewusst / nicht gewusst) */

const MODI = {
  wahl: { name: 'Mehrfachauswahl', info: 'Bis zu vier Antworten zur Auswahl: die richtige und die falschen aus den Karten.' },
  eingabe: { name: 'Freie Eingabe', info: 'Die Antwort wird getippt. Kleine Tippfehler zählen noch.' },
  selbst: { name: 'Selbsteinschätzung', info: 'Die Antwort erscheint, jede Person meldet «gewusst» oder «nicht gewusst».' }
};
const STANDARD_MODUS = 'wahl';
const ZEITEN = [10, 20, 30, 60];
const STANDARD_ZEIT = 20;
const ANZAHLEN = [5, 10, 20, 0];
const STANDARD_ANZAHL = 10;
const TEAMS = [
  { n: 1, name: 'Rot', farbe: '#d6423a' },
  { n: 2, name: 'Blau', farbe: '#3d7bd9' },
  { n: 3, name: 'Gelb', farbe: '#f2b705' },
  { n: 4, name: 'Grün', farbe: '#3f9b4f' },
  { n: 5, name: 'Violett', farbe: '#844c82' },
  { n: 6, name: 'Orange', farbe: '#f08a24' }
];
const STANDARD_TEAMS = 2;
const OPTIONSBUCHSTABEN = ['A', 'B', 'C', 'D'];

/* Text für die Anzeige säubern: Steuerzeichen, unsichtbare Zeichen und Umkehrzeichen (Bidi) entfernen,
   Leerraum zusammenfassen. Gilt für Eingabe und fremde Beiträge, denn die Datenbank prüft nur Länge und Typ. */
const UNSICHTBAR = /[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const bereinigeText = t => String(t == null ? '' : t).replace(UNSICHTBAR, ' ').replace(/\s+/g, ' ').trim();

/* Einträge eines Zweigs, egal ob Objekt oder (von Firebase aus Zahlenschlüsseln gebildetes) Feld */
const eintraege = o => (o && typeof o === 'object') ? Object.entries(o).filter(([, v]) => v !== null && v !== undefined) : [];

const MAX_FALSCH = 3;
const FALSCH_FELDER = ['x1', 'x2', 'x3'];
function kartenListe(meta) {
  return eintraege(meta && meta.karten)
    .filter(([k, c]) => /^\d+$/.test(k) && c && typeof c.f === 'string' && typeof c.a === 'string' && c.f.trim() && c.a.trim())
    .map(([k, c]) => [Number(k), {
      f: bereinigeText(c.f).slice(0, MAX_FRAGE), a: bereinigeText(c.a).slice(0, MAX_ANTWORT),
      w: FALSCH_FELDER.map(n => typeof c[n] === 'string' ? bereinigeText(c[n]).slice(0, MAX_ANTWORT) : '')
    }])
    .sort((x, y) => x[0] - y[0]);
}

/* Eine CSV- oder Textzeile in Felder teilen: Trenner ; oder Tabulator, Felder dürfen in Anführungszeichen stehen */
function zeileTeilen(zeile) {
  const felder = [];
  let f = '', quote = false;
  for (let i = 0; i < zeile.length; i++) {
    const z = zeile[i];
    if (quote) {
      if (z === '"' && zeile[i + 1] === '"') { f += '"'; i++; }
      else if (z === '"') quote = false;
      else f += z;
    } else if (z === '"' && !f.trim()) { quote = true; f = ''; }
    else if (z === ';' || z === '\t') { felder.push(f); f = ''; }
    else f += z;
  }
  felder.push(f);
  return felder.map(t => bereinigeText(t).replace(/^'(?=[=+\-@])/, ''));
}

/* Textliste «Frage; richtige Antwort; falsch 1; falsch 2; falsch 3» (eine Karte pro Zeile, Falschantworten sind freiwillig).
   Eine Kopfzeile wie in der CSV-Vorlage wird übersprungen. */
function kartenAusText(text) {
  const karten = [];
  let uebersprungen = 0;
  let erste = true;
  for (const zeile of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!zeile.trim()) continue;
    const t = zeileTeilen(zeile);
    if (erste) {
      erste = false;
      if (/^frage$/i.test(t[0]) && /^(richtige )?antwort/i.test(t[1] || '')) continue;
    }
    const f = (t[0] || '').slice(0, MAX_FRAGE), a = (t[1] || '').slice(0, MAX_ANTWORT);
    if (!f || !a) { uebersprungen++; continue; }
    if (karten.length < MAX_KARTEN) karten.push({ f, a, w: t.slice(2, 2 + MAX_FALSCH).map(x => x.slice(0, MAX_ANTWORT)) });
  }
  return { karten, uebersprungen };
}
const textFeld = t => /[;"\t]/.test(t) || /^\s|\s$/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
const kartenAlsText = liste => liste.map(c => {
  const w = (c.w || []).map(x => x || '');
  while (w.length && !w[w.length - 1]) w.pop();
  return [c.f, c.a].concat(w).map(textFeld).join('; ');
}).join('\n');
const kartenObjekt = liste => Object.assign({}, liste.slice(0, MAX_KARTEN).map(c => {
  const o = { f: c.f, a: c.a };
  (c.w || []).slice(0, MAX_FALSCH).forEach((x, i) => { if (x) o[FALSCH_FELDER[i]] = x; });
  return o;
}));
/* Vorlage zum Herunterladen (CSV mit Semikolon, öffnet sich in Excel und Google Tabellen) */
const CSV_VORLAGE = [
  ['Frage', 'Richtige Antwort', 'Falsch 1', 'Falsch 2', 'Falsch 3'],
  ['Hauptstadt von Frankreich', 'Paris', 'Lyon', 'Brüssel', 'Genf'],
  ['6 × 7', '42', '36', '48', '49'],
  ['Wer schrieb «Faust»?', 'Goethe | Johann Wolfgang von Goethe', 'Schiller', 'Lessing', 'Kleist']
];
const csvFeld = t => { let s = String(t == null ? '' : t); if (/^[=+\-@\t\r\n]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
const kartenAlsCsv = liste => '\uFEFF' + [CSV_VORLAGE[0]].concat(liste.map(c => [c.f, c.a].concat((c.w || []).map(x => x || '')))).map(z => z.map(csvFeld).join(';')).join('\r\n') + '\r\n';
const vorlageAlsCsv = () => '\uFEFF' + CSV_VORLAGE.map(z => z.map(csvFeld).join(';')).join('\r\n') + '\r\n';

/* ── Vergleich der freien Eingabe ─────────────────────────────
   Gross- und Kleinschreibung, Akzente, Satzzeichen und ein vorangestellter Artikel zählen nicht.
   Alternativen in der Lösung mit | trennen. Bei Wörtern ab 5 Zeichen ist ein Tippfehler erlaubt (ab 11 zwei). */
function normal(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('de-CH').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9\u00c0-\uffff ]+/g, ' ').replace(/\s+/g, ' ').replace(/^(der|die|das|ein|eine|the|le|la|les|l) /, '').trim();
}
function abstand(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let vor = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const zeile = [i];
    for (let j = 1; j <= b.length; j++) zeile[j] = Math.min(vor[j] + 1, zeile[j - 1] + 1, vor[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    vor = zeile;
  }
  return vor[b.length];
}
function antwortRichtig(eingabe, loesung) {
  const e = normal(eingabe);
  if (!e) return false;
  return String(loesung).split('|').some(l => {
    const n = normal(l);
    if (!n) return false;
    if (e === n) return true;
    if (/\d/.test(n)) return false;       // Zahlen müssen genau stimmen
    const erlaubt = n.length >= 11 ? 2 : n.length >= 5 ? 1 : 0;
    return erlaubt > 0 && abstand(e, n) <= erlaubt;
  });
}
/* Lösung für die Anzeige: nur die erste Alternative, die übrigen als Hinweis */
const loesungAnzeige = a => String(a).split('|').map(x => x.trim()).filter(Boolean).join(' / ');

/* ── Zufall und Auswahlantworten ──────────────────────────── */
function zufall(n) { return crypto.getRandomValues(new Uint32Array(1))[0] % n; }
function mischen(liste) {
  const l = liste.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = zufall(i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
/* Antworten zur Karte k. Kennungen: Karte k = richtige Antwort; 100·j + k = j-te eigene Falschantwort der Karte k (j = 1…3);
   eine Zahl unter 100 einer anderen Karte = deren Antwort als Auffüller. Gibt die Kennungen in gemischter Reihenfolge zurück.
   Eigene Falschantworten haben Vorrang. Nur wenn «fuellen» gesetzt ist, werden fehlende aus anderen Karten ergänzt
   (bevorzugt ähnlich lang, Zahlen zu Zahlen, nie dieselbe Antwort doppelt). Weniger als zwei Antworten: Karte nicht für Mehrfachauswahl geeignet. */
function ziehOptionen(karten, k, anzahl, fuellen) {
  const richtig = karten.find(([i]) => i === k);
  if (!richtig) return [k];
  const gesehen = new Set([normal(richtig[1].a)]);
  const eigene = [];
  (richtig[1].w || []).forEach((t, j) => {
    const n = normal(t);
    if (n && !gesehen.has(n)) { gesehen.add(n); eigene.push(100 * (j + 1) + k); }
  });
  const noetig = (anzahl || 4) - 1;
  let wahl = eigene.slice(0, noetig);
  if (fuellen && wahl.length < noetig) {
    const zahl = /^[\d.,'’ %-]+$/.test(richtig[1].a.trim());
    const kandidaten = mischen(karten.filter(([i]) => i !== k)).filter(([, c]) => {
      const n = normal(c.a);
      if (!n || gesehen.has(n)) return false;
      gesehen.add(n);
      return true;
    }).map(([i, c]) => ({ i, p: Math.abs(c.a.length - richtig[1].a.length) + (/^[\d.,'’ %-]+$/.test(c.a.trim()) === zahl ? 0 : 100) }));
    kandidaten.sort((x, y) => x.p - y.p);
    const rest = noetig - wahl.length;
    wahl = wahl.concat(mischen(kandidaten.slice(0, Math.max(rest * 2, 6))).slice(0, rest).map(x => x.i));
  }
  return mischen([k].concat(wahl));
}
/* Text einer Antwortkennung (erste Alternative) */
function optionText(kartenMap, id) {
  const c = kartenMap.get(id % 100);
  if (!c) return '';
  const j = Math.floor(id / 100);
  return j === 0 ? c.a.split('|')[0].trim() : (c.w[j - 1] || '');
}

/* ── Stand der Runde ──────────────────────────────────────── */
const ganzListe = text => String(text || '').split(',').filter(x => /^\d+$/.test(x)).map(Number);
function laufStand(baum) {
  const l = baum && baum.lauf;
  if (!l || typeof l !== 'object' || !['bereit', 'frage', 'aufloesung', 'ende'].includes(l.phase)) return { phase: 'bereit', runde: Number(l && l.runde) || 0, nr: 0, n: 0, reihe: [], k: null, opt: [], m: STANDARD_MODUS, dauer: 0, q: '', start: 0 };
  const reihe = ganzListe(l.reihe);
  return {
    phase: l.phase, runde: Number(l.runde) || 0, nr: Number.isInteger(l.nr) ? l.nr : 0, n: reihe.length, reihe,
    k: Number.isInteger(l.k) ? l.k : null, opt: ganzListe(l.opt), m: MODI[l.m] ? l.m : STANDARD_MODUS,
    dauer: Number(l.dauer) || 0, q: String(l.q == null ? '' : l.q), start: Number(l.start) || 0
  };
}
const laeuft = l => l.phase === 'frage' || l.phase === 'aufloesung';

/* Personen mit Team: [{uid, team}] */
function spielerListe(baum, teams) {
  const max = teams || 6;
  return eintraege(baum && baum.spieler).filter(([, s]) => s && Number.isInteger(s.team) && s.team >= 1 && s.team <= max).map(([uid, s]) => ({ uid, team: s.team }));
}

/* Antworten zu einer Frage: {uid: 'w7' | 'e…' | 's1'} */
function antworten(baum, q) {
  const a = baum && baum.antw && baum.antw[q];
  const r = {};
  for (const [uid, v] of eintraege(a)) if (typeof v === 'string' && /^(w\d{1,3}|s[01]|e.{1,100})$/.test(v)) r[uid] = v;
  return r;
}
function istRichtig(wert, karte, kNr) {
  if (wert[0] === 'w') return Number(wert.slice(1)) === kNr;
  if (wert[0] === 's') return wert === 's1';
  return antwortRichtig(wert.slice(1), karte.a);
}

/* Auswertung der abgeschlossenen Fragen: Teamwertung und schwierigste Karten */
function auswerten(baum) {
  const meta = (baum && baum.meta) || {};
  const nteams = Math.min(6, Math.max(2, Number(meta.teams) || STANDARD_TEAMS));
  const karten = new Map(kartenListe(meta));
  const l = laufStand(baum);
  const spieler = spielerListe(baum, nteams);
  const team = new Map(spieler.map(s => [s.uid, s.team]));
  const teams = TEAMS.slice(0, nteams).map(t => ({ n: t.n, name: t.name, farbe: t.farbe, personen: 0, punkte: 0, antworten: 0, schnitt: 0, rang: 0 }));
  spieler.forEach(s => teams[s.team - 1].personen++);
  const fertig = l.phase === 'ende' ? l.n : l.phase === 'aufloesung' ? l.nr + 1 : l.nr;
  const proKarte = new Map();
  for (let i = 0; i < Math.min(fertig, l.reihe.length); i++) {
    const kNr = l.reihe[i], karte = karten.get(kNr);
    if (!karte) continue;
    const st = proKarte.get(kNr) || { i: kNr, f: karte.f, a: karte.a, antworten: 0, richtig: 0 };
    for (const [uid, wert] of Object.entries(antworten(baum, String(i)))) {
      const t = team.get(uid);
      if (!t) continue;
      const ok = istRichtig(wert, karte, kNr);
      st.antworten++;
      teams[t - 1].antworten++;
      if (ok) { st.richtig++; teams[t - 1].punkte++; }
    }
    proKarte.set(kNr, st);
  }
  teams.forEach(t => { t.schnitt = t.personen ? t.punkte / t.personen : 0; });
  const rang = teams.slice().sort((a, b) => b.schnitt - a.schnitt || b.punkte - a.punkte || a.n - b.n);
  rang.forEach((t, i) => { t.rang = i > 0 && rang[i - 1].schnitt === t.schnitt && rang[i - 1].punkte === t.punkte ? rang[i - 1].rang : i + 1; });
  const schwer = [...proKarte.values()].filter(c => c.antworten >= 2)
    .sort((a, b) => a.richtig / a.antworten - b.richtig / b.antworten || b.antworten - a.antworten || a.i - b.i);
  return { teams, rang, personen: spieler.length, fertig, schwer };
}
/* Punkte einer Person in den abgeschlossenen Fragen */
function meinePunkte(baum, uid) {
  const l = laufStand(baum);
  const karten = new Map(kartenListe(baum && baum.meta));
  const fertig = l.phase === 'ende' ? l.n : l.phase === 'aufloesung' ? l.nr + 1 : l.nr;
  let p = 0;
  for (let i = 0; i < Math.min(fertig, l.reihe.length); i++) {
    const w = antworten(baum, String(i))[uid], k = karten.get(l.reihe[i]);
    if (w && k && istRichtig(w, k, l.reihe[i])) p++;
  }
  return p;
}
/* Stand der laufenden Frage: wer hat geantwortet, wie verteilen sich die Antworten */
function frageStand(baum) {
  const l = laufStand(baum);
  const meta = (baum && baum.meta) || {};
  const spieler = spielerListe(baum, Math.min(6, Math.max(2, Number(meta.teams) || STANDARD_TEAMS)));
  const ids = new Set(spieler.map(s => s.uid));
  const a = Object.entries(antworten(baum, l.q)).filter(([uid]) => ids.has(uid));
  const karte = new Map(kartenListe(meta)).get(l.k);
  const verteilung = {};
  let richtig = 0, gewusst = 0;
  for (const [, w] of a) {
    if (w[0] === 'w') verteilung[w.slice(1)] = (verteilung[w.slice(1)] || 0) + 1;
    if (karte && istRichtig(w, karte, l.k)) richtig++;
    if (w === 's1') gewusst++;
  }
  return { geantwortet: a.length, personen: spieler.length, verteilung, richtig, gewusst };
}

/* Vorlagen */
const VORLAGEN = [
  { id: 'eigene', name: 'Eigene Karten', text: 'Leer beginnen und die Karten selbst eintragen.', karten: '' },
  { id: 'hauptstaedte', name: 'Hauptstädte Europas', text: 'Beispiel mit zwölf Karten.', karten: [
    ['Hauptstadt von Frankreich', 'Paris', 'Lyon', 'Brüssel', 'Genf'], ['Hauptstadt von Italien', 'Rom', 'Mailand', 'Neapel', 'Turin'],
    ['Hauptstadt von Spanien', 'Madrid', 'Barcelona', 'Lissabon', 'Sevilla'], ['Hauptstadt von Österreich', 'Wien', 'Salzburg', 'Graz', 'Budapest'],
    ['Hauptstadt von Polen', 'Warschau', 'Krakau', 'Prag', 'Danzig'], ['Hauptstadt von Portugal', 'Lissabon', 'Porto', 'Madrid', 'Faro'],
    ['Hauptstadt von Griechenland', 'Athen', 'Sparta', 'Thessaloniki', 'Rom'], ['Hauptstadt von Schweden', 'Stockholm', 'Göteborg', 'Oslo', 'Malmö'],
    ['Hauptstadt von Norwegen', 'Oslo', 'Bergen', 'Stockholm', 'Helsinki'], ['Hauptstadt von Irland', 'Dublin', 'Cork', 'Belfast', 'Galway'],
    ['Hauptstadt von Ungarn', 'Budapest', 'Wien', 'Bukarest', 'Debrecen'], ['Hauptstadt von Tschechien', 'Prag', 'Brünn', 'Bratislava', 'Warschau']
  ].map(c => c.join('; ')).join('\n') },
  { id: 'einmaleins', name: 'Kleines Einmaleins', text: 'Beispiel mit zwölf Rechnungen.', karten: [
    ['6 × 7', '42', '36', '48', '49'], ['8 × 9', '72', '63', '81', '64'], ['7 × 8', '56', '54', '48', '63'], ['9 × 6', '54', '56', '63', '48'],
    ['12 × 12', '144', '124', '132', '148'], ['11 × 11', '121', '111', '110', '131'], ['4 × 13', '52', '42', '56', '48'], ['15 × 6', '90', '80', '96', '84'],
    ['14 × 5', '70', '75', '64', '60'], ['9 × 9', '81', '72', '99', '90'], ['7 × 7', '49', '42', '56', '47'], ['8 × 12', '96', '86', '108', '92']
  ].map(c => c.join('; ')).join('\n') }
];

/* Rangfolge als Text, z. B. «Team Rot» */
const teamName = n => 'Team ' + ((TEAMS[n - 1] || {}).name || n);
const zahlText = z => (Math.round(z * 10) / 10).toString().replace('.', ',');
