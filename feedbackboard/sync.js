/* Feedbackboard – gemeinsame Daten und Echtzeit-Abgleich
   ─────────────────────────────────────────────────────────
   DB_URL: Adresse der Firebase Realtime Database, z. B.
   'https://mein-projekt-default-rtdb.europe-west1.firebasedatabase.app'
   (Firebase-Konsole › Realtime Database › oben die Adresse mit https://).
   API_KEY: Web-API-Schlüssel des Firebase-Projekts (Projekteinstellungen ›
   Allgemein, beginnt mit «AIza»). Damit meldet sich jeder Browser anonym an
   (ohne Namen, ohne Passwort), und die Datenbankregeln prüfen, wer was darf.
   DB_URL leer: Testmodus – das Board lebt nur in diesem Browser, synchronisiert
   aber zwischen mehreren Tabs. So lässt sich alles ohne Datenbank ausprobieren.
   Die Seiten sprechen die Datenbank direkt über die REST-Schnittstelle an
   (Lesen als Datenstrom per EventSource), ohne Firebase-Bibliothek. */
'use strict';

const DB_URL = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
const API_KEY = 'AIzaSyBALMwZTVq0FdjoVch6k-KY_VjWLEIns64';
/* Nur zum Testen mit dem Firebase-Emulator ändern */
const AUTH_BASIS = 'https://identitytoolkit.googleapis.com';
const TOKEN_BASIS = 'https://securetoken.googleapis.com';

/* Farben der Post-it-Blöcke (Hintergrund, Rand/Schatten) */
const FARBEN = [
  { id: 'gelb',    name: 'Gelb',    bg: '#fff27a' },
  { id: 'gruen',   name: 'Grün',    bg: '#c9e64a' },
  { id: 'orange',  name: 'Orange',  bg: '#ffc066' },
  { id: 'rosa',    name: 'Rosa',    bg: '#ffa7c8' },
  { id: 'blau',    name: 'Blau',    bg: '#9fd8ff' },
  { id: 'violett', name: 'Violett', bg: '#d2b4f5' }
];
const farbe = id => (FARBEN.find(f => f.id === id) || FARBEN[0]).bg;

/* Adresse eines Pfads in der Datenbank (ein ?ns=… am Ende bleibt erhalten) */
function dbUrl(id, pfad, token) {
  const [b, q] = DB_URL.split('?');
  const parameter = [q, token ? 'auth=' + encodeURIComponent(token) : ''].filter(Boolean).join('&');
  return b.replace(/\/+$/, '') + '/boards/' + id + (pfad ? '/' + pfad : '') + '.json' + (parameter ? '?' + parameter : '');
}

function wurzelUrl(pfad, token, query) {
  const [b, q] = DB_URL.split('?');
  const parameter = [q, query, token ? 'auth=' + encodeURIComponent(token) : ''].filter(Boolean).join('&');
  return b.replace(/\/+$/, '') + '/' + (pfad ? pfad + '.json' : '.json') + (parameter ? '?' + parameter : '');
}

/* ── Anonyme Anmeldung (Firebase Authentication über REST) ──────
   Die Kennung bleibt im Browser gespeichert; das Token gilt eine Stunde
   und wird rechtzeitig erneuert. */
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

/* Kennung dieses Browsers: mit Anmeldung die Firebase-Kennung, sonst eine zufällige. */
async function meineKennung() {
  if (DB_URL && API_KEY) { await token(); return anmeldung.uid; }
  return geraeteId();
}

const BOARD_ID = /^[a-z0-9]{12}$/;
const MAX_TEXT = 300;

function neueId(n) {
  const z = 'abcdefghijkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of r) s += z[b % z.length];
  return s;
}

/* Kennung dieses Browsers: bestimmt, welche Zettel «meine» sind. */
function geraeteId() {
  let id = localStorage.getItem('feedbackboard-geraet');
  if (!id) { id = neueId(16); localStorage.setItem('feedbackboard-geraet', id); }
  return id;
}

/* Boards, die auf diesem Gerät erstellt wurden (Kursleitung). */
const MEINE = 'feedbackboard-meine';
function meineBoards() {
  try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; }
}
function merkeBoard(id, titel, schluessel) {
  const alt = meineBoards().find(b => b.id === id);
  const liste = meineBoards().filter(b => b.id !== id);
  liste.unshift({ id, titel, t: alt ? alt.t : Date.now(), k: schluessel || (alt && alt.k) || undefined, c: (alt && alt.c) || undefined });
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
function vergissBoard(id) {
  localStorage.setItem(MEINE, JSON.stringify(meineBoards().filter(b => b.id !== id)));
}
/* Kurzcode merken, damit er nach dem Löschen freigegeben werden kann */
function merkeBoardCode(id, code) {
  const liste = meineBoards();
  const b = liste.find(x => x.id === id);
  if (!b || b.c === code) return;
  b.c = code;
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
const istMeinBoard = id => meineBoards().some(b => b.id === id);
const schluesselVon = id => (meineBoards().find(b => b.id === id) || {}).k || null;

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

/* ── Verbindung zu einem Board ────────────────────────────────
   verbinde(id, {beiAenderung(baum, pfad), beiStatus(text, ok)})
   liefert {schreibe(pfad, wert), ergaenze(pfad, objekt), lies(), trenne()} */
function verbinde(id, cb) {
  return DB_URL ? firebaseVerbindung(id, cb) : lokaleVerbindung(id, cb);
}

function firebaseVerbindung(id, cb) {
  let baum = {};
  let quelle = null;
  let warte = 1000;
  /* Eigene Änderungen erscheinen sofort und bleiben gültig, bis die Datenbank
     sie bestätigt hat – so springen gezogene Zettel nicht zurück. */
  const offen = new Map();              // Pfad → Wert, noch nicht bestätigt
  const ueberlagere = () => { for (const [p, w] of offen) baum = setzeIn(baum, p, w) || {}; };

  let erneuern = null, aktiv = true;
  async function oeffne() {
    if (!aktiv) return;
    if (quelle) quelle.close();
    clearTimeout(erneuern);
    let t = null;
    try { t = await token(); } catch (e) { cb.beiStatus && cb.beiStatus('Anmeldung fehlgeschlagen', false); }
    /* Vor Ablauf des Tokens neu verbinden */
    if (!aktiv) return;
    /* Lief oeffne() inzwischen ein zweites Mal, dessen Datenstrom schliessen */
    if (quelle) quelle.close();
    clearTimeout(erneuern);
    if (t) erneuern = setTimeout(oeffne, Math.max(60000, anmeldung.ablauf - Date.now() - 4 * 60000));
    quelle = new EventSource(dbUrl(id, '', t));
    quelle.addEventListener('open', () => { warte = 1000; cb.beiStatus && cb.beiStatus('verbunden', true); });
    const anwenden = (art) => (e) => {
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
    /* «cancel»: Zugriff entzogen, z. B. weil das Board gerade abgelaufen ist */
    quelle.addEventListener('cancel', () => { verweigert(); });
    quelle.addEventListener('auth_revoked', () => { if (anmeldung) anmeldung.ablauf = 0; oeffne(); });
    quelle.addEventListener('error', () => {
      cb.beiStatus && cb.beiStatus('Verbindung unterbrochen …', false);
      if (quelle.readyState === EventSource.CLOSED) {
        const q = quelle, pause = warte;
        warte = Math.min(warte * 2, 30000);
        /* Kein Zugriff (abgelaufen oder gelöscht)? Dann nicht endlos neu versuchen. */
        token().then(t => fetch(dbUrl(id, 'meta', t))).then(r => r.status).catch(() => 0).then(status => {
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

  /* Schreibvorgänge nacheinander senden, damit sie in der richtigen
     Reihenfolge ankommen; wartende Ergänzungen desselben Pfads zusammenfassen. */
  const schlange = [];
  let laeuft = false;
  async function abarbeiten() {
    if (laeuft) return;
    laeuft = true;
    while (schlange.length) {
      const auftrag = schlange[0];
      let ok = false, netzfehler = false;
      try {
        const r = await fetch(dbUrl(id, auftrag.pfad, await token()), {
          method: auftrag.methode, body: auftrag.methode === 'DELETE' ? undefined : JSON.stringify(auftrag.wert)
        });
        ok = r.ok;
      } catch (e) { netzfehler = true; }
      /* WLAN kurz weg: bis zu 8-mal erneut versuchen, statt den Text zu verlieren */
      if (netzfehler && (auftrag.versuche = (auftrag.versuche || 0) + 1) <= 8 && aktiv) {
        cb.beiStatus && cb.beiStatus('Keine Verbindung – versuche erneut …', false);
        await new Promise(r => setTimeout(r, Math.min(1000 * auftrag.versuche, 5000)));
        continue;
      }
      schlange.shift();
      if (!ok) {
        cb.beiStatus && cb.beiStatus('Nicht gespeichert', false);
        cb.beiFehler && cb.beiFehler(auftrag.pfad);
        /* Abgelehnte Änderung: Stand neu von der Datenbank holen */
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
    const letzter = schlange.length > 1 || !laeuft ? schlange[schlange.length - 1] : null;   // nicht in den laufenden Auftrag mischen
    if (methode === 'PATCH' && letzter && letzter.methode === 'PATCH' && letzter.pfad === pfad) {
      Object.assign(letzter.wert, wert);
      letzter.eintraege.push(...eintraege);
      return letzter.versprechen;
    }
    const auftrag = { pfad, methode, wert: methode === 'PATCH' ? Object.assign({}, wert) : wert, eintraege };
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
  const schluessel = 'feedbackboard-test-' + id;
  const kanal = new BroadcastChannel(schluessel);
  let baum = {};
  try { baum = JSON.parse(localStorage.getItem(schluessel)) || {}; } catch (e) {}
  const speichere = () => {
    if (Object.keys(baum).length) localStorage.setItem(schluessel, JSON.stringify(baum));
    else localStorage.removeItem(schluessel);
  };
  kanal.onmessage = (e) => {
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

/* Einmalige Schreib-/Löschvorgänge ohne Datenstrom (Vorbereitungsseite). */
async function schreibeEinmal(id, pfad, wert) {
  if (!DB_URL) {
    const schluessel = 'feedbackboard-test-' + id;
    let baum = {};
    try { baum = JSON.parse(localStorage.getItem(schluessel)) || {}; } catch (e) {}
    baum = setzeIn(baum, pfad, wert);
    if (Object.keys(baum).length) localStorage.setItem(schluessel, JSON.stringify(baum));
    else localStorage.removeItem(schluessel);
    const k = new BroadcastChannel(schluessel);
    k.postMessage({ pfad, wert, art: 'put' });
    k.close();
    return true;
  }
  const r = await fetch(dbUrl(id, pfad, await token()), {
    method: wert === null ? 'DELETE' : 'PUT', body: wert === null ? undefined : JSON.stringify(wert)
  });
  if (!r.ok) throw new Error('Datenbank antwortet mit ' + r.status);
  return true;
}

/* ── Spalten pro Block (Anordnung «spalten») ─────────────────
   Jeder Block hat eine Spalte; Zettel ohne passenden Block kommen in
   eine zusätzliche Spalte «Weitere Zettel». Masse in Board-Einheiten. */
const ZETTEL_B = 200, ZETTEL_H = 150;
const SP_B = 500, SP_KOPF = 95, SP_MIN_H = 900;   // Kopf: Abstand oben = Abstand Titel–erster Zettel
const SP_SLOTS = [40, 260], SP_ZEILE = 175;

const blockListe = meta => Object.values((meta && meta.bloecke) || {});

function spalteVon(meta, n) {
  const liste = blockListe(meta);
  let i = liste.findIndex(b => b.id && b.id === n.block);
  if (i < 0 && typeof n.block === 'number' && liste[n.block]) i = n.block;
  if (i < 0) i = liste.findIndex(b => b.farbe === n.farbe);
  return i < 0 ? liste.length : i;
}

function spaltenAnzahl(meta, notes) {
  const n = blockListe(meta).length;
  return Object.values(notes || {}).some(z => spalteVon(meta, z) === n) ? n + 1 : n;
}

function spaltenHoehe(notes) {
  let h = SP_MIN_H;
  Object.values(notes || {}).forEach(n => { h = Math.max(h, n.y + ZETTEL_H + 120); });
  return h;
}

/* x/y so begrenzen, dass der Zettel in seiner Spalte bleibt */
function inSpalte(spalte, x, y) {
  const links = spalte * SP_B + 12, rechts = (spalte + 1) * SP_B - ZETTEL_B - 12;
  return { x: Math.round(Math.min(rechts, Math.max(links, x))), y: Math.round(Math.max(SP_KOPF, y)) };
}

function liegtInSpalte(spalte, n) {
  const mx = n.x + ZETTEL_B / 2;
  return mx >= spalte * SP_B && mx < (spalte + 1) * SP_B && n.y >= SP_KOPF;
}

/* Erster freier Platz in einer Spalte (zwei Zettel pro Zeile) */
function freierPlatz(spalte, notes, ohne) {
  const belegt = Object.entries(notes || {}).filter(([id]) => id !== ohne).map(([, n]) => n);
  for (let zeile = 0; zeile < 500; zeile++) {
    for (const dx of SP_SLOTS) {
      const x = spalte * SP_B + dx, y = SP_KOPF + zeile * SP_ZEILE;
      if (!belegt.some(n => Math.abs(n.x - x) < ZETTEL_B * .7 && Math.abs(n.y - y) < ZETTEL_H * .7)) return { x, y };
    }
  }
  return { x: spalte * SP_B + SP_SLOTS[0], y: SP_KOPF };
}

/* Zettel, die nicht in der Spalte ihres Blocks liegen, dort einordnen.
   Liefert {id: {x, y}} für die zu verschiebenden Zettel. */
function einordnen(meta, notes) {
  const kopie = JSON.parse(JSON.stringify(notes || {}));
  const aenderungen = {};
  Object.entries(kopie).sort((a, b) => (a[1].y - b[1].y) || (a[1].x - b[1].x)).forEach(([id, n]) => {
    const sp = spalteVon(meta, n);
    if (liegtInSpalte(sp, n)) {
      /* Mitte in der Spalte, Rand ragt hinaus: nur an den Rand schieben */
      const p = inSpalte(sp, n.x, n.y);
      if (p.x !== n.x || p.y !== n.y) { n.x = p.x; n.y = p.y; aenderungen[id] = p; }
      return;
    }
    n.x = -99999; n.y = -99999;
    const p = freierPlatz(sp, kopie, id);
    n.x = p.x; n.y = p.y;
    aenderungen[id] = p;
  });
  return aenderungen;
}

/* ── Boardfläche ──────────────────────────────────────────
   Zettel bleiben innerhalb der Fläche. Die Fläche wächst in Halbschritten mit der
   Zettelzahl (Grundfläche 1600 × 1000) und hängt nur von Anzahl und Anordnung ab,
   nie von der Lage der Zettel. `mindest`: bisher grösste Zettelzahl (Fläche schrumpft nicht). */
const BRETT_GRUND = { w: 1600, h: 1000 };

function brettMass(meta, notes, mindest) {
  const liste = Object.values(notes || {});
  const anzahl = Math.max(liste.length, mindest || 0);
  if (meta && meta.layout === 'spalten') {
    const proSpalte = {};
    liste.forEach(n => { const s = spalteVon(meta, n); proSpalte[s] = (proSpalte[s] || 0) + 1; });
    const voll = Math.max(0, ...Object.values(proSpalte));
    const zeilen = Math.ceil(Math.max(voll, Math.ceil(anzahl / 3)) / 2) + 1;   // genutzte Zeilen plus eine Reserve
    return { w: spaltenAnzahl(meta, notes) * SP_B, h: SP_KOPF + Math.max(zeilen, 4) * SP_ZEILE };
  }
  const s = Math.max(1, Math.ceil(Math.sqrt(anzahl * (ZETTEL_B + 30) * (ZETTEL_H + 30) * 1.8 / (BRETT_GRUND.w * BRETT_GRUND.h)) * 2) / 2);
  return { w: BRETT_GRUND.w * s, h: BRETT_GRUND.h * s };
}

/* x/y so begrenzen, dass der ganze Zettel auf der Fläche liegt */
function klemmeAufBrett(brett, x, y) {
  return {
    x: Math.round(Math.min(Math.max(0, brett.w - ZETTEL_B), Math.max(0, x))),
    y: Math.round(Math.min(Math.max(0, brett.h - ZETTEL_H), Math.max(0, y)))
  };
}

/* Aufräumen: alle Zettel (auch ausgeblendete) neu in Reihen oder Spalten anordnen.
   Liefert {id: {x, y}}; Reihenfolge: nach Block, dann nach Alter; ausgeblendete Zettel ganz am Ende. */
function aufraeumen(meta, notes, mindest) {
  const brett = brettMass(meta, notes, mindest);
  const eintraege = Object.entries(notes || {});
  const aelter = (a, b) => (!!a[1].aus - !!b[1].aus) || (a[1].z || 0) - (b[1].z || 0) || (a[0] < b[0] ? -1 : 1);   // ausgeblendete zuletzt
  const neu = {};
  if (meta && meta.layout === 'spalten') {
    const kopie = {};
    eintraege.sort(aelter).forEach(([id, n]) => {
      const sp = spalteVon(meta, n);
      const p = freierPlatz(sp, kopie);
      kopie[id] = { x: p.x, y: p.y };
      neu[id] = klemmeAufBrett(brett, p.x, p.y);
    });
    return neu;
  }
  const dx = ZETTEL_B + 20, dy = ZETTEL_H + 20, rand = 30;
  const spalten = Math.max(1, Math.floor((brett.w - 2 * rand + 20) / dx));
  eintraege.sort((a, b) => (!!a[1].aus - !!b[1].aus) || (spalteVon(meta, a[1]) - spalteVon(meta, b[1])) || aelter(a, b)).forEach(([id], i) => {
    neu[id] = klemmeAufBrett(brett, rand + (i % spalten) * dx, rand + Math.floor(i / spalten) * dy);
  });
  return neu;
}

/* ── Mehrere Stellen auf einmal ändern (Board, Ablauf, Schlüssel, Kursleitungen) ──
   aenderungen: {'boards/<id>/meta': {...}, 'ablauf/<id>': 123, …}; null löscht. */
async function schreibeWurzel(aenderungen) {
  if (!DB_URL) {
    for (const [pfad, wert] of Object.entries(aenderungen)) {
      const t = pfad.split('/');
      if (t[0] === 'boards') await schreibeEinmal(t[1], t.slice(2).join('/'), wert);
      else {
        const k = 'feedbackboard-test-' + t[0];
        let baum = {};
        try { baum = JSON.parse(localStorage.getItem(k)) || {}; } catch (e) {}
        baum = setzeIn(baum, t.slice(1).join('/'), wert);
        localStorage.setItem(k, JSON.stringify(baum));
      }
    }
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

/* Board mit allem, was dazugehört, löschen */
async function loescheBoard(id) {
  const code = (meineBoards().find(b => b.id === id) || {}).c;
  await schreibeWurzel({ ['boards/' + id]: null, ['ablauf/' + id]: null, ['geheim/' + id]: null, ['leiter/' + id]: null });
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

/* Abgelaufene eigene Boards (aus «Meine Boards») endgültig entfernen.
   Lesen lassen sie sich nach Ablauf ohnehin nicht mehr (Datenbankregeln).
   Läuft bei jedem Öffnen der Vorbereitung im Hintergrund. */
async function raeumeAuf() {
  const weg = [];
  for (const { id } of meineBoards()) {
    let ablauf = null;
    try {
      if (!DB_URL) ablauf = (JSON.parse(localStorage.getItem('feedbackboard-test-ablauf')) || {})[id];
      else {
        const r = await fetch(wurzelUrl('ablauf/' + id, await token()));
        if (r.ok) ablauf = await r.json();
      }
      if (ablauf && ablauf < Date.now() - 60000) { await loescheBoard(id); weg.push(id); }
    } catch (e) {}
  }
  return weg;
}

/* Kursleitung: Ersteller oder wer den Kursleitungs-Link geöffnet hat */
async function binLeitung(id, meta, ich) {
  if (meta && meta.owner && meta.owner === ich) return true;
  if (!DB_URL || !API_KEY) return istMeinBoard(id);
  try {
    const r = await fetch(wurzelUrl('leiter/' + id + '/' + ich, await token()));
    return r.ok && (await r.json()) !== null;
  } catch (e) { return false; }
}

async function werdeLeitung(id, schluessel) {
  if (!DB_URL || !API_KEY) return true;
  const ich = await meineKennung();
  const r = await fetch(wurzelUrl('leiter/' + id + '/' + ich, await token()), { method: 'PUT', body: JSON.stringify(schluessel) });
  return r.ok;
}
