/* Einstellungen eines Schritts – für die Planung und zum Ergänzen im Raum.
   Braucht die Vorlagen der Tools, lernkarten/karten.js und sync.js. */
'use strict';

const FOKUS = [['alle', 'Alle'], ['k', 'Kennenlernen'], ['p', 'Kurz & praktisch'], ['s', 'Stimmung aufhellen'], ['r', 'Reflexion']];
const FRAGETYPEN = [['ampel', 'Ampel'], ['skala', 'Skala 1–5'], ['text', 'Freitext']];
const MINUTEN = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45];
const ANSICHTEN = [['huegel', 'Hügel'], ['stroemung', 'Strömung'], ['wege', 'Wege'], ['kometen', 'Kometen']];
const ABHOLEN = [[14, '2 Wochen'], [42, '6 Wochen'], [91, '3 Monaten'], [182, '6 Monaten']];

function neuerSchritt(typ) {
  if (typ === 'auftrag') return { typ, art: 'arbeit', frage: '', min: 10 };
  if (typ === 'standpunkt') return { typ, frage: '', ansicht: 'huegel', min: 0 };
  if (typ === 'brief') return { typ, frage: 'Was nimmst du dir vor?', abTage: 42, min: 0 };
  if (typ === 'checkin') return { typ, art: 'in', fokus: 'alle', eigene: '', min: 0 };
  if (typ === 'wortwolke') return { typ, frage: '', modus: 'wolke', anzahl: 3, ergebnisse: 'live', min: 0 };
  if (typ === 'umfrage') return { typ, frage: '', antworten: '', punkte: 1, vorschlaege: false, ergebnisse: 'live', min: 0 };
  if (typ === 'fragenwand') return { typ, frage: 'Fragen', anonym: true, moderation: false, min: 0 };
  if (typ === 'board') return { typ, frage: 'Rückschau', bloecke: 'Das nehme ich mit\nDas hat mir gefehlt', layout: 'frei', min: 0 };
  if (typ === 'duell') return { typ, frage: '', karten: '', modus: 'wahl', teams: 2, anzahl: 10, zeit: 20, min: 0 };
  if (typ === 'bingo') { const b = BINGO_VORLAGEN[0]; return { typ, frage: 'Eisbrecher-Bingo', aussagen: b.aussagen.join('\n'), groesse: 9, min: 0 }; }
  const v = VORLAGEN.ampel;
  return { typ, frage: v.titel, vorlage: 'ampel', fragen: v.fragen.map(q => ({ ...q })), ergebnisse: 'live', min: 0 };
}

/* Fehlt etwas? Liefert die Meldung oder null */
function mangelVon(s) {
  if (s.typ === 'checkin') return null;
  if (s.typ === 'auftrag') return s.art === 'pause' || String(s.frage || '').trim() ? null : 'Auftrag: Bitte einen Text eingeben.';
  if (!String(s.frage || '').trim()) return ARTEN[s.typ].name + (s.typ === 'standpunkt' ? ': Bitte eine These eingeben.' : ['wortwolke', 'umfrage', 'exitticket', 'brief'].includes(s.typ) ? ': Bitte eine Frage eingeben.' : ': Bitte einen Titel eingeben.');
  if (s.typ === 'umfrage' && !zeilen(s.antworten).length && !s.vorschlaege) return 'Umfrage: Gib Antworten vor oder erlaube eigene Vorschläge.';
  if (s.typ === 'exitticket' && !s.fragen.some(q => q.text.trim())) return 'Exit-Ticket: Bitte mindestens eine Frage eingeben.';
  if (s.typ === 'board' && !zeilen(s.bloecke).length) return 'Feedbackboard: Beschrifte mindestens einen Block.';
  if (s.typ === 'duell' && kartenAusText(s.karten).karten.length < 2) return 'Lernkarten-Duell: Es braucht mindestens 2 Karten.';
  if (s.typ === 'bingo') {
    const n = aussagenAusText(s.aussagen, 80, 40).length;
    if (n < s.groesse) return 'Bingo: Für ' + s.groesse + ' Felder braucht es mindestens ' + s.groesse + ' Aussagen (jetzt ' + n + ').';
  }
  return null;
}

/* Eigene Duelle und Bingos auf diesem Gerät: {meta} aus der Datenbank */
async function holeMeta(art, id) {
  try {
    if (!DB_URL) return (JSON.parse(localStorage.getItem(art.test(id))) || {}).meta;
    const r = await fetch(wurzelUrl(art.sammlung + '/' + id + '/meta', await token()));
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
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
  /* «Meine …» eines Tools als Knöpfe */
  function eigene(box, art, nimm) {
    let liste = [];
    try { liste = JSON.parse(localStorage.getItem(art.meine)) || []; } catch (e) {}
    liste.slice(0, 5).forEach(e => box.append(knopf('preset', e.titel || art.name, async () => {
      const m = await holeMeta(art, e.id);
      if (!m) return toast('Nicht mehr vorhanden.');
      nimm(m);
    })));
  }
  const sicht = () => teil('Ergebnis', auswahl('ergebnisse', [['live', 'Live sichtbar'], ['verborgen', 'Verborgen']]));
  const uhr = () => teil('Timer auf dem Beamer', auswahl('min', MINUTEN.map(n => [n, n ? n + ' Min' : 'Aus'])));

  if (s.typ === 'auftrag') {
    const art = auswahl('art', [['arbeit', 'Auftrag'], ['pause', 'Pause']]);
    art.addEventListener('click', e => { if (e.target.closest('.preset')) neu(); });
    const pause = s.art === 'pause';
    box.append(
      teil('Art', art),
      teil(pause ? 'Hinweis · freiwillig' : 'Auftrag', feld('frage', { zeilen: 4, max: 300, hilfe: pause ? 'z. B. Kaffee steht im Gang' : 'z. B. Sammelt zu zweit drei Beispiele.' })),
      uhr());
  } else if (s.typ === 'checkin') {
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
  } else if (s.typ === 'fragenwand') {
    box.append(
      teil('Titel', feld('frage', { max: 120, hilfe: 'z. B. Fragen zum Thema' })),
      teil('Namen', auswahl('anonym', [[true, 'Anonym'], [false, 'Mit Namen']])),
      teil('Neue Fragen', auswahl('moderation', [[false, 'Sofort sichtbar'], [true, 'Erst nach Freigabe']])),
      uhr());
  } else if (s.typ === 'board') {
    box.append(
      teil('Titel', feld('frage', { max: 120, hilfe: 'z. B. Rückschau' })),
      teil('Blöcke · eine Beschriftung pro Zeile, höchstens 6', feld('bloecke', { zeilen: 3, max: 500, hilfe: 'Das nehme ich mit' })),
      teil('Anordnung', auswahl('layout', [['frei', 'Frei'], ['spalten', 'Spalten']])),
      uhr());
  } else if (s.typ === 'duell') {
    const karten = feld('karten', { zeilen: 6, max: 30000, hilfe: 'Frage; richtige Antwort; falsch 1; falsch 2' });
    const nimm = (titel, text) => { s.frage = titel; s.karten = text; neu(); };
    const vorlagen = el('div', 'presets');
    DUELL_VORLAGEN.filter(v => v.karten).forEach(v => vorlagen.append(knopf('preset', v.name, () => nimm(v.name, v.karten))));
    eigene(vorlagen, ARTEN.duell, m => nimm(m.titel, kartenAlsText(Object.values(m.karten || {}).map(c => ({ f: c.f, a: c.a, w: [c.x1, c.x2, c.x3] })))));
    box.append(
      teil('Titel', feld('frage', { max: 120, hilfe: 'z. B. Hauptstädte' })),
      teil('Übernehmen aus', vorlagen),
      teil('Karten · eine pro Zeile', karten),
      teil('Spielweise', auswahl('modus', [['wahl', 'Mehrfachauswahl'], ['eingabe', 'Freie Eingabe'], ['selbst', 'Selbsteinschätzung']])),
      teil('Teams', auswahl('teams', [2, 3, 4, 5, 6].map(n => [n, String(n)]))),
      teil('Fragen je Runde', auswahl('anzahl', [[5, '5'], [10, '10'], [20, '20'], [0, 'Alle']])),
      uhr());
  } else if (s.typ === 'standpunkt') {
    box.append(
      teil('These', feld('frage', { max: 160, hilfe: 'z. B. Sollen Geräte in Pausen erlaubt sein?' })),
      teil('Ansicht auf dem Beamer', auswahl('ansicht', ANSICHTEN)),
      uhr());
  } else if (s.typ === 'brief') {
    box.append(
      teil('Frage', feld('frage', { max: 160, hilfe: 'z. B. Was nimmst du dir vor?' })),
      teil('Abholen in', auswahl('abTage', ABHOLEN)),
      uhr());
  } else if (s.typ === 'bingo') {
    const nimm = (titel, text) => { s.frage = titel; s.aussagen = text; neu(); };
    const vorlagen = el('div', 'presets');
    BINGO_VORLAGEN.forEach(v => vorlagen.append(knopf('preset', v.name, () => nimm(s.frage || 'Eisbrecher-Bingo', v.aussagen.join('\n')))));
    eigene(vorlagen, ARTEN.bingo, m => nimm(m.titel, Object.values(m.aussagen || {}).join('\n')));
    box.append(
      teil('Titel', feld('frage', { max: 120, hilfe: 'z. B. Kennenlernen' })),
      teil('Übernehmen aus', vorlagen),
      teil('Aussagen · eine pro Zeile', feld('aussagen', { zeilen: 6, max: 4000, hilfe: 'spielt ein Instrument' })),
      teil('Felder', auswahl('groesse', [[9, '3 × 3'], [16, '4 × 4']])),
      uhr());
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
