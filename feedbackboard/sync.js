/* Feedbackboard – gemeinsame Daten und Echtzeit-Abgleich
   ─────────────────────────────────────────────────────────
   DB_URL: Adresse der Firebase Realtime Database, z. B.
   'https://mein-projekt-default-rtdb.europe-west1.firebasedatabase.app'
   (Firebase-Konsole › Realtime Database › oben die Adresse mit https://).
   Leer: Testmodus – das Board lebt nur in diesem Browser, synchronisiert
   aber zwischen mehreren Tabs. So lässt sich alles ohne Datenbank ausprobieren.
   Die Seiten sprechen die Datenbank direkt über die REST-Schnittstelle an
   (Lesen als Datenstrom per EventSource), ohne Firebase-Bibliothek. */
'use strict';

const DB_URL = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';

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
function dbUrl(id, pfad) {
  const [b, q] = DB_URL.split('?');
  return b.replace(/\/+$/, '') + '/boards/' + id + (pfad ? '/' + pfad : '') + '.json' + (q ? '?' + q : '');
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
function merkeBoard(id, titel) {
  const liste = meineBoards().filter(b => b.id !== id);
  liste.unshift({ id, titel, t: Date.now() });
  localStorage.setItem(MEINE, JSON.stringify(liste));
}
function vergissBoard(id) {
  localStorage.setItem(MEINE, JSON.stringify(meineBoards().filter(b => b.id !== id)));
}
const istMeinBoard = id => meineBoards().some(b => b.id === id);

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

  function oeffne() {
    quelle = new EventSource(dbUrl(id, ''));
    quelle.addEventListener('open', () => { warte = 1000; cb.beiStatus && cb.beiStatus('verbunden', true); });
    const anwenden = (art) => (e) => {
      const d = JSON.parse(e.data);
      if (art === 'put') baum = setzeIn(baum, d.path, d.data) || {};
      else for (const k in d.data) baum = setzeIn(baum, d.path + '/' + k, d.data[k]);
      ueberlagere();
      cb.beiAenderung(baum, d.path);
    };
    quelle.addEventListener('put', anwenden('put'));
    quelle.addEventListener('patch', anwenden('patch'));
    quelle.addEventListener('cancel', () => cb.beiStatus && cb.beiStatus('kein Zugriff', false));
    quelle.addEventListener('error', () => {
      cb.beiStatus && cb.beiStatus('Verbindung unterbrochen …', false);
      if (quelle.readyState === EventSource.CLOSED) {
        setTimeout(oeffne, warte);
        warte = Math.min(warte * 2, 30000);
      }
    });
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
      const auftrag = schlange.shift();
      let ok = false;
      try {
        const r = await fetch(dbUrl(id, auftrag.pfad), {
          method: auftrag.methode, body: auftrag.methode === 'DELETE' ? undefined : JSON.stringify(auftrag.wert)
        });
        ok = r.ok;
      } catch (e) {}
      if (!ok) cb.beiStatus && cb.beiStatus('Speichern fehlgeschlagen', false);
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
    const letzter = schlange[schlange.length - 1];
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
    trenne: () => quelle && quelle.close()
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
  const r = await fetch(dbUrl(id, pfad), {
    method: wert === null ? 'DELETE' : 'PUT', body: wert === null ? undefined : JSON.stringify(wert)
  });
  if (!r.ok) throw new Error('Datenbank antwortet mit ' + r.status);
  return true;
}

async function liesEinmal(id, pfad) {
  if (!DB_URL) {
    try {
      let k = JSON.parse(localStorage.getItem('feedbackboard-test-' + id)) || {};
      for (const t of teile(pfad)) k = k && k[t];
      return k === undefined ? null : k;
    } catch (e) { return null; }
  }
  const r = await fetch(dbUrl(id, pfad));
  if (!r.ok) throw new Error('Datenbank antwortet mit ' + r.status);
  return r.json();
}
