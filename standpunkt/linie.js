'use strict';
const sitzungId = (param.get('s') || '').toLowerCase();
let ich = null, daten = { meta: null, punkte: {} };
let gewaehlt = null;       // Reglerstand, noch nicht gesetzt
let rundeZuletzt = 0;
let geschrieben = null;    // Begründung im Feld, noch nicht gesetzt

const meiner = () => daten.punkte[ich] || {};
const feld = () => daten.meta.runde === 2 ? 'b' : 'a';

$('regler').addEventListener('input', () => { gewaehlt = Number($('regler').value); zeichneTeilnahme(); });
$('warum').addEventListener('input', () => { geschrieben = $('warum').value; zeichneTeilnahme(); });
/* In der 2. Runde beginnt das Feld leer, bis neu gesetzt ist */
const gesetztWarum = () => meiner()[feld()] !== undefined ? meiner().w || '' : '';
const feldWarum = () => (geschrieben ?? gesetztWarum()).replace(/\s+/g, ' ').trim().slice(0, MAX_WARUM);
$('formular').addEventListener('submit', async e => {
  e.preventDefault();
  if (!ich || daten.meta.zeigen) return;
  const wert = Number($('regler').value);
  const pfad = 'standpunkte/' + sitzungId + '/punkte/' + ich + '/';
  const werte = { [pfad + feld()]: wert };
  /* «w» nur anfassen, wenn es etwas zu schreiben oder zu entfernen gibt */
  if (daten.meta.begruendung === true && (feldWarum() || meiner().w)) werte[pfad + 'w'] = feldWarum() || null;
  const ok = await speichere(werte);
  if (!ok) return toast('Nicht gespeichert. Bitte nochmals versuchen.');
  gewaehlt = null;
  geschrieben = null;
  zeichneTeilnahme();
});
addEventListener('resize', () => beamer && daten.meta && zeichneBeamer());

(async () => {
  if (!SITZUNG_ID.test(sitzungId)) return melde('Dieser Link ist unvollständig. Bitte den Link oder QR-Code der Leitung verwenden.');
  try { ich = await meineKennung(); } catch (e) { beiStatus('Anmeldung fehlgeschlagen', false); }
  verfolge('standpunkte/' + sitzungId, { beiStatus, beiAenderung: baum => {
    daten = { meta: baum.meta || null, punkte: baum.punkte || {} };
    if (!daten.meta) return melde('Diese Standpunkt-Linie gibt es nicht (mehr).');
    zeigeInhalt();
    const m = daten.meta;
    raumMeta(m);
    zeigeDarstellung(m);
    document.title = m.frage + ' · Standpunkt-Linie';
    $('titel').textContent = m.frage;
    qr = { link: raumLink(new URL('linie.html?s=' + sitzungId, location.href).href), code: m.code, titel: m.frage, beschreibung: 'zur Standpunkt-Linie' };
    if (beamer) zeichneBeamer(); else zeichneTeilnahme();
  } });
})();

function zeichneTeilnahme() {
  const m = daten.meta, mein = meiner();
  if (m.runde !== rundeZuletzt) { rundeZuletzt = m.runde; gewaehlt = null; geschrieben = null; }
  const gesetzt = mein[feld()];
  const stand = gewaehlt ?? gesetzt ?? mein.a ?? 5;
  $('formular').hidden = false;
  $('regler').value = stand;
  $('regler').disabled = !!m.zeigen;
  $('setzen-btn').hidden = !!m.zeigen;
  const an = m.begruendung === true;
  $('warum-teil').hidden = !an || !!m.zeigen;
  if (document.activeElement !== $('warum')) $('warum').value = geschrieben ?? gesetztWarum();
  $('setzen-btn').disabled = !ich || (gesetzt !== undefined && stand === gesetzt && (!an || feldWarum() === gesetztWarum()));
  $('hinweis').textContent = m.zeigen ? 'Das Ergebnis ist auf dem Beamer.'
    : gesetzt !== undefined ? 'Gesetzt. Du kannst noch ändern.'
    : m.runde === 2 ? '2. Runde: Wo stehst du jetzt?' : 'Anonym.';
}

function zeichneBeamer() {
  const m = daten.meta, liste = punkteListe(daten.punkte), flaeche = $('flaeche');
  $('formular').hidden = true;
  flaeche.hidden = false;
  einzeilig($('titel'), .5);
  const leer = !ersteRunde(liste).length && m.runde !== 2;
  beitrittsBuehne(leer && m.qr !== false, { titel: m.frage, link: qr.link, code: m.code, beschreibung: qr.beschreibung });
  zeigeQrEcke(m.qr !== false && (!leer || imRaum));
  if (!m.zeigen || !ersteRunde(liste).length) {
    const n = m.runde === 2 ? liste.filter(p => istPunkt(p.b)).length : ersteRunde(liste).length;
    const warte = document.createElement('div');
    warte.className = 'warte';
    warte.innerHTML = '<div class="warte-zahl"></div><div class="warte-einheit"></div><p class="warte-satz">Das Ergebnis wird später aufgedeckt.</p>';
    warte.firstChild.textContent = n;
    warte.children[1].textContent = m.runde === 2 ? 'neu gesetzt' : n === 1 ? 'Punkt gesetzt' : 'Punkte gesetzt';
    const svg = flaeche.querySelector('svg:not(.blase)');
    if (svg) SV.vergiss(svg);
    flaeche.replaceChildren(warte);
    return;
  }
  let svg = flaeche.querySelector('svg:not(.blase)');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1520 700');
    svg.setAttribute('role', 'img');
    flaeche.replaceChildren(svg);
  }
  svg.setAttribute('aria-label', 'Verteilung der Punkte zwischen Nein und Ja');
  SV.zeichne(svg, { ansicht: ansichtVon(m), runde: m.runde === 2 ? 2 : 1, paare: paare(liste), erste: ersteRunde(liste), links: 'Nein', rechts: 'Ja', marke: m.frage, darstellung: m.darstellung });
  zeichneBlase(flaeche, m);
}

/* Die gewählte Begründung als Sprechblase über dem Punkt der Person */
function zeichneBlase(flaeche, m) {
  flaeche.querySelector('.blase')?.remove();
  const b = m.begruendung === true && m.blase ? begruendungen(daten.punkte, m.runde).find(x => x.uid === m.blase) : null;
  if (!b) return;
  const NS = 'http://www.w3.org/2000/svg';
  const neu = (name, werte) => { const e = document.createElementNS(NS, name); for (const k in werte) e.setAttribute(k, werte[k]); return e; };
  const svg = neu('svg', { viewBox: '0 0 1520 700', class: 'blase', 'aria-live': 'polite' });
  flaeche.appendChild(svg);
  const zeilen = [''];
  ('«' + b.text + '»').split(' ').flatMap(w => w.match(/.{1,34}/g) || []).forEach(w => {
    const z = zeilen[zeilen.length - 1];
    if (z && (z + ' ' + w).length > 36) zeilen.push(w);
    else zeilen[zeilen.length - 1] = z ? z + ' ' + w : w;
  });
  const text = neu('text', { 'font-size': 46, 'text-anchor': 'middle', fill: 'var(--grund)' });
  zeilen.forEach(z => { const t = neu('tspan', {}); t.textContent = z; text.appendChild(t); });
  svg.appendChild(text);
  /* Fusspunkt auf der Linie der Ansicht; die Strömung hat keine, dort steht die Blase ohne Spitze */
  const achse = m.ansicht === 'stroemung' && m.runde === 2 ? null : ansichtVon(m) === 'huegel' ? 591 : m.runde !== 2 ? 564 : m.ansicht === 'wege' ? 540 : 584;
  const x = 150 + b.v * 130, r = 40, oben = 14, h = zeilen.length * 58 + 56;
  const w = Math.max(360, Math.ceil(Math.max(...[...text.children].map(t => t.getComputedTextLength()))) + 110);
  const li = achse === null ? 760 - w / 2 : Math.max(10, Math.min(1510 - w, x - w / 2)), re = li + w, un = oben + h;
  [...text.children].forEach((t, i) => { t.setAttribute('x', li + w / 2); t.setAttribute('y', oben + 72 + i * 58); });
  const fuss = Math.max(li + r + 30, Math.min(re - r - 30, x));
  const spitze = achse === null ? '' : `H${fuss + 30} L${x} ${un + 50} L${fuss - 30} ${un}`;
  if (achse !== null) {
    svg.insertBefore(neu('line', { x1: x, x2: x, y1: un + 46, y2: achse, stroke: 'var(--fg)', 'stroke-width': 5, 'stroke-dasharray': '2 14', 'stroke-linecap': 'round' }), text);
    svg.insertBefore(neu('circle', { cx: x, cy: achse, r: 17, fill: 'var(--fg)', stroke: 'var(--grund)', 'stroke-width': 6 }), text);
  }
  svg.insertBefore(neu('path', { d: `M${li + r} ${oben} H${re - r} a${r} ${r} 0 0 1 ${r} ${r} V${un - r} a${r} ${r} 0 0 1 ${-r} ${r} ${spitze} H${li + r} a${r} ${r} 0 0 1 ${-r} ${-r} V${oben + r} a${r} ${r} 0 0 1 ${r} ${-r} Z`, fill: 'var(--fg)' }), text);
}
