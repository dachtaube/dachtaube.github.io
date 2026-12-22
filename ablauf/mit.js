/* Ablauf auf dem eigenen Gerät: einmal beitreten, dann folgt die Seite der Leitung */
'use strict';
const $ = id => document.getElementById(id);
const raumId = new URLSearchParams(location.search).get('r') || '';
let wandOffen = false, letzterBaum = {};
let zuletzt = null, wechselTimer = null, gemeldet = false, ich = null, live = null;

function zeigeWarten(titel, text) {
  $('titel').textContent = titel;
  $('text').textContent = text;
}

async function starte() {
  if (!RAUM_ID.test(raumId)) return zeigeWarten('Link unvollständig', 'Bitte den QR-Code noch einmal scannen.');
  try { ich = await raumKennung(); } catch (e) { return zeigeWarten('Keine Verbindung', e.message); }
  live = raumVerbinde(raumId, {
    beiAenderung: zeichne,
    beiStatus: (text, ok) => { $('status').textContent = ok ? 'verbunden' : text; }
  });
}

function zeichne(baum) {
  letzterBaum = baum;
  const meta = baum.meta;
  const schritte = schrittListe(baum), n = schritte.length;
  const s = meta && schritte[meta.pos];
  const laeuft = !!s && !meta.pause;
  if (meta && !gemeldet) {   // «… dabei» auf Beamer und Steuerung
    gemeldet = true;
    live.schreibe('da/' + ich, true);
  }
  const rahmen = $('aktivitaet');
  const seite = laeuft && s.typ !== 'checkin';
  rahmen.hidden = !seite;
  $('warten').hidden = seite;
  /* Die Fragenwand nebenbei liegt über der Aktivität, diese bleibt geladen */
  const mitWand = !!meta && !!meta.wand && meta.pos < n;
  if (!mitWand) wandOffen = false;
  const knopfFragen = $('fragen-btn'), wand = $('wand');
  knopfFragen.hidden = !mitWand;
  knopfFragen.textContent = wandOffen ? '← Zurück' : 'Frage stellen';
  knopfFragen.setAttribute('aria-pressed', wandOffen);
  wand.hidden = !wandOffen;
  if (!wandOffen && wand.dataset.ziel) { wand.dataset.ziel = ''; wand.src = 'about:blank'; }
  if (wandOffen) {
    rahmen.hidden = $('warten').hidden = true;
    const ziel = ARTEN.fragenwand.seite + ARTEN.fragenwand.teil + meta.wand + '&ablauf=1';
    if (wand.dataset.ziel !== ziel) { wand.dataset.ziel = ziel; wand.src = ziel; }
  }
  $('stelle').textContent = laeuft ? (meta.pos + 1) + ' / ' + n + ' · ' + ARTEN[s.typ].name : 'Holodeck';
  document.body.classList.toggle('ruht', !laeuft);
  document.body.style.setProperty('--grund', laeuft ? ARTEN[s.typ].farbe : '#26282b');

  if (seite) {
    const ziel = ARTEN[s.typ].seite + ARTEN[s.typ].teil + s.id + '&ablauf=1';
    if (rahmen.dataset.ziel !== ziel) { rahmen.dataset.ziel = ziel; rahmen.src = ziel; }
  } else if (laeuft) zeigeWarten(s.frage, s.titel);
  else if (!meta) zeigeWarten('Beendet', 'Diesen Ablauf gibt es nicht (mehr).');
  else if (meta.pos >= n) zeigeWarten('Danke!', 'Der Ablauf ist zu Ende.');
  else if (meta.pause) zeigeWarten('Kurze Pause', 'Es geht gleich weiter.');
  else zeigeWarten(meta.name, 'Du bist dabei. Gleich geht’s los.');

  /* Kurzer Hinweis beim Wechsel zur nächsten Aktivität */
  const jetzt = laeuft ? (s.id || s.typ) : null;
  if (jetzt && zuletzt !== null && jetzt !== zuletzt) {
    $('wechsel').querySelector('h2').textContent = 'Weiter: ' + ARTEN[s.typ].name;
    $('wechsel').hidden = false;
    clearTimeout(wechselTimer);
    wechselTimer = setTimeout(() => { $('wechsel').hidden = true; }, 1400);
  }
  if (meta) zuletzt = jetzt || zuletzt || '';
}

$('fragen-btn').addEventListener('click', () => { wandOffen = !wandOffen; zeichne(letzterBaum); });

starte();
