/* Exit-Ticket – gemeinsame Daten und Echtzeit-Abgleich
   ─────────────────────────────────────────────────────────
   Nutzt dieselbe Firebase-Datenbank und dieselbe anonyme Anmeldung wie das
   Feedbackboard (DB_URL und API_KEY wie in feedbackboard/sync.js).
   Die Exit-Tickets liegen unter «tickets/<id>» (meta mit Titel und Fragen f1–f4, antworten mit den Antworten f1–f4), daneben «ticket-ablauf»,
   «ticket-geheim» und «ticket-leiter» (Ablauf, Kursleitungs-Schlüssel,
   weitere Kursleitungen). Regeln: feedbackboard/database.rules.json.
   DB_URL leer: Testmodus – das Exit-Ticket lebt nur in diesem Browser,
   synchronisiert aber zwischen mehreren Tabs. */
'use strict';

const DB_URL = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
const API_KEY = 'AIzaSyBALMwZTVq0FdjoVch6k-KY_VjWLEIns64';
/* Nur zum Testen mit dem Firebase-Emulator ändern */
const AUTH_BASIS = 'https://identitytoolkit.googleapis.com';
const TOKEN_BASIS = 'https://securetoken.googleapis.com';


const TICKET_ID = /^[a-z0-9]{12}$/;
const MAX_TITEL = 200, MAX_FRAGE = 160, MAX_TEXT = 200, MAX_FRAGEN = 4, MAX_ANTWORTEN = 600;

/* Text für die Anzeige säubern: Steuerzeichen, unsichtbare Zeichen und Umkehrzeichen
   (Bidi) entfernen, Leerraum zusammenfassen. Gilt für Eingabe und fremde Beiträge,
   denn die Datenbank prüft nur Länge und Typ. (Emoji-Verbinder bleiben erhalten.) */
const UNSICHTBAR = /[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const bereinigeText = t => String(t == null ? '' : t).replace(UNSICHTBAR, ' ').replace(/\s+/g, ' ').trim();

/* Adresse eines Pfads ab der Wurzel (ein ?ns=… am Ende bleibt erhalten) */
function wurzelUrl(pfad, token, query) {
  const [b, q] = DB_URL.split('?');
  const parameter = [q, query, token ? 'auth=' + encodeURIComponent(token) : ''].filter(Boolean).join('&');
  return b.replace(/\/+$/, '') + '/' + (pfad ? pfad + '.json' : '.json') + (parameter ? '?' + parameter : '');
}
const ticketUrl = (id, pfad, token) => wurzelUrl('tickets/' + id + (pfad ? '/' + pfad : ''), token);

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
  let id = localStorage.getItem('ticket-geraet');
  if (!id) { id = neueId(16); localStorage.setItem('ticket-geraet', id); }
  return id;
}

/* Exit-Tickets, die auf diesem Gerät erstellt wurden (Kursleitung) */
const MEINE = 'ticket-meine';
function meineTickets() {
  try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; }
}
function merkeTicket(id, frage, schluessel) {
  const alt = meineTickets().find(u => u.id === id);
  const liste = meineTickets().filter(u => u.id !== id);
  liste.unshift({ id, frage, t: alt ? alt.t : Date.now(), k: schluessel || (alt && alt.k) || undefined, c: (alt && alt.c) || undefined });
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
function vergissTicket(id) {
  localStorage.setItem(MEINE, JSON.stringify(meineTickets().filter(u => u.id !== id)));
}
/* Kurzcode merken, damit er nach dem Löschen freigegeben werden kann */
function merkeTicketCode(id, code) {
  const liste = meineTickets();
  const u = liste.find(x => x.id === id);
  if (!u || u.c === code) return;
  u.c = code;
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
const schluesselVon = id => (meineTickets().find(u => u.id === id) || {}).k || null;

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

/* ── Verbindung zu einer Exit-Ticket ──────────────────────────────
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
    quelle = new EventSource(ticketUrl(id, '', t));
    quelle.addEventListener('open', () => { warte = 1000; cb.beiStatus && cb.beiStatus('verbunden', true); });
    const anwenden = art => e => {
      let d;
      try { d = JSON.parse(e.data); } catch (f) { return; }
      if (!d || typeof d.path !== 'string') return;
      if (art === 'put') baum = setzeIn(baum, d.path, d.data) || {};
      else if (d.data && typeof d.data === 'object') for (const k in d.data) baum = setzeIn(baum, d.path + '/' + k, d.data[k]);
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
        token().then(t => fetch(ticketUrl(id, 'meta', t))).then(r => r.status).catch(() => 0).then(status => {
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
        const r = await fetch(ticketUrl(id, auftrag.pfad, await token()), {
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
  const schluessel = 'ticket-test-' + id;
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

/* Mehrere Stellen auf einmal ändern: {'tickets/<id>/meta': {...}, 'ticket-ablauf/<id>': 123}; null löscht */
async function schreibeWurzel(aenderungen) {
  if (!DB_URL) {
    for (const [pfad, wert] of Object.entries(aenderungen)) {
      const t = teile(pfad);
      const k = t[0] === 'tickets' ? 'ticket-test-' + t[1] : 'ticket-test-' + t[0];
      const rest = (t[0] === 'tickets' ? t.slice(2) : t.slice(1)).join('/');
      let baum = {};
      try { baum = JSON.parse(localStorage.getItem(k)) || {}; } catch (e) {}
      baum = setzeIn(baum, rest, wert);
      if (Object.keys(baum).length) localStorage.setItem(k, JSON.stringify(baum)); else localStorage.removeItem(k);
      if (t[0] === 'tickets') { const c = new BroadcastChannel(k); c.postMessage({ pfad: rest, wert, art: 'put' }); c.close(); }
    }
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

async function loescheTicket(id) {
  const code = (meineTickets().find(u => u.id === id) || {}).c;
  await schreibeWurzel({ ['tickets/' + id]: null, ['ticket-ablauf/' + id]: null, ['ticket-geheim/' + id]: null, ['ticket-leiter/' + id]: null });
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

/* Abgelaufene eigene Exit-Tickets endgültig entfernen (beim Öffnen der Vorbereitung) */
async function raeumeAuf() {
  const weg = [];
  for (const { id } of meineTickets()) {
    let ablauf = null;
    try {
      if (!DB_URL) ablauf = (JSON.parse(localStorage.getItem('ticket-test-ticket-ablauf')) || {})[id];
      else {
        const r = await fetch(wurzelUrl('ticket-ablauf/' + id, await token()));
        if (r.ok) ablauf = await r.json();
      }
      if (ablauf && ablauf < Date.now() - 60000) { await loescheTicket(id); weg.push(id); }
    } catch (e) {}
  }
  return weg;
}

/* Kursleitung: Ersteller oder wer den Kursleitungs-Link geöffnet hat */
async function binLeitung(id, meta, ich) {
  if (meta && meta.owner && meta.owner === ich) return true;
  if (!DB_URL || !API_KEY) return meineTickets().some(u => u.id === id);
  try {
    const r = await fetch(wurzelUrl('ticket-leiter/' + id + '/' + ich, await token()));
    return r.ok && (await r.json()) !== null;
  } catch (e) { return false; }
}

async function werdeLeitung(id, schluessel) {
  if (!DB_URL || !API_KEY) return true;
  const ich = await meineKennung();
  const r = await fetch(wurzelUrl('ticket-leiter/' + id + '/' + ich, await token()), { method: 'PUT', body: JSON.stringify(schluessel) });
  return r.ok;
}

/* ── Fragen, Vorlagen, Auswertung ─────────────────────────── */

/* Fragetypen: ampel (3 Stufen), skala (1–5), text (Freitext) */
const FRAGETYPEN = {
  ampel: { name: 'Ampel', max: 3 },
  skala: { name: 'Skala 1–5', max: 5 },
  text: { name: 'Freitext' }
};
const AMPEL_STUFEN = [
  { n: 1, name: 'Noch unsicher', farbe: '#d6423a' },
  { n: 2, name: 'Teils, teils', farbe: '#f2b705' },
  { n: 3, name: 'Sicher', farbe: '#3f9b4f' }
];
const SKALA_ENDEN = ['gar nicht', 'voll und ganz'];

const VORLAGEN = {
  ampel: {
    name: 'Ampel', info: 'Wie sicher bin ich, und was ist noch unklar?',
    titel: 'Wie sicher fühlst du dich?',
    fragen: [
      { typ: 'ampel', text: 'Wie sicher fühle ich mich mit dem heutigen Thema?' },
      { typ: 'text', text: 'Was ist mir noch unklar?' }
    ]
  },
  drei21: {
    name: '3-2-1', info: 'Drei Erkenntnisse, zwei Fragen, ein Wunsch.',
    titel: 'Exit-Ticket 3-2-1',
    fragen: [
      { typ: 'text', text: '3 Dinge, die ich heute gelernt habe' },
      { typ: 'text', text: '2 Fragen, die ich noch habe' },
      { typ: 'text', text: '1 Wunsch für die nächste Lektion' }
    ]
  },
  lernziel: {
    name: 'Lernziel erreicht?', info: 'Einschätzung auf einer Skala, dazu was geholfen hat und was fehlt.',
    titel: 'Lernziel erreicht?',
    fragen: [
      { typ: 'skala', text: 'Ich habe das Lernziel der Lektion erreicht.' },
      { typ: 'text', text: 'Das hat mir geholfen:' },
      { typ: 'text', text: 'Das ist noch unklar:' }
    ]
  },
  eigene: {
    name: 'Eigene Fragen', info: 'Leer starten und selbst Fragen wählen.',
    titel: '',
    fragen: [{ typ: 'text', text: '' }]
  }
};

const FRAGE_KEYS = ['f1', 'f2', 'f3', 'f4'];

/* Fragen eines Tickets in fester Reihenfolge: [[key, {typ, text}], …] (leere Texte fallen weg) */
function fragenListe(meta) {
  const f = (meta && meta.fragen) || {};
  return FRAGE_KEYS.filter(k => f[k] && FRAGETYPEN[f[k].typ] && typeof f[k].text === 'string')
    .map(k => [k, { typ: f[k].typ, text: bereinigeText(f[k].text) }])
    .filter(([, q]) => q.text);
}

/* Fragen als Objekt für die Datenbank */
function fragenObjekt(liste) {
  const o = {};
  liste.slice(0, MAX_FRAGEN).forEach((q, i) => { o[FRAGE_KEYS[i]] = { typ: q.typ, text: bereinigeText(q.text).slice(0, MAX_FRAGE) }; });
  return o;
}

/* Antworten in fester Reihenfolge (Zeit) */
function antwortListe(baum) {
  return Object.entries((baum && baum.antworten) || {})
    .filter(([, o]) => o && typeof o === 'object' && typeof o.von === 'string')
    .sort((a, b) => (a[1].t || 0) - (b[1].t || 0) || (a[0] < b[0] ? -1 : 1));
}

/* Zahlenwerte einer Frage (Ampel, Skala): Verteilung, Anzahl, Mittel */
function verteilung(liste, key, typ) {
  const max = FRAGETYPEN[typ].max;
  const n = Array(max).fill(0);
  let summe = 0, anzahl = 0;
  for (const [, o] of liste) {
    const w = o[key];
    if (Number.isInteger(w) && w >= 1 && w <= max) { n[w - 1]++; summe += w; anzahl++; }
  }
  return { n, anzahl, mittel: anzahl ? summe / anzahl : 0 };
}

/* Freitexte einer Frage: [{id, text, aus}] in Reihenfolge des Eintreffens */
function freitexte(liste, key, mitAusgeblendeten) {
  const aus = 'aus' + key.slice(1);
  const r = [];
  for (const [id, o] of liste) {
    const t = typeof o[key] === 'string' ? bereinigeText(o[key]).slice(0, MAX_TEXT) : '';
    if (!t) continue;
    if (o[aus] === true && !mitAusgeblendeten) continue;
    r.push({ id, text: t, aus: o[aus] === true });
  }
  return r;
}

/* Stichwörter: Füllwörter und sehr kurze Wörter zählen nicht */
const FUELLWOERTER = new Set(('aber alle allem allen aller alles also auch auf aus bei beim bin bis bist dabei dadurch dafür dann daran darauf darum dass dazu dein deine dem den der des die dies diese diesem diesen dieser dieses doch dort durch eine einem einen einer eines einfach einmal euch eher etwas gar gibt habe haben hat hatte heute hier ihre ihr immer jetzt kann kein keine keinen koennen können lieber machen macht mal mehr mein meine mich mir mit muss nach nicht noch nur oder ohne sehr sein seine sich sie sind so sollte über um und uns unter vom von vor war waren was weil weiss weiß wenn wer werde werden wie wieder will wir wird wurde wurden zum zur zwar zwei drei vier').split(' '));

function stamm(wort) {
  let w = wort.toLocaleLowerCase('de-CH').replace(/ß/g, 'ss');
  for (const e of ['ungen', 'ung', 'ien', 'en', 'er', 'es', 'em', 'e', 'n', 's']) {
    if (w.length - e.length >= 4 && w.endsWith(e)) { w = w.slice(0, -e.length); break; }
  }
  return w;
}

/* Gruppiert Antworten nach häufigen Stichwörtern. Jede Antwort kommt zum häufigsten
   ihrer Stichwörter (mindestens zwei Antworten nennen es); der Rest steht unter «Weitere». */
function gruppiere(eintraege) {
  const stichwoerter = new Map();   // Stamm → { n, formen }
  const proEintrag = eintraege.map(e => {
    const stämme = new Map();
    for (const roh of e.text.split(/[^\p{L}\p{N}-]+/u)) {
      const w = roh.replace(/^-+|-+$/g, '');
      if (w.length < 4) continue;
      const lw = w.toLocaleLowerCase('de-CH');
      if (FUELLWOERTER.has(lw)) continue;
      const s = stamm(w);
      if (!stämme.has(s)) stämme.set(s, w);
    }
    for (const [s, form] of stämme) {
      let k = stichwoerter.get(s);
      if (!k) { k = { n: 0, formen: new Map() }; stichwoerter.set(s, k); }
      k.n++;
      k.formen.set(form, (k.formen.get(form) || 0) + 1);
    }
    return stämme;
  });
  const haeufig = new Map();
  for (const [s, k] of stichwoerter) if (k.n >= 2) haeufig.set(s, k);
  const gruppen = new Map();
  const weitere = [];
  eintraege.forEach((e, i) => {
    let bestes = null;
    for (const s of proEintrag[i].keys()) {
      const k = haeufig.get(s);
      if (k && (!bestes || k.n > haeufig.get(bestes).n || (k.n === haeufig.get(bestes).n && s < bestes))) bestes = s;
    }
    if (!bestes) return weitere.push(e);
    if (!gruppen.has(bestes)) gruppen.set(bestes, []);
    gruppen.get(bestes).push(e);
  });
  const liste = [...gruppen.entries()].map(([s, es]) => {
    let wort = '', best = 0;
    for (const [f, n] of haeufig.get(s).formen) if (n > best || (n === best && f < wort)) { best = n; wort = f; }
    return { stichwort: wort.charAt(0).toLocaleUpperCase('de-CH') + wort.slice(1), n: haeufig.get(s).n, eintraege: es };
  }).sort((a, b) => b.eintraege.length - a.eintraege.length || b.n - a.n || (a.stichwort < b.stichwort ? -1 : 1));
  return { gruppen: liste, weitere };
}

/* Anzahl Personen mit mindestens einer Antwort */
const teilnehmende = liste => new Set(liste.map(([, o]) => o.von)).size;

/* Mindestzahl an Antworten, bevor Ergebnisse sichtbar werden (Schutz vor Rückschlüssen auf Einzelne) */
const MINDEST_ANTWORTEN = [1, 3, 5];
const STANDARD_MINDEST = 3;
