/* Ablauf auf dem eigenen Gerät: einmal beitreten, dann folgt die Seite der Leitung */
'use strict';
const $ = id => document.getElementById(id);
const raumId = new URLSearchParams(location.search).get('r') || '';
let offen = null, letzterBaum = {}, uhrEnde = 0;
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
  const seite = laeuft && !!s.id;
  /* Die Seite bittet, offen zu bleiben (Brief: Code noch nicht gesichert) */
  const haelt = !!(rahmen.dataset.ziel && rahmen.contentDocument && rahmen.contentDocument.body && rahmen.contentDocument.body.dataset.halten);
  rahmen.hidden = !seite && !haelt;
  $('warten').hidden = seite || haelt;
  /* Was nebenbei läuft, liegt über der Aktivität; diese bleibt geladen */
  const da = NEBEN.filter(x => meta && meta[x.id] && meta.pos < n);
  if (!da.includes(offen)) offen = null;
  const leiste = $('neben-knoepfe');
  leiste.hidden = !da.length;
  leiste.replaceChildren(...(offen ? [offen] : da).map(x => {
    const k = document.createElement('button');
    k.type = 'button';
    k.id = x.wahl + '-btn';
    k.textContent = offen ? '← Zurück' : x.geraet;
    k.addEventListener('click', () => { offen = offen ? null : x; zeichne(letzterBaum); });
    return k;
  }));
  const extra = $('nebenbei');
  extra.hidden = !offen;
  if (!offen && extra.dataset.ziel) { extra.dataset.ziel = ''; extra.src = 'about:blank'; }
  if (offen) {
    rahmen.hidden = $('warten').hidden = true;
    const ziel = ARTEN[offen.typ].seite + ARTEN[offen.typ].teil + meta[offen.id] + '&ablauf=1';
    if (extra.dataset.ziel !== ziel) { extra.dataset.ziel = ziel; extra.src = ziel; }
  }
  $('stelle').textContent = laeuft ? (meta.pos + 1) + ' / ' + n + ' · ' + ARTEN[s.typ].name : 'Holodeck';
  document.body.classList.toggle('ruht', !laeuft);
  document.body.style.setProperty('--grund', laeuft ? ARTEN[s.typ].farbe : '#26282b');
  document.body.style.color = laeuft && ARTEN[s.typ].schrift ? ARTEN[s.typ].schrift : '';

  uhrEnde = laeuft && s.typ === 'auftrag' ? meta.uhr || 0 : 0;
  zeichneUhr();
  if (haelt) return;
  if (seite) {
    const ziel = ARTEN[s.typ].seite + ARTEN[s.typ].teil + s.id + '&ablauf=1';
    if (rahmen.dataset.ziel !== ziel) { rahmen.dataset.ziel = ziel; rahmen.src = ziel; }
  } else if (laeuft && s.typ === 'auftrag') zeigeWarten(s.titel, s.frage || '');
  else if (laeuft) zeigeWarten(s.frage, s.titel);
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

function zeichneUhr() {
  $('zeit').hidden = !uhrEnde;
  if (uhrEnde) $('zeit').textContent = uhrText(uhrEnde);
}
setInterval(zeichneUhr, 250);

addEventListener('message', e => { if (e.origin === location.origin && e.data === 'frei') zeichne(letzterBaum); });

starte();
