/* Vorbereitungsseite: Schutz vor Namensmissbrauch (Aufbau der Daten in sync.js).
   Greift nur mit Namensliste. Nutzt schlangeId, stand, entwurf, setze … aus index.js. */
'use strict';

let schutz = { bindung: {}, namen: {}, versuche: {} };
let schutzUhr = null;
const WORT_AUSWAHL = WOERTER.filter(w => w.length >= 3 && w.length <= 7 && !['LUST', 'LAUCH', 'MAGD', 'NIXE', 'PUTE', 'MIEZE'].includes(w));

/* Gemerkte Wörter (Name → Wort): So behält eine Person ihr Wort, auch wenn sich die Liste verschiebt */
const WORTE = id => 'schlange-worte-' + id;
function gemerkteWorte(id) {
  try { return JSON.parse(localStorage.getItem(WORTE(id))) || {}; } catch (e) { return {}; }
}

/* Für jede Nummer ein Wort: vorhandene behalten, fehlende neu ziehen. Liefert {Nummer: Wort} */
async function verteileWorte(id, namen, alteNamen) {
  const merk = gemerkteWorte(id), db = await liesWurzel('schlange-worte/' + id) || {};
  (alteNamen || namen).forEach((n, i) => { if (db[i + 1]) merk[n] = db[i + 1]; });
  const vergeben = new Set(Object.values(merk)), worte = {};
  namen.forEach((n, i) => {
    if (!merk[n]) {
      let w;
      do { w = WORT_AUSWAHL[crypto.getRandomValues(new Uint32Array(1))[0] % WORT_AUSWAHL.length]; } while (vergeben.has(w));
      vergeben.add(w);
      merk[n] = w;
    }
    worte[i + 1] = merk[n];
  });
  localStorage.setItem(WORTE(id), JSON.stringify(merk));
  return worte;
}

async function ladeSchutz() {
  const id = schlangeId;
  if (!id || !stand.meta || !stand.meta.schutz) return;
  try {
    const [bindung, namen, versuche] = await Promise.all(['bindung', 'namen', 'versuche'].map(t => liesWurzel('schlange-' + t + '/' + id)));
    if (schlangeId !== id) return;
    schutz = { bindung: bindung || {}, namen: namen || {}, versuche: versuche || {} };
    zeichneSchutz();
  } catch (e) {}
}

function starteSchutz() {
  clearInterval(schutzUhr);
  schutz = { bindung: {}, namen: {}, versuche: {} };
  zeichneSchutz();
  if (schlangeId) schutzUhr = setInterval(() => { if (!document.hidden) ladeSchutz(); }, 4000);
}

/* Löscht die Bindung der Geräte, ihre Meldung und Versuche */
function freigabe(geraete) {
  const id = schlangeId, weg = {};
  for (const g of geraete) {
    const nr = schutz.bindung[g] && schutz.bindung[g].n;
    weg['schlange-bindung/' + id + '/' + g] = null;
    if (nr) weg['schlange-namen/' + id + '/' + nr] = null;
    if (schutz.versuche[g]) weg['schlange-versuche/' + id + '/' + g] = null;
    if (stand.meldungen[g]) weg['schlangen/' + id + '/meldungen/' + g] = null;
  }
  return weg;
}
async function gibFrei(geraete, mehr) {
  try {
    await schreibeWurzel(Object.assign(freigabe(geraete), mehr, { ['schlangen/' + schlangeId + '/meta/frei']: Date.now() }));
  } catch (e) { toast('Nicht gespeichert (' + e.message + ').'); return false; }
  await ladeSchutz();
  return true;
}

function eintrag(titel, unten) {
  const el = document.createElement('div');
  el.className = 'eintrag';
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = titel;
  if (unten) {
    const klein = document.createElement('span');
    klein.className = 'datum';
    klein.textContent = unten;
    name.appendChild(klein);
  }
  el.appendChild(name);
  return el;
}

function zeichneSchutz() {
  const name = nr => aufloesen(schlangeId, String(nr));
  const geraete = Object.entries(schutz.bindung).filter(([, b]) => b && b.n).sort((a, b) => a[1].n - b[1].n);
  const versuche = [];
  for (const [g, je] of Object.entries(schutz.versuche))
    Object.entries(je || {}).forEach(([nr, v]) => { if (v) versuche.push({ g, nr, t: v.t, z: v.z }); });
  versuche.sort((a, b) => b.t - a.t);

  $('versuche-teil').hidden = !schlangeId || !versuche.length;
  $('versuche-zahl').textContent = versuche.length;
  $('versuche').textContent = '';
  versuche.forEach(v => {
    const b = schutz.bindung[v.g];
    const titel = !b ? 'Ein weiteres Gerät wollte ' + name(v.nr)
      : b.n === v.nr ? null : 'Gerät von ' + name(b.n) + ' wollte auch ' + name(v.nr);
    if (!titel) return;   // eigener Name, zuerst vertippt
    const zeit = new Date(v.t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
    $('versuche').appendChild(eintrag(titel, zeit + (v.z > 1 ? ' · ' + v.z + '-mal' : '')));
  });
  $('versuche-zahl').textContent = $('versuche').childElementCount;
  $('versuche-teil').hidden = !schlangeId || !$('versuche').childElementCount;

  $('geraete-teil').hidden = !schlangeId || !geraete.length;
  $('geraete-zahl').textContent = geraete.length;
  $('geraete').textContent = '';
  geraete.forEach(([g, b]) => {
    const el = eintrag(name(b.n));
    const knopf = document.createElement('button');
    knopf.className = 'btn btn-sec btn-klein';
    knopf.innerHTML = '<span class="ic ic-zuruecksetzen" aria-hidden="true"></span> Freigeben';
    knopf.onclick = () => gibFrei([g]);
    el.appendChild(knopf);
    $('geraete').appendChild(el);
  });
}

/* Schalter in der Karte «Auswahl» */
function zeichneWortSchalter() {
  const m = einst();
  const namen = schlangeId ? lokaleNamen(schlangeId) : namenListe($('namen').value);
  const an = m.wort === true && namen.length > 0;
  $('wort-ja').setAttribute('aria-pressed', an);
  $('wort-nein').setAttribute('aria-pressed', !an);
  $('wort-ja').disabled = !namen.length;
  $('wort-hinweis').textContent = !namen.length ? 'Braucht eine Namensliste.'
    : !an ? 'Aus: Ein Gerät bleibt trotzdem beim ersten gemeldeten Namen.'
      : schlangeId ? 'Ohne das eigene Wort lässt sich kein Name wählen.' : 'Drucken kannst du nach dem Erstellen.';
  $('wort-drucken').hidden = !an || !schlangeId;
}

async function setzeWort(an) {
  if (!schlangeId) { setze({ wort: an }); return; }
  if (!stand.meta || (stand.meta.wort === true) === an) return;
  const id = schlangeId;
  if (!an) { await setze({ wort: false }); zeichneWortSchalter(); return; }
  await ladeSchutz();
  const n = Object.keys(schutz.bindung).length;
  if (n && !confirm('Alle angemeldeten Geräte werden freigegeben und geben einmal ihr Wort ein. Einschalten?')) return;
  try {
    const worte = await verteileWorte(id, lokaleNamen(id));
    await schreibeWurzel({ ['schlange-worte/' + id]: worte });
  } catch (e) { return toast('Nicht gespeichert (' + e.message + ').'); }
  await gibFrei(Object.keys(schutz.bindung), { ['schlangen/' + id + '/meta/wort']: true });
}

/* Nach dem Ändern der Namensliste: Wörter nachführen, verschobene Nummern freigeben */
async function listeGeaendert(id, alt, neu) {
  if (!stand.meta || !stand.meta.schutz || alt.join('\n') === neu.join('\n')) return;
  await ladeSchutz();
  if (schlangeId !== id) return;
  if (stand.meta.wort) {
    try { await schreibeWurzel({ ['schlange-worte/' + id]: neu.length ? await verteileWorte(id, neu, alt) : null }); }
    catch (e) { return toast('Wörter nicht gespeichert (' + e.message + ').'); }
  }
  const verschoben = Object.keys(schutz.bindung).filter(g => { const i = schutz.bindung[g].n - 1; return alt[i] !== neu[i]; });
  if (verschoben.length) await gibFrei(verschoben);
}

async function drucke(was) {
  const id = schlangeId, namen = lokaleNamen(id);
  let worte;
  try { worte = await liesWurzel('schlange-worte/' + id); } catch (e) {}
  if (!worte) return toast('Die Wörter konnten nicht geladen werden.');
  druckVorlage('schlange', { was, titel: (stand.meta && stand.meta.titel) || 'Warteschlange',
    liste: namen.map((name, i) => ({ nr: i + 1, name, wort: worte[i + 1] || '' })) });
}

/* «$» aus index.js gibt es beim Laden noch nicht */
const knopf = id => document.getElementById(id);
knopf('wort-ja').addEventListener('click', () => setzeWort(true));
knopf('wort-nein').addEventListener('click', () => setzeWort(false));
knopf('druck-liste').addEventListener('click', () => drucke('liste'));
knopf('druck-zettel').addEventListener('click', () => drucke('zettel'));
knopf('alle-frei').addEventListener('click', () => {
  if (confirm('Alle Geräte freigeben?')) gibFrei(Object.keys(schutz.bindung));
});
knopf('versuche-leeren').addEventListener('click', async () => {
  const weg = {};
  Object.keys(schutz.versuche).forEach(g => { weg['schlange-versuche/' + schlangeId + '/' + g] = null; });
  try { await schreibeWurzel(weg); } catch (e) { return toast('Nicht gespeichert (' + e.message + ').'); }
  ladeSchutz();
});
