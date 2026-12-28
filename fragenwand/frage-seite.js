'use strict';
const $ = id => document.getElementById(id);
const param = new URLSearchParams(location.search);
const wandId = (param.get('w') || '').toLowerCase();
const beamer = param.get('beamer') === '1';
const NAME_KEY = 'wand-name';
const WARTEND = 'wand-wartend-' + wandId;       // eigene Fragen im Eingang: {fid: {text, name, t}}
document.body.classList.toggle('beamer', beamer);

let ich = null, verbindung = null, pruefTimer = null;
let daten = { meta: null, fragen: {} };
let sortierung = localStorage.getItem('wand-sortierung') === 'neu' ? 'neu' : 'beliebt';
let nurOffen = localStorage.getItem('wand-filter') === 'offen';
let qrEcke = beamer;            // auf dem Beamer steuert die Kontrollseite (meta/qr), Standard: an
let letzteFrage = 0;

const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);
const wartend = () => { try { return JSON.parse(localStorage.getItem(WARTEND)) || {}; } catch (e) { return {}; } };
const speichereWartend = w => { try { localStorage.setItem(WARTEND, JSON.stringify(w)); } catch (e) {} };

$('qr-btn').addEventListener('click', zeigeGross);
$('qr-ecke').addEventListener('click', zeigeGross);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
$('frage-form').addEventListener('submit', e => { e.preventDefault(); stelle(); });
$('frage-text').addEventListener('input', () => { $('zaehler').textContent = $('frage-text').value.length + ' / 500'; });
$('frage-text').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); stelle(); } });
$('name-feld').value = localStorage.getItem(NAME_KEY) || '';
['beliebt', 'neu'].forEach(s => $('sort-' + s).addEventListener('click', () => { sortierung = s; localStorage.setItem('wand-sortierung', s); zeichne(); }));
$('herunter-btn').addEventListener('click', () => sichereFragen(daten.meta, daten.fragen, true));
$('filter-alle').addEventListener('click', () => { nurOffen = false; localStorage.setItem('wand-filter', 'alle'); zeichne(); });
$('filter-offen').addEventListener('click', () => { nurOffen = true; localStorage.setItem('wand-filter', 'offen'); zeichne(); });
addEventListener('resize', () => beamer && einpassen());
setInterval(() => daten.meta && zeichne(), 30000);   // Zeitangaben nachführen

starte();

async function starte() {
  if (!WAND_ID.test(wandId)) return zeigeMeldung('Dieser Link ist unvollständig. Bitte den Link, QR-Code oder Code der Leitung verwenden.');
  try { ich = await meineKennung(); }
  catch (e) { ich = null; beiStatus('Anmeldung fehlgeschlagen', false); }
  verbindung = verbinde('waende/' + wandId, { beiAenderung, beiStatus });
}

function beiStatus(text, ok) {
  $('status').firstElementChild.textContent = text;
  $('status').classList.toggle('aus', !ok);
}

function zeigeMeldung(text) {
  $('meldung').hidden = false;
  $('inhalt').hidden = true;
  $('meldung').firstElementChild.textContent = text;
}

const geschlossen = () => !!daten.meta.gesperrt;

function beiAenderung(baum) {
  raumMeta(baum.meta);
  if (beamer) qrEcke = !(baum.meta && baum.meta.qr === false);
  daten = { meta: baum.meta || null, fragen: baum.fragen || {} };
  if (!daten.meta) return zeigeMeldung('Diese Fragenwand gibt es nicht (mehr). Vielleicht wurde sie gelöscht oder ist abgelaufen.');
  const m = daten.meta;
  $('meldung').hidden = true;
  $('inhalt').hidden = false;
  document.body.classList.toggle('dunkel', m.darstellung === 'dunkel');
  document.querySelector('meta[name=theme-color]').content = m.darstellung === 'dunkel' ? '#36383d' : '#f08a24';
  document.title = (m.titel || 'Fragenwand') + ' · Fragenwand';
  planeZeichnen();
}

/* Viele Änderungen in kurzer Zeit (Klasse stimmt gleichzeitig ab): nur einmal pro Moment neu zeichnen */
let zeichenTimer = null;
function planeZeichnen() {
  if (zeichenTimer) return;
  zeichenTimer = setTimeout(() => { zeichenTimer = null; if (daten.meta) zeichne(); }, 100);
}

function zeichne() {
  const m = daten.meta;
  $('titel').textContent = m.titel || 'Fragenwand';
  $('sperre').hidden = !geschlossen() || beamer;
  const alle = fragenListe(daten.fragen, beamer ? 'beliebt' : sortierung);

  /* Frage stellen (nur Handy) */
  $('stellen').hidden = beamer || geschlossen();
  $('name-feld').hidden = m.anonym !== false;
  $('stellen-hinweis').textContent = (m.anonym !== false ? 'Deine Frage erscheint anonym. ' : 'Der Name ist freiwillig. ')
    + (m.moderation ? 'Die Leitung schaut sie zuerst an, dann wird sie für alle sichtbar.' : 'Sie ist sofort für alle sichtbar.');
  $('senden-btn').disabled = !ich;

  zeichneWartend();

  if (beamer) return zeichneBeamer(alle);
  document.body.classList.remove('fokus');
  const sicht = alle.filter(([, f]) => !nurOffen || !f.beantwortet);
  zeichneListe(sicht, m);
  $('leer').hidden = sicht.length > 0;
  $('leer').textContent = alle.length ? 'Keine offenen Fragen mehr.' : (geschlossen() ? 'Es gibt noch keine Fragen.' : 'Noch keine Fragen. Stell die erste!');
  $('liste-titel').textContent = alle.length ? mz(alle.length, 'Frage', 'Fragen') : 'Fragen';
  $('werkzeug').hidden = alle.length < 2;
  $('herunter-btn').parentElement.hidden = !alle.some(([, f]) => f.antwort);
  ['beliebt', 'neu'].forEach(s => $('sort-' + s).setAttribute('aria-pressed', sortierung === s));
  $('filter-alle').setAttribute('aria-pressed', !nurOffen);
  $('filter-offen').setAttribute('aria-pressed', nurOffen);
}

function zeichneListe(sicht, m) {
  const ol = $('fragen');
  ol.textContent = '';
  sicht.forEach(([fid, f]) => {
    const knoepfe = f.von === ich ? [{ text: 'Löschen', ic: 'eimer', leise: true, klick: () => {
      if (confirm('Deine Frage löschen?')) verbindung.schreibe('fragen/' + fid, null);
    } }] : [];
    ol.appendChild(karteFrage(fid, f, {
      ich, stimmen: m.abstimmen !== false, minus: m.minus === true, beiStimme: (id, wert) => stimme(id, wert, f.kinder), namen: m.anonym === false, knoepfe, auch: true
    }));
  });
}

/* Eigene Fragen, die noch auf Freigabe warten (nur lokal bekannt) */
function zeichneWartend() {
  const w = wartend(), ids = Object.keys(w).filter(fid => !daten.fragen[fid]);
  $('warten-box').hidden = beamer || !ids.length;
  const ol = $('warten');
  ol.textContent = '';
  ids.sort((a, b) => w[b].t - w[a].t).forEach(fid => ol.appendChild(karteFrage(fid, w[fid], {
    ich, wartet: true, namen: false,
    knoepfe: [{ text: 'Zurückziehen', ic: 'eimer', leise: true, klick: async () => {
      const ok = await schreibeWurzel({ ['wand-eingang/' + wandId + '/' + fid]: null }).then(() => true, () => false);
      const neu = wartend(); delete neu[fid]; speichereWartend(neu);
      if (!ok) toast('Das ging nicht.'); zeichne();
    } }]
  })));
  clearTimeout(pruefTimer);
  if (ids.length && !beamer) pruefTimer = setTimeout(pruefeWartend, 5000);
}

/* Ist eine wartende Frage freigegeben (jetzt in der Liste) oder abgelehnt (weg)? */
async function pruefeWartend() {
  const w = wartend();
  let geaendert = false;
  for (const fid of Object.keys(w)) {
    if (daten.fragen[fid]) { delete w[fid]; geaendert = true; continue; }
    try {
      const noch = await liesPfad('wand-eingang/' + wandId + '/' + fid);
      if (noch === null && !daten.fragen[fid]) { delete w[fid]; geaendert = true; toast('Eine deiner Fragen wurde nicht freigegeben.'); }
    } catch (e) {}
  }
  if (geaendert) speichereWartend(w);
  zeichne();
}

async function stelle() {
  if (!ich || !verbindung || geschlossen()) return;
  const text = text1($('frage-text').value, MAX_FRAGE);
  if (!text) { $('frage-text').focus(); return; }
  if (Date.now() - letzteFrage < 3000) return toast('Einen Moment bitte, dann die nächste Frage.');
  letzteFrage = Date.now();
  const m = daten.meta, fid = neueId(12);
  const f = { text, von: ich, t: SERVERZEIT };
  const name = m.anonym === false ? text1($('name-feld').value, MAX_NAME).replace(/\n/g, ' ') : '';
  if (name) { f.name = name; try { localStorage.setItem(NAME_KEY, name); } catch (e) {} }
  $('senden-btn').disabled = true;
  let ok;
  if (m.moderation) {
    ok = await schreibeWurzel({ ['wand-eingang/' + wandId + '/' + fid]: f }).then(() => true, () => false);
    if (ok) { const w = wartend(); w[fid] = { text, von: ich, t: Date.now(), name: name || undefined }; speichereWartend(w); }
  } else ok = await verbindung.schreibe('fragen/' + fid, f);
  $('senden-btn').disabled = !ich;
  if (!ok) { letzteFrage = 0; return toast('Das ging nicht – vielleicht ist die Fragenwand gerade geschlossen.'); }
  $('frage-text').value = '';
  $('zaehler').textContent = '0 / 500';
  if (navigator.vibrate) navigator.vibrate(15);
  toast(m.moderation ? 'Gesendet. Die Leitung schaut sie zuerst an.' : 'Deine Frage ist da.');
  zeichne();
}

function stimme(fid, wert, kinder) {
  if (!ich || !verbindung) return;
  if (navigator.vibrate) navigator.vibrate(10);
  /* Frühere Stimme bei einer zusammengelegten Frage entfernen, sonst bliebe sie stehen */
  (kinder || []).forEach(k => { const s = (daten.fragen[k] || {}).stimmen; if (s && s[ich]) verbindung.schreibe('fragen/' + k + '/stimmen/' + ich, null); });
  verbindung.schreibe('fragen/' + fid + '/stimmen/' + ich, wert).then(ok => { if (!ok) toast('Das ging nicht.'); });
}

/* ── Beamer ───────────────────────────────────────────────── */
function zeichneBeamer(alle) {
  const m = daten.meta;
  const fk = m.fokus && (alle.find(([fid]) => fid === m.fokus) || [])[1];
  document.body.classList.toggle('fokus', !!fk);
  const ol = $('fragen');
  ol.textContent = '';
  $('werkzeug').hidden = true;
  $('liste-titel').hidden = true;
  const offen = alle.filter(([, f]) => !f.beantwortet);
  if (fk) {
    ol.appendChild(karteFrage(m.fokus, fk, { namen: m.anonym === false }));
    $('beamer-zeile').textContent = 'Frage im Fokus';
    $('leer').hidden = true;
  } else {
    /* Die beliebtesten offenen Fragen; was nicht passt, lässt einpassen() weg */
    alle.filter(([, f]) => !f.beantwortet || f.antwort).slice(0, 12).forEach(([fid, f]) => ol.appendChild(karteFrage(fid, f, { namen: m.anonym === false })));
    const erledigt = alle.length - offen.length;
    $('beamer-zeile').textContent = alle.length
      ? mz(offen.length, 'offene Frage', 'offene Fragen') + (erledigt ? ' · ' + erledigt + ' beantwortet' : '') + (m.gesperrt ? ' · geschlossen' : '')
      : (m.gesperrt ? 'Geschlossen' : 'Fragen? Scanne den QR-Code.');
    $('leer').hidden = true;
  }
  beitrittsBuehne(!alle.length && qrEcke && !daten.meta.gesperrt, { titel: daten.meta.titel || 'Fragenwand', link: teilnahmeLink(), code: daten.meta.code, beschreibung: 'zur Fragenwand' });
  zeigeQrEcke(qrEcke);
}

/* Alles so gross wie möglich, ohne Scrollen; was dann noch nicht passt, fällt unten weg */
function einpassen() {
  if (!daten.meta) return;
  const root = document.documentElement;
  const main = $('inhalt');
  const ol = $('fragen');
  const passt = () => (einzeilig($('titel')), true) && main.scrollHeight <= main.clientHeight + 1 && main.scrollWidth <= main.clientWidth + 1;
  Array.from(ol.children).forEach(li => li.hidden = false);
  let s = document.body.classList.contains('fokus') ? 1.4 : 1.2;
  root.style.setProperty('--s', s);
  while (s > .5 && !passt()) {
    s = Math.round((s - .05) * 100) / 100;
    root.style.setProperty('--s', s);
  }
  /* Auch kleinste Schrift zu gross: unterste Fragen ausblenden */
  while (!passt() && ol.children.length > 1) {
    const sichtbar = Array.from(ol.children).filter(li => !li.hidden);
    if (sichtbar.length <= 1) break;
    sichtbar[sichtbar.length - 1].hidden = true;
  }
}

/* ── QR-Code und Kurzcode ─────────────────────────────────── */
const teilnahmeLink = () => raumLink(new URL('frage.html?w=' + wandId, location.href).href);

function qrBild(px) { return qrBildFuer(teilnahmeLink(), 'zur Fragenwand'); }

function zeigeQrEcke(an) {
  qrEcke = an;
  const e = $('qr-ecke');
  if (an && !e.firstChild) { const img = qrBild(480); img.addEventListener('load', () => zeigeQrEcke(qrEcke)); e.appendChild(img); }
  /* Kurzcode unter dem QR-Code, für den Beitritt am Laptop */
  const code = daten.meta && daten.meta.code;
  let el = e.querySelector('.eck-code');
  if (code && !el) { el = document.createElement('div'); el.className = 'eck-code'; e.appendChild(el); }
  if (el && !code) el.remove();
  if (code && el.dataset.code !== code) {
    el.dataset.code = code;
    el.innerHTML = '';
    el.append(kurzcodeAdresse(), codeFett(code));
  }
  e.hidden = !an;
  document.body.style.setProperty('--qr-platz', an ? (e.offsetWidth + 16) + 'px' : '0px');
  einpassen();
}

function zeigeGross() {
  $('overlay-titel').textContent = (daten.meta && daten.meta.titel) || 'Fragenwand';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(800));
  $('overlay-link').textContent = teilnahmeLink();
  const code = daten.meta && daten.meta.code;
  $('overlay').classList.toggle('mit-code', !!code);
  $('overlay-code').hidden = !code;
  $('overlay-code').innerHTML = '';
  if (code) $('overlay-code').append('Code auf ' + kurzcodeAdresse(), codeFett(code));
  $('overlay').classList.add('offen');
}

