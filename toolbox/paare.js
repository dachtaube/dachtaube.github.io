/* ── Gruppen-Gedächtnis ──────────────────────────────────────
   Merkt sich pro Liste, wer bei den Zufallsgruppen schon zusammen war,
   und mischt dann möglichst neue Paare. Eine Runde zählt erst, wenn die
   Gruppen am Beamer gezeigt werden. Nur im eigenen Browser gespeichert. */
const GM_FRISCH = 3 * 60000;   // Neu gemischt in dieser Zeit: ersetzt die letzte Runde
const GM_MAX = 30;             // so viele Runden bleiben gemerkt
let gmRunde = null;            // die gezeigten Zufallsgruppen { liste, gruppen }

function normiereGedaechtnis(x) {
  const runden = x && Array.isArray(x.runden) ? x.runden
    .filter(r => r && Array.isArray(r.gruppen))
    .map(r => ({ t: +r.t || 0, gruppen: r.gruppen.filter(Array.isArray).map(g => g.map(String)) }))
    .slice(-GM_MAX) : [];
  return { neu: !(x && x.neu === false), runden };
}
const gmFrisch = r => !!r && Date.now() - r.t < GM_FRISCH;
// Frühere Runden ohne die, die beim nächsten Merken ersetzt wird
function gmFrueher() {
  const r = kl().gedaechtnis.runden;
  return gmFrisch(r[r.length - 1]) ? r.slice(0, -1) : r;
}
const gmPaar = (a, b) => (a < b ? a + '\n' + b : b + '\n' + a);
// Jede Begegnung zählt, jüngere etwas mehr
function gmGewichte(runden) {
  const g = new Map();
  runden.forEach((r, i) => r.gruppen.forEach(gr => gr.forEach((a, j) => gr.slice(j + 1).forEach(b => {
    g.set(gmPaar(a, b), (g.get(gmPaar(a, b)) || 0) + 1 + (i + 1) / runden.length);
  }))));
  return g;
}
function gmRegelFehler(gruppen, konflikt, zusammen) {
  const gruppeVon = new Map();
  gruppen.forEach((gr, i) => gr.forEach(n => gruppeVon.set(n, i)));
  const trennen = gruppen.reduce((s, gr) => s + gr.reduce((t, a, i) => t + gr.slice(i + 1).filter(b => konflikt.get(a)?.has(b)).length, 0), 0);
  const fehlt = (zusammen || []).filter(({ a, opt }) => {
    const da = [...opt].filter(b => gruppeVon.has(b));
    return gruppeVon.has(a) && da.length && !da.some(b => gruppeVon.get(b) === gruppeVon.get(a));
  }).length;
  return { trennen, zusammen: fehlt };
}
// Wie bildeGruppen; mit Gedächtnis werden danach Personen getauscht, solange
// weniger bekannte Paare entstehen. Die Regeln gehen immer vor.
function mischeMitGedaechtnis(namen, g, konflikt, zusammen) {
  const frueher = kl().gedaechtnis.neu ? gmFrueher() : [];
  if (!frueher.length) return bildeGruppen(namen, g, konflikt, zusammen);
  const gewicht = gmGewichte(frueher);
  const note = gruppen => {
    const f = gmRegelFehler(gruppen, konflikt, zusammen);
    let n = (f.trennen + f.zusammen) * 100000;
    for (const gr of gruppen) for (let i = 0; i < gr.length; i++) for (let j = i + 1; j < gr.length; j++) n += gewicht.get(gmPaar(gr[i], gr[j])) || 0;
    return n;
  };
  let beste = null, besteNote = Infinity, versuche = 30;
  for (let v = 0; v < versuche && besteNote > 0; v++) {
    const start = bildeGruppen(namen, g, konflikt, zusammen);
    if (start.fehler.trennen + start.fehler.zusammen) versuche = Math.min(versuche, 4);   // Regeln unerfüllbar: nicht lange suchen
    const gr = start.gruppen;
    let jetzt = note(gr), besser = true;
    while (besser && jetzt > 0) {
      besser = false;
      for (let a = 0; a < gr.length; a++) for (let b = a + 1; b < gr.length; b++)
        for (let i = 0; i < gr[a].length; i++) for (let j = 0; j < gr[b].length; j++) {
          [gr[a][i], gr[b][j]] = [gr[b][j], gr[a][i]];
          const n = note(gr);
          if (n < jetzt - 1e-9) { jetzt = n; besser = true; }
          else [gr[a][i], gr[b][j]] = [gr[b][j], gr[a][i]];
        }
    }
    if (jetzt < besteNote) { besteNote = jetzt; beste = gr.map(x => x.slice()); }
  }
  return { gruppen: beste.map(x => mische(x)), fehler: gmRegelFehler(beste, konflikt, zusammen) };
}
function nachMischen(gruppen) {
  gmRunde = { liste: daten.aktiv, gruppen };
  // Steht der Beamer schon auf den Gruppen, sind die neuen sofort zu sehen
  if (beamerFenster && !beamerFenster.closed && fernAnsicht === 'gruppen') merkeRunde();
  else zeigeGedaechtnis();
}
function merkeRunde() {
  if (!gmRunde || gmRunde.liste !== daten.aktiv || kl().gruppenArt !== 'zufall') return;
  const runden = kl().gedaechtnis.runden;
  if (gmFrisch(runden[runden.length - 1])) runden.pop();
  runden.push({ t: Date.now(), gruppen: gmRunde.gruppen.map(x => x.slice()) });
  runden.splice(0, runden.length - GM_MAX);
  speichere(); zeigeGedaechtnis();
}
function zeigeGedaechtnis() {
  const k = kl(), m = k.gedaechtnis, zufall = k.gruppenArt === 'zufall';
  $('gm-kopf').hidden = !zufall;
  document.querySelectorAll('[data-gm]').forEach(b => {
    const an = (b.dataset.gm === 'neu') === m.neu;
    b.classList.toggle('aktiv', an);
    b.setAttribute('aria-pressed', an);
  });
  const n = m.runden.length;
  $('gm-stand').textContent = n ? n + (n === 1 ? ' Runde' : ' Runden') + ' gemerkt' : 'Gemerkt wird, was am Beamer erscheint.';
  $('gm-weg').hidden = !n;
  const frueher = gmRunde && zufall && m.neu ? gmFrueher() : [];
  $('gm-fazit').hidden = !frueher.length;
  if (!frueher.length) return;
  const alt = gmGewichte(frueher);
  let paare = 0;
  gmRunde.gruppen.forEach(gr => gr.forEach((a, i) => gr.slice(i + 1).forEach(b => { if (alt.has(gmPaar(a, b))) paare++; })));
  $('gm-fazit').textContent = !paare ? '✓ Alle Paare sind neu.' : paare === 1 ? '1 Paar war schon zusammen.' : paare + ' Paare waren schon zusammen.';
}
// Erst nach index.js (dort stehen $ und die Daten)
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-gm]').forEach(b => b.addEventListener('click', () => {
    kl().gedaechtnis.neu = b.dataset.gm === 'neu';
    speichere(); zeigeGedaechtnis();
  }));
  $('gm-weg').addEventListener('click', () => {
    if (!confirm('Alle gemerkten Runden dieser Liste vergessen?')) return;
    kl().gedaechtnis.runden = [];
    speichere(); zeigeGedaechtnis();
  });
  document.querySelectorAll('.auf-beamer[data-ansicht="gruppen"]').forEach(b => b.addEventListener('click', merkeRunde));
});
