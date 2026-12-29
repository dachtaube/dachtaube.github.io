/* Lernkarten: Grenzen, Säubern und das Lesen der Kartenliste.
   Auch der Ablauf nutzt diese Datei; wird vor sync.js geladen. */
'use strict';

const MAX_TITEL = 120, MAX_FRAGE = 160, MAX_ANTWORT = 100, MAX_KARTEN = 100, MIN_KARTEN = 2;

/* Text für die Anzeige säubern: Steuerzeichen, unsichtbare Zeichen und Umkehrzeichen (Bidi) entfernen,
   Leerraum zusammenfassen. Gilt für Eingabe und fremde Beiträge, denn die Datenbank prüft nur Länge und Typ. */
const UNSICHTBAR = /[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const bereinigeText = t => String(t == null ? '' : t).replace(UNSICHTBAR, ' ').replace(/\s+/g, ' ').trim();

const MAX_FALSCH = 3;
const FALSCH_FELDER = ['x1', 'x2', 'x3'];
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
  if (c.b) o.b = c.b;
  return o;
}));
