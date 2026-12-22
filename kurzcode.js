/* Kurzcode – Beitritt mit einem kurzen Code statt QR-Code
   ─────────────────────────────────────────────────────────
   Gemeinsam für alle Webtools mit Sitzungen (Feedbackboard, Umfrage, …).
   Jede Sitzung bekommt zusätzlich zum Link einen Code aus 5 Zeichen. Wer
   keinen QR-Code scannen kann (z. B. am Laptop), gibt ihn auf der Startseite
   ein und landet direkt in der Sitzung.

   In der Datenbank: kurzcodes/<CODE> = { typ, id }, dazu in der Sitzung
   meta/code = <CODE>. Lesen darf jede Person (ohne Anmeldung), schreiben
   nur die Leitung der Sitzung (Regeln: feedbackboard/database.rules.json).

   Neues Tool anschliessen:
   1. Unten bei KURZCODE_ZIELE einen Typ mit Pfad zur Teilnahmeseite ergänzen.
   2. In den Datenbankregeln unter «kurzcodes» denselben Typ zulassen und die
      Leitung prüfen (wie bei «board» und «umfrage»), in meta «code» erlauben.
   3. Im Tool: Skript nach sync.js laden und vergebeKurzcode() aufrufen. */
'use strict';

/* Ohne verwechselbare Zeichen: kein 0/O, 1/I/L */
const KURZCODE_ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const KURZCODE_LAENGE = 5;
const KURZCODE_MUSTER = /^[A-HJKMNP-Z2-9]{5}$/;

/* Gleiche Datenbank wie in firebase-kern.js
   (die Startseite lädt kein sync.js und braucht die Adresse deshalb hier) */
const KURZCODE_DB = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';

/* Teilnahmeseite pro Typ, relativ zur Startseite */
const KURZCODE_ZIELE = {
  board: id => 'feedbackboard/board.html?b=' + id,
  umfrage: id => 'umfrage/umfrage.html?u=' + id,
  schlange: id => 'warteschlange/schlange.html?s=' + id,
  wand: id => 'fragenwand/frage.html?w=' + id,
  wolke: id => 'wortwolke/wolke.html?w=' + id,
  speeddating: id => 'gespraechsrunden/speeddating.html?s=' + id,
  ticket: id => 'exitticket/ticket.html?t=' + id,
  bingo: id => 'bingo/bingo.html?b=' + id,
  duell: id => 'lernkarten/duell.html?d=' + id,
  standpunkt: id => 'standpunkt/linie.html?s=' + id,
  brief: id => 'brief/brief.html?b=' + id,
  raum: id => 'ablauf/mit.html?r=' + id
};

/* Startseite = Ordner, in dem diese Datei liegt */
const KURZCODE_BASIS = new URL('.', (document.currentScript && document.currentScript.src) || location.href).href;

/* Eingabe bereinigen: Gross, ohne Leerzeichen und Striche */
const kurzcodeNormal = text => String(text || '').toUpperCase().replace(/[\s\-–.]/g, '');
const istKurzcode = text => KURZCODE_MUSTER.test(kurzcodeNormal(text));

/* Zufällige Zeichen ohne Verzerrung: Werte, die 31 nicht gleichmässig aufteilen, werden verworfen */
function neuerKurzcode() {
  const n = KURZCODE_ZEICHEN.length;
  const grenze = 256 - (256 % n);
  let s = '';
  while (s.length < KURZCODE_LAENGE) {
    for (const b of crypto.getRandomValues(new Uint8Array(KURZCODE_LAENGE * 2))) {
      if (b < grenze && s.length < KURZCODE_LAENGE) s += KURZCODE_ZEICHEN[b % n];
    }
  }
  return s;
}

/* Adresse der Startseite ohne https:// und Schrägstrich, z. B. «dachtaube.github.io» */
const kurzcodeAdresse = () => KURZCODE_BASIS.replace(/^https?:\/\//, '').replace(/\/$/, '');

/* Code in Sitzung auflösen: liefert die Adresse der Teilnahmeseite oder null */
async function loeseKurzcode(text) {
  const code = kurzcodeNormal(text);
  if (!KURZCODE_MUSTER.test(code)) return null;
  const [b, q] = KURZCODE_DB.split('?');
  const r = await fetch(b.replace(/\/+$/, '') + '/kurzcodes/' + code + '.json' + (q ? '?' + q : ''));
  if (!r.ok) throw new Error('Datenbank antwortet mit ' + r.status);
  const e = await r.json();
  if (!e || !KURZCODE_ZIELE[e.typ] || !/^[a-z0-9]{12}$/.test(e.id)) return null;
  return new URL(KURZCODE_ZIELE[e.typ](e.id), KURZCODE_BASIS).href;
}

/* Code für eine Sitzung vergeben (nur Leitung).
   schreibe(aenderungen) ist schreibeWurzel() aus dem sync.js des Tools,
   wurzel z. B. 'boards/<id>' oder 'umfragen/<id>'. Ist ein Code schon
   vergeben, lehnt die Datenbank ab und es wird ein anderer versucht. */
async function vergebeKurzcode(typ, id, wurzel, schreibe) {
  let fehler = null;
  for (let versuch = 0; versuch < 6; versuch++) {
    const code = neuerKurzcode();
    try {
      await schreibe({ ['kurzcodes/' + code]: { typ, id }, [wurzel + '/meta/code']: code });
      return code;
    } catch (e) { fehler = e; }
  }
  throw fehler || new Error('Kein Code frei');
}

/* Code einer gelöschten Sitzung freigeben (Versuch genügt, Fehler egal) */
function gibKurzcodeFrei(code, schreibe) {
  if (!code || !KURZCODE_MUSTER.test(code)) return Promise.resolve(false);
  return schreibe({ ['kurzcodes/' + code]: null }).then(() => true, () => false);
}

