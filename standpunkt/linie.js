'use strict';
const sitzungId = (param.get('s') || '').toLowerCase();
let ich = null, daten = { meta: null, punkte: {} };
let gewaehlt = null;       // Reglerstand, noch nicht gesetzt
let rundeZuletzt = 0;

const meiner = () => daten.punkte[ich] || {};
const feld = () => daten.meta.runde === 2 ? 'b' : 'a';

$('regler').addEventListener('input', () => { gewaehlt = Number($('regler').value); zeichneTeilnahme(); });
$('formular').addEventListener('submit', async e => {
  e.preventDefault();
  if (!ich || daten.meta.zeigen) return;
  const wert = Number($('regler').value);
  const ok = await speichere({ ['standpunkte/' + sitzungId + '/punkte/' + ich + '/' + feld()]: wert });
  if (!ok) return toast('Nicht gespeichert. Bitte nochmals versuchen.');
  gewaehlt = null;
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
  if (m.runde !== rundeZuletzt) { rundeZuletzt = m.runde; gewaehlt = null; }
  const gesetzt = mein[feld()];
  const stand = gewaehlt ?? gesetzt ?? mein.a ?? 5;
  $('formular').hidden = false;
  $('regler').value = stand;
  $('regler').disabled = !!m.zeigen;
  $('setzen-btn').hidden = !!m.zeigen;
  $('setzen-btn').disabled = !ich || (gesetzt !== undefined && stand === gesetzt);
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
    const svg = flaeche.querySelector('svg');
    if (svg) SV.vergiss(svg);
    flaeche.replaceChildren(warte);
    return;
  }
  let svg = flaeche.querySelector('svg');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1520 700');
    svg.setAttribute('role', 'img');
    flaeche.replaceChildren(svg);
  }
  svg.setAttribute('aria-label', 'Verteilung der Punkte zwischen Nein und Ja');
  SV.zeichne(svg, { ansicht: ansichtVon(m), runde: m.runde === 2 ? 2 : 1, paare: paare(liste), erste: ersteRunde(liste), links: 'Nein', rechts: 'Ja', marke: m.frage, darstellung: m.darstellung });
}
