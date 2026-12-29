/* Echtzeit-Abgleich – gemeinsam für alle Tools mit Sitzungen
   ─────────────────────────────────────────────────────────
   Wird nach firebase-kern.js und vor dem sync.js des Tools geladen.
   echtzeit(testSchluessel, url, cb, optionen) liefert
   {schreibe(pfad, wert), ergaenze(pfad, objekt), lies(), trenne()}.
   url(pfad, token) ist die Datenbankadresse innerhalb der Sitzung;
   cb: beiAenderung(baum, pfad), beiStatus(text, ok), beiFehler(pfad), beiVerweigert().
   optionen: buendeln (Ergänzungen zusammenfassen), pruefUrl(token) (Zugriffsprobe).
   DB_URL leer: Testmodus – alles liegt unter «testSchluessel» in diesem Browser. */
'use strict';

const echtzeit = (testSchluessel, url, cb, optionen) =>
  DB_URL ? firebaseVerbindung(url, cb, optionen) : lokaleVerbindung(testSchluessel, cb);

function firebaseVerbindung(url, cb, { pruefUrl, buendeln } = {}) {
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
    quelle = datenstrom(url('', t));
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
    /* «cancel»: Zugriff entzogen, z. B. weil die Sitzung gerade abgelaufen ist */
    quelle.addEventListener('cancel', () => verweigert());
    quelle.addEventListener('auth_revoked', () => { if (anmeldung) anmeldung.ablauf = 0; oeffne(); });
    quelle.addEventListener('error', () => {
      cb.beiStatus && cb.beiStatus('Verbindung unterbrochen …', false);
      if (quelle.readyState === EventSource.CLOSED) {
        const q = quelle, pause = warte;
        warte = Math.min(warte * 2, 30000);
        token().then(t => fetch(pruefUrl ? pruefUrl(t) : url('meta', t))).then(r => r.status).catch(() => 0).then(status => {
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
    cb.beiVerweigert && cb.beiVerweigert();
  }
  oeffne();

  /* Schreibvorgänge der Reihe nach senden, damit sie in der richtigen Folge ankommen */
  const schlange = [];
  let laeuft = false;
  async function abarbeiten() {
    if (laeuft) return;
    laeuft = true;
    while (schlange.length) {
      const auftrag = schlange[0];
      let ok = false, netzfehler = false;
      try {
        const r = await fetch(url(auftrag.pfad, await token()), {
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
        cb.beiFehler && cb.beiFehler(auftrag.pfad);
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
    /* Mit «buendeln» wartende Ergänzungen desselben Pfads zusammenfassen (nie in den laufenden Auftrag) */
    const letzter = buendeln && (schlange.length > 1 || !laeuft) ? schlange[schlange.length - 1] : null;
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

function lokaleVerbindung(schluessel, cb) {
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
