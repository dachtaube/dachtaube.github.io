/* Speeddating – gemeinsame Sitzung (Echtzeit-Abgleich)
   ─────────────────────────────────────────────────────────
   Gleiche Datenbank und gleiche anonyme Anmeldung wie Feedbackboard und
   Warteschlange (DB_URL und API_KEY wie in firebase-kern.js).
   Eine Sitzung liegt unter «speeddating/<id>»:
     meta = { owner, titel, fragen (Text, eine Frage pro Zeile), n, r, w, t, k, d, ablauf, code }
     lauf = Startzeitpunkt der ersten Runde (Zahl, fehlt = nicht gestartet)
   Lesen darf jede Person mit dem Link, schreiben nur die Leitung (Ersteller).
   Die Teilnehmenden schreiben nichts: Platz und Stichworte bleiben im Browser.
   Regeln: feedbackboard/database.rules.json. */
'use strict';

const DB_URL = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
const API_KEY = 'AIzaSyBALMwZTVq0FdjoVch6k-KY_VjWLEIns64';
/* Nur zum Testen mit dem Firebase-Emulator ändern */
const AUTH_BASIS = 'https://identitytoolkit.googleapis.com';
const TOKEN_BASIS = 'https://securetoken.googleapis.com';

const SITZUNG_ID = /^[a-z0-9]{12}$/;
const SITZUNG_DAUER = 24 * 3600 * 1000;   // danach sind Sitzung und Code ungültig
const MEINE = 'speeddating-meine';

function wurzelUrl(pfad, token, query) {
  const [b, q] = DB_URL.split('?');
  const parameter = [q, query, token ? 'auth=' + encodeURIComponent(token) : ''].filter(Boolean).join('&');
  return b.replace(/\/+$/, '') + '/' + (pfad ? pfad + '.json' : '.json') + (parameter ? '?' + parameter : '');
}

/* ── Anonyme Anmeldung (dieselbe Kennung wie beim Feedbackboard) ── */
const ANMELDUNG = 'feedbackboard-anmeldung';
let anmeldung = null, anmeldungLaeuft = null;
try { anmeldung = JSON.parse(localStorage.getItem(ANMELDUNG)); } catch (e) {}

async function token() {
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
  /* Server kurz gestört: nicht gleich eine neue Kennung anlegen, sonst geht die Leitung verloren */
  if (r && !r.ok && r.status !== 400) throw new Error('Anmeldung fehlgeschlagen (' + r.status + ')');
  if (!r || !r.ok) {
    r = await fetch(AUTH_BASIS + '/v1/accounts:signUp?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true })
    });
    if (!r.ok) throw new Error('Anmeldung fehlgeschlagen (' + r.status + ')');
    d = await r.json();
    anmeldung = { uid: d.localId, idToken: d.idToken, refreshToken: d.refreshToken, ablauf: Date.now() + d.expiresIn * 1000 };
  }
  try { localStorage.setItem(ANMELDUNG, JSON.stringify(anmeldung)); } catch (e) {}
  return anmeldung.idToken;
}

async function meineKennung() { await token(); return anmeldung.uid; }

function neueId(n) {
  const z = 'abcdefghijkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of r) s += z[b % z.length];
  return s;
}

/* Mehrere Stellen auf einmal ändern: {'speeddating/<id>/meta': {...}, 'kurzcodes/ABCDE': {...}}; null löscht */
async function schreibeWurzel(aenderungen) {
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

/* Einmal lesen; null, wenn es die Sitzung nicht (mehr) gibt */
async function leseSitzung(id) {
  const r = await fetch(wurzelUrl('speeddating/' + id));
  if (r.status === 401 || r.status === 404) return null;
  if (!r.ok) throw new Error('Datenbank antwortet mit ' + r.status);
  return r.json();
}

/* ── Sitzungen dieser Leitung (nur auf diesem Gerät) ─── */
function meineSitzungen() {
  try { return JSON.parse(localStorage.getItem(MEINE)) || []; } catch (e) { return []; }
}
function merkeSitzung(id, code) {
  const l = meineSitzungen().filter(s => s.id !== id);
  l.unshift({ id, code, t: Date.now() });
  try { localStorage.setItem(MEINE, JSON.stringify(l.slice(0, 20))); } catch (e) {}
}
function vergissSitzung(id) {
  try { localStorage.setItem(MEINE, JSON.stringify(meineSitzungen().filter(s => s.id !== id))); } catch (e) {}
}

/* Metadaten der Sitzung aus den Einstellungen der Vorbereitung */
function sitzungMeta(s, owner, ablauf, code) {
  const m = {
    owner, titel: s.titel.slice(0, 120), fragen: s.fragen.join('\n').slice(0, 8000),
    n: s.rl.n, r: s.rl.r, w: s.rl.w, t: s.sekunden, k: !!s.rl.k, ablauf
  };
  if (s.rl.d && s.rl.n % 2) m.d = true;   // nur dann: ältere Regeln kennen «d» nicht
  if (code) m.code = code;
  return m;
}

/* ── Live mitlesen ────────────────────────────────────────────
   abonniere(id, {beiAenderung(baum), beiStatus(text, ok)}) liefert {trenne()} */
function setzeIn(baum, pfad, wert) {
  const p = pfad.split('/').filter(Boolean);
  if (!p.length) return wert === null ? {} : wert;
  let k = baum;
  for (let i = 0; i < p.length - 1; i++) {
    if (typeof k[p[i]] !== 'object' || k[p[i]] === null) {
      if (wert === null) return baum;
      k[p[i]] = {};
    }
    k = k[p[i]];
  }
  if (wert === null) delete k[p[p.length - 1]]; else k[p[p.length - 1]] = wert;
  return baum;
}

function abonniere(id, cb) {
  let baum = {}, quelle = null, aktiv = true, warte = 1000;
  function oeffne() {
    if (!aktiv) return;
    if (quelle) quelle.close();
    quelle = new EventSource(wurzelUrl('speeddating/' + id));
    quelle.addEventListener('open', () => { warte = 1000; cb.beiStatus && cb.beiStatus('verbunden', true); });
    const anwenden = art => e => {
      let d;
      try { d = JSON.parse(e.data); } catch (f) { return; }
      if (!d || typeof d.path !== 'string') return;
      if (art === 'put') baum = setzeIn(baum, d.path, d.data) || {};
      else for (const k in d.data) baum = setzeIn(baum, d.path + '/' + k, d.data[k]);
      cb.beiAenderung(baum);
    };
    quelle.addEventListener('put', anwenden('put'));
    quelle.addEventListener('patch', anwenden('patch'));
    quelle.addEventListener('cancel', () => { baum = {}; cb.beiAenderung(baum); });
    quelle.addEventListener('error', () => {
      cb.beiStatus && cb.beiStatus('Verbindung unterbrochen …', false);
      if (quelle.readyState === EventSource.CLOSED) {
        const pause = warte; warte = Math.min(warte * 2, 30000);
        setTimeout(oeffne, pause);
      }
    });
  }
  oeffne();
  return { trenne: () => { aktiv = false; quelle && quelle.close(); } };
}
