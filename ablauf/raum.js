/* Ablauf im Raum steuern (Leitung) */
'use strict';
const $ = id => document.getElementById(id);
const raumId = new URLSearchParams(location.search).get('r') || '';

let meta = null, schritte = [], dabei = 0;
let live = null, leitung = false;
let toolboxAuf = false;   // während einer Aktivität von Hand geöffnet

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
    beiAenderung: baum => {
      meta = baum.meta || null;
      if (!meta) return melde('Diesen Ablauf gibt es nicht (mehr).');
      leitung = !DB_URL || meta.owner === ich;
      if (!leitung) return melde('Gesteuert wird im Browser, in dem der Ablauf gestartet wurde.');
      schritte = schrittListe(baum);
      dabei = Object.keys(baum.da || {}).length;
      zeichne();
    },
    beiStatus: (text, ok) => { if (!ok) toast(text); }
  });
}

/* Position (und Pause) setzen */
function gehe(pos, pause = false) {
  toolboxAuf = false;
  live.ergaenze('meta', { pos: Math.max(-1, Math.min(pos, schritte.length)), pause });
}

/* Eingebettete Seite: nur bei neuem Ziel laden, Höhe folgt dem Inhalt */
function zeigeSeite(rahmen, ziel) {
  if (rahmen.dataset.ziel === ziel) return;
  rahmen.dataset.ziel = ziel;
  rahmen.style.height = '30rem';
  rahmen.src = ziel;
}
document.querySelectorAll('iframe').forEach(f => f.addEventListener('load', () => {
  const b = f.contentDocument && f.contentDocument.body;
  if (!b) return;
  const passe = () => { if (b.offsetHeight) f.style.height = b.offsetHeight + 'px'; };
  new ResizeObserver(passe).observe(b);
}));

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
  $('toolbox-btn').hidden = !laeuft() || !meta.toolbox;
  $('toolbox-btn').setAttribute('aria-pressed', toolboxAuf);

  const zeigeToolbox = meta.toolbox && (!laeuft() || toolboxAuf);
  $('lage').textContent = laeuft() ? 'Jetzt: ' + ARTEN[jetzt.typ].name
    : (pos < 0 ? 'Noch nicht gestartet' : pos >= n ? 'Der Ablauf ist beendet' : 'Pause') + (meta.toolbox ? ' · Toolbox' : '');

  const checkin = laeuft() && jetzt.typ === 'checkin';
  $('checkin').hidden = !checkin;
  if (checkin) $('checkin-frage').textContent = jetzt.frage;

  /* Aktivität: die Vorbereitungsseite des Tools, auf die Steuerung reduziert */
  const art = jetzt && ARTEN[jetzt.typ];
  const mitSeite = laeuft() && jetzt.typ !== 'checkin';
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

starte();
