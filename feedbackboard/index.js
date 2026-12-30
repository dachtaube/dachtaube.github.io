'use strict';
const ENTWURF = 'feedbackboard-entwurf';
const $ = id => document.getElementById(id);

let boardId = null;          // null: noch nicht erstellt
let bloecke = [];
let layout = 'frei';
let speicherTimer = null;
let live = null;             // Verbindung zum geladenen Board
let stand = { meta: null, notes: {} };
const PUNKTE = [0, 1, 2, 3, 5];
const VORLAGEN = [
  { name: 'Rückblick', info: 'Gut · Schwierig · Idee', bloecke: [['gruen', 'Gut'], ['orange', 'Schwierig'], ['blau', 'Idee']] },
  { name: 'Start, Stopp, Weiter', info: 'Neu anfangen, lassen, beibehalten', bloecke: [['gruen', 'Neu anfangen'], ['rosa', 'Lassen'], ['blau', 'Beibehalten']] },
  { name: 'Vier Fragen', info: 'Gefallen · Gelernt · Gefehlt · Gewünscht', bloecke: [['gruen', 'Gefallen'], ['blau', 'Gelernt'], ['rosa', 'Gefehlt'], ['gelb', 'Gewünscht']] },
  { name: 'Vorbereitung', info: 'Weiss ich · Will ich wissen · Brauche ich', bloecke: [['gelb', 'Weiss ich'], ['blau', 'Will ich wissen'], ['orange', 'Brauche ich']] },
  { name: 'Ideensammlung', info: 'Sofort machbar · Später · Verrückt', bloecke: [['gruen', 'Sofort machbar'], ['blau', 'Später'], ['violett', 'Verrückt']] }
];
const standardBloecke = () => [{ id: neueId(6), farbe: 'gruen', text: 'Das nehme ich mit' }, { id: neueId(6), farbe: 'rosa', text: 'Das hat mir gefehlt' }];
let eigene = null;           // selbst beschriftete Blöcke, solange eine Vorlage gewählt ist

$('testmodus').hidden = !!DB_URL;
$('titel').addEventListener('input', () => { markiereVorlage(); geaendert(); });
$('block-neu').addEventListener('click', () => {
  const frei = FARBEN.find(f => !bloecke.some(b => b.farbe === f.id)) || FARBEN[0];
  bloecke.push({ id: neueId(6), farbe: frei.id, text: '' });
  zeichneBloecke(bloecke.length - 1);
  geaendert();
});
$('erstellen-btn').addEventListener('click', erstelle);
document.querySelectorAll('[data-layout]').forEach(b => b.addEventListener('click', () => {
  layout = b.dataset.layout;
  zeigeLayout();
  markiereVorlage();
  geaendert();
}));
$('kopieren-btn').addEventListener('click', () => kopiereLink(boardLink(boardId)));
$('gross-btn').addEventListener('click', zeigeGross);
$('neu-btn').addEventListener('click', () => { location.hash = ''; });
$('beamer-btn').addEventListener('click', oeffneBeamer);
/* Grösse des Board auf dem Beamer: sichtbar, solange ein Beamer-Fenster antwortet */
let groesseKanal = null, groesseZeit = 0;
function verbindeGroesse() {
  const name = 'feedbackboard-groesse-' + boardId;
  if (!window.BroadcastChannel || !boardId || (groesseKanal && groesseKanal.name === name)) return;
  if (groesseKanal) groesseKanal.close();
  groesseZeit = 0;
  groesseKanal = new BroadcastChannel(name);
  groesseKanal.onmessage = e => {
    if (!e.data || !e.data.groesse) return;
    groesseZeit = Date.now();
    $('groesse-wert').textContent = e.data.groesse + ' %';
    $('groesse-teil').hidden = false;
  };
}
setInterval(() => { verbindeGroesse(); if (Date.now() - groesseZeit > 2500) $('groesse-teil').hidden = true; }, 500);
[['kleiner-btn', 'kleiner'], ['groesser-btn', 'groesser'], ['einpassen-btn', 'einpassen']].forEach(([id, befehl]) =>
  $(id).addEventListener('click', () => groesseKanal && groesseKanal.postMessage({ befehl })));
$('qr-beamer-btn').addEventListener('click', () => live && live.ergaenze('meta', { qr: !(stand.meta && stand.meta.qr !== false) }));
$('sofort-btn').addEventListener('click', () => live && live.ergaenze('meta', { verdeckt: null }));
$('verdeckt-btn').addEventListener('click', () => live && live.ergaenze('meta', { verdeckt: true }));
$('aufdecken-btn').addEventListener('click', () => live && live.ergaenze('meta', { verdeckt: null }));
$('mit-zeigen-btn').addEventListener('click', () => setzeMit({ mitZeigen: !(stand.meta && stand.meta.mitZeigen) || null }));
$('offen-btn').addEventListener('click', () => live && live.ergaenze('meta', { gesperrt: false }));
$('frieren-btn').addEventListener('click', () => live && live.ergaenze('meta', { gesperrt: true }));
document.querySelectorAll('#verschieben [data-v]').forEach(b => b.addEventListener('click', () => live && live.ergaenze('meta', { verschieben: b.dataset.v })));
$('aufraeumen-btn').addEventListener('click', () => {
  if (!live || !stand.meta) return;
  if (!confirm('Alle Zettel neu anordnen? Die bisherige Anordnung geht verloren, Gruppen bleiben.')) return;
  const neu = aufraeumen(stand.meta, stand.notes);
  Object.entries(neu).forEach(([nid, p]) => live.ergaenze('notes/' + nid, p));
});
$('gruppen-weg-btn').addEventListener('click', () => {
  if (!live || !stand.meta || !confirm('Alle Gruppen auflösen? Die Zettel bleiben liegen.')) return;
  Object.entries(stand.notes).forEach(([nid, n]) => n.g && live.ergaenze('notes/' + nid, { g: null }));
  Object.keys(stand.meta.gruppen || {}).forEach(g => live.schreibe('meta/gruppen/' + g, null));
});
$('hell-btn').addEventListener('click', () => live && live.ergaenze('meta', { darstellung: 'hell' }));
$('dunkel-btn').addEventListener('click', () => live && live.ergaenze('meta', { darstellung: 'dunkel' }));
PUNKTE.forEach(n => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.n = n;
  b.textContent = n ? n + (n === 1 ? ' Punkt' : ' Punkte') : 'Aus';
  b.addEventListener('click', () => live && live.ergaenze('meta', { punkte: n }));
  $('punkte').appendChild(b);
});
$('punkte-weg').addEventListener('click', () => {
  const mit = Object.entries(stand.notes).filter(([, n]) => n.stimmen);
  if (!mit.length) return toast('Es sind keine Punkte verteilt.');
  if (!confirm('Alle Punkte auf allen Zetteln entfernen?')) return;
  mit.forEach(([id]) => live.schreibe('notes/' + id + '/stimmen', null));
});
$('png-btn').addEventListener('click', exportiereBild);
$('leitung-btn').addEventListener('click', kopiereLeitungsLink);
FRISTEN.forEach(f => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.frist = f.id;
  b.textContent = f.name;
  b.addEventListener('click', () => setzeFrist(f));
  $('fristen').appendChild(b);
});
$('pdf-btn').addEventListener('click', exportierePdf);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
window.addEventListener('hashchange', start);


async function start() {
  const m = location.hash.match(/b=([a-z0-9]{12})/);
  const k = location.hash.match(/k=([a-z0-9]{16,40})/);
  if (m && k) {
    /* Steuerungs-Link: Rechte für diesen Browser holen, Schlüssel aus der Adresse entfernen */
    history.replaceState(null, '', '#b=' + m[1]);
    try {
      if (await werdeLeitung(m[1], k[1])) {
        merkeBoard(m[1], (meineBoards().find(b => b.id === m[1]) || {}).titel || '', k[1]);
        toast('Du leitest jetzt dieses Board.');
      } else toast('Dieser Steuerungs-Link ist ungültig oder das Board gibt es nicht mehr.');
    } catch (e) { toast('Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  if (m) ladeBoard(m[1]); else ladeEntwurf();
  zeichneListe();
}

function ladeEntwurf() {
  trenneLive();
  $('erstellen-btn').disabled = false;
  boardId = null;
  let e = null;
  try { e = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) {}
  $('titel').value = (e && e.titel) || '';
  layout = (e && e.layout) || 'frei';
  zeigeLayout();
  eigene = e && Array.isArray(e.eigene) && e.eigene.length ? e.eigene : null;
  bloecke = e && Array.isArray(e.bloecke) && e.bloecke.length
    ? e.bloecke.map(b => ({ id: b.id || neueId(6), farbe: b.farbe, text: String(b.text || '') }))
    : standardBloecke();
  zeichneBloecke();
  zeigeTeilen();
}

function trenneLive() {
  zeichneSteuerung.sig = null;
  if (live) live.trenne();
  live = null;
  stand = { meta: null, notes: {} };
}

/* Board laden und live verfolgen (Kontrollzentrum) */
function ladeBoard(id) {
  trenneLive();
  boardId = id;
  let erstes = true;
  zeigeTeilen();
  live = verbinde(id, {
    beiAenderung: (baum) => {
      if (boardId !== id) return;
      stand = { meta: baum.meta || null, notes: baum.notes || {} };
      if (!stand.meta) {   // abgelaufen, oder anderswo gelöscht
        toast('Dieses Board gibt es nicht mehr.'); vergissBoard(id); location.hash = '';
        return;
      }
      if (erstes) {
        erstes = false;
        meineKennung().then(ich => binLeitung(id, stand.meta, ich)).then(ok => {
          if (boardId !== id) return;
          $('keine-leitung').hidden = ok;
          if (ok && !meineBoards().some(b => b.id === id && b.titel)) { merkeBoard(id, stand.meta.titel); zeichneListe(); }
          /* Board von früher ohne Kurzcode: jetzt einen vergeben */
          if (ok && stand.meta && !stand.meta.code) {
            vergebeKurzcode('board', id, 'boards/' + id, schreibeWurzel).catch(() => {});
          }
        }).catch(() => {});
        $('titel').value = stand.meta.titel || '';
        bloecke = Object.values(stand.meta.bloecke || {}).map(b => Object.assign({ id: neueId(6) }, b));
        layout = stand.meta.layout || 'frei';
        zeigeLayout();
        zeichneBloecke();
        zeichneListe();
      }
      zeigeCode();
      zeichneSteuerung();
    },
    beiStatus: (text, ok) => { if (!ok) { $('gespeichert').innerHTML = '<span class="ic ic-warnung" aria-hidden="true"></span> '; $('gespeichert').append(text); } }
  });
}

function zeigeLayout() {
  document.querySelectorAll('[data-layout]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === layout));
}

function meta() {
  return {
    layout,
    titel: $('titel').value.trim().slice(0, 120),
    bloecke: bloecke.map(b => ({ id: b.id || neueId(6), farbe: b.farbe, text: b.text.trim().slice(0, 80) })),
    t: Date.now()
  };
}

function geaendert() {
  if (!boardId) {
    try { localStorage.setItem(ENTWURF, JSON.stringify({ titel: $('titel').value, bloecke, layout, eigene })); } catch (e) {}
    return;
  }
  $('gespeichert').textContent = '…';
  clearTimeout(speicherTimer);
  const id = boardId;
  speicherTimer = setTimeout(async () => {
    if (!live || boardId !== id) return;   // inzwischen anderes Board geöffnet
    const verbindung = live;
    const m = meta();
    const ok = await verbindung.ergaenze('meta', m);
    /* Spalten: Zettel nach jeder Änderung an Blöcken oder Anordnung einordnen */
    if (ok && m.layout === 'spalten') {
      const neu = einordnen(m, stand.notes);
      Object.entries(neu).forEach(([nid, p]) => verbindung.ergaenze('notes/' + nid, p));
    }
    merkeBoard(id, m.titel);
    zeichneListe();
    $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
  }, 500);
}

/* ── Vorlagen ─────────────────────────────────────────────
   Gewählt ist eine Vorlage nur, solange die Beschriftungen ihr genau entsprechen,
   sonst «Eigene Blöcke». Nur vor dem Erstellen: Am Board hängen Zettel an den Blöcken. */
const gewaehlteVorlage = () => VORLAGEN.findIndex(v => v.bloecke.length === bloecke.length && v.bloecke.every((x, i) => x[1] === bloecke[i].text));
function markiereVorlage() {
  $('vorlage-box').hidden = !!boardId;
  const n = gewaehlteVorlage();
  [...$('vorlagen').children].forEach((b, i) => b.setAttribute('aria-pressed', i - 1 === n));
  /* Eine unveränderte Vorlage haben alle schon: Weitergeben erst mit Titel oder eigenen Blöcken */
  const teilen = document.querySelector('.vt-knopf');
  if (teilen) teilen.disabled = !boardId && n >= 0 && !$('titel').value.trim() && layout === 'frei';
}
function waehleVorlage(n) {
  const jetzt = gewaehlteVorlage();
  if (n === jetzt) return;
  if (jetzt < 0) eigene = bloecke.map(b => Object.assign({}, b));
  bloecke = n < 0 ? (eigene || standardBloecke()).map(b => Object.assign({}, b))
    : VORLAGEN[n].bloecke.map(([farbe, text]) => ({ id: neueId(6), farbe, text }));
  zeichneBloecke();
  geaendert();
}
[{ name: 'Eigene Blöcke', info: 'Unten selbst beschriften' }, ...VORLAGEN].forEach((v, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'vorlage' + (i ? '' : ' eigen');
  const name = document.createElement('b'), info = document.createElement('span');
  name.textContent = v.name;
  info.textContent = v.info;
  b.append(name, info);
  b.addEventListener('click', () => waehleVorlage(i - 1));
  $('vorlagen').appendChild(b);
});

/* ── Blöcke ───────────────────────────────────────────────── */
function zeichneBloecke(fokus) {
  const box = $('bloecke');
  box.innerHTML = '';
  markiereVorlage();
  bloecke.forEach((b, i) => {
    const el = document.createElement('div');
    el.className = 'block';
    el.innerHTML = '<div class="block-muster"></div><input type="text" maxlength="80" placeholder="Beschriftung des Blocks">'
      + '<div class="block-aktionen"><button title="Nach oben" aria-label="Nach oben">↑</button><button title="Nach unten" aria-label="Nach unten">↓</button><button title="Block entfernen" aria-label="Block entfernen">✕</button></div>'
      + '<div class="farben"></div>';
    el.querySelector('.block-muster').style.background = farbe(b.farbe);
    const inp = el.querySelector('input');
    inp.value = b.text;
    inp.addEventListener('input', () => { b.text = inp.value; markiereVorlage(); geaendert(); });
    const [hoch, runter, weg] = el.querySelectorAll('.block-aktionen button');
    hoch.disabled = i === 0;
    runter.disabled = i === bloecke.length - 1;
    weg.disabled = bloecke.length === 1;
    hoch.onclick = () => { [bloecke[i - 1], bloecke[i]] = [bloecke[i], bloecke[i - 1]]; zeichneBloecke(); geaendert(); };
    runter.onclick = () => { [bloecke[i + 1], bloecke[i]] = [bloecke[i], bloecke[i + 1]]; zeichneBloecke(); geaendert(); };
    weg.onclick = () => { bloecke.splice(i, 1); zeichneBloecke(); geaendert(); };
    FARBEN.forEach(f => {
      const k = document.createElement('button');
      k.className = 'farbe';
      k.style.background = f.bg;
      k.title = f.name;
      k.setAttribute('aria-label', f.name);
      k.setAttribute('aria-pressed', f.id === b.farbe);
      k.onclick = () => { b.farbe = f.id; zeichneBloecke(); geaendert(); };
      el.querySelector('.farben').appendChild(k);
    });
    box.appendChild(el);
    if (i === fokus) inp.focus();
  });
  $('block-neu').disabled = bloecke.length >= 6;
}

/* ── Erstellen und Teilen ─────────────────────────────────── */
async function erstelle() {
  if (!bloecke.some(b => b.text.trim())) return toast('Beschrifte mindestens einen Block.');
  const id = neueId(12);
  const m = meta();
  if (!m.titel) m.titel = 'Feedbackboard';
  m.gesperrt = false;
  m.punkte = 0;
  if ($('erstellen-btn').disabled) return;   // Doppelklick: nur ein Board anlegen
  $('erstellen-btn').disabled = true;
  try { m.owner = await meineKennung(); }
  catch (e) { $('erstellen-btn').disabled = false; return toast(e.message); }
  const frist = FRISTEN.find(f => f.id === STANDARD_FRIST);
  m.frist = frist.id;
  m.ablauf = Date.now() + frist.ms;
  const k = neueId(24);
  try {
    /* Mit Kurzcode; ist der Code schon vergeben, lehnt die Datenbank ab und es gibt einen neuen */
    for (let versuch = 0; ; versuch++) {
      m.code = neuerKurzcode();
      try {
        await schreibeWurzel({ ['boards/' + id + '/meta']: m, ['kurzcodes/' + m.code]: { typ: 'board', id }, ['ablauf/' + id]: m.ablauf, ['geheim/' + id]: k });
        break;
      } catch (e) { if (versuch >= 4) throw e; }
    }
    merkeBoard(id, m.titel, k);
    merkeBoardCode(id, m.code);
    localStorage.removeItem(ENTWURF);
    location.hash = 'b=' + id;
  } catch (e) {
    toast('Board konnte nicht erstellt werden (' + e.message + ').');
    $('erstellen-btn').disabled = false;
  }
  /* Bei Erfolg bleibt der Knopf gesperrt, bis wieder ein Entwurf geladen wird */
}

const boardLink = id => new URL('board.html?b=' + id, location.href).href;

function zeigeTeilen() {
  $('vor-erstellen').hidden = !!boardId;
  $('nach-erstellen').hidden = !boardId;
  $('steuerung').hidden = !boardId;
  $('zettel-box').hidden = !boardId;
  $('gespeichert').textContent = '';
  $('keine-leitung').hidden = true;
  if (!boardId) return;
  const link = boardLink(boardId);
  $('link-feld').textContent = link;
  $('oeffnen-btn').href = link;
  $('qr-bild').innerHTML = '';
  $('qr-bild').appendChild(qrBildFuer(link, 'zum Board'));
  zeigeCode();
}

/* Kurzcode für den Beitritt ohne QR-Code (z. B. am Laptop) */
function zeigeCode() {
  const code = boardId && stand.meta && stand.meta.code;
  if (zeigeKurzcode(code) && istMeinBoard(boardId)) merkeBoardCode(boardId, code);
}

function zeigeGross() {
  zeigeOverlay({
    titel: $('titel').value.trim() || 'Feedbackboard', link: boardLink(boardId),
    code: stand.meta && stand.meta.code, beschreibung: 'zum Board'
  });
}

/* ── Kontrollzentrum ───────────────────────────────────────── */
const stimmen = n => n.stimmen ? Object.keys(n.stimmen).length : 0;

function blockVon(n) {
  const liste = Object.values((stand.meta && stand.meta.bloecke) || {});
  return liste.find(b => b.id && b.id === n.block) || (typeof n.block === 'number' ? liste[n.block] : null) || null;
}

/* «Das nehmen wir mit»: bis zu drei Zettel, meta/mit = Kennungen mit Komma */
const MIT_MAX = 3;
const mitWahl = () => String((stand.meta && stand.meta.mit) || '').split(',').filter(id => stand.notes[id] && !stand.notes[id].aus);
async function setzeMit(werte) {
  if (!live || !stand.meta) return;
  if (!(await live.ergaenze('meta', werte))) toast('Nicht gespeichert.');
}
function waehleMit(id) {
  const wahl = mitWahl();
  if (!wahl.includes(id) && wahl.length >= MIT_MAX) return toast('Höchstens ' + MIT_MAX + ' Zettel. Zuerst einen abwählen.');
  const neu = wahl.includes(id) ? wahl.filter(x => x !== id) : [...wahl, id];
  setzeMit(neu.length ? { mit: neu.join(',') } : { mit: null, mitZeigen: null });
}
function zeichneMit(anzahl) {
  const wahl = mitWahl(), an = !!stand.meta.mitZeigen && wahl.length > 0;
  $('mit-kopf').hidden = !anzahl;
  $('mit-stand').textContent = wahl.length + ' von ' + MIT_MAX + ' gewählt. Unten bei den Zetteln «Mitnehmen» antippen.';
  $('mit-zeigen-btn').textContent = an ? 'Wieder das Board zeigen' : 'Gross auf dem Beamer zeigen';
  $('mit-zeigen-btn').disabled = !wahl.length;
  $('mit-zeigen-btn').classList.toggle('an', an);
}

function zeichneSteuerung() {
  const m = stand.meta;
  $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === (m.frist || 'nie')));
  $('frist-info').textContent = m.ablauf
    ? 'Wird am ' + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ' gelöscht. Vorher exportieren, falls nötig.'
    : 'Bleibt, bis du es löschst.';
  $('verschieben').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === (m.verschieben || 'alle')));
  $('sofort-btn').setAttribute('aria-pressed', !m.verdeckt);
  $('verdeckt-btn').setAttribute('aria-pressed', !!m.verdeckt);
  $('aufdecken-zeile').hidden = !m.verdeckt;
  $('aufdecken-btn').textContent = 'Zettel aufdecken · ' + Object.keys(stand.notes).length;
  $('gruppen-weg-btn').hidden = !gruppenRahmen(m, Object.entries(stand.notes)).length;
  $('offen-btn').setAttribute('aria-pressed', !m.gesperrt);
  $('frieren-btn').setAttribute('aria-pressed', !!m.gesperrt);
  zeichneQrSchalter(m.qr !== false);
  $('hell-btn').setAttribute('aria-pressed', m.darstellung !== 'dunkel');
  $('dunkel-btn').setAttribute('aria-pressed', m.darstellung === 'dunkel');
  $('punkte').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.n) === (m.punkte || 0)));

  const notes = Object.entries(stand.notes)
    .sort((a, b) => stimmen(b[1]) - stimmen(a[1]) || (a[1].z || 0) - (b[1].z || 0));
  /* Nur neu zeichnen, wenn sich etwas Sichtbares geändert hat (nicht beim Verschieben) */
  zeichneMit(notes.length);
  const sig = JSON.stringify([m.mit, notes.map(([id, n]) => [id, n.text, n.aus, stimmen(n), n.farbe])]);
  if (sig === zeichneSteuerung.sig) return;
  zeichneSteuerung.sig = sig;
  $('zettel-anzahl').textContent = notes.length;
  $('zettel-leer').hidden = notes.length > 0;
  const box = $('zettel-liste');
  box.innerHTML = '';
  notes.forEach(([id, n]) => {
    const el = document.createElement('div');
    el.className = 'z-eintrag' + (n.aus ? ' aus' : '');
    const chip = document.createElement('span');
    chip.className = 'z-farbe';
    chip.style.background = farbe(n.farbe);
    const b = blockVon(n);
    if (b) chip.title = b.text;
    const tx = document.createElement('span');
    tx.className = 'z-text' + (n.text ? '' : ' leer');
    tx.textContent = n.text || 'wird gerade geschrieben …';
    const pk = document.createElement('span');
    pk.className = 'z-punkte';
    pk.textContent = stimmen(n) ? '● ' + stimmen(n) : '';
    const aus = document.createElement('button');
    aus.className = 'btn btn-sec';
    aus.textContent = n.aus ? 'Einblenden' : 'Ausblenden';
    aus.onclick = () => live.ergaenze('notes/' + id, { aus: !n.aus });
    const weg = document.createElement('button');
    weg.className = 'btn btn-sec';
    weg.innerHTML = '<span class="ic ic-eimer" aria-hidden="true"></span>';
    weg.title = 'Zettel löschen';
    weg.setAttribute('aria-label', 'Zettel löschen');
    weg.onclick = () => { if (confirm('Diesen Zettel löschen?')) live.schreibe('notes/' + id, null); };
    const mit = document.createElement('button'), an = mitWahl().includes(id);
    mit.className = 'btn btn-sec z-mit' + (an ? ' an' : '');
    mit.textContent = an ? '✓ Gewählt' : '＋ Mitnehmen';
    mit.setAttribute('aria-pressed', an);
    mit.hidden = !!n.aus;
    mit.onclick = () => waehleMit(id);
    const knoepfe = document.createElement('div');
    knoepfe.className = 'z-knoepfe';
    knoepfe.append(mit, aus, weg);
    el.append(chip, tx, pk, knoepfe);
    box.appendChild(el);
  });
}

function oeffneBeamer() {
  const url = boardLink(boardId) + '&beamer=1';
  const w = window.open(url, 'feedbackboard-beamer-' + boardId, 'popup,width=1280,height=800');
  if (!w) toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  else w.focus();
}

/* Frist ab heute neu setzen */
function setzeFrist(f) {
  if (!boardId) return;
  return speichereFrist(f, 'boards/' + boardId, 'ablauf/' + boardId);
}

function kopiereLeitungsLink() {
  return kopiereSteuerung({
    schluessel: schluesselVon(boardId), geheim: 'geheim/' + boardId,
    merke: k => merkeBoard(boardId, stand.meta && stand.meta.titel, k), anker: 'b=' + boardId, sache: 'dieses Board'
  });
}

/* ── Export ────────────────────────────────────────────────── */
const ZW = 200, ZH = 150;   // Zettelgrösse wie auf dem Board

function sichtbareZettel() {
  return Object.values(stand.notes).filter(n => !n.aus && (n.text || '').trim())
    .sort((a, b) => (a.z || 0) - (b.z || 0));
}

/* Text in Zeilen umbrechen; zu lange Wörter werden zerteilt */
function umbrechen(ctx, text, breite) {
  const zeilen = [];
  text.split('\n').forEach(absatz => {
    let zeile = '';
    absatz.split(/\s+/).filter(Boolean).forEach(wort => {
      while (ctx.measureText(wort).width > breite) {
        let i = wort.length - 1;
        while (i > 1 && ctx.measureText(wort.slice(0, i)).width > breite) i--;
        if (zeile) { zeilen.push(zeile); zeile = ''; }
        zeilen.push(wort.slice(0, i));
        wort = wort.slice(i);
      }
      const probe = zeile ? zeile + ' ' + wort : wort;
      if (ctx.measureText(probe).width <= breite) zeile = probe;
      else { if (zeile) zeilen.push(zeile); zeile = wort; }
    });
    zeilen.push(zeile);
  });
  return zeilen;
}

function boardBild(maxBreite) {
  const liste = sichtbareZettel();
  if (!liste.length) return null;
  const mitSpalten = stand.meta.layout === 'spalten';
  const anzahl = mitSpalten ? spaltenAnzahl(stand.meta, liste) : 0;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  liste.forEach(n => { x1 = Math.min(x1, n.x); y1 = Math.min(y1, n.y); x2 = Math.max(x2, n.x + ZW); y2 = Math.max(y2, n.y + ZH); });
  if (mitSpalten) { x1 = Math.min(x1, 0); y1 = Math.min(y1, 0); x2 = Math.max(x2, anzahl * SP_B); y2 += 40; }
  const rand = 50;
  const bw = Math.max(x2 - x1 + 2 * rand, 900);
  const schrift = "'IBM Plex Sans','DejaVu Sans', Verdana, Tahoma, sans-serif";
  /* Titel: erst verkleinern, sonst zweizeilig – nie abschneiden */
  const mess = document.createElement('canvas').getContext('2d');
  const titelText = (stand.meta.titel || 'Feedbackboard').toUpperCase();
  let tfs = 34;
  mess.font = '800 ' + tfs + 'px ' + schrift;
  while (tfs > 22 && mess.measureText(titelText).width > bw - 2 * rand) { tfs--; mess.font = '800 ' + tfs + 'px ' + schrift; }
  const titelZeilen = umbrechen(mess, titelText, bw - 2 * rand);
  const basis = k => rand + 14 + k * tfs * 1.2;   // Grundlinie der Titelzeile k
  const kopf = basis(titelZeilen.length - 1) + 98 - rand;
  const bh = y2 - y1 + 2 * rand + kopf;
  const sk = Math.min(2, maxBreite / bw);
  const c = document.createElement('canvas');
  c.width = Math.round(bw * sk); c.height = Math.round(bh * sk);
  const ctx = c.getContext('2d');
  ctx.scale(sk, sk);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, bw, bh);
  ctx.fillStyle = '#1c1c1c';
  ctx.font = '800 ' + tfs + 'px ' + schrift;
  ctx.textBaseline = 'alphabetic';
  titelZeilen.forEach((z, k) => ctx.fillText(z, rand, basis(k)));
  ctx.font = '400 16px ' + schrift;
  ctx.globalAlpha = .6;
  ctx.fillText(new Date().toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' }) + ' · ' + liste.length + ' Zettel', rand, basis(titelZeilen.length - 1) + 30);
  ctx.globalAlpha = 1;
  const ox = rand - x1, oy = rand + kopf - y1;
  if (mitSpalten) {
    const bl = blockListe(stand.meta);
    for (let i = 0; i < anzahl; i++) {
      const fb = bl[i] ? farbe(bl[i].farbe) : '#dddddd';
      const sx = i * SP_B + ox, sy = oy;
      ctx.fillStyle = fb; ctx.globalAlpha = .22;
      ctx.fillRect(sx, sy, SP_B, y2);
      ctx.globalAlpha = 1;
      if (i < anzahl - 1) {
        ctx.save(); ctx.strokeStyle = '#d4d4cc'; ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
        ctx.beginPath(); ctx.moveTo(sx + SP_B, sy); ctx.lineTo(sx + SP_B, sy + y2); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = '#1c1c1c';
      ctx.textBaseline = 'top';
      const st = (bl[i] ? (bl[i].text || '') : 'Weitere Zettel').toUpperCase();
      let fs = 26;
      ctx.font = '800 ' + fs + 'px ' + schrift;
      while (fs > 17 && ctx.measureText(st).width > SP_B - 60) { fs--; ctx.font = '800 ' + fs + 'px ' + schrift; }
      if (ctx.measureText(st).width > SP_B - 60) {
        ctx.font = '800 14px ' + schrift;
        umbrechen(ctx, st, SP_B - 60).slice(0, 2).forEach((z, k) => ctx.fillText(z, sx + 30, sy + 32 + k * 16));
      } else ctx.fillText(st, sx + 30, sy + 32 + (26 - fs) * .6);
      ctx.textBaseline = 'alphabetic';
    }
  }
  /* Gruppen: Rahmen unter den Zetteln, Titel darüber */
  const gruppen = gruppenRahmen(stand.meta, liste.map((n, i) => [i, n]));
  ctx.save();
  ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 4; ctx.setLineDash([12, 8]);
  gruppen.forEach(r => ctx.strokeRect(r.x + ox, r.y + oy, r.w, r.h));
  ctx.restore();
  liste.forEach(n => {
    const x = n.x + ox, y = n.y + oy;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.fillStyle = farbe(n.farbe);
    ctx.fillRect(x, y, ZW, ZH);
    ctx.restore();
    let fs = 30, zeilen;
    do {
      ctx.font = '400 ' + fs + 'px ' + schrift;
      zeilen = umbrechen(ctx, n.text.trim(), ZW - 24);
      /* Wörter möglichst nicht zerteilen: erst verkleinern */
      const wortZuLang = fs > 12 && n.text.split(/\s+/).some(w => ctx.measureText(w).width > ZW - 24);
      if (!wortZuLang && zeilen.length * fs * 1.22 <= ZH - 24 - (stimmen(n) ? 22 : 0)) break;
      fs--;
    } while (fs > 9);
    const hoehe = zeilen.length * fs * 1.22;
    ctx.fillStyle = '#1c1c1c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    zeilen.forEach((z, i) => ctx.fillText(z, x + ZW / 2, y + ZH / 2 - hoehe / 2 + fs * 1.22 * (i + .5), ZW - 20));
    const st = stimmen(n);
    if (st) {
      ctx.font = '800 15px ' + schrift;
      ctx.textAlign = 'left';
      ctx.fillText('● ' + st, x + 8, y + ZH - 12);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  });
  gruppen.forEach(r => {
    ctx.font = '800 22px ' + schrift;
    let t = r.titel || 'Gruppe';
    while (t.length > 1 && ctx.measureText(t).width > r.w - 56) t = t.slice(0, -1);
    const x = r.x + ox + 14, y = r.y + oy - 20;
    ctx.fillStyle = '#1c1c1c'; ctx.fillRect(x, y, ctx.measureText(t).width + 28, 34);
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(t, x + 14, y + 18); ctx.textBaseline = 'alphabetic';
  });
  return c;
}

const dateiname = endung => ((stand.meta && stand.meta.titel) || 'Feedbackboard').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '.' + endung;

function exportiereBild() {
  const c = stand.meta && boardBild(3200);
  if (!c) return toast('Es gibt noch keine beschrifteten Zettel.');
  c.toBlob(blob => {
    if (!blob) return toast('Das Bild ist zu gross für diesen Browser. Bitte als PDF exportieren.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = dateiname('png');
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
}

function exportierePdf() {
  const c = stand.meta && boardBild(2400);
  if (!c) return toast('Es gibt noch keine beschrifteten Zettel.');
  const esc = t => String(t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
  const gruppen = new Map();
  Object.values(stand.meta.bloecke || {}).forEach(b => gruppen.set(b, []));
  const weitere = [];
  sichtbareZettel().forEach(n => { const b = blockVon(n); (b && gruppen.get(b) || weitere).push(n); });
  let liste = '';
  const abschnitt = (titel, fb, notes) => {
    if (!notes.length) return;
    notes.sort((a, b) => stimmen(b) - stimmen(a));
    liste += '<h2><span class="chip" style="background:' + fb + '"></span>' + esc(titel) + ' <small>(' + notes.length + ')</small></h2><ul>'
      + notes.map(n => '<li>' + esc(n.text.trim()).replace(/\n/g, '<br>') + (stimmen(n) ? ' <b>● ' + stimmen(n) + '</b>' : '') + '</li>').join('') + '</ul>';
  };
  for (const [b, notes] of gruppen) abschnitt(b.text || 'Ohne Beschriftung', farbe(b.farbe), notes);
  abschnitt('Weitere Zettel', '#ddd', weitere);
  const titel = esc(stand.meta.titel || 'Feedbackboard');
  const w = window.open('', '_blank');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  w.document.write('<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>' + titel + '</title><link rel="stylesheet" href="' + new URL('../schriften/schrift.css', location.href).href + '"><style>'
    + "body{font-family:'IBM Plex Sans','DejaVu Sans',Verdana,sans-serif;color:#1c1c1c;margin:0;font-size:10pt}"
    + 'img{display:block;max-width:100%;max-height:17.5cm;margin:0 auto;object-fit:contain}'
    + '.seite{page-break-after:always}h1{font-size:11pt;text-transform:uppercase;margin:0 0 .2cm;letter-spacing:.02em}'
    + 'h2{font-size:10.5pt;margin:.45cm 0 .1cm;display:flex;align-items:center;gap:.2cm;break-after:avoid}h2 small{font-weight:400;opacity:.6}'
    + '.chip{display:inline-block;width:.45cm;height:.32cm;border-radius:1px;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + 'ul{margin:0;padding-left:.55cm;line-height:1.35}li{margin:.06cm 0;break-inside:avoid}'
    + '@page{size:A4 landscape;margin:1.5cm 1.8cm}@media screen{body{max-width:26cm;margin:1.5cm auto;padding:0 1cm}}'
    + '</style></head><body><div class="seite"><img alt="Board" src="' + c.toDataURL('image/png') + '"></div>'
    + '<h1>' + titel + '</h1>' + liste + '</body></html>');
  w.document.close();
  setTimeout(() => w.document.fonts.ready.then(() => { try { w.focus(); w.print(); } catch (e) {} }), 600);
}

/* ── Meine Boards ─────────────────────────────────────────── */
function zeichneListe() {
  const liste = meineBoards();
  $('liste').innerHTML = '';
  $('liste-leer').hidden = liste.length > 0;
  liste.forEach(b => {
    const el = document.createElement('div');
    el.className = 'eintrag' + (b.id === boardId ? ' aktiv' : '');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = b.titel || 'Feedbackboard';
    const datum = document.createElement('span');
    datum.className = 'datum';
    datum.textContent = new Date(b.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' });
    name.appendChild(datum);
    const bearb = document.createElement('button');
    bearb.className = 'btn btn-sec btn-klein';
    bearb.textContent = 'Bearbeiten';
    bearb.onclick = () => { location.hash = 'b=' + b.id; window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const oeff = document.createElement('a');
    oeff.className = 'btn btn-sec btn-klein';
    oeff.textContent = 'Öffnen';
    oeff.href = boardLink(b.id);
    oeff.target = '_blank';
    const weg = document.createElement('button');
    weg.className = 'btn btn-sec btn-klein';
    weg.textContent = 'Löschen';
    weg.onclick = async () => {
      if (!confirm('Board «' + (b.titel || 'Feedbackboard') + '» mit allen Zetteln endgültig löschen?')) return;
      try {
        await loescheBoard(b.id);
        vergissBoard(b.id);
        if (b.id === boardId) location.hash = ''; else zeichneListe();
        toast('Board gelöscht.');
      } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
    };
    el.append(name, bearb, oeff, weg);
    $('liste').appendChild(el);
  });
}

/* Erst am Schluss starten, wenn alle Funktionen und Konstanten bereitstehen */
start();
/* Abgelaufene eigene Boards im Hintergrund entfernen */
raeumeAuf().then(ids => {
  ids.forEach(vergissBoard);
  if (ids.length) zeichneListe();
}).catch(() => {});

/* ── Vorlage weitergeben ──────────────────────────────────── */
const blockZahl = n => n === 1 ? '1 Block' : n + ' Blöcke';
vorlageKnopf({
  tool: 'feedbackboard', zeile: $('block-neu').parentElement, klasse: 'btn btn-sec', nicht: 'Zettel, Steuerung',
  holen: () => bloecke.length ? { titel: $('titel').value.trim(), layout, bloecke: bloecke.map(b => ({ farbe: b.farbe, text: b.text.trim() })) } : null,
  dabei: d => 'Titel, ' + blockZahl(d.bloecke.length) + ', Anordnung'
});
markiereVorlage();   // den eben angelegten Knopf gleich richtig setzen
vorlageEmpfang('feedbackboard', d => {
  const liste = (Array.isArray(d.bloecke) ? d.bloecke : []).filter(b => b && FARBEN.some(f => f.id === b.farbe)).slice(0, 6)
    .map(b => ({ id: neueId(6), farbe: b.farbe, text: String(b.text || '').slice(0, 80) }));
  if (!liste.length) return null;
  const inhalt = { titel: String(d.titel || '').slice(0, 120), layout: d.layout === 'spalten' ? 'spalten' : 'frei', bloecke: liste };
  return { inhalt, titel: inhalt.titel || 'Feedbackboard', info: blockZahl(liste.length) };
}, inhalt => {
  if (localStorage.getItem(ENTWURF) && !confirm('Den aktuellen Entwurf durch die Vorlage ersetzen?')) return false;
  localStorage.setItem(ENTWURF, JSON.stringify(inhalt));
  if (boardId) location.hash = ''; else ladeEntwurf();
});
