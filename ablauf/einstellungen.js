/* Einstellungen eines Schritts – für die Planung und zum Ergänzen im Raum.
   Braucht exitticket/vorlagen.js und sync.js. */
'use strict';

const FOKUS = [['alle', 'Alle'], ['k', 'Kennenlernen'], ['p', 'Kurz & praktisch'], ['s', 'Stimmung aufhellen'], ['r', 'Reflexion']];
const FRAGETYPEN = [['ampel', 'Ampel'], ['skala', 'Skala 1–5'], ['text', 'Freitext']];
const MINUTEN = [0, 1, 2, 3, 5, 10, 15];

function neuerSchritt(typ) {
  if (typ === 'checkin') return { typ, art: 'in', fokus: 'alle', eigene: '', min: 0 };
  if (typ === 'wortwolke') return { typ, frage: '', modus: 'wolke', anzahl: 3, ergebnisse: 'live', min: 0 };
  if (typ === 'umfrage') return { typ, frage: '', antworten: '', punkte: 1, vorschlaege: false, ergebnisse: 'live', min: 0 };
  const v = VORLAGEN.ampel;
  return { typ, frage: v.titel, vorlage: 'ampel', fragen: v.fragen.map(q => ({ ...q })), ergebnisse: 'live', min: 0 };
}

/* Fehlt etwas? Liefert die Meldung oder null */
function mangelVon(s) {
  if (s.typ === 'checkin') return null;
  if (!String(s.frage || '').trim()) return ARTEN[s.typ].name + ': Bitte eine Frage eingeben.';
  if (s.typ === 'umfrage' && !zeilen(s.antworten).length && !s.vorschlaege) return 'Umfrage: Gib Antworten vor oder erlaube eigene Vorschläge.';
  if (s.typ === 'exitticket' && !s.fragen.some(q => q.text.trim())) return 'Exit-Ticket: Bitte mindestens eine Frage eingeben.';
  return null;
}

/* Kleine Bausteine */
function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  return e;
}
function knopf(klasse, text, aktion) {
  const b = el('button', klasse, text);
  b.type = 'button';
  b.addEventListener('click', aktion);
  return b;
}
function teil(titel, ...inhalt) {
  const d = el('div', 'steuer-teil');
  if (titel) d.append(el('span', 'steuer-label', titel));
  d.append(...inhalt);
  return d;
}

/* Felder des Schritts «s» in «box». «geaendert»: etwas wurde geändert, das anderswo steht. */
function zeichneFelder(box, s, geaendert = () => {}) {
  const neu = () => { box.innerHTML = ''; zeichneFelder(box, s, geaendert); geaendert(); };
  function auswahl(name, optionen) {
    const p = el('div', 'presets');
    optionen.forEach(([wert, text]) => {
      const b = knopf('preset', text, () => {
        s[name] = wert;
        p.querySelectorAll('.preset').forEach(x => x.setAttribute('aria-pressed', x === b));
        geaendert();
      });
      b.setAttribute('aria-pressed', (s[name] || 0) === wert || s[name] === wert);
      p.appendChild(b);
    });
    return p;
  }
  function feld(name, { zeilen = 2, max = 200, hilfe = '' } = {}) {
    const t = el('textarea');
    t.rows = zeilen; t.maxLength = max; t.placeholder = hilfe; t.value = s[name] || '';
    t.setAttribute('aria-label', hilfe);
    t.addEventListener('input', () => { s[name] = t.value; geaendert(); });
    return t;
  }
  const sicht = () => teil('Ergebnis', auswahl('ergebnisse', [['live', 'Live sichtbar'], ['verborgen', 'Verborgen']]));
  const uhr = () => teil('Timer auf dem Beamer', auswahl('min', MINUTEN.map(n => [n, n ? n + ' Min' : 'Aus'])));

  if (s.typ === 'checkin') {
    box.append(
      teil('Art', auswahl('art', [['in', 'Check-in'], ['out', 'Check-out']])),
      teil('Fokus', auswahl('fokus', FOKUS)),
      teil('Eigene Fragen · eine pro Zeile', feld('eigene', { zeilen: 3, max: 2000, hilfe: 'Leer: Fragen aus dem Check-in' })),
      uhr());
  } else if (s.typ === 'wortwolke') {
    box.append(
      teil('Frage', feld('frage', { hilfe: 'z. B. Was erwartest du von heute?' })),
      teil('Anzeige', auswahl('modus', [['wolke', 'Wortwolke'], ['karten', 'Karten']])),
      teil('Beiträge pro Person', auswahl('anzahl', [1, 2, 3, 5, 10].map(n => [n, String(n)]))),
      sicht(), uhr());
  } else if (s.typ === 'umfrage') {
    box.append(
      teil('Frage', feld('frage', { hilfe: 'z. B. Wie vertraut bist du mit dem Thema?' })),
      teil('Antworten · eine pro Zeile', feld('antworten', { zeilen: 4, max: 2000, hilfe: 'Neu für mich\nSchon davon gehört\nArbeite damit' })),
      teil('Stimmen pro Person', auswahl('punkte', [1, 2, 3, 5].map(n => [n, String(n)]))),
      teil('Eigene Vorschläge', auswahl('vorschlaege', [[true, 'Erlaubt'], [false, 'Nicht erlaubt']])),
      sicht(), uhr());
  } else {
    const vorlagen = el('div', 'presets');
    Object.entries(VORLAGEN).forEach(([id, v]) => {
      const b = knopf('preset', v.name, () => {
        s.vorlage = id; s.frage = v.titel; s.fragen = v.fragen.map(q => ({ ...q }));
        neu();
      });
      b.setAttribute('aria-pressed', s.vorlage === id);
      vorlagen.appendChild(b);
    });
    const fragen = el('div', 'fragen');
    s.fragen.forEach((q, i) => {
      const z = el('div', 'frage-zeile');
      const typ = el('select');
      typ.setAttribute('aria-label', 'Art der Frage ' + (i + 1));
      FRAGETYPEN.forEach(([w, n]) => typ.add(new Option(n, w, false, q.typ === w)));
      typ.addEventListener('change', () => { q.typ = typ.value; geaendert(); });
      const t = el('input'); t.type = 'text'; t.maxLength = 160; t.value = q.text; t.placeholder = 'Frage ' + (i + 1);
      t.addEventListener('input', () => { q.text = t.value; geaendert(); });
      const weg = knopf('weg', '✕', () => { s.fragen.splice(i, 1); neu(); });
      weg.title = 'Frage entfernen';
      z.append(typ, t, weg);
      fragen.appendChild(z);
    });
    const dazu = knopf('btn btn-sec btn-klein', '＋ Frage', () => { s.fragen.push({ typ: 'text', text: '' }); neu(); });
    dazu.hidden = s.fragen.length >= 4;
    box.append(
      teil('Vorlage', vorlagen),
      teil('Titel', feld('frage', { hilfe: 'z. B. Wie sicher fühlst du dich?' })),
      teil('Fragen', fragen, dazu),
      sicht(), uhr());
  }
}
