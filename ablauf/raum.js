/* Ablauf im Raum steuern (Leitung) */
'use strict';
const $ = id => document.getElementById(id);
const raumId = new URLSearchParams(location.search).get('r') || '';

let meta = null, schritte = [], dabei = 0;
let live = null, leitung = false;
let toolboxAuf = false;   // während einer Aktivität von Hand geöffnet
let pruefung = null, versucht = null;
let nebenAuf = null, zaehlTimer = null;

const laeuft = () => meta.pos >= 0 && meta.pos < schritte.length && !meta.pause;
const mitLink = () => new URL('mit.html?r=' + raumId, location.href).href;

function melde(text) {
  $('raum').hidden = true;
  $('meldung').hidden = false;
  $('meldung').firstElementChild.textContent = text;
}

async function starte() {
  if (!RAUM_ID.test(raumId)) return melde('Dieser Link ist unvollständig.');
  let ich;
  try { ich = await raumKennung(); } catch (e) { return melde(e.message); }
  live = raumVerbinde(raumId, {
    beiAenderung: async baum => {
      meta = baum.meta || null;
      if (!meta) return melde('Diesen Ablauf gibt es nicht (mehr).');
      if (!leitung) {
        pruefung = pruefung || pruefeLeitung(ich);
        leitung = await pruefung;
        if (!meta) return;
        if (!leitung) return melde('Zum Steuern braucht dieses Gerät den Steuerungs-Link.');
      }
      schritte = schrittListe(baum);
      dabei = Object.keys(baum.da || {}).length;
      zeichne();
    },
    beiStatus: (text, ok) => { if (!ok) toast(text); }
  });
}

/* Mit Steuerungs-Link («#k=…») zuerst den Schlüssel einlösen */
async function pruefeLeitung(ich) {
  const k = (location.hash.match(/k=([a-z0-9]{16,40})/) || [])[1];
  if (k) {
    history.replaceState(null, '', location.pathname + location.search);
    try { if (await werdeRaumLeitung(raumId, k, meta)) return true; } catch (e) {}
  }
  return binRaumLeitung(raumId, meta, ich);
}

/* Position (und Pause) setzen */
function gehe(pos, pause = false) {
  toolboxAuf = false;
  pos = Math.max(-1, Math.min(pos, schritte.length));
  const aendern = { pos, pause };
  const s = schritte[pos], rest = meta.uhr;
  if (pos === meta.pos && pause) {          // Pause: Restzeit merken (negativ)
    if (rest > 0) aendern.uhr = -Math.max(1, rest - Date.now());
  } else if (pos === meta.pos && meta.pause) {   // Fortsetzen
    if (rest < 0) aendern.uhr = Date.now() - rest;
  } else if (s && s.min) aendern.uhr = Date.now() + s.min * 60000;
  else if (rest) aendern.uhr = null;
  live.ergaenze('meta', aendern);
}

/* ── Nebenbei: Fragenwand und Warteschlange ───────────────── */
const neben = NEBEN.map(n => {
  const knopfAuf = document.createElement('button'), beamer = document.createElement('button'), seite = document.createElement('iframe');
  knopfAuf.className = beamer.className = 'btn btn-sec btn-klein';
  knopfAuf.id = n.wahl + '-btn';
  beamer.id = n.wahl + '-beamer-btn';
  seite.id = n.wahl + '-seite';
  seite.className = 'eingebettet';
  seite.title = n.titel;
  $('neben-knoepfe').append(knopfAuf, beamer);
  $('neben-seiten').append(seite);
  const x = { ...n, knopfAuf, beamer, seite, zahl: 0 };
  knopfAuf.addEventListener('click', () => { nebenAuf = nebenAuf === x ? null : x; zeichne(); });
  /* Auf dem Beamer ist höchstens eines davon */
  beamer.addEventListener('click', () => {
    const an = !meta[n.zeigen], aendern = {};
    NEBEN.forEach(m => { if (meta[m.zeigen]) aendern[m.zeigen] = false; });
    aendern[n.zeigen] = an;
    live.ergaenze('meta', aendern);
  });
  return x;
});

document.querySelectorAll('iframe').forEach(f => f.addEventListener('load', () => {
  const b = f.contentDocument && f.contentDocument.body;
  if (!b) return;
  const passe = () => { if (b.offsetHeight) f.style.height = b.offsetHeight + 'px'; };
  new ResizeObserver(passe).observe(b);
}));

/* Offene Einträge als Zahl am Knopf */
function beschrifte(x) { x.knopfAuf.textContent = x.knopf + (x.zahl ? ' (' + x.zahl + ')' : ''); }
async function zaehle() {
  for (const x of neben) {
    const id = meta[x.id];
    if (!id) continue;
    const art = ARTEN[x.typ];
    let e = {};
    try {
      if (!DB_URL) e = (JSON.parse(localStorage.getItem(art.test(id))) || {})[x.eintraege] || {};
      else e = await dbHole(art.sammlung + '/' + id + '/' + x.eintraege) || {};
    } catch (f) { continue; }
    x.zahl = Object.values(e).filter(v => v && x.offen(v)).length;
    beschrifte(x);
  }
}

function zeichneNeben() {
  for (const x of neben) {
    const id = meta[x.id], auf = !!id && nebenAuf === x;
    x.knopfAuf.hidden = x.beamer.hidden = !id;
    beschrifte(x);
    x.knopfAuf.setAttribute('aria-pressed', auf);
    x.beamer.setAttribute('aria-pressed', !!meta[x.zeigen]);
    x.beamer.textContent = meta[x.zeigen] ? x.titel + ' vom Beamer nehmen' : x.titel + ' auf den Beamer';
    x.seite.hidden = !auf;
    if (auf) zeigeSeite(x.seite, ARTEN[x.typ].seite + 'index.html?imraum=1#' + ARTEN[x.typ].hash + '=' + id);
    else if (x.seite.dataset.ziel) { x.seite.dataset.ziel = ''; x.seite.src = 'about:blank'; }   // geschlossen: Verbindung freigeben
  }
  if (NEBEN.some(n => meta[n.id]) && !zaehlTimer) { zaehlTimer = setInterval(zaehle, 8000); zaehle(); }
}

/* ── Timer ────────────────────────────────────────────────── */
function zeichneUhr() {
  if (!meta || $('uhr').hidden) return;
  $('uhr-zeit').textContent = meta.uhr ? uhrText(meta.uhr) : '';
}
function setzeUhr(wert) { live.ergaenze('meta', { uhr: wert }); }
[1, 2, 3, 5, 10].forEach(n => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.textContent = n + ' Min';
  b.addEventListener('click', () => setzeUhr(Date.now() + n * 60000));
  $('uhr-start').appendChild(b);
});
$('uhr-plus').addEventListener('click', () => setzeUhr(Math.max(meta.uhr, Date.now()) + 60000));
$('uhr-aus').addEventListener('click', () => setzeUhr(null));
setInterval(zeichneUhr, 250);

/* Eingebettete Seite: nur bei neuem Ziel laden, Höhe folgt dem Inhalt */
function zeigeSeite(rahmen, ziel) {
  if (rahmen.dataset.ziel === ziel) return;
  rahmen.dataset.ziel = ziel;
  rahmen.style.height = '30rem';
  rahmen.src = ziel;
}


let ziehtChips = false;
function zeichne() {
  $('raum').hidden = false;
  $('meldung').hidden = true;
  $('name').textContent = meta.name;
  document.title = meta.name + ' · Ablauf';
  $('dabei').textContent = dabei;
  $('code').textContent = meta.code || 'QR-Code';
  const qr = meta.qr !== false;
  $('qr-btn').setAttribute('aria-pressed', qr);
  $('qr-btn').textContent = qr ? 'QR-Code auf Beamer ausblenden' : 'QR-Code auf Beamer einblenden';

  const n = schritte.length, pos = meta.pos, jetzt = schritte[pos];
  zeichneChips();

  const w = $('weiter-btn');
  w.hidden = pos >= n;
  w.textContent = meta.pause && jetzt ? 'Fortsetzen: ' + ARTEN[jetzt.typ].name + ' →'
    : pos < 0 ? 'Starten: ' + (schritte[0] ? ARTEN[schritte[0].typ].name : '') + ' →'
    : pos >= n - 1 ? 'Ablauf beenden' : 'Weiter: ' + ARTEN[schritte[pos + 1].typ].name + ' →';
  $('zurueck-btn').disabled = pos < 0;
  $('pause-btn').hidden = !laeuft();
  $('ende-btn').hidden = pos >= n - 1;   // beim letzten Schritt übernimmt «Weiter»
  const beendet = n > 0 && pos >= n;
  $('ende').hidden = !beendet;
  $('lage').hidden = beendet;
  $('toolbox-btn').hidden = !(laeuft() || beendet) || !meta.toolbox;
  $('toolbox-btn').setAttribute('aria-pressed', toolboxAuf);

  /* Nach dem Ende erst auf Wunsch, sonst sieht es aus, als liefe es weiter */
  const zeigeToolbox = meta.toolbox && (toolboxAuf || (!laeuft() && !beendet));
  $('lage').textContent = laeuft() ? 'Jetzt: ' + ARTEN[jetzt.typ].name
    : (pos < 0 ? 'Noch nicht gestartet' : 'Pause') + (meta.toolbox ? ' · Toolbox' : '');

  const text = laeuft() && !jetzt.id;   // Check-in und Auftrag
  $('checkin').hidden = !text;
  $('checkin-andere').hidden = !text || jetzt.typ !== 'checkin';
  if (text) $('checkin-frage').textContent = jetzt.frage || jetzt.titel;

  $('uhr').hidden = !laeuft();
  $('uhr-start').hidden = !!meta.uhr;
  $('uhr-laeuft').hidden = !meta.uhr;
  zeichneUhr();

  zeichneNeben();

  /* Aktivität: die Vorbereitungsseite des Tools, auf die Steuerung reduziert */
  const art = jetzt && ARTEN[jetzt.typ];
  let mitSeite = laeuft() && !!jetzt.id;
  /* Auf einem anderen Gerät angelegt: zuerst die Leitung der Sitzung übernehmen */
  const offen = fehlendeSitzungen(sitzungen(meta, schritte));
  if (offen.length && versucht !== offen.map(s => s.id).join()) {
    versucht = offen.map(s => s.id).join();
    if (mitSeite && offen.some(s => s.id === jetzt.id)) mitSeite = false;
    uebernimmSitzungen(raumId, sitzungen(meta, schritte)).catch(() => false).then(ok => {
      if (!ok) toast('Nicht alle Schritte lassen sich hier einstellen. Den Steuerungs-Link neu kopieren.', 5000);
      zeichne();
    });
  }
  $('aktivitaet').hidden = !mitSeite;
  if (mitSeite) zeigeSeite($('aktivitaet'), art.seite + 'index.html?imraum=1#' + art.hash + '=' + jetzt.id);
  /* Die Toolbox bleibt geladen, damit z. B. ein Timer weiterläuft */
  $('toolbox').hidden = !zeigeToolbox;
  if (meta.toolbox) zeigeSeite($('toolbox'), '../toolbox/index.html?imraum=1');
}

function zeichneChips() {
  if (ziehtChips) return;
  const box = $('chips');
  const stand = JSON.stringify([meta.pos, schritte.map(s => s.typ + (s.id || ''))]);
  if (box.dataset.stand === stand) return;
  box.dataset.stand = stand;
  box.innerHTML = '';
  schritte.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'chip' + (i < meta.pos ? ' fertig' : i === meta.pos ? ' an' : '');
    b.dataset.nr = i;
    b.style.setProperty('--c', ARTEN[s.typ].farbe);
    b.style.setProperty('--cf', schriftAuf(s.typ));
    b.textContent = (i < meta.pos ? '✓ ' : '') + ARTEN[s.typ].name;
    b.title = s.titel || '';
    b.addEventListener('click', () => gehe(i));
    box.appendChild(b);
  });
}

/* Schritte umordnen; der laufende Schritt bleibt der laufende */
sortierbar($('chips'), {
  fertig: reihe => {
    const jetzt = schritte[meta.pos];
    const neu = reihe.map(i => schritte[i]);
    const pos = jetzt ? neu.indexOf(jetzt) : meta.pos;
    $('chips').dataset.stand = '';
    raumSchreibe({ ['raeume/' + raumId + '/schritte']: neu, ['raeume/' + raumId + '/meta/pos']: pos })
      .then(() => { if (!DB_URL) return; schritte = neu; meta.pos = pos; zeichne(); })
      .catch(e => toast('Nicht gespeichert (' + e.message + ').'));
  }
});

$('weiter-btn').addEventListener('click', () => gehe(meta.pause && schritte[meta.pos] ? meta.pos : meta.pos + 1));
$('zurueck-btn').addEventListener('click', () => gehe(meta.pos - 1));
$('pause-btn').addEventListener('click', () => gehe(meta.pos, true));
$('ende-btn').addEventListener('click', () => { if (confirm('Ablauf beenden? Die Ergebnisse bleiben.')) gehe(schritte.length); });
$('toolbox-btn').addEventListener('click', () => { toolboxAuf = !toolboxAuf; zeichne(); });
$('qr-btn').addEventListener('click', () => live.ergaenze('meta', { qr: meta.qr === false }));
$('checkin-andere').addEventListener('click', () => {
  const s = schritte[meta.pos];
  live.ergaenze('schritte/' + meta.pos, { frage: checkinFrage(s, s.frage) });
});
$('beamer-btn').addEventListener('click', () => {
  const w = window.open('beamer.html?r=' + raumId, 'ablauf-beamer-' + raumId, 'popup,width=1280,height=800');
  if (!w) toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  else w.focus();
});
$('code-btn').addEventListener('click', () => {
  $('overlay-titel').textContent = meta.name;
  const bild = new Image();
  bild.alt = 'QR-Code zum Ablauf';
  bild.src = qrDatenUrl(mitLink());
  $('overlay-bild').replaceChildren(bild);
  $('overlay-code').hidden = !meta.code;
  if (meta.code) $('overlay-code').replaceChildren('Code auf ' + kurzcodeAdresse(), codeFett(meta.code));
  $('overlay').classList.toggle('mit-code', !!meta.code);
  $('overlay').classList.add('offen');
});
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });

/* ── Schritt spontan ergänzen ─────────────────────────────── */
let neuer = null;
SCHRITT_ARTEN.forEach(typ => {
  const b = knopf('btn btn-sec btn-klein dazu-knopf', ARTEN[typ].name, () => waehleNeu(typ));
  b.style.setProperty('--c', ARTEN[typ].farbe);
  b.style.setProperty('--cf', schriftAuf(typ));
  b.dataset.typ = typ;
  $('neu-arten').appendChild(b);
});
function waehleNeu(typ) {
  neuer = neuerSchritt(typ);
  $('neu-arten').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.typ === typ));
  $('neu-felder').innerHTML = '';
  zeichneFelder($('neu-felder'), neuer);
  $('neu-ok').hidden = false;
}
function schliesseNeu() {
  neuer = null;
  $('neu').hidden = true;
  $('neu-felder').innerHTML = '';
  $('neu-ok').hidden = true;
  $('neu-arten').querySelectorAll('button').forEach(b => b.removeAttribute('aria-pressed'));
}
$('dazu-btn').addEventListener('click', () => {
  if (!$('neu').hidden) return schliesseNeu();
  if (schritte.length >= 20) return toast('Höchstens 20 Schritte.');
  $('neu').hidden = false;
});
$('neu-abbrechen').addEventListener('click', schliesseNeu);
$('neu-ok').addEventListener('click', async () => {
  const m = mangelVon(neuer);
  if (m) return toast(m, 4000);
  $('neu-ok').disabled = true;
  try {
    if (neuer.typ === 'checkin') neuer.frage = checkinFrage(neuer);
    const ich = await raumKennung(), aenderungen = {};
    const t = neueSitzung(neuer, ich, Date.now(), aenderungen);
    /* Nach dem laufenden Schritt; vor dem Start und nach dem Ende am Schluss */
    const pos = meta.pos, n = schritte.length;
    const stelle = pos >= 0 && pos < n ? pos + 1 : n;
    const neu = schritte.slice();
    neu.splice(stelle, 0, t.schritt);
    aenderungen['raeume/' + raumId + '/schritte'] = neu;
    /* War der Ablauf beendet, wartet der neue Schritt in der Pause */
    if (pos >= n) aenderungen['raeume/' + raumId + '/meta/pause'] = true;
    await raumSchreibe(aenderungen);
    t.merke();
    /* Schlüssel für weitere Geräte hinterlegen */
    if (DB_URL && t.k) raumSchreibe({ ['raum-schluessel/' + raumId + '/' + t.schritt.id]: t.k }).catch(() => {});
    if (!DB_URL) { schritte = neu; if (pos >= n) meta.pause = true; }
    schliesseNeu();
    $('chips').dataset.stand = '';
    zeichne();
    toast(ARTEN[t.schritt.typ].name + ' ergänzt.');
  } catch (e) { toast('Nicht gespeichert (' + e.message + ').', 4000); }
  $('neu-ok').disabled = false;
});

$('leitung-btn').addEventListener('click', async () => {
  let link;
  try { link = await steuerungsLink(raumId, meta, schritte); }
  catch (e) { return toast('Der Steuerungs-Link konnte nicht erstellt werden (' + e.message + ').', 4000); }
  try { await navigator.clipboard.writeText(link); toast('Steuerungs-Link kopiert. Gut aufbewahren!'); }
  catch (e) { prompt('Steuerungs-Link (gut aufbewahren):', link); }
});
$('ergebnis-btn').href = 'ergebnisse.html?r=' + raumId;

starte();
