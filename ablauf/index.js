/* Ablauf planen: Schritte ordnen, einstellen, speichern, im Raum starten */
'use strict';
const ENTWURF = 'ablauf-entwurf', GESPEICHERT = 'ablauf-meine';
const MAX_SCHRITTE = 12;
const $ = id => document.getElementById(id);
const FOKUS = [['alle', 'Alle'], ['k', 'Kennenlernen'], ['p', 'Kurz & praktisch'], ['s', 'Stimmung aufhellen'], ['r', 'Reflexion']];
const FRAGETYPEN = [['ampel', 'Ampel'], ['skala', 'Skala 1–5'], ['text', 'Freitext']];

let entwurf = null;   // {name, toolbox, schritte: [{typ, …}]}
let wahl = 0;         // Nummer des Schritts, dessen Einstellungen offen sind

const lies = (n, sonst) => { try { return JSON.parse(localStorage.getItem(n)) || sonst; } catch (e) { return sonst; } };
const speichere = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

function neuerSchritt(typ) {
  if (typ === 'checkin') return { typ, art: 'in', fokus: 'alle', eigene: '' };
  if (typ === 'wortwolke') return { typ, frage: '', modus: 'wolke', anzahl: 3, ergebnisse: 'live' };
  if (typ === 'umfrage') return { typ, frage: '', antworten: '', punkte: 1, vorschlaege: false, ergebnisse: 'live' };
  const v = VORLAGEN.ampel;
  return { typ, frage: v.titel, vorlage: 'ampel', fragen: v.fragen.map(q => ({ ...q })), ergebnisse: 'live' };
}

function start() {
  const p = new URLSearchParams(location.search);
  const neu = (p.get('neu') || '').split(',').filter(t => ARTEN[t]).slice(0, MAX_SCHRITTE);
  if (p.has('neu') || p.has('tb')) {
    entwurf = { name: '', toolbox: p.get('tb') === '1', schritte: neu.map(neuerSchritt) };
    speichere();
    history.replaceState(null, '', location.pathname);
  } else entwurf = lies(ENTWURF, null);
  if (!entwurf || !Array.isArray(entwurf.schritte)) entwurf = { name: '', toolbox: true, schritte: [] };
  $('testmodus').hidden = !!DB_URL;
  zeichneAlles();
  zeichneRaeume();
  zeichneGespeicherte();
}

function zeichneAlles() {
  $('name').value = entwurf.name;
  $('toolbox').checked = !!entwurf.toolbox;
  zeichneSchritte();
  zeichneEinstellungen();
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

const untertitel = s => s.typ === 'checkin' ? 'Zufallsfrage zum ' + (s.art === 'out' ? 'Abschliessen' : 'Ankommen') : (s.frage || 'Noch ohne Frage');

function zeichneSchritte() {
  const box = $('schritte');
  box.innerHTML = '';
  wahl = Math.max(0, Math.min(wahl, entwurf.schritte.length - 1));
  entwurf.schritte.forEach((s, i) => {
    const z = el('div', 'schritt' + (i === wahl ? ' wahl' : ''));
    z.dataset.nr = i;
    z.tabIndex = 0;
    z.style.setProperty('--c', ARTEN[s.typ].farbe);
    const griff = el('span', 'griff');
    griff.title = 'Ziehen (oder Alt + Pfeiltasten)';
    griff.innerHTML = '<span class="ic ic-griff" aria-hidden="true"></span>';
    const t = el('div', 'text');
    t.append(el('span', 'typ', ARTEN[s.typ].name), el('div', '', untertitel(s)));
    const weg = knopf('weg', '✕', e => {
      e.stopPropagation();
      entwurf.schritte.splice(i, 1);
      if (wahl > i) wahl--;
      speichere(); zeichneSchritte(); zeichneEinstellungen();
    });
    weg.title = 'Entfernen';
    weg.setAttribute('aria-label', ARTEN[s.typ].name + ' entfernen');
    z.append(griff, t, weg);
    const waehle = () => { wahl = i; zeichneSchritte(); zeichneEinstellungen(); };
    z.addEventListener('click', waehle);
    z.addEventListener('keydown', e => { if (e.target === z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); waehle(); } });
    box.appendChild(z);
  });
  $('schritte-hint').hidden = entwurf.schritte.length < 2;
}

sortierbar($('schritte'), {
  griff: '.griff',
  fertig: reihe => {
    const gewaehlt = entwurf.schritte[wahl];
    entwurf.schritte = reihe.map(i => entwurf.schritte[i]);
    wahl = entwurf.schritte.indexOf(gewaehlt);
    speichere(); zeichneSchritte();
  }
});

Object.keys(ARTEN).forEach(typ => {
  const b = knopf('btn btn-sec dazu-knopf', '＋ ' + ARTEN[typ].name, () => {
    if (entwurf.schritte.length >= MAX_SCHRITTE) return toast('Höchstens ' + MAX_SCHRITTE + ' Schritte.');
    wahl = entwurf.schritte.push(neuerSchritt(typ)) - 1;
    speichere(); zeichneSchritte(); zeichneEinstellungen();
  });
  b.style.setProperty('--c', ARTEN[typ].farbe);
  $('dazu').appendChild(b);
});

/* ── Einstellungen des gewählten Schritts ─────────────────── */
function teil(titel, ...inhalt) {
  const d = el('div', 'steuer-teil');
  if (titel) d.append(el('span', 'steuer-label', titel));
  d.append(...inhalt);
  return d;
}
function auswahl(s, feld, optionen) {
  const p = el('div', 'presets');
  optionen.forEach(([wert, name]) => {
    const b = knopf('preset', name, () => {
      s[feld] = wert; speichere();
      p.querySelectorAll('.preset').forEach(x => x.setAttribute('aria-pressed', x === b));
      zeichneSchritte();
    });
    b.setAttribute('aria-pressed', s[feld] === wert);
    p.appendChild(b);
  });
  return p;
}
function feld(s, name, { zeilen = 2, max = 200, hilfe = '', live = false } = {}) {
  const t = el('textarea');
  t.rows = zeilen; t.maxLength = max; t.placeholder = hilfe; t.value = s[name] || '';
  t.setAttribute('aria-label', hilfe);
  t.addEventListener('input', () => { s[name] = t.value; speichere(); if (live) zeichneSchritte(); });
  return t;
}
const sicht = s => teil('Ergebnis', auswahl(s, 'ergebnisse', [['live', 'Live sichtbar'], ['verborgen', 'Verborgen']]));

function zeichneEinstellungen() {
  const s = entwurf.schritte[wahl];
  const box = $('einstellungen');
  box.innerHTML = '';
  $('einstellungen-titel').textContent = s ? 'Einstellungen: ' + ARTEN[s.typ].name : 'Einstellungen';
  if (!s) return box.append(el('div', 'hint', 'Füge links einen Schritt hinzu.'));
  if (s.typ === 'checkin') {
    box.append(
      teil('Art', auswahl(s, 'art', [['in', 'Check-in'], ['out', 'Check-out']])),
      teil('Fokus', auswahl(s, 'fokus', FOKUS)),
      teil('Eigene Fragen · eine pro Zeile', feld(s, 'eigene', { zeilen: 3, max: 2000, hilfe: 'Leer: Fragen aus dem Check-in' })));
  } else if (s.typ === 'wortwolke') {
    box.append(
      teil('Frage', feld(s, 'frage', { hilfe: 'z. B. Was erwartest du von heute?', live: true })),
      teil('Anzeige', auswahl(s, 'modus', [['wolke', 'Wortwolke'], ['karten', 'Karten']])),
      teil('Beiträge pro Person', auswahl(s, 'anzahl', [1, 2, 3, 5, 10].map(n => [n, String(n)]))),
      sicht(s));
  } else if (s.typ === 'umfrage') {
    box.append(
      teil('Frage', feld(s, 'frage', { hilfe: 'z. B. Wie vertraut bist du mit dem Thema?', live: true })),
      teil('Antworten · eine pro Zeile', feld(s, 'antworten', { zeilen: 4, max: 2000, hilfe: 'Neu für mich\nSchon davon gehört\nArbeite damit' })),
      teil('Stimmen pro Person', auswahl(s, 'punkte', [1, 2, 3, 5].map(n => [n, String(n)]))),
      teil('Eigene Vorschläge', auswahl(s, 'vorschlaege', [[true, 'Erlaubt'], [false, 'Nicht erlaubt']])),
      sicht(s));
  } else {
    const vorlagen = el('div', 'presets');
    Object.entries(VORLAGEN).forEach(([id, v]) => {
      const b = knopf('preset', v.name, () => {
        s.vorlage = id; s.frage = v.titel; s.fragen = v.fragen.map(q => ({ ...q }));
        speichere(); zeichneSchritte(); zeichneEinstellungen();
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
      typ.addEventListener('change', () => { q.typ = typ.value; speichere(); });
      const t = el('input'); t.type = 'text'; t.maxLength = 160; t.value = q.text; t.placeholder = 'Frage ' + (i + 1);
      t.addEventListener('input', () => { q.text = t.value; speichere(); });
      const weg = knopf('weg', '✕', () => { s.fragen.splice(i, 1); speichere(); zeichneEinstellungen(); });
      weg.title = 'Frage entfernen';
      z.append(typ, t, weg);
      fragen.appendChild(z);
    });
    const dazu = knopf('btn btn-sec btn-klein', '＋ Frage', () => { s.fragen.push({ typ: 'text', text: '' }); speichere(); zeichneEinstellungen(); });
    dazu.hidden = s.fragen.length >= 4;
    box.append(
      teil('Vorlage', vorlagen),
      teil('Titel', feld(s, 'frage', { hilfe: 'z. B. Wie sicher fühlst du dich?', live: true })),
      teil('Fragen', fragen, dazu),
      sicht(s));
  }
}

$('name').addEventListener('input', () => { entwurf.name = $('name').value; speichere(); });
$('toolbox').addEventListener('change', () => { entwurf.toolbox = $('toolbox').checked; speichere(); });

/* ── Speichern und laden ──────────────────────────────────── */
$('speichern-btn').addEventListener('click', () => {
  if (!entwurf.schritte.length) return toast('Der Ablauf ist noch leer.');
  const name = entwurf.name.trim();
  if (!name) { $('name').focus(); return toast('Bitte zuerst einen Namen eingeben.'); }
  const liste = lies(GESPEICHERT, []).filter(a => a.name !== name);
  liste.unshift({ ...entwurf, name });
  localStorage.setItem(GESPEICHERT, JSON.stringify(liste));
  zeichneGespeicherte();
  toast('Gespeichert.');
});

function zeichneGespeicherte() {
  const liste = lies(GESPEICHERT, []);
  $('meine').innerHTML = '';
  $('meine-leer').hidden = liste.length > 0;
  liste.forEach((a, i) => {
    const z = el('div', 'eintrag');
    const n = el('span', 'name', a.name);
    n.append(el('span', 'datum', a.schritte.length + (a.schritte.length === 1 ? ' Schritt' : ' Schritte')));
    z.append(n,
      knopf('btn btn-sec btn-klein', 'Öffnen', () => { entwurf = JSON.parse(JSON.stringify(a)); wahl = 0; speichere(); zeichneAlles(); window.scrollTo({ top: 0, behavior: 'smooth' }); }),
      knopf('btn btn-sec btn-klein', 'Löschen', () => {
        if (!confirm('«' + a.name + '» löschen?')) return;
        liste.splice(i, 1); localStorage.setItem(GESPEICHERT, JSON.stringify(liste)); zeichneGespeicherte();
      }));
    $('meine').appendChild(z);
  });
}

function zeichneRaeume() {
  const liste = meineRaeume().filter(r => r.ablauf > Date.now()).slice(0, 5);
  $('raeume-box').hidden = !liste.length;
  $('raeume').innerHTML = '';
  liste.forEach(r => {
    const z = el('div', 'eintrag');
    const n = el('span', 'name', r.name);
    n.append(el('span', 'datum', new Date(r.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' })));
    const a = el('a', 'btn btn-sec btn-klein', 'Steuern');
    a.href = 'raum.html?r=' + r.id;
    z.append(n, a);
    $('raeume').appendChild(z);
  });
}

/* ── Start im Raum ────────────────────────────────────────── */
/* Fehlt etwas? Liefert [Schritt-Nummer, Meldung] */
function mangel() {
  for (const [i, s] of entwurf.schritte.entries()) {
    if (s.typ === 'checkin') continue;
    if (!String(s.frage || '').trim()) return [i, ARTEN[s.typ].name + ': Bitte eine Frage eingeben.'];
    if (s.typ === 'umfrage' && !zeilen(s.antworten).length && !s.vorschlaege) return [i, 'Umfrage: Gib Antworten vor oder erlaube eigene Vorschläge.'];
    if (s.typ === 'exitticket' && !s.fragen.some(q => q.text.trim())) return [i, 'Exit-Ticket: Bitte mindestens eine Frage eingeben.'];
  }
  return null;
}

$('start-btn').addEventListener('click', async () => {
  if (!entwurf.schritte.length) return toast('Der Ablauf ist noch leer.');
  const m = mangel();
  if (m) { wahl = m[0]; zeichneSchritte(); zeichneEinstellungen(); return toast(m[1], 4000); }
  const b = $('start-btn');
  b.disabled = true;
  entwurf.schritte.forEach(s => { if (s.typ === 'checkin') s.frage = checkinFrage(s); });
  try { location.href = 'raum.html?r=' + await erzeugeRaum(entwurf); }
  catch (e) { toast('Der Ablauf konnte nicht gestartet werden (' + e.message + ').', 5000); b.disabled = false; }
});
/* «Zurück» aus dem Raum: Knopf wieder freigeben */
addEventListener('pageshow', () => { $('start-btn').disabled = false; });

start();
