/* Eisbrecher-Bingo – gemeinsame Daten und Echtzeit-Abgleich
   ─────────────────────────────────────────────────────────
   Nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das
   Feedbackboard (DB_URL und API_KEY wie in feedbackboard/sync.js).
   Die Bingos liegen unter «bingos/<id>», daneben «bingo-ablauf»,
   «bingo-geheim» und «bingo-leiter» (Ablauf, Kursleitungs-Schlüssel,
   weitere Kursleitungen). Regeln: feedbackboard/database.rules.json.
   DB_URL leer: Testmodus – das Bingo lebt nur in diesem Browser,
   synchronisiert aber zwischen mehreren Tabs. */
'use strict';

const DB_URL = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
const API_KEY = 'AIzaSyBALMwZTVq0FdjoVch6k-KY_VjWLEIns64';
/* Nur zum Testen mit dem Firebase-Emulator ändern */
const AUTH_BASIS = 'https://identitytoolkit.googleapis.com';
const TOKEN_BASIS = 'https://securetoken.googleapis.com';

const BINGO_ID = /^[a-z0-9]{12}$/;
const MAX_TITEL = 120, MAX_AUSSAGE = 80, MAX_AUSSAGEN = 40;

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
const bingoUrl = (id, pfad, token) => wurzelUrl('bingos/' + id + (pfad ? '/' + pfad : ''), token);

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
  let id = localStorage.getItem('bingo-geraet');
  if (!id) { id = neueId(16); localStorage.setItem('bingo-geraet', id); }
  return id;
}

/* Bingos, die auf diesem Gerät erstellt wurden (Kursleitung) */
const MEINE = 'bingo-meine';
function meineBingos() {
  try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; }
}
function merkeBingo(id, titel, schluessel) {
  const alt = meineBingos().find(u => u.id === id);
  const liste = meineBingos().filter(u => u.id !== id);
  liste.unshift({ id, titel, t: alt ? alt.t : Date.now(), k: schluessel || (alt && alt.k) || undefined, c: (alt && alt.c) || undefined });
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
/* Kurzcode merken, damit er nach dem Löschen freigegeben werden kann */
function merkeBingoCode(id, code) {
  const liste = meineBingos();
  const u = liste.find(x => x.id === id);
  if (!u || u.c === code) return;
  u.c = code;
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
function vergissBingo(id) {
  localStorage.setItem(MEINE, JSON.stringify(meineBingos().filter(u => u.id !== id)));
}
const schluesselVon = id => (meineBingos().find(u => u.id === id) || {}).k || null;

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

/* ── Verbindung zu einer Bingo───────────────────────────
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
    quelle = new EventSource(bingoUrl(id, '', t));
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
        token().then(t => fetch(bingoUrl(id, 'meta', t))).then(r => r.status).catch(() => 0).then(status => {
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
  const bingo = [];
  let laeuft = false;
  async function abarbeiten() {
    if (laeuft) return;
    laeuft = true;
    while (bingo.length) {
      const auftrag = bingo[0];
      let ok = false, netzfehler = false;
      try {
        const r = await fetch(bingoUrl(id, auftrag.pfad, await token()), {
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
      bingo.shift();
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
    bingo.push(auftrag);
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
  const schluessel = 'bingo-test-' + id;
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

/* Mehrere Stellen auf einmal ändern: {'bingos/<id>/meta': {...}, 'bingo-ablauf/<id>': 123}; null löscht */
async function schreibeWurzel(aenderungen) {
  if (!DB_URL) {
    for (const [pfad, wert] of Object.entries(aenderungen)) {
      const t = teile(pfad);
      const k = t[0] === 'bingos' ? 'bingo-test-' + t[1] : 'bingo-test-' + t[0];
      const rest = (t[0] === 'bingos' ? t.slice(2) : t.slice(1)).join('/');
      let baum = {};
      try { baum = JSON.parse(localStorage.getItem(k)) || {}; } catch (e) {}
      baum = setzeIn(baum, rest, wert);
      if (Object.keys(baum).length) localStorage.setItem(k, JSON.stringify(baum)); else localStorage.removeItem(k);
      if (t[0] === 'bingos') { const c = new BroadcastChannel(k); c.postMessage({ pfad: rest, wert, art: 'put' }); c.close(); }
    }
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

async function loescheBingo(id) {
  const code = (meineBingos().find(u => u.id === id) || {}).c;
  await schreibeWurzel({ ['bingos/' + id]: null, ['bingo-ablauf/' + id]: null, ['bingo-geheim/' + id]: null, ['bingo-leiter/' + id]: null });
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

/* Abgelaufene eigene Bingos endgültig entfernen (beim Öffnen der Vorbereitung) */
async function raeumeAuf() {
  const weg = [];
  for (const { id } of meineBingos()) {
    let ablauf = null;
    try {
      if (!DB_URL) ablauf = (JSON.parse(localStorage.getItem('bingo-test-bingo-ablauf')) || {})[id];
      else {
        const r = await fetch(wurzelUrl('bingo-ablauf/' + id, await token()));
        if (r.ok) ablauf = await r.json();
      }
      if (ablauf && ablauf < Date.now() - 60000) { await loescheBingo(id); weg.push(id); }
    } catch (e) {}
  }
  return weg;
}

/* Kursleitung: Ersteller oder wer den Kursleitungs-Link geöffnet hat */
async function binLeitung(id, meta, ich) {
  if (meta && meta.owner && meta.owner === ich) return true;
  if (!DB_URL || !API_KEY) return meineBingos().some(u => u.id === id);
  try {
    const r = await fetch(wurzelUrl('bingo-leiter/' + id + '/' + ich, await token()));
    return r.ok && (await r.json()) !== null;
  } catch (e) { return false; }
}

async function werdeLeitung(id, schluessel) {
  if (!DB_URL || !API_KEY) return true;
  const ich = await meineKennung();
  const r = await fetch(wurzelUrl('bingo-leiter/' + id + '/' + ich, await token()), { method: 'PUT', body: JSON.stringify(schluessel) });
  return r.ok;
}


/* ── Karten und Auswertung ────────────────────────────────
   meta/aussagen: {0: 'Text', 1: …}   alle Aussagen der Runde
   spieler/<Gerätekennung>: {kz: 'TOBI', karte: '3,7,1,…', treffer: {<Aussage>: <Kennzeichen der bestätigenden Person>}}
   Es gibt keine Namen: Personen erscheinen nur mit ihrem Kennzeichen. */
/* Kennzeichen: zwei Silben, aussprechbar und leicht zu merken, z. B. «TOBI» */
const KZ_KONSONANTEN = 'BDFGKLMNPRST', KZ_VOKALE = 'AEIOU';
const KZ_MUSTER = /^[BDFGKLMNPRST][AEIOU][BDFGKLMNPRST][AEIOU]$/;
const KZ_VERBOTEN = new Set(['PIPI', 'KAKA', 'POPO', 'PUPU', 'NENE', 'TITI']);
const kzNormal = text => String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const seite = groesse => groesse === 16 ? 4 : 3;

function aussagenListe(meta) {
  const a = (meta && meta.aussagen) || {};
  return Object.keys(a).filter(k => /^\d+$/.test(k) && typeof a[k] === 'string' && a[k].trim()).map(Number).sort((x, y) => x - y)
    .map(i => [i, a[i]]);
}

/* Zufällige, unverwechselbare Zeichenfolgen und Auswahl (ohne Math.random) */
function zufall(n) { return crypto.getRandomValues(new Uint32Array(1))[0] % n; }
function mischen(liste) {
  const l = liste.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = zufall(i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
function ziehKarte(indizes, groesse) { return mischen(indizes).slice(0, groesse); }
function neuesKennzeichen(vergeben) {
  for (let i = 0; i < 200; i++) {
    const k = KZ_KONSONANTEN[zufall(12)] + KZ_VOKALE[zufall(5)] + KZ_KONSONANTEN[zufall(12)] + KZ_VOKALE[zufall(5)];
    if (!vergeben.has(k) && !KZ_VERBOTEN.has(k)) return k;
  }
  return null;
}

/* Alle Reihen einer Karte als Feldnummern (0 … n²−1): Zeilen, Spalten, Diagonalen */
function reihenVon(groesse) {
  const n = seite(groesse), r = [];
  for (let i = 0; i < n; i++) {
    r.push(Array.from({ length: n }, (_, j) => i * n + j));
    r.push(Array.from({ length: n }, (_, j) => j * n + i));
  }
  r.push(Array.from({ length: n }, (_, j) => j * n + j));
  r.push(Array.from({ length: n }, (_, j) => j * n + (n - 1 - j)));
  return r;
}

/* Alle gültigen Spielenden: {uid, kz, karte[], treffer{}} */
function spielerListe(baum) {
  return Object.entries((baum && baum.spieler) || {}).map(([uid, s]) => {
    if (!s || !KZ_MUSTER.test(s.kz) || typeof s.karte !== 'string') return null;
    const karte = s.karte.split(',').filter(x => /^\d+$/.test(x)).map(Number);
    const treffer = {};
    for (const k in (s.treffer || {})) if (karte.includes(Number(k)) && KZ_MUSTER.test(s.treffer[k])) treffer[k] = s.treffer[k];
    return { uid, kz: s.kz, karte, treffer };
  }).filter(Boolean);
}

/* Bestätigte Felder und vollständige Reihen einer Karte */
function kartenStand(s, groesse) {
  const feld = s.karte.map(a => s.treffer[a] !== undefined);
  const reihen = reihenVon(groesse).filter(r => r.every(i => feld[i])).length;
  return { bestaetigt: feld.filter(Boolean).length, reihen, voll: feld.length > 0 && feld.every(Boolean) };
}

/* Zahlen für den Beamer und das Kontrollzentrum */
function auswerten(baum) {
  const meta = (baum && baum.meta) || {};
  const aussagen = aussagenListe(meta);
  const liste = spielerListe(baum);
  const g = meta.groesse === 16 ? 16 : 9;
  const haeufig = new Map(aussagen.map(([i]) => [i, 0]));
  const aufKarte = new Map(aussagen.map(([i]) => [i, 0]));
  let summe = 0, mitReihe = 0, voll = 0;
  const reihenZahl = [];
  for (const s of liste) {
    const st = kartenStand(s, g);
    summe += st.bestaetigt;
    if (st.reihen) mitReihe++;
    if (st.voll) voll++;
    reihenZahl.push([s.kz, st.reihen, st.bestaetigt]);
    for (const a of s.karte) {
      aufKarte.set(a, (aufKarte.get(a) || 0) + 1);
      if (s.treffer[a] !== undefined) haeufig.set(a, (haeufig.get(a) || 0) + 1);
    }
  }
  const felder = liste.length * g;
  const zeilen = aussagen.map(([i, text]) => ({ i, text, zahl: haeufig.get(i) || 0, karten: aufKarte.get(i) || 0 }));
  /* Überraschung der Runde: die seltenste Gemeinsamkeit, die mindestens einmal bestätigt wurde.
     Bei Gleichstand gewinnt die Aussage, die auf mehr Karten stand (also leichter zu finden gewesen wäre). */
  const bestaetigte = zeilen.filter(z => z.zahl > 0);
  const ueberraschung = bestaetigte.length >= 3
    ? bestaetigte.slice().sort((a, b) => a.zahl - b.zahl || b.karten - a.karten || a.i - b.i)[0]
    : null;
  return { personen: liste.length, summe, felder, anteil: felder ? summe / felder : 0, mitReihe, voll, zeilen, ueberraschung, spieler: reihenZahl, groesse: g };
}
