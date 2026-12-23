/* Firebase-Kern – gemeinsam für alle Tools mit Sitzungen
   ─────────────────────────────────────────────────────────
   Adresse und Schlüssel der Datenbank, anonyme Anmeldung, Zeitstempel und
   kleine Hilfen für den Datenbaum. Wird vor dem sync.js des jeweiligen Tools
   geladen: <script src="../firebase-kern.js"></script>

   DB_URL leer: Testmodus – alles lebt nur in diesem Browser, mehrere Tabs
   synchronisieren sich. Die Adresse steht nur hier; Ausnahmen, die kein
   sync.js laden: kurzcode.js, statistik.js und wunsch.js. */
'use strict';

const DB_URL = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
const API_KEY = 'AIzaSyBALMwZTVq0FdjoVch6k-KY_VjWLEIns64';
/* Nur zum Testen mit dem Firebase-Emulator ändern */
const AUTH_BASIS = 'https://identitytoolkit.googleapis.com';
const TOKEN_BASIS = 'https://securetoken.googleapis.com';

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

/* ── Anonyme Anmeldung (dieselbe Kennung bei allen Tools) ── */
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
     Leitung und eigene Beiträge verloren. Neu nur bei ungültiger Kennung (400). */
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

/* ── Datenstrom, der im Hintergrund pausiert ──────────────
   Die Datenbank erlaubt nur begrenzt viele gleichzeitige Verbindungen. Auf
   Teilnahmeseiten (<body data-sparsam>) wird der Datenstrom darum getrennt,
   wenn die Seite eine Minute lang nicht sichtbar ist, und beim Zurückkehren
   neu aufgebaut; die Datenbank schickt dann den ganzen Stand. Steuerung und
   Beamer bleiben verbunden. Schreiben geht unabhängig davon. */
const PAUSE_NACH = 60000;
let verstecktSeit = document.hidden ? Date.now() : 0;
document.addEventListener('visibilitychange', () => { verstecktSeit = document.hidden ? Date.now() : 0; });

/* Wie new EventSource(url); liefert addEventListener, readyState und close */
function datenstrom(url) {
  if (!document.body.hasAttribute('data-sparsam') || /[?&]beamer=1(&|$)/.test(location.search)) return new EventSource(url);
  const hoerer = [];
  let quelle = null, uhr = null, zu = false, baut = false;
  const pausiert = () => !!verstecktSeit && Date.now() - verstecktSeit >= PAUSE_NACH;
  async function verbinden() {
    if (quelle || baut || zu || pausiert()) return;
    baut = true;
    let adresse = url;
    /* Nach langer Pause kann das Token abgelaufen sein */
    if (/[?&]auth=/.test(url)) {
      try { const t = await token(); adresse = url.replace(/([?&]auth=)[^&]*/, (m, a) => a + encodeURIComponent(t)); } catch (e) {}
    }
    baut = false;
    if (quelle || zu || pausiert()) return;
    quelle = new EventSource(adresse);
    for (const [art, f] of hoerer) quelle.addEventListener(art, f);
  }
  function pruefe() {
    clearTimeout(uhr);
    if (!document.hidden) return verbinden();
    uhr = setTimeout(() => { if (quelle) quelle.close(); quelle = null; }, Math.max(0, verstecktSeit + PAUSE_NACH - Date.now()));
  }
  document.addEventListener('visibilitychange', pruefe);
  pruefe();
  if (document.hidden) verbinden();
  return {
    addEventListener(art, f) { hoerer.push([art, f]); if (quelle) quelle.addEventListener(art, f); },
    get readyState() { return quelle ? quelle.readyState : EventSource.CONNECTING; },
    close() { zu = true; clearTimeout(uhr); document.removeEventListener('visibilitychange', pruefe); if (quelle) quelle.close(); quelle = null; }
  };
}

/* Zufällige Kennung aus n Zeichen (ohne verwechselbare Zeichen) */
function neueId(n) {
  const z = 'abcdefghijkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of r) s += z[b % z.length];
  return s;
}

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
