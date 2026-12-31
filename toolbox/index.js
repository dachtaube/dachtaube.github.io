'use strict';

const SPEICHER = 'sitzplan-v1';

/* Einfarbige Strichsymbole (SVG), übernehmen die Textfarbe. */
const SYMBOLE = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  pip: '<path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4"/><rect width="10" height="7" x="12" y="13" rx="2"/>',
  kopie: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  haken: '<path d="M20 6 9 17l-5-5"/>',
  stift: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  papierkorb: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  export: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  import: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  speichern: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7M7 3v4a1 1 0 0 0 1 1h7"/>',
  drucker: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  beamer: '<path d="M2 3h20M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3M7 21l5-5 5 5"/>',
  zurueck: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  einpassen: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  pin: '<path d="M12 17v5M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2v.8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.8a2 2 0 0 0-1.1-1.8l-1.8-.9a2 2 0 0 1-1.1-1.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  wuerfel: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle class="voll" cx="8" cy="8" r="1.4"/><circle class="voll" cx="16" cy="8" r="1.4"/><circle class="voll" cx="12" cy="12" r="1.4"/><circle class="voll" cx="8" cy="16" r="1.4"/><circle class="voll" cx="16" cy="16" r="1.4"/>',
  gruppe: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  'tisch-h': '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M12 7v10"/>',
  'tisch-v': '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M7 12h10"/>',
  einzel: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  glocke: '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M3.3 15.3A1 1 0 0 0 4 17h16a1 1 0 0 0 .7-1.7C19.4 14 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.4 6-2.7 7.3"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  stopp: '<rect class="voll" x="6" y="6" width="12" height="12" rx="1.5"/>',
  pause: '<path d="M8 4v16M16 4v16"/>',
  haus: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/>',
  pult: '<path d="M2 8h20M4 8v12M20 8v12M14 8v12M14 13h6"/>'
};
const ic = n => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + SYMBOLE[n] + '</svg>';
document.querySelectorAll('[data-ic]').forEach(el => { el.outerHTML = ic(el.dataset.ic); });
const VERSUCHE = 4000;
const $ = id => document.getElementById(id);

let daten;                   // { aktiv, klassen: { id: Klasse } }
let auswahl = null;          // { art:'platz', key } | { art:'pool', name }
let bearbeiten = false;

/* Zeigt der Sitzplan gerade die Gruppen? (siehe gruppenplan.js) */
const gpAktiv = k => !!(k.tischgruppen && k.tischgruppen.an);
function normiereTisch(t) {
  if (!t || !Array.isArray(t.gruppen) || !t.sitz || typeof t.sitz !== 'object') return null;
  const gruppen = t.gruppen.filter(Array.isArray).map(g => g.map(String));
  if (!gruppen.length) return null;
  const tisch = { gruppen, sitz: t.sitz, an: !!t.an };
  if (t.phase === 'experten' || t.phase === 'stamm') Object.assign(tisch, { phase: t.phase, andere: Object.assign({}, t.andere) });
  return tisch;
}

/* ── Speicher ────────────────────────────────────────────── */
function neueKlasse(name) {
  const k = { name, namen: [], reihen: 7, spalten: 9, plaetze: [], paare: [], plan: {}, fix: [], getrennt: '', zusammen: '', vorne: '', vorneArt: 'vorne', pult: 'mitte', datum: '', raum: '', abwesend: [], ziehAuswahl: [], gruppenArt: 'zufall', eigen: { gruppen: [[]], aktiv: 0 }, themen: '', puzzle: null, zeitExperten: 15, zeitStamm: 20, gedaechtnis: normiereGedaechtnis() };
  return k;
}
// Ältere oder unvollständige Daten auf das aktuelle Format bringen
function normiereKlasse(x) {
  const k = Object.assign(neueKlasse(''), x && typeof x === 'object' ? x : {});
  k.name = String(k.name || 'Liste');
  ['namen', 'plaetze', 'fix', 'abwesend', 'ziehAuswahl'].forEach(f => { if (!Array.isArray(k[f])) k[f] = []; });
  if (!Array.isArray(k.paare)) k.paare = autoPaare(k.plaetze);
  if (!k.plan || typeof k.plan !== 'object' || Array.isArray(k.plan)) k.plan = {};
  ['getrennt', 'zusammen', 'vorne', 'datum', 'themen'].forEach(f => { k[f] = String(k[f] || ''); });
  if (!['puzzle', 'eigen'].includes(k.gruppenArt)) k.gruppenArt = 'zufall';
  k.eigen = normiereEigen(k.eigen);
  k.puzzle = normierePuzzle(k.puzzle);
  k.tischgruppen = normiereTisch(k.tischgruppen);
  k.sitznachbarn = !!k.sitznachbarn;
  k.gedaechtnis = normiereGedaechtnis(k.gedaechtnis);
  k.zeitExperten = zahl(k.zeitExperten, 1, 99, 15); k.zeitStamm = zahl(k.zeitStamm, 1, 99, 20);
  k.reihen = zahl(k.reihen, 1, 15, 7); k.spalten = zahl(k.spalten, 1, 15, 9);
  ohneVerwaisteGruppenplaetze(k);
  return k;
}
function lade() {
  try {
    const d = JSON.parse(localStorage.getItem(SPEICHER));
    if (d && d.klassen && Object.keys(d.klassen).length) {
      if (!d.klassen[d.aktiv]) d.aktiv = Object.keys(d.klassen)[0];
      if (!d.raeume) d.raeume = {};
      if (!d.zoom) d.zoom = {};
      Object.keys(d.klassen).forEach(id => { d.klassen[id] = normiereKlasse(d.klassen[id]); });
      Object.values(d.raeume).forEach(x => { if (!Array.isArray(x.plaetze)) x.plaetze = []; if (!Array.isArray(x.paare)) x.paare = autoPaare(x.plaetze); });
      return d;
    }
  } catch (e) { /* neu beginnen */ }
  const id = neueKennung();
  return { aktiv: id, klassen: { [id]: neueKlasse('Meine Liste') }, raeume: {}, zoom: {} };
}
function speichere() {
  try { localStorage.setItem(SPEICHER, JSON.stringify(daten)); } catch (e) { /* privat-Modus */ }
}
function neueKennung() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
const kl = () => daten.klassen[daten.aktiv];

/* ── Hilfen ──────────────────────────────────────────────── */
const key = (r, c) => r + '-' + c;
const koord = k => k.split('-').map(Number);
function mische(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function zahl(v, min, max, std) {
  const n = parseInt(v, 10);
  return isNaN(n) ? std : Math.max(min, Math.min(max, n));
}
function namenListe() {
  return $('namen').value.split('\n').map(z => z.trim()).filter(Boolean);
}
function abwesendSet() { return new Set(kl().abwesend || []); }
function anwesend() { const a = abwesendSet(); return [...new Set(namenListe())].filter(n => !a.has(n)); }
const norm = s => s.trim().toLocaleLowerCase('de');
/* Nebeneinanderliegende Plätze einer Reihe von links her paarweise verbinden (alte Daten). */
function autoPaare(plaetze) {
  const set = new Set(plaetze), belegt = new Set(), paare = [];
  plaetze.slice().sort((a, b) => koord(a)[0] - koord(b)[0] || koord(a)[1] - koord(b)[1]).forEach(p => {
    const [r, c] = koord(p), q = key(r, c + 1);
    if (belegt.has(p) || !set.has(q) || belegt.has(q)) return;
    paare.push(p + '|' + q); belegt.add(p); belegt.add(q);
  });
  return paare;
}
/* Raum aufräumen: Plätze im Raster, Paare nur aus zwei benachbarten Plätzen, jeder Platz höchstens einmal. */
function bereinigeRaum(r) {
  const drin = p => { const [a, b] = koord(p); return a < r.reihen && b < r.spalten; };
  r.plaetze = [...new Set(r.plaetze)].filter(drin);
  const set = new Set(r.plaetze), belegt = new Set();
  r.paare = (r.paare || []).filter(x => {
    const [a, b] = String(x).split('|');
    if (!set.has(a) || !set.has(b) || belegt.has(a) || belegt.has(b)) return false;
    const [r1, c1] = koord(a), [r2, c2] = koord(b);
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
    belegt.add(a); belegt.add(b);
    return true;
  });
  return r;
}
/* Nach jeder Raumänderung: Plan und feste Plätze an die Plätze anpassen. */
function raumGeaendert(k) {
  bereinigeRaum(k);
  const set = new Set(k.plaetze);
  Object.keys(k.plan).forEach(p => { if (!set.has(p)) delete k.plan[p]; });
  k.fix = k.fix.filter(f => set.has(f));
  ohneVerwaisteGruppenplaetze(k);
}
// Angemalte Gruppenplätze gibt es nur auf Tischen
function ohneVerwaisteGruppenplaetze(k) {
  const t = k.tischgruppen;
  if (t) [t.sitz, t.andere || {}].forEach(sitz => Object.keys(sitz).forEach(p => { if (!k.plaetze.includes(p)) delete sitz[p]; }));
}

/* ── Nachbarschaft und vordere Reihen ────────────────────── */
// Nachbarn: nächster Platz links und rechts in derselben Reihe (über einen Gang von bis zu
// zwei leeren Feldern hinweg, also auch der Nachbartisch), dazu direkt davor und dahinter
// (über höchstens ein leeres Feld).
const nachbarCache = new WeakMap();
function nachbarn(k, plaetzeSet) {
  let cache = nachbarCache.get(plaetzeSet);
  if (!cache) { cache = new Map(); nachbarCache.set(plaetzeSet, cache); }
  if (cache.has(k)) return cache.get(k);
  const [r, c] = koord(k);
  const liste = [];
  const suche = (dr, dc, max) => {
    for (let i = 1; i <= max; i++) {
      const x = key(r + dr * i, c + dc * i);
      if (plaetzeSet.has(x)) { liste.push(x); return; }
    }
  };
  suche(0, -1, 3); suche(0, 1, 3); suche(-1, 0, 2); suche(1, 0, 2);
  cache.set(k, liste);
  return liste;
}
function vordereReihen(plaetze) {
  const reihen = [...new Set(plaetze.map(k => koord(k)[0]))].sort((a, b) => a - b).slice(0, 2);
  return new Set(plaetze.filter(k => reihen.includes(koord(k)[0])));
}
/* Plätze nahe beim Pult: die nächsten Plätze zur Pultposition vorne links, Mitte oder rechts. */
function pultPlaetze(k, plaetze, anzahl) {
  const pc = k.pult === 'links' ? 0 : k.pult === 'rechts' ? k.spalten - 1 : (k.spalten - 1) / 2;
  const dist = p => { const [r, c] = koord(p); return Math.hypot(c - pc, (r + 1) * 0.75); };
  const sortiert = plaetze.slice().sort((a, b) => dist(a) - dist(b));
  const n = Math.min(sortiert.length, Math.max(4, anzahl * 2));
  if (!n) return new Set();
  const grenze = dist(sortiert[n - 1]) + 1e-9;   // gleich weit entfernte Plätze mitnehmen
  return new Set(sortiert.filter(p => dist(p) <= grenze));
}
function zielPlaetze(k, plaetze, r) {
  return k.vorneArt === 'pult' ? pultPlaetze(k, plaetze, r.vorne.size) : vordereReihen(plaetze);
}

/* ── Regeln lesen ────────────────────────────────────────── */
function regeln() {
  const namen = namenListe();
  const bekannt = new Map(namen.map(n => [norm(n), n]));
  const unbekannt = new Set();
  const finde = s => { const n = bekannt.get(norm(s)); if (!n) unbekannt.add(s.trim()); return n; };

  const liste = t => t.split(/[,;]/).map(s => s.trim()).filter(Boolean).map(finde).filter(Boolean);
  const konflikt = new Map();   // name → Set(namen)
  const verbiete = (a, b) => {
    if (a === b) return;
    if (!konflikt.has(a)) konflikt.set(a, new Set());
    if (!konflikt.has(b)) konflikt.set(b, new Set());
    konflikt.get(a).add(b); konflikt.get(b).add(a);
  };
  $('getrennt').value.split('\n').forEach(z => {
    const i = z.indexOf(':');
    if (i >= 0) {                      // «Nina: Fritz, Sofie» – nur Nina gegen jede
      const [a] = liste(z.slice(0, i));
      if (a) liste(z.slice(i + 1)).forEach(b => verbiete(a, b));
    } else {                           // «Ben, Luca, Elif» – alle gegen alle
      const g = liste(z);
      g.forEach(a => g.forEach(b => verbiete(a, b)));
    }
  });
  // Am selben Tisch: «Mia, Noah» oder «Lina: Nina, Peter» (Lina mit einer der Personen)
  const zusammen = [];
  ($('zusammen') ? $('zusammen').value : '').split('\n').forEach(z => {
    const i = z.indexOf(':');
    let a, opt;
    if (i >= 0) { [a] = liste(z.slice(0, i)); opt = liste(z.slice(i + 1)); }
    else { const g = liste(z); a = g[0]; opt = g.slice(1); }
    opt = (opt || []).filter(b => b !== a);
    if (a && opt.length) zusammen.push({ a, opt: new Set(opt) });
  });
  const vorne = new Set($('vorne').value.split(/[\n,;]/).map(s => s.trim()).filter(Boolean).map(finde).filter(Boolean));
  return { konflikt, vorne, zusammen, unbekannt: [...unbekannt] };
}

function zeigeRegelMeldung() {
  const { unbekannt } = regeln();
  const doppelt = namenListe().filter((n, i, a) => a.findIndex(x => norm(x) === norm(n)) !== i);
  const teileM = [];
  if (unbekannt.length) teileM.push('Nicht in der Namensliste: ' + unbekannt.map(n => '«' + n + '»').join(', ') + '.');
  if (doppelt.length) teileM.push('Doppelt in der Liste: ' + [...new Set(doppelt)].map(n => '«' + n + '»').join(', ') + '. Ergänze z. B. den Anfangsbuchstaben des Nachnamens.');
  $('regel-meldung').hidden = !teileM.length;
  $('regel-meldung').textContent = teileM.join(' ');
}

/* ── Zählung von Regelverstössen ─────────────────────────── */
function verstoesse(plan, plaetzeSet, r) {
  const vorneSet = zielPlaetze(kl(), [...plaetzeSet], r);
  let n = 0;
  const konfliktPlaetze = new Set();
  for (const [k, name] of Object.entries(plan)) {
    if (r.vorne.has(name) && !vorneSet.has(k)) { n++; konfliktPlaetze.add(k); }
    const feinde = r.konflikt.get(name);
    if (!feinde) continue;
    nachbarn(k, plaetzeSet).forEach(nk => {
      if (plan[nk] && feinde.has(plan[nk])) { n += .5; konfliktPlaetze.add(k); }
    });
  }
  // Am selben Tisch
  if (r.zusammen && r.zusammen.length) {
    const partner = partnerVon(kl());
    const platzVon = new Map(Object.entries(plan).map(([p, nm]) => [nm, p]));
    r.zusammen.forEach(({ a, opt }) => {
      const p = platzVon.get(a);
      if (!p || ![...opt].some(b => platzVon.has(b))) return;
      const q = partner.get(p);
      if (q && opt.has(plan[q])) return;
      n++; konfliktPlaetze.add(p);
    });
  }
  return { anzahl: Math.round(n), plaetze: konfliktPlaetze };
}

/* ── Mischen ─────────────────────────────────────────────── */
function berechne() {
  const k = kl();
  const plaetze = k.plaetze.slice();
  const plaetzeSet = new Set(plaetze);
  const alleNamen = [...new Set(namenListe())];
  const namen = anwesend();
  const r = regeln();

  // fixierte Personen bleiben, sofern es sie noch gibt; fixierte freie Plätze bleiben frei
  const fixPlan = {};
  k.fix = k.fix.filter(f => plaetzeSet.has(f) && (!k.plan[f] || alleNamen.includes(k.plan[f])));
  k.fix.forEach(f => { if (k.plan[f]) fixPlan[f] = k.plan[f]; });
  const gesperrt = new Set(k.fix.filter(f => !k.plan[f]));
  const fixNamen = new Set(Object.values(fixPlan));
  const offen = namen.filter(n => !fixNamen.has(n));
  const freiePlaetze = plaetze.filter(p => !fixPlan[p] && !gesperrt.has(p));

  const vorneSet = zielPlaetze(k, plaetze, r);
  const partner = partnerVon(k);
  const da = new Set(namen);
  // Raumhälften (links/rechts) für «Nicht nebeneinander»: möglichst in die andere Hälfte
  const spaltenListe = plaetze.map(p => koord(p)[1]);
  const mitte = (Math.min(...spaltenListe) + Math.max(...spaltenListe)) / 2;
  const haelfte = p => { const c = koord(p)[1]; return c < mitte ? -1 : c > mitte ? 1 : 0; };
  let bestes = null, bestesN = Infinity;

  for (let v = 0; v < VERSUCHE && bestesN > 0; v++) {
    const plan = Object.assign({}, fixPlan);
    const frei = new Set(freiePlaetze);
    const platzVon = new Map(Object.entries(plan).map(([p, nm]) => [nm, p]));
    const setze = (nm, p) => { plan[p] = nm; frei.delete(p); platzVon.set(nm, p); };
    const passt = (nm, p) => {
      const feinde = r.konflikt.get(nm);
      return (!r.vorne.has(nm) || vorneSet.has(p)) &&
        (!feinde || !nachbarn(p, plaetzeSet).some(nk => plan[nk] && feinde.has(plan[nk])));
    };
    // leere Plätze bleiben eher hinten: vordere Reihen zuerst, innerhalb der Reihe zufällig
    const kandidatenListe = () => mische([...frei]).sort((a, b) => koord(a)[0] - koord(b)[0]);
    let fehler = 0;

    // 1. Wünsche «Am selben Tisch» zuerst erfüllen
    for (const { a, opt } of mische(r.zusammen.slice())) {
      if (!da.has(a)) continue;
      const optionen = mische([...opt].filter(b => da.has(b)));
      if (!optionen.length) continue;
      const pa = platzVon.get(a);
      if (pa) {                                    // a sitzt schon: Tischnachbar dazusetzen
        const q = partner.get(pa);
        if (q && opt.has(plan[q])) continue;
        const b = q && frei.has(q) && optionen.find(b => !platzVon.has(b) && passt(b, q));
        if (b) setze(b, q); else fehler++;
        continue;
      }
      const sitzt = optionen.find(b => { const pb = platzVon.get(b); const q = pb && partner.get(pb); return q && frei.has(q) && passt(a, q); });
      if (sitzt) { setze(a, partner.get(platzVon.get(sitzt))); continue; }
      const frB = optionen.filter(b => !platzVon.has(b));
      let ok = false;
      for (const p of kandidatenListe()) {
        const q = partner.get(p);
        if (!q || !frei.has(q) || !passt(a, p)) continue;
        plan[p] = a;                               // vorläufig, damit passt() für b stimmt
        const b = frB.find(b => passt(b, q));
        delete plan[p];
        if (b) { setze(a, p); setze(b, q); ok = true; break; }
      }
      if (!ok) fehler++;
    }

    // 2. alle übrigen: eingeschränkte Personen zuerst, sonst zufällig
    const gewicht = n => (r.vorne.has(n) ? 2 : 0) + (r.konflikt.has(n) ? 1 : 0);
    const reihenfolge = mische(offen.filter(n => !platzVon.has(n))).sort((a, b) => gewicht(b) - gewicht(a));
    for (const name of reihenfolge) {
      if (!frei.size) break;
      let kandidaten = kandidatenListe();
      const feinde = r.konflikt.get(name);
      if (feinde) {
        // Plätze bevorzugen, die in der anderen Hälfte liegen als die schon gesetzten «Gegner»
        const gegner = [...feinde].map(f => platzVon.get(f)).filter(Boolean).map(haelfte);
        if (gegner.length) {
          const wert = p => { const h = haelfte(p); return gegner.filter(g => h !== 0 && g !== 0 && g !== h).length; };
          const w = new Map(kandidaten.map(p => [p, wert(p)]));
          kandidaten = kandidaten.map((p, i) => [p, i]).sort((x, y) => w.get(y[0]) - w.get(x[0]) || x[1] - y[1]).map(x => x[0]);
        }
      }
      let wahl = kandidaten.find(p => passt(name, p));
      if (!wahl) { wahl = kandidaten[0]; fehler++; }
      setze(name, wahl);
    }
    if (fehler < bestesN) {
      bestes = plan;
      bestesN = verstoesse(plan, plaetzeSet, r).anzahl;
    }
  }
  return { plan: bestes || Object.assign({}, fixPlan), verstossen: bestesN, zuViele: Math.max(0, namen.length - plaetze.length + gesperrt.size) };
}

function mischeJetzt() {
  if ($('raster').classList.contains('mischt')) return;   // Doppelklick: Animation läuft schon
  if (bearbeiten) schalteBearbeiten(false);
  merkeEingaben();
  const k = kl();
  if (!namenListe().length) return toast('Trag zuerst Namen ein.');
  if (!anwesend().length) return toast('Alle sind als abwesend markiert.');
  if (!k.plaetze.length) return toast('Setz zuerst Tische im Raum.');
  const ergebnis = berechne();
  if (k.tischgruppen) k.tischgruppen.an = false;
  auswahl = null;

  const fertig = () => {
    k.plan = ergebnis.plan;
    k.datum = new Date().toISOString();
    speichere();
    zeichne();
    const m = $('misch-meldung');
    const teileM = [];
    if (ergebnis.zuViele) teileM.push('Es fehlen ' + ergebnis.zuViele + ' Plätze: ' + ergebnis.zuViele + (ergebnis.zuViele === 1 ? ' Person hat' : ' Personen haben') + ' keinen Platz bekommen.');
    if (ergebnis.verstossen > 0) teileM.push('Nicht alle Regeln liessen sich einhalten (' + ergebnis.verstossen + ' Verstoss' + (ergebnis.verstossen === 1 ? '' : 'e') + ', gestreift markiert). Mehr Plätze oder weniger Regeln helfen.');
    m.hidden = !teileM.length;
    m.classList.remove('ok');
    m.textContent = teileM.join(' ');
  };

  // kurze Misch-Animation
  const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (ruhig) return fertig();
  const namen = anwesend();
  let schritt = 0;
  $('raster').classList.add('mischt');
  const t = setInterval(() => {
    const fest = new Set(k.fix), vorschau = {};
    k.fix.forEach(f => { if (k.plan[f]) vorschau[f] = k.plan[f]; });
    const festNamen = new Set(Object.values(vorschau));
    const offenP = mische(k.plaetze.filter(p => !fest.has(p)));
    mische(namen.filter(n => !festNamen.has(n))).forEach((n, i) => { if (offenP[i]) vorschau[offenP[i]] = n; });
    zeichne(vorschau);
    if (kanal && steuert && beamerOffen()) kanal.postMessage({ typ: 'vorschau', plan: vorschau });
    if (++schritt >= 7) {
      clearInterval(t); $('raster').classList.remove('mischt');
      if (kanal) kanal.postMessage({ typ: 'vorschau-ende' });
      fertig();
    }
  }, 80);
}

/* ── Zeichnen ────────────────────────────────────────────── */
function partnerVon(k) {
  const partner = new Map();
  (k.paare || []).forEach(x => { const [a, b] = x.split('|'); partner.set(a, b); partner.set(b, a); });
  return partner;
}

function zeichne(vorschauPlan) {
  const k = kl();
  const gp = !vorschauPlan && !bearbeiten && gpAktiv(k);
  const plan = vorschauPlan || (gp ? k.tischgruppen.sitz : k.plan);
  const plaetzeSet = new Set(k.plaetze);
  const lp = document.body.classList.contains('sicht-lp');
  const r = regeln();
  const konflikte = vorschauPlan || gp ? new Set() : verstoesse(plan, plaetzeSet, r).plaetze;
  const fixSet = new Set(k.fix);
  const abw = abwesendSet();
  const partner = partnerVon(k);

  const raster = $('raster');
  raster.style.setProperty('--cols', k.spalten);
  $('raster-huelle').style.setProperty('--cols', k.spalten);
  $('raster-huelle').style.setProperty('--rows', k.reihen);
  raster.innerHTML = '';
  for (let i = 0; i < k.reihen; i++) {
    for (let j = 0; j < k.spalten; j++) {
      const rr = lp ? k.reihen - 1 - i : i;
      const cc = lp ? k.spalten - 1 - j : j;
      const kk = key(rr, cc);
      const z = document.createElement('div');
      z.className = 'zelle';
      z.dataset.key = kk;
      if (plaetzeSet.has(kk)) {
        z.classList.add('platz');
        const pk = partner.get(kk);
        if (pk) {
          // Lage des Partners auf dem Bildschirm (in Sicht Leitung gespiegelt)
          const d = lp ? -1 : 1;
          if (pk === key(rr, cc + d)) z.classList.add('links');
          else if (pk === key(rr, cc - d)) z.classList.add('rechts');
          else if (pk === key(rr + d, cc)) z.classList.add('oben');
          else z.classList.add('unten');
        }
        const name = plan[kk];
        if (name) {
          z.classList.add('besetzt');
          if (abw.has(name)) { z.classList.add('abwesend'); z.title = name + ' ist abwesend'; }
          z.draggable = !bearbeiten && !gp;
          const s = document.createElement('span');
          s.className = 'name';
          s.textContent = name;
          z.appendChild(s);
          if (konflikte.has(kk)) z.classList.add('konflikt');
        } else {
          z.classList.add('frei');
        }
        const pin = document.createElement('button');
        pin.className = 'pin' + (fixSet.has(kk) ? ' an' : '');
        pin.innerHTML = ic('pin');
        pin.title = fixSet.has(kk) ? (name ? 'Fester Platz – lösen' : 'Bleibt frei – lösen') : (name ? 'Platz fixieren' : 'Freien Platz fixieren');
        pin.setAttribute('aria-label', pin.title);
        if (!gp) z.appendChild(pin);
        if (fixSet.has(kk) && !gp) z.classList.add('fix');
        if (auswahl && auswahl.art === 'platz' && auswahl.key === kk) z.classList.add('gewaehlt');
      } else {
        z.classList.add('leer');
      }
      raster.appendChild(z);
    }
  }

  // Personen ohne Platz
  const gesetzt = new Set(Object.values(k.plan));
  const ohne = anwesend().filter(n => !gesetzt.has(n));
  $('pool').hidden = gp || !ohne.length || !Object.keys(k.plan).length;
  $('pool-liste').innerHTML = '';
  ohne.forEach(n => {
    const b = document.createElement('button');
    b.className = 'pool-name' + (auswahl && auswahl.art === 'pool' && auswahl.name === n ? ' gewaehlt' : '');
    b.textContent = n;
    b.dataset.name = n;
    b.draggable = true;
    $('pool-liste').appendChild(b);
  });

  const raumName = k.raum && daten.raeume[k.raum] ? daten.raeume[k.raum].name : '';
  $('plan-titel').textContent = k.name;
  if (raumName) {
    const r = document.createElement('span');
    r.className = 'plan-raum';
    r.textContent = ' · ' + raumName;
    $('plan-titel').appendChild(r);
  }
  $('plan-datum').textContent = k.datum ? 'Gemischt am ' + new Date(k.datum).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const nN = namenListe().length, nA = anwesend().length, nP = k.plaetze.length;
  $('zaehler').textContent = '· ' + (nA < new Set(namenListe()).size ? nA + ' anwesend' : nN + (nN === 1 ? ' Person' : ' Personen')) + ' · ' + nP + (nP === 1 ? ' Platz' : ' Plätze');
  $('anzahl').textContent = nN;
  zeigeAnwesenheit();
  if (typeof tgBedienung === 'function') { tgBedienung(); tgRahmen(); }
}

/* ── Eingaben ⇄ Klasse ───────────────────────────────────── */
// Auswahlliste mit Einträgen { id: { name } } füllen, alphabetisch, optional mit leerer Zeile
function fuelleAuswahl(sel, eintraege, wert, leerText) {
  sel.innerHTML = '';
  const option = (id, text) => { const o = document.createElement('option'); o.value = id; o.textContent = text; sel.appendChild(o); };
  if (leerText) option('', leerText);
  Object.entries(eintraege)
    .sort((a, b) => a[1].name.localeCompare(b[1].name, 'de'))
    .forEach(([id, x]) => option(id, x.name));
  sel.value = wert;
}
function fuelleFormular() {
  const k = kl();
  // Wurde der Raum unterdessen mit einer anderen Klasse geändert, die Tische hier übernehmen
  const raum = daten.raeume[k.raum];
  if (raum && !bearbeiten) {
    const sig = x => JSON.stringify([x.reihen, x.spalten, x.plaetze, x.paare, x.pult || 'mitte']);
    if (sig(raum) !== sig(k)) {
      Object.assign(k, { reihen: raum.reihen, spalten: raum.spalten, plaetze: raum.plaetze.slice(), paare: (raum.paare || []).slice(), pult: raum.pult || 'mitte' });
      raumGeaendert(k);
      if (!BEAMER_FENSTER) speichere();
    }
  }
  $('namen').value = k.namen.join('\n');
  $('reihen').value = k.reihen;
  $('spalten').value = k.spalten;
  $('getrennt').value = k.getrennt;
  $('zusammen').value = k.zusammen || '';
  $('vorne').value = k.vorne;
  zeigeVorneArt();
  zeichneTafel();
  $('misch-meldung').hidden = true;
  zeigeGruppenArt();
  setzeZiehenZurueck();
  fuelleAuswahl($('klasse'), daten.klassen, daten.aktiv);
  fuelleRaeume();
  zeigeRegelMeldung();
  zeichne();
}
function merkeEingaben() {
  const k = kl();
  k.namen = namenListe();
  k.getrennt = $('getrennt').value;
  k.zusammen = $('zusammen').value;
  k.vorne = $('vorne').value;
  k.themen = $('themen').value;
  // Plan von Namen bereinigen, die nicht mehr in der Liste stehen
  const da = new Set(k.namen), weg = new Set();
  Object.keys(k.plan).forEach(p => { if (!da.has(k.plan[p])) { delete k.plan[p]; weg.add(p); } });
  k.fix = k.fix.filter(f => !weg.has(f));
  k.abwesend = (k.abwesend || []).filter(n => da.has(n));
  k.ziehAuswahl = (k.ziehAuswahl || []).filter(n => da.has(n));
  speichere();
}

function aendereGroesse() {
  const k = kl();
  const R = zahl($('reihen').value, 1, 15, k.reihen);
  const C = zahl($('spalten').value, 1, 15, k.spalten);
  if (R === k.reihen && C === k.spalten) return;
  k.reihen = R; k.spalten = C;
  raumGeaendert(k);
  raumNachfuehren();
  speichere();
  zeichne();
}

// Änderungen an Tischen, Raster und Pult in den gewählten Raum übernehmen
function raumNachfuehren() {
  const k = kl();
  const r = daten.raeume[k.raum];
  if (!r) return;
  Object.assign(r, { reihen: k.reihen, spalten: k.spalten, plaetze: k.plaetze.slice(), paare: k.paare.slice(), pult: k.pult || 'mitte' });
  speichere();
}
function schalteBearbeiten(an) {
  if (bearbeiten && !an) raumNachfuehren();
  bearbeiten = an;
  auswahl = null;
  document.body.classList.toggle('bearbeiten', an);
  $('bearbeiten-btn').classList.toggle('btn-voll', an);
  $('bearbeiten-btn').classList.toggle('btn-sec', !an);
  $('bearbeiten-btn').innerHTML = an ? ic('haken') : ic('stift');
  $('bearbeiten-btn').title = an ? 'Fertig' : 'Tische setzen';
  $('bearbeiten-btn').setAttribute('aria-label', $('bearbeiten-btn').title);
  $('bearbeiten-btn').setAttribute('aria-pressed', an);
  zeichne();
}

/* ── Tauschen, Setzen, Fixieren ──────────────────────────── */
function tausche(a, b) {
  const k = kl();
  if (a === b) return;
  const na = k.plan[a], nb = k.plan[b];
  if (nb) k.plan[a] = nb; else delete k.plan[a];
  if (na) k.plan[b] = na; else delete k.plan[b];
  // Fixierung wandert mit der Person
  const fa = k.fix.includes(a), fb = k.fix.includes(b);
  k.fix = k.fix.filter(f => f !== a && f !== b);
  if (fa && k.plan[b]) k.fix.push(b);
  if (fb && k.plan[a]) k.fix.push(a);
}
function setzeAusPool(name, p) {
  const k = kl();
  const alt = k.plan[p];
  k.plan[p] = name;
  k.fix = k.fix.filter(f => f !== p);
  if (alt) toast('«' + alt + '» ist jetzt ohne Platz.');
}

let werkzeug = 'h';
$('werkzeuge').addEventListener('click', e => {
  const b = e.target.closest('[data-wz]');
  if (!b) return;
  werkzeug = b.dataset.wz;
  $('werkzeuge').querySelectorAll('[data-wz]').forEach(x => x.classList.toggle('aktiv', x === b));
});
$('fertig-btn').addEventListener('click', () => schalteBearbeiten(false));

function setzeTisch(k, p) {
  const partner = partnerVon(k);
  const loese = q => { k.paare = k.paare.filter(x => !x.split('|').includes(q)); };
  const entferne = q => { const pk = partner.get(q); [q, pk].filter(Boolean).forEach(x => { k.plaetze = k.plaetze.filter(y => y !== x); loese(x); }); };
  const [r, c] = koord(p);
  if (werkzeug === 'x') { entferne(p); return raumGeaendert(k); }
  if (werkzeug === 'e') {
    if (k.plaetze.includes(p) && !partner.has(p)) k.plaetze = k.plaetze.filter(y => y !== p);
    else { entferne(p); k.plaetze.push(p); }
    return raumGeaendert(k);
  }
  // Zweiertisch: angeklicktes Feld + rechts (waagrecht) bzw. darunter (senkrecht), in Sicht Leitung gespiegelt
  const lp = document.body.classList.contains('sicht-lp');
  const d = lp ? -1 : 1;
  const imRaster = (a, b) => a >= 0 && b >= 0 && a < k.reihen && b < k.spalten;
  let [qr, qc] = werkzeug === 'h' ? [r, c + d] : [r + d, c];
  if (!imRaster(qr, qc)) {
    // am Rand: stattdessen mit dem Feld links bzw. darüber verbinden
    [qr, qc] = werkzeug === 'h' ? [r, c - d] : [r - d, c];
    if (!imRaster(qr, qc)) return toast('Dafür ist das Raster zu klein.');
  }
  const q = key(qr, qc);
  if (partner.get(p) === q) { entferne(p); return raumGeaendert(k); }   // gleicher Tisch: wieder weg
  entferne(p); entferne(q);
  k.plaetze.push(p, q);
  k.paare.push(p + '|' + q);
  raumGeaendert(k);
}

$('raster').addEventListener('click', e => {
  const z = e.target.closest('.zelle');
  if (!z) return;
  const k = kl();
  const p = z.dataset.key;

  if (bearbeiten) {
    setzeTisch(k, p);
    speichere(); zeichne();
    return;
  }
  if (!z.classList.contains('platz') || gpAktiv(k)) return;   // Gruppen: siehe gruppenplan.js

  if (e.target.closest('.pin')) {
    k.fix = k.fix.includes(p) ? k.fix.filter(f => f !== p) : k.fix.concat(p);
    speichere(); zeichne();
    return;
  }

  if (!auswahl) {
    if (k.plan[p]) auswahl = { art: 'platz', key: p };
  } else if (auswahl.art === 'pool') {
    setzeAusPool(auswahl.name, p);
    auswahl = null;
  } else if (auswahl.key === p) {
    auswahl = null;
  } else {
    tausche(auswahl.key, p);
    auswahl = null;
  }
  speichere(); zeichne();
});

$('pool-liste').addEventListener('click', e => {
  const b = e.target.closest('.pool-name');
  if (!b) return;
  const n = b.dataset.name;
  auswahl = auswahl && auswahl.art === 'pool' && auswahl.name === n ? null : { art: 'pool', name: n };
  zeichne();
});

// Ziehen und Ablegen (Maus)
let gezogen = null;
document.addEventListener('dragstart', e => {
  const z = e.target.closest && e.target.closest('.zelle.besetzt, .pool-name');
  if (!z || bearbeiten || gpAktiv(kl())) return;
  gezogen = z.classList.contains('pool-name') ? { art: 'pool', name: z.dataset.name } : { art: 'platz', key: z.dataset.key };
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', z.textContent);
});
$('raster').addEventListener('dragover', e => {
  const z = e.target.closest('.zelle.platz');
  if (!z || !gezogen) return;
  e.preventDefault();
  $('raster').querySelectorAll('.ziel').forEach(x => x.classList.remove('ziel'));
  z.classList.add('ziel');
});
$('raster').addEventListener('dragleave', e => {
  const z = e.target.closest('.zelle');
  if (z) z.classList.remove('ziel');
});
$('raster').addEventListener('drop', e => {
  const z = e.target.closest('.zelle.platz');
  if (!z || !gezogen) return;
  e.preventDefault();
  if (gezogen.art === 'pool') setzeAusPool(gezogen.name, z.dataset.key);
  else tausche(gezogen.key, z.dataset.key);
  gezogen = null; auswahl = null;
  speichere(); zeichne();
});
document.addEventListener('dragend', () => {
  gezogen = null;
  $('raster').querySelectorAll('.ziel').forEach(x => x.classList.remove('ziel'));
});

/* ── Bedienelemente ──────────────────────────────────────── */
['namen', 'getrennt', 'zusammen', 'vorne'].forEach(id => $(id).addEventListener('input', () => { merkeEingaben(); zeigeRegelMeldung(); zeichne(); }));
['reihen', 'spalten'].forEach(id => $(id).addEventListener('change', aendereGroesse));
['reihen', 'spalten'].forEach(id => $(id).addEventListener('input', () => { if ($(id).value !== '') aendereGroesse(); }));

$('bearbeiten-btn').addEventListener('click', () => schalteBearbeiten(!bearbeiten));
$('mischen-btn').addEventListener('click', mischeJetzt);
$('leeren-btn').addEventListener('click', () => {
  const k = kl();
  const behalten = {};
  k.fix.forEach(f => { if (k.plan[f]) behalten[f] = k.plan[f]; });
  k.plan = behalten;
  $('misch-meldung').hidden = true;
  speichere(); zeichne();
});

function setzeSicht(lp) {
  document.body.classList.toggle('sicht-lp', lp);
  $('sicht-lp').classList.toggle('aktiv', lp);
  $('sicht-klasse').classList.toggle('aktiv', !lp);
  $('tafel-oben').hidden = lp;
  $('tafel-unten').hidden = !lp;
  zeichneTafel();
  try { localStorage.setItem(SPEICHER + '-sicht', lp ? 'lp' : 'klasse'); } catch (e) {}
  zeichne();
}
function zeichneTafel() {
  const k = kl();
  const pult = k.pult || 'mitte';
  const lp = document.body.classList.contains('sicht-lp');
  const reihenfolge = lp ? ['rechts', 'mitte', 'links'] : ['links', 'mitte', 'rechts'];
  const marke = '<span class="pult-marke">Pult</span>';
  const html = reihenfolge.map(seite => {
    const aktiv = pult === seite ? ' aktiv' : '';
    const titel = 'Pult ' + (seite === 'mitte' ? 'in der Mitte' : seite) + ' vorne';
    if (seite === 'mitte') return '<button class="seite' + aktiv + '" data-pult="mitte" title="' + titel + '">Wandtafel' + (aktiv ? marke : '') + '</button>';
    return '<button class="seite' + aktiv + '" data-pult="' + seite + '" title="' + titel + '">' + marke + '</button>';
  }).join('');
  $('tafel-oben').innerHTML = html;
  $('tafel-unten').innerHTML = html;
}
['tafel-oben', 'tafel-unten'].forEach(id => $(id).addEventListener('click', e => {
  const b = e.target.closest('[data-pult]');
  if (!b || imBeamer()) return;
  const k = kl();
  k.pult = b.dataset.pult;
  raumNachfuehren();
  speichere(); zeichneTafel(); zeichne();
}));
function zeigeVorneArt() {
  const art = kl().vorneArt || 'vorne';
  document.querySelectorAll('[data-vorne]').forEach(b => b.classList.toggle('aktiv', b.dataset.vorne === art));
  $('vorne-titel').textContent = art === 'pult' ? 'nahe beim Pult' : 'vorne';
  $('vorne-hinweis').textContent = art === 'pult'
    ? 'Diese Personen sitzen auf den Plätzen, die dem Pult am nächsten sind. Die Position des Pults wählst du mit einem Klick auf die Wandtafel.'
    : 'Diese Personen kommen in die ersten zwei Tischreihen.';
}
document.querySelectorAll('[data-vorne]').forEach(b => b.addEventListener('click', () => {
  kl().vorneArt = b.dataset.vorne;
  speichere(); zeigeVorneArt(); zeichne();
}));
$('sicht-klasse').addEventListener('click', () => setzeSicht(false));
$('sicht-lp').addEventListener('click', () => setzeSicht(true));

$('drucken-btn').addEventListener('click', () => { if (bearbeiten) schalteBearbeiten(false); window.print(); });
/* Beamer: Grösse pro gespeichertem Raum merken. Ohne gespeicherten Wert wird eingepasst. */
const imBeamer = () => document.body.classList.contains('beamer');
const zoomSchluessel = () => kl().raum || ('klasse:' + daten.aktiv);
function setzeBreite(prozent) {
  prozent = Math.max(20, Math.min(100, Math.round(prozent)));
  document.body.style.setProperty('--beamer-breite', prozent + '%');
  $('zoom-wert').textContent = prozent + ' %';
  return prozent;
}
function passtGanz() {
  const b = $('plan-box').getBoundingClientRect();
  return b.bottom <= window.innerHeight - 8 && document.documentElement.scrollWidth <= window.innerWidth;
}
function einpassen() {
  let lo = 20, hi = 100;
  setzeBreite(hi);
  if (passtGanz()) return 100;
  for (let i = 0; i < 9; i++) {
    const mitte = (lo + hi) / 2;
    setzeBreite(mitte);
    if (passtGanz()) lo = mitte; else hi = mitte;
  }
  return setzeBreite(Math.floor(lo));
}
function aktuelleBreite() { return parseInt($('zoom-wert').textContent, 10) || 100; }
function zoome(delta) {
  const basis = daten.zoom[zoomSchluessel()] || (imBeamer() ? aktuelleBreite() : 100);
  const w = Math.max(20, Math.min(100, basis + delta));
  daten.zoom[zoomSchluessel()] = w;
  speichere();
  if (imBeamer() && document.body.dataset.beamer === 'plan') {
    setzeBreite(w);
    if (!passtGanz() && delta > 0) toast('Der Plan ist jetzt grösser als der Bildschirm.');
  }
  meldeStand();
}
function wendeZoomAn() {
  const gemerkt = daten.zoom[zoomSchluessel()];
  if (gemerkt) setzeBreite(gemerkt); else einpassen();
  meldeStand();
}
function leisteHoehe() {
  const l = $('beamer-leiste');
  if (!l.hidden) document.body.style.setProperty('--leiste-h', l.offsetHeight + 'px');
}
window.addEventListener('resize', leisteHoehe);
function zeigeBeamer(ansicht) {
  document.body.dataset.beamer = ansicht;
  leisteHoehe();
  $('beamer-leiste').querySelectorAll('[data-ansicht]').forEach(b => b.classList.toggle('aktiv', b.dataset.ansicht === ansicht));
  window.scrollTo(0, 0);
  if (ansicht === 'plan') wendeZoomAn();
  if (ansicht === 'gruppen') passeKoepfe();
  meldeStand();
}
/* ── Beamer als eigenes Fenster (für den erweiterten Bildschirm) ── */
const BEAMER_FENSTER = new URLSearchParams(location.search).get('beamer');
const kanal = 'BroadcastChannel' in window ? new BroadcastChannel('toolbox-beamer') : null;
let beamerFenster = null;
/* Ein offenes Beamer-Fenster bleibt erreichbar, auch nach Neuladen oder aus einem neuen Tab.
   Es meldet sich jede Sekunde; ist es nicht zu sehen, öffnet «Beamer» ein neues. Es steuert immer nur ein Tab: der, in dem zuletzt «Beamer» gedrückt wurde. */
const TAB = (() => {
  let id = Math.random().toString(36).slice(2);
  try { id = sessionStorage.getItem('toolbox-tab') || id; sessionStorage.setItem('toolbox-tab', id); } catch (e) {}
  return id;
})();
let steuert = false, chef = '';
let beamerGesehen = 0, beamerSichtbar = false, beamerKlickZuvor = { ansicht: '', t: 0 };
if (BEAMER_FENSTER) try { chef = sessionStorage.getItem('toolbox-chef') || ''; } catch (e) {}
// Verdeckte Fenster bremst der Browser, bis auf eine Meldung pro Minute
const beamerOffen = () => (!!beamerFenster && !beamerFenster.closed) || Date.now() - beamerGesehen < 70000;
const beamerZuSehen = () => beamerSichtbar && Date.now() - beamerGesehen < 2500;
function uebernimm() { steuert = true; if (kanal) kanal.postMessage({ typ: 'chef', id: TAB }); }
/* Grösse auf dem Beamer: Das Beamer-Fenster rechnet, das Kontrollfenster bedient */
function meldeStand() {
  if (BEAMER_FENSTER && kanal) kanal.postMessage({ typ: 'stand', ansicht: document.body.dataset.beamer, breite: aktuelleBreite(), chef, sichtbar: !document.hidden });
}
function zeigeFernGroesse(stand) {
  const offen = steuert && beamerOffen();
  if (stand) { $('fern-wert').textContent = stand.breite + ' %'; fernAnsicht = stand.ansicht; }
  document.querySelectorAll('.fern').forEach(e => { e.hidden = !offen || fernAnsicht !== 'plan'; });
}
let fernAnsicht = '';
if (!BEAMER_FENSTER) setInterval(zeigeFernGroesse, 1000);   // Fenster geschlossen?
for (const [id, was] of [['fern-minus', -5], ['fern-plus', 5], ['fern-fit', 'fit']]) {
  $(id).addEventListener('click', () => kanal.postMessage({ typ: 'befehl', was: 'zoom', delta: was }));
}
function beamerZustand() {
  return {
    typ: 'zustand',
    gezogen: { html: $('gezogen').innerHTML, cls: $('gezogen').className },
    gruppen: $('gruppen').innerHTML,
    gruppenCls: $('gruppen').className,
    timer: { text: $('timer-anzeige').textContent, cls: $('timer-anzeige').className, fuell: $('timer-fuell').style.width, laeuft: !!tTakt, ende: tEnde, rest: tRest, dauer: tDauer }
  };
}
let beamerGeplant = false;
function sendeZustand() {
  beamerGeplant = false;
  if (kanal && !BEAMER_FENSTER && steuert) kanal.postMessage(Object.assign(beamerZustand(), { von: TAB }));
}
function planeZustand() { if (!beamerGeplant && !BEAMER_FENSTER && steuert && beamerOffen()) { beamerGeplant = true; setTimeout(sendeZustand, 0); } }
let letzterZustand = null;
function wendeZustandAn(z) {
  if (!z) return;
  letzterZustand = z;
  $('gezogen').innerHTML = z.gezogen.html; $('gezogen').className = z.gezogen.cls;
  $('gruppen').innerHTML = z.gruppen;
  $('gruppen').className = z.gruppenCls || 'gruppen';
  $('timer-anzeige').textContent = z.timer.text; $('timer-anzeige').className = z.timer.cls; $('timer-fuell').style.width = z.timer.fuell;
  passeKoepfe(); zeigeGpUhr();
}
function oeffneBeamerFenster(ansicht) {
  // Zweimal derselbe Knopf heisst: Ich sehe das Fenster nicht
  const nochmals = beamerKlickZuvor.ansicht === ansicht && Date.now() - beamerKlickZuvor.t < 5000;
  beamerKlickZuvor = { ansicht, t: Date.now() };
  if (beamerZuSehen() && !nochmals) {
    uebernimm();
    kanal.postMessage({ typ: 'ansicht', ansicht });
    sendeZustand();
    return toast('Das Beamer-Fenster zeigt jetzt: ' + { plan: 'Sitzplan', ziehen: 'Ziehen', gruppen: 'Gruppen', timer: 'Zeit' }[ansicht] + '. Nicht zu sehen? Nochmals klicken.');
  }
  // Verdecktes lässt sich nicht zuverlässig nach vorne holen: schliessen und neu öffnen
  if (kanal) kanal.postMessage({ typ: 'zu' });
  if (beamerFenster) beamerFenster.close();
  beamerGesehen = 0;
  // Eigener Name je Fenster, damit nicht das eben geschlossene wiederverwendet wird
  const w = kanal && window.open(location.pathname + '?beamer=' + ansicht, 'toolbox-beamer-' + Date.now(), 'popup,width=1280,height=800');
  if (!w) return oeffneBeamer(ansicht);    // Pop-up blockiert: Vollbild in diesem Fenster
  beamerFenster = w;
  uebernimm();
  toast('Beamer-Fenster geöffnet. Zieh es auf den Beamer und klick dort auf «Vollbild».');
}
if (kanal) kanal.onmessage = ev => {
  const m = ev.data || {};
  if (BEAMER_FENSTER) {
    if (m.typ === 'zustand' && (!chef || m.von === chef)) wendeZustandAn(m);
    if (m.typ === 'chef') { chef = m.id; try { sessionStorage.setItem('toolbox-chef', chef); } catch (e) {} meldeStand(); }
    if (m.typ === 'ping') meldeStand();
    if (m.typ === 'zu') window.close();
    if (m.typ === 'ansicht') zeigeBeamer(m.ansicht);
    if (m.typ === 'vorschau') { $('raster').classList.add('mischt'); zeichne(m.plan); }
    if (m.typ === 'vorschau-ende') { $('raster').classList.remove('mischt'); zeichne(); }
    if (m.typ === 'befehl' && m.was === 'zoom') {
      if (m.delta === 'fit') $('zoom-fit').click(); else zoome(m.delta);
    }
  } else {
    if (m.typ === 'stand') {
      beamerGesehen = Date.now();
      beamerSichtbar = m.sichtbar;
      const vorher = steuert;
      if (m.chef) steuert = m.chef === TAB;
      if (steuert && !vorher) sendeZustand();
      zeigeFernGroesse(m);
    }
    if (m.typ === 'hallo') { if (steuert) { uebernimm(); sendeZustand(); } }
    if (m.typ === 'befehl' && (!m.an || m.an === TAB)) {
      if (m.was === 'timer') leertaste();
      if (m.was === 'klingeln') glocke();
    }
  }
};
if (BEAMER_FENSTER) {
  setInterval(meldeStand, 1000);
  document.addEventListener('visibilitychange', meldeStand);
} else if (kanal) kanal.postMessage({ typ: 'ping' });
// Gespeicherte Daten aus dem jeweils anderen Fenster übernehmen
window.addEventListener('storage', e => {
  if (e.key !== SPEICHER || !e.newValue) return;
  if (BEAMER_FENSTER) {
    daten = lade();
    fuelleFormular();
    wendeZustandAn(letzterZustand);
    if (document.body.dataset.beamer === 'plan') wendeZoomAn();
  } else {
    // Hauptfenster: Aus dem Beamer-Fenster kommt nur die Grösse. Ändert ein zweiter Tab
    // mehr, alles übernehmen, damit nichts überschrieben wird.
    try {
      const neu = JSON.parse(e.newValue);
      const ohneZoom = d => JSON.stringify(Object.assign({}, d, { zoom: null }), (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(i => [i, x[i]])) : x));
      if (ohneZoom(neu) === ohneZoom(daten)) { daten.zoom = neu.zoom || daten.zoom; return; }
      const fokus = document.activeElement;
      daten = lade();
      fuelleFormular();
      if (fokus && fokus.id && $(fokus.id)) $(fokus.id).focus();
      toast('In einem anderen Tab geändert, hier übernommen.');
    } catch (x) {}
  }
});
// Vollbild, mit Rückfall auf die Safari-Variante mit Präfix
const istVollbild = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function vollbildAn() {
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } catch (e) {}
}
function vollbildAus() {
  try {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  } catch (e) {}
}
function oeffneBeamer(ansicht) {
  if (bearbeiten) schalteBearbeiten(false);
  document.body.classList.add('beamer');
  $('beamer-leiste').hidden = false;
  zeigeBeamer(ansicht);
  zeigerWach();
  if (!BEAMER_FENSTER) vollbildAn();
}
// Klick: eigenes Beamer-Fenster. Mit Umschalttaste: Vollbild in diesem Fenster.
const beamerKlick = ansicht => e => (e.shiftKey ? oeffneBeamer(ansicht) : oeffneBeamerFenster(ansicht));
$('beamer-btn').addEventListener('click', beamerKlick('plan'));
document.querySelectorAll('.auf-beamer').forEach(b => b.addEventListener('click', beamerKlick(b.dataset.ansicht)));
$('beamer-vollbild').addEventListener('click', () => {
  if (istVollbild()) vollbildAus(); else vollbildAn();
});
$('beamer-leiste').querySelectorAll('[data-ansicht]').forEach(b => b.addEventListener('click', () => zeigeBeamer(b.dataset.ansicht)));

function beamerZu() {
  if (BEAMER_FENSTER) return window.close();
  document.body.classList.remove('beamer');
  $('beamer-leiste').hidden = true;
  if (istVollbild()) vollbildAus();
}
$('beamer-zu').addEventListener('click', beamerZu);
$('zoom-minus').addEventListener('click', () => zoome(-5));
$('zoom-plus').addEventListener('click', () => zoome(5));
$('zoom-fit').addEventListener('click', () => {
  delete daten.zoom[zoomSchluessel()];   // wieder automatisch
  speichere();
  einpassen();
  meldeStand();
  toast('Eingepasst. Diese Grösse passt sich jedem Bildschirm an.');
});
window.addEventListener('resize', () => { if (imBeamer() && document.body.dataset.beamer === 'plan') wendeZoomAn(); });
['fullscreenchange', 'webkitfullscreenchange'].forEach(t => document.addEventListener(t, () => { if (!istVollbild() && !BEAMER_FENSTER) beamerZu(); }));
/* Klingel: Taste § (nicht in Eingabefeldern, kein Dauerklingeln beim Gedrückthalten) */
document.addEventListener('keydown', e => {
  if (e.key !== '§' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('input,textarea,select')) return;
  e.preventDefault();
  if (!e.repeat) klingeln();
});
document.addEventListener('keydown', e => {
  if (imBeamer() && document.body.dataset.beamer === 'plan' && !e.target.closest?.('input,textarea,select')) {
    if (e.key === '+' || e.key === '=') return zoome(5);
    if (e.key === '-') return zoome(-5);
    if (e.key === '0') return $('zoom-fit').click();
  }
  if (!e.target.closest?.('input,textarea,select') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === ' ' && imBeamer() && document.body.dataset.beamer === 'timer') {
      e.preventDefault();
      if (BEAMER_FENSTER) return kanal.postMessage({ typ: 'befehl', was: 'timer', an: chef });
      return leertaste();
    }
    if (BEAMER_FENSTER && (e.key === 'f' || e.key === 'F')) return $('beamer-vollbild').click();
  }
  if (e.key !== 'Escape') return;
  if (BEAMER_FENSTER) return;    // Esc beendet dort nur das Vollbild
  if (imBeamer()) beamerZu();
  else if (auswahl) { auswahl = null; zeichne(); }
});

// Klassen verwalten
$('klasse').addEventListener('change', () => {
  merkeEingaben();
  daten.aktiv = $('klasse').value;
  auswahl = null;
  speichere(); fuelleFormular();
});
$('neu-btn').addEventListener('click', () => {
  const name = (prompt('Name der neuen Liste:', '') || '').trim();
  if (!name) return;
  merkeEingaben();
  const k = neueKlasse(name);
  const alt = kl();   // Raum der aktuellen Klasse übernehmen
  k.reihen = alt.reihen; k.spalten = alt.spalten; k.plaetze = alt.plaetze.slice(); k.paare = (alt.paare || []).slice(); k.pult = alt.pult || 'mitte'; k.raum = alt.raum || "";
  const id = neueKennung();
  daten.klassen[id] = k;
  daten.aktiv = id;
  speichere(); fuelleFormular();
  $('namen').focus();
});
$('umbenennen-btn').addEventListener('click', () => {
  const name = (prompt('Neuer Name der Liste:', kl().name) || '').trim();
  if (!name) return;
  kl().name = name;
  speichere(); fuelleFormular();
});
$('loeschen-btn').addEventListener('click', () => {
  if (!confirm('Liste «' + kl().name + '» mit Namen, Raum und Sitzplan löschen?')) return;
  delete daten.klassen[daten.aktiv];
  const ids = Object.keys(daten.klassen);
  if (ids.length) daten.aktiv = ids[0];
  else { const id = neueKennung(); daten.klassen[id] = neueKlasse('Meine Liste'); daten.aktiv = id; }
  speichere(); fuelleFormular();
});

// Export und Import
$('export-btn').addEventListener('click', () => {
  merkeEingaben();
  const k = kl();
  const raum = daten.raeume[k.raum];
  ladeHerunter(Object.assign({ format: 'sitzplan-v1' }, k, { raum: undefined, raumDaten: raum ? Object.assign({}, raum) : undefined }), 'sitzplan-' + dateiname(k.name) + '.json');
});
function dateiname(n) { return n.toLowerCase().replace(/[^a-z0-9äöü]+/gi, '-').replace(/^-|-$/g, '') || 'export'; }
function ladeHerunter(obj, name) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('import-btn').addEventListener('click', () => $('import-datei').click());
// JSON-Datei aus einem Datei-Feld lesen; bei ungültigem Inhalt eine Meldung zeigen
function beimImport(feldId, fehlerText, verarbeite) {
  $(feldId).addEventListener('change', ev => {
    const datei = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!datei) return;
    const leser = new FileReader();
    leser.onload = () => {
      try { verarbeite(JSON.parse(leser.result), datei.name.replace(/\.json$/i, '')); }
      catch (e) { toast(fehlerText); }
    };
    leser.readAsText(datei);
  });
}
beimImport('import-datei', 'Diese Datei ist kein gültiger Sitzplan.', (x, dateiName) => {
  if (!Array.isArray(x.namen) || !Array.isArray(x.plaetze)) throw new Error('kein Sitzplan');
  const k = neueKlasse(String(x.name || dateiName));
  k.namen = x.namen.map(String);
  k.reihen = zahl(x.reihen, 1, 15, 7);
  k.spalten = zahl(x.spalten, 1, 15, 9);
  k.plaetze = x.plaetze.filter(p => typeof p === 'string' && /^\d+-\d+$/.test(p));
  k.paare = Array.isArray(x.paare) ? x.paare.map(String) : autoPaare(k.plaetze);
  bereinigeRaum(k);
  k.plan = (x.plan && typeof x.plan === 'object') ? Object.fromEntries(Object.entries(x.plan).filter(([p, n]) => k.plaetze.includes(p) && typeof n === 'string')) : {};
  k.fix = Array.isArray(x.fix) ? x.fix.filter(f => k.plaetze.includes(f)) : [];
  k.getrennt = String(x.getrennt || '');
  k.zusammen = String(x.zusammen || '');
  k.vorne = String(x.vorne || '');
  k.vorneArt = x.vorneArt === 'pult' ? 'pult' : 'vorne';
  k.pult = ['links', 'mitte', 'rechts'].includes(x.pult) ? x.pult : 'mitte';
  k.datum = String(x.datum || '');
  k.ziehAuswahl = Array.isArray(x.ziehAuswahl) ? x.ziehAuswahl.map(String) : [];
  k.gedaechtnis = normiereGedaechtnis(x.gedaechtnis);
  // Raum mitimportieren: gleichnamigen Raum verwenden oder neu anlegen
  if (x.raumDaten) {
    try {
      const rm = pruefeRaumVoll(x.raumDaten);
      let rid = Object.keys(daten.raeume).find(i => norm(daten.raeume[i].name) === norm(rm.name));
      if (!rid) { rid = neueKennung(); daten.raeume[rid] = rm; }
      k.raum = rid;
    } catch (e) { /* ohne Raum */ }
  }
  merkeEingaben();
  const id = neueKennung();
  daten.klassen[id] = k;
  daten.aktiv = id;
  speichere(); fuelleFormular();
  toast('«' + k.name + '» importiert.');
});

/* ── Räume ───────────────────────────────────────────────── */
function fuelleRaeume() {
  fuelleAuswahl($('raum'), daten.raeume, daten.raeume[kl().raum] ? kl().raum : '', '– Raum wählen –');
}
function wendeRaumAn(r) {
  const k = kl();
  const tische = () => JSON.stringify([k.reihen, k.spalten, [...k.plaetze].sort()]), vorher = tische();
  k.reihen = zahl(r.reihen, 1, 15, 7);
  k.spalten = zahl(r.spalten, 1, 15, 9);
  k.plaetze = r.plaetze.slice();
  k.paare = (r.paare || []).slice();
  if (r.pult) k.pult = r.pult;
  zeichneTafel();
  raumGeaendert(k);
  // In einem anderen Zimmer ergeben die angemalten Gruppen keinen Sinn mehr
  if (k.tischgruppen && tische() !== vorher) {
    k.tischgruppen.sitz = {};
    if (k.tischgruppen.phase) k.tischgruppen.andere = {};
  }
  $('reihen').value = k.reihen;
  $('spalten').value = k.spalten;
  speichere(); zeichne();
}
function pruefeRaum(x) {
  if (!x || !Array.isArray(x.plaetze)) throw new Error('kein Raum');
  return {
    name: String(x.name || 'Raum'),
    reihen: zahl(x.reihen, 1, 15, 7),
    spalten: zahl(x.spalten, 1, 15, 9),
    plaetze: x.plaetze.filter(p => typeof p === 'string' && /^\d+-\d+$/.test(p)),
    paare: Array.isArray(x.paare) ? x.paare.map(String) : null,
    pult: ['links', 'mitte', 'rechts'].includes(x.pult) ? x.pult : 'mitte'
  };
}
function pruefeRaumVoll(x) {
  const r = pruefeRaum(x);
  if (!r.paare) r.paare = autoPaare(r.plaetze);
  return bereinigeRaum(r);
}
$('raum').addEventListener('change', () => {
  const id = $('raum').value;
  kl().raum = id;
  if (id && daten.raeume[id]) { wendeRaumAn(daten.raeume[id]); toast('Raum «' + daten.raeume[id].name + '» übernommen.'); }
  else { speichere(); zeichne(); }
});
// Nach einem neuen Raumnamen fragen; leer oder schon vergeben ergibt null
function frageRaumName(frage, vorschlag) {
  const name = (prompt(frage, vorschlag || '') || '').trim();
  if (!name) return null;
  if (Object.values(daten.raeume).some(r => norm(r.name) === norm(name))) { toast('Einen Raum «' + name + '» gibt es schon.'); return null; }
  return name;
}
$('raum-neu-btn').addEventListener('click', () => {
  const name = frageRaumName('Name des neuen Raums:');
  if (!name) return;
  const k = kl();
  if (bearbeiten) schalteBearbeiten(false);
  const id = neueKennung();
  daten.raeume[id] = { name, reihen: 7, spalten: 9, plaetze: [], paare: [], pult: 'mitte' };
  k.raum = id;
  fuelleRaeume();
  wendeRaumAn(daten.raeume[id]);
  schalteBearbeiten(true);
  toast('Raum «' + name + '» angelegt. Setz jetzt die Tische.');
});
$('raum-speichern-btn').addEventListener('click', () => {
  const k = kl();
  if (bearbeiten) schalteBearbeiten(false);
  const alt = daten.raeume[k.raum];
  const name = frageRaumName(alt ? 'Name der Kopie:' : 'Name für diese Anordnung:', alt ? alt.name + ' (Kopie)' : '');
  if (!name) return;
  const id = neueKennung();
  daten.raeume[id] = { name, reihen: k.reihen, spalten: k.spalten, plaetze: k.plaetze.slice(), paare: k.paare.slice(), pult: k.pult || 'mitte' };
  const ohneRaum = 'klasse:' + daten.aktiv;   // Beamer-Grösse an den neuen Raum übergeben
  if (daten.zoom[ohneRaum] && !daten.zoom[id]) { daten.zoom[id] = daten.zoom[ohneRaum]; delete daten.zoom[ohneRaum]; }
  k.raum = id;
  speichere(); fuelleRaeume(); zeichne();
  toast(alt ? 'Kopie «' + name + '» angelegt und gewählt.' : 'Raum «' + name + '» gespeichert.');
});
$('raum-loeschen-btn').addEventListener('click', () => {
  const id = $('raum').value;
  if (!id) return toast('Wähl zuerst einen gespeicherten Raum.');
  if (!confirm('Raum «' + daten.raeume[id].name + '» aus der Liste löschen? Die aktuelle Anordnung im Plan bleibt.')) return;
  delete daten.raeume[id];
  Object.values(daten.klassen).forEach(k => { if (k.raum === id) k.raum = ''; });
  speichere(); fuelleRaeume(); zeichne();
});
$('raum-export-btn').addEventListener('click', () => {
  const k = kl();
  const r = daten.raeume[k.raum];
  const name = r ? r.name : 'Raum';
  ladeHerunter({ format: 'sitzplan-raum-v1', name, reihen: k.reihen, spalten: k.spalten, plaetze: k.plaetze, paare: k.paare, pult: k.pult || 'mitte' },
    'raum-' + dateiname(name) + '.json');
});
$('raum-import-btn').addEventListener('click', () => $('raum-import-datei').click());
beimImport('raum-import-datei', 'Diese Datei ist kein gültiger Raum.', (x, dateiName) => {
  const r = pruefeRaumVoll(Object.assign({ name: dateiName.replace(/^raum-/, '') }, x));
  let id = Object.keys(daten.raeume).find(i => norm(daten.raeume[i].name) === norm(r.name));
  if (!id) id = neueKennung();
  daten.raeume[id] = r;
  kl().raum = id;
  fuelleRaeume();
  wendeRaumAn(r);
  toast('Raum «' + r.name + '» importiert.');
});

/* ── Anwesenheit ─────────────────────────────────────────── */
function chipListe(ziel, namen, istAn, umschalten) {
  ziel.innerHTML = '';
  namen.forEach(n => {
    const b = document.createElement('button');
    b.className = 'chip' + (istAn(n) ? '' : ' aus');
    b.textContent = n;
    b.setAttribute('aria-pressed', istAn(n));
    b.addEventListener('click', () => umschalten(n));
    ziel.appendChild(b);
  });
}
function zeigeAnwesenheit() {
  const alle = [...new Set(namenListe())];
  const abw = abwesendSet();
  $('anwesenheit').hidden = !alle.length;
  $('anw-zahl').textContent = alle.filter(n => !abw.has(n)).length + ' von ' + alle.length;
  $('alle-da').hidden = !abw.size;
  chipListe($('anw-liste'), alle, n => !abw.has(n), n => {
    const k = kl();
    const a = new Set(k.abwesend || []);
    a.has(n) ? a.delete(n) : a.add(n);
    k.abwesend = [...a];
    speichere(); zeichne(); zeigeRest();
  });
}
$('alle-da').addEventListener('click', () => { kl().abwesend = []; speichere(); zeichne(); zeigeRest(); });

/* ── Auslosen ────────────────────────────────────────────── */
let gezogene = [];
let ziehModus = 'alle';
function ziehPool() {
  const da = anwesend();
  if (ziehModus !== 'auswahl') return da;
  const w = new Set(kl().ziehAuswahl || []);
  return da.filter(n => w.has(n));
}
function zeigeRest() {
  const pool = ziehPool();
  const offen = pool.filter(n => !gezogene.includes(n));
  $('ziehen-rest').textContent = 'Noch ' + offen.length + ' von ' + pool.length;
  $('zieh-auswahl-box').hidden = ziehModus !== 'auswahl';
  if (kl().gruppenArt === 'eigen') zeigeEigen();
  document.querySelectorAll('[data-zieh]').forEach(b => b.classList.toggle('aktiv', b.dataset.zieh === ziehModus));
  if (ziehModus === 'auswahl') {
    const w = new Set(kl().ziehAuswahl || []);
    chipListe($('zieh-auswahl'), anwesend(), n => w.has(n), n => {
      const k = kl();
      const a = new Set(k.ziehAuswahl || []);
      a.has(n) ? a.delete(n) : a.add(n);
      k.ziehAuswahl = [...a];
      speichere(); zeigeRest();
    });
  }
}
document.querySelectorAll('[data-zieh]').forEach(b => b.addEventListener('click', () => { ziehModus = b.dataset.zieh; zeigeRest(); }));
$('ziehen-btn').addEventListener('click', () => {
  const pool = ziehPool();
  const offen = pool.filter(n => !gezogene.includes(n));
  if (!namenListe().length) return toast('Trag zuerst Namen ein.');
  if (!pool.length) return toast(ziehModus === 'auswahl' ? 'Wähl zuerst aus, aus wem gezogen wird.' : 'Niemand ist anwesend.');
  if (!offen.length) return toast('Alle sind drangekommen. «Zurücksetzen» beginnt von vorn.');
  const n = offen[Math.floor(Math.random() * offen.length)];
  gezogene.push(n);
  zeigeRest();
  const feld = $('gezogen');
  feld.classList.remove('leer');
  const alle = pool;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || alle.length < 2) { feld.textContent = n; return; }
  // kurz durchrollen, dann langsamer werden
  $('ziehen-btn').disabled = true;
  feld.classList.add('rollt');
  let schritt = 0, pause = 40;
  const roll = () => {
    if (schritt++ < 14) {
      feld.textContent = alle[Math.floor(Math.random() * alle.length)];
      pause *= 1.12;
      setTimeout(roll, pause);
    } else {
      feld.textContent = n;
      feld.classList.remove('rollt');
      $('ziehen-btn').disabled = false;
    }
  };
  roll();
});
function setzeZiehenZurueck() {
  gezogene = [];
  $('gezogen').classList.add('leer');
  $('gezogen').textContent = 'Noch niemand gezogen.';
  zeigeRest();
}
$('ziehen-reset').addEventListener('click', setzeZiehenZurueck);
// Gruppen gleichmässig füllen. «Nicht nebeneinander» kommt in verschiedene Gruppen,
// «Am selben Tisch» in dieselbe (bei «Lina: Nina, Peter» Lina mit mindestens einer der beiden).
function bildeGruppen(namen, g, konflikt, zusammen) {
  const anzahl = Math.max(1, Math.floor(namen.length / g));
  const kap = Array.from({ length: anzahl }, (_, i) => Math.floor(namen.length / anzahl) + (i < namen.length % anzahl ? 1 : 0));
  const da = new Set(namen);
  const wuensche = (zusammen || []).map(({ a, opt }) => ({ a, opt: [...opt].filter(b => da.has(b)) })).filter(w => da.has(w.a) && w.opt.length);
  const zaehle = gr => {
    const gruppeVon = new Map();
    gr.forEach((grp, i) => grp.forEach(n => gruppeVon.set(n, i)));
    const trennen = gr.reduce((s, grp) => s + grp.reduce((t, a, i) => t + grp.slice(i + 1).filter(b => konflikt.get(a)?.has(b)).length, 0), 0);
    const zusammenFehlt = wuensche.filter(w => !w.opt.some(b => gruppeVon.get(b) === gruppeVon.get(w.a))).length;
    return { trennen, zusammen: zusammenFehlt, summe: trennen + zusammenFehlt };
  };
  let beste = null, besteN = { summe: Infinity };
  for (let v = 0; v < 2000 && besteN.summe > 0; v++) {
    const gruppen = Array.from({ length: anzahl }, () => []);
    const gruppeVon = new Map();
    const frei = i => kap[i] - gruppen[i].length;
    const vertraegt = (n, i) => !konflikt.get(n) || !gruppen[i].some(m => konflikt.get(n).has(m));
    const setze = (n, i) => { gruppen[i].push(n); gruppeVon.set(n, i); };
    // Gruppen mit Platz, am wenigsten gefüllte zuerst, bei Gleichstand zufällig
    const offeneGruppen = (platz = 1) => mische(gruppen.map((_, i) => i).filter(i => frei(i) >= platz))
      .sort((a, b) => gruppen[a].length / kap[a] - gruppen[b].length / kap[b]);
    // 1. Wünsche «Am selben Tisch»
    for (const { a, opt } of mische(wuensche.slice())) {
      const ga = gruppeVon.get(a);
      if (ga !== undefined && opt.some(b => gruppeVon.get(b) === ga)) continue;
      const ohne = mische(opt.filter(b => !gruppeVon.has(b)));
      if (ga !== undefined) {                        // a ist schon eingeteilt: Partner dazu
        const b = frei(ga) > 0 && ohne.find(b => vertraegt(b, ga));
        if (b) setze(b, ga);
        continue;
      }
      const gb = mische(opt.map(b => gruppeVon.get(b)).filter(i => i !== undefined)).find(i => frei(i) > 0 && vertraegt(a, i));
      if (gb !== undefined) { setze(a, gb); continue; }   // zum schon eingeteilten Partner
      const b = ohne[0];
      if (!b) continue;
      const i = offeneGruppen(2).find(i => vertraegt(a, i) && vertraegt(b, i));
      if (i !== undefined) { setze(a, i); setze(b, i); }
    }
    // 2. alle übrigen, Personen mit «Nicht nebeneinander» zuerst
    const rest = mische(namen.filter(n => !gruppeVon.has(n))).sort((a, b) => (konflikt.get(b)?.size || 0) - (konflikt.get(a)?.size || 0));
    for (const n of rest) {
      const offen = offeneGruppen();
      setze(n, offen.find(i => vertraegt(n, i)) ?? offen[0]);
    }
    const n = zaehle(gruppen);
    if (n.summe < besteN.summe) { beste = gruppen; besteN = n; }
  }
  return { gruppen: beste.map(gr => mische(gr)), fehler: besteN };
}
// ersetzen: «Nochmals mischen», die verworfene Runde zählt dann nicht
function bildeUndZeige(ersetzen) {
  if (kl().gruppenArt === 'zufall' && kl().sitznachbarn) return tgSitznachbarn();
  const namen = anwesend();
  if (!namenListe().length) return toast('Trag zuerst Namen ein.');
  if (!namen.length) return toast('Niemand ist anwesend.');
  const puzzle = kl().gruppenArt === 'puzzle';
  const themen = puzzle ? themenListe() : [];
  if (puzzle && (themen.length < 2 || themen.length > 6)) return toast('Trag 2 bis 6 Teilthemen ein.');
  if (puzzle && namen.length < themen.length) return toast('Für ' + themen.length + ' Teilthemen braucht es mindestens ' + themen.length + ' Personen.');
  const g = puzzle ? themen.length : zahl($('gruppengroesse').value, 2, 20, 3);
  if (!puzzle) $('gruppengroesse').value = g;
  const r = regeln();
  const { gruppen, fehler } = puzzle ? bildeGruppen(namen, g, r.konflikt, r.zusammen) : mischeMitGedaechtnis(namen, g, r.konflikt, r.zusammen, ersetzen);
  const teileM = [];
  if (fehler.trennen) teileM.push('«Nicht nebeneinander»: ' + fehler.trennen + ' Paar' + (fehler.trennen === 1 ? '' : 'e') + ' in derselben Gruppe');
  if (fehler.zusammen) teileM.push('«Am selben Tisch»: ' + fehler.zusammen + ' Wunsch' + (fehler.zusammen === 1 ? '' : 'e') + ' nicht erfüllt');
  const verteilt = puzzle ? verteileThemen(gruppen, themen.length, r.konflikt) : null;
  if (verteilt && verteilt.paare) teileM.push('«Nicht nebeneinander»: ' + verteilt.paare + ' Paar' + (verteilt.paare === 1 ? '' : 'e') + ' in derselben Expertengruppe');
  if (teileM.length) toast('Nicht alle Regeln liessen sich einhalten. ' + teileM.join(', ') + '.');
  if (puzzle) {
    kl().themen = $('themen').value;
    const alt = kl().puzzle;
    kl().puzzle = { themen, gruppen: verteilt.gruppen, ansicht: 'experten' };
    tgPuzzleNeu(kl(), alt);
    speichere(); zeichne();
    return zeigePuzzle();
  }
  $('gruppen').innerHTML = '';
  gruppen.forEach((gr, i) => {
    const d = document.createElement('div');
    d.className = 'gruppe';
    const b = document.createElement('b');
    b.textContent = 'Gruppe ' + (i + 1);
    d.appendChild(b);
    gr.forEach(n => { const s = document.createElement('span'); s.textContent = n; d.appendChild(s); });
    $('gruppen').appendChild(d);
  });
  nachMischen(gruppen, ersetzen);
}
$('gruppen-btn').addEventListener('click', () => bildeUndZeige(false));
$('gm-neu').addEventListener('click', () => bildeUndZeige(true));
/* Drucken: was gerade an Gruppen da ist, über ../drucken/ */
function druckGruppen() {
  const k = kl(), block = (kopf, namen) => ({ kopf, namen });
  if (k.gruppenArt === 'puzzle' && k.puzzle) {
    const p = k.puzzle;
    return [
      { titel: 'Expertengruppen', gruppen: p.themen.map((t, i) => block(BUCHSTABEN[i] + ' · ' + t, p.gruppen.flatMap(g => g.filter(x => x.t === i).map(x => x.n)))) },
      { titel: 'Stammgruppen', gruppen: p.gruppen.map((g, i) => block('Stammgruppe ' + (i + 1), g.map(x => BUCHSTABEN[x.t] + ' · ' + x.n))) }
    ];
  }
  const gruppen = [...$('gruppen').querySelectorAll('.gruppe:not(.eigen-neu)')]
    .map(g => block(g.querySelector('b') ? g.querySelector('b').textContent : '', [...g.querySelectorAll('span:not(.gp-punkt)')].map(s => (s.querySelector('em') || s).textContent)))
    .filter(g => g.namen.length);
  return gruppen.length ? [{ titel: 'Gruppen', gruppen }] : [];
}
document.querySelectorAll('.gruppen-druck').forEach(b => b.addEventListener('click', () => {
  const teile = druckGruppen();
  if (!teile.length) return toast('Zuerst Gruppen bilden.');
  druckVorlage('gruppen', { liste: kl().name, teile });
}));
$('namen').addEventListener('input', zeigeRest);   // Zähler beim Ziehen

/* ── Gruppenpuzzle ─────────────────────────────────────── */
// Stammgruppen kommen aus bildeGruppen; hier bekommt jede Person ein Teilthema.
// Jede Gruppe deckt alle Themen ab, Überzählige verdoppeln reihum eines.
const BUCHSTABEN = 'ABCDEF';
function themenListe() { return $('themen').value.split('\n').map(z => z.trim()).filter(Boolean); }
// «Nicht nebeneinander» gilt auch in den Expertengruppen: gleiches Thema möglichst vermeiden
function verteileThemen(gruppen, anzahl, konflikt) {
  let beste = null, wenigste = Infinity;
  for (let v = 0; v < 2000 && wenigste > 0; v++) {
    let extra = Math.floor(Math.random() * anzahl);
    const experten = Array.from({ length: anzahl }, () => []);
    let paare = 0;
    const verteilt = gruppen.map(gr => mische(gr.slice()).map((n, i) => {
      const t = i < anzahl ? i : extra++ % anzahl;
      paare += experten[t].filter(m => konflikt.get(n)?.has(m)).length;
      experten[t].push(n);
      return { n, t };
    }).sort((a, b) => a.t - b.t));
    if (paare < wenigste) { beste = verteilt; wenigste = paare; }
  }
  return { gruppen: beste, paare: wenigste };
}
// Gespeichertes oder Importiertes nur in bekannter Form übernehmen
function normierePuzzle(p) {
  if (!p || !Array.isArray(p.themen) || !Array.isArray(p.gruppen) || p.themen.length < 2 || p.themen.length > 6) return null;
  const themen = p.themen.map(String);
  const gruppen = p.gruppen.filter(Array.isArray).map(gr => gr.filter(x => x && themen[x.t] !== undefined).map(x => ({ n: String(x.n), t: +x.t })));
  return gruppen.length ? { themen, gruppen, ansicht: p.ansicht === 'stamm' ? 'stamm' : 'experten' } : null;
}
function element(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  return e;
}
function zeigeGruppenArt() {
  const k = kl(), puzzle = k.gruppenArt === 'puzzle';
  document.querySelectorAll('[data-art]').forEach(b => b.classList.toggle('aktiv', b.dataset.art === k.gruppenArt));
  const eigen = k.gruppenArt === 'eigen';
  document.querySelectorAll('.nur-zufall').forEach(e => { e.hidden = puzzle; });
  $('gruppen-zeile').hidden = eigen;
  $('eigen-pool').hidden = $('eigen-zeile').hidden = !eigen;
  $('gp-eingabe').hidden = !puzzle;
  if ($('themen').value !== k.themen) $('themen').value = k.themen;
  $('zeit-experten').value = k.zeitExperten;
  $('zeit-stamm').value = k.zeitStamm;
  $('gruppen-hint').textContent = eigen ? 'Gruppe antippen, dann Namen antippen. Ziehen geht auch.' : puzzle ? '«Nicht nebeneinander» gilt für Stamm- und Expertengruppen, «Am selben Tisch» für die Stammgruppen.' : 'Wer übrig bleibt, kommt in eine bestehende Gruppe. Die Regeln gelten auch hier.';
  const sn = k.gruppenArt === 'zufall' && k.sitznachbarn;
  $('sn-hint').hidden = !sn;
  $('tg-verteilen').hidden = sn;
  if (sn) $('gruppen-hint').textContent = 'Wer nah beieinander sitzt, kommt zusammen. Niemand muss den Platz wechseln.';
  gmRunde = null;
  zeigeGedaechtnis();
  zeigePuzzle();
}
// Zurücksetzen gibt es, sobald etwas eingegeben oder gebildet ist
function zeigePuzzleLeeren() {
  const k = kl();
  $('puzzle-leeren').hidden = k.gruppenArt !== 'puzzle' || !(k.themen.trim() || k.puzzle);
}
function leerePuzzle() {
  if (!confirm('Teilthemen und Puzzle-Gruppen löschen?')) return;
  const k = kl(), std = neueKlasse('');
  if (gpPhase) setzeTimer(tDauer);
  Object.assign(k, { themen: '', puzzle: null, zeitExperten: std.zeitExperten, zeitStamm: std.zeitStamm });
  if (k.tischgruppen && k.tischgruppen.phase) k.tischgruppen = null;
  speichere(); zeigeGruppenArt(); zeichne();
}
$('puzzle-leeren').addEventListener('click', leerePuzzle);
function zeigePuzzle() {
  zeigePuzzleLeeren();
  const box = $('gruppen'), p = kl().gruppenArt === 'puzzle' ? kl().puzzle : null;
  $('gp-ansicht').hidden = !p;
  box.className = 'gruppen';
  box.innerHTML = '';
  if (kl().gruppenArt === 'eigen') return zeigeEigen();
  if (!p) return;
  const stamm = p.ansicht === 'stamm';
  document.querySelectorAll('[data-gp]').forEach(k => {
    const an = k.dataset.gp === p.ansicht;
    k.classList.toggle('aktiv', an);
    k.querySelector('.gp-plakette').setAttribute('aria-pressed', an);
  });
  box.className = 'gruppen puzzle ' + p.ansicht;
  const titel = element('div', 'gp-titel');
  titel.append(element('span', '', stamm ? 'Stammgruppen: einander erklären' : 'Expertengruppen: Thema erarbeiten'), element('span', 'gp-uhr'));
  const spalten = element('div', 'gp-spalten');
  const spalte = (kopf, namen) => {
    const s = element('div', 'gp-spalte'), g = element('div', 'gruppe' + (namen.length > 9 ? ' viele' : ''));
    namen.forEach(n => g.appendChild(element('span', '', n)));
    s.append(kopf, g);
    spalten.appendChild(s);
  };
  if (stamm) p.gruppen.forEach((gr, i) => spalte(element('div', 'gp-kopf', 'Stammgruppe ' + (i + 1)), gr.map(x => BUCHSTABEN[x.t] + ' · ' + x.n)));
  else p.themen.forEach((thema, t) => {
    const kopf = element('div', 'gp-kopf');
    kopf.append(element('span', 'gp-b', BUCHSTABEN[t]), element('span', 'gp-punkt', ' · '), element('span', 'gp-t', thema));
    spalte(kopf, p.gruppen.flatMap(gr => gr.filter(x => x.t === t).map(x => x.n)));
  });
  const anzahl = spalten.children.length;
  spalten.style.setProperty('--n', anzahl <= 6 ? anzahl : Math.ceil(anzahl / 2));
  spalten.classList.toggle('zwei-reihen', anzahl > 6);
  box.append(titel, spalten);
  if (stamm) {
    const band = element('div', 'gp-band');
    p.themen.forEach((thema, t) => { const s = element('span', '', thema); s.prepend(element('b', '', BUCHSTABEN[t])); band.appendChild(s); });
    box.appendChild(band);
  }
  passeKoepfe();
  zeigeGpUhr();
  zeigeGpStart();
}
// Passt ein Thema nicht auf eine Zeile, stehen bei allen Buchstabe und Thema untereinander
function passeKoepfe() {
  const box = $('gruppen');
  if (!box.classList.contains('experten') || !box.clientWidth) return;
  box.classList.remove('zwei');
  if ([...box.querySelectorAll('.gp-kopf')].some(k => k.scrollWidth > k.clientWidth + 1)) box.classList.add('zwei');
}
if (window.ResizeObserver) {
  let breite = 0;
  new ResizeObserver(() => { const b = $('gruppen').clientWidth; if (b !== breite) { breite = b; passeKoepfe(); } }).observe($('gruppen'));
}
// Läuft der Timer, steht die Zeit auch bei den Gruppen
function zeigeGpUhr() {
  const u = document.querySelector('#gruppen .gp-uhr');
  if (!u) return;
  const z = BEAMER_FENSTER ? (letzterZustand && letzterZustand.timer) : { laeuft: !!tTakt, rest: tRest, dauer: tDauer };
  const an = !!z && (z.laeuft || z.rest < z.dauer);
  const text = an ? $('timer-anzeige').textContent : '';
  if (u.textContent !== text) u.textContent = text;
  if (u.hidden === an) u.hidden = !an;
}
/* ── Eigene Gruppen ─────────────────────────────────────── */
// Antippen legt in die aktive Gruppe, Ziehen geht mit Maus und Finger.
// Abwesende bleiben gespeichert, werden aber nicht angezeigt.
function normiereEigen(e) {
  const gruppen = e && Array.isArray(e.gruppen) ? e.gruppen.filter(Array.isArray).map(g => g.map(String)) : [];
  if (!gruppen.length) gruppen.push([]);
  return { gruppen, aktiv: zahl(e && e.aktiv, 0, gruppen.length - 1, gruppen.length - 1) };
}
const freieNamen = () => { const vergeben = new Set(kl().eigen.gruppen.flat()); return anwesend().filter(n => !vergeben.has(n)); };
function zeigeEigen() {
  const { gruppen, aktiv } = kl().eigen, da = new Set(anwesend()), frei = freieNamen();
  const knopf = (klasse, text, label) => {
    const b = element('button', klasse, text);
    b.type = 'button';
    if (label) { b.setAttribute('aria-label', label); b.title = label; }
    return b;
  };
  const pool = $('eigen-pool'), chips = element('div', 'chips');
  frei.forEach(n => { const c = knopf('chip', n); c.dataset.name = n; chips.appendChild(c); });
  pool.replaceChildren(element('label', '', da.size ? 'Noch frei · ' + frei.length : 'Trag zuerst Namen ein.'), chips);
  const box = $('gruppen');
  box.className = 'gruppen eigen';
  box.replaceChildren(...gruppen.map((gr, i) => {
    const namen = gr.filter(n => da.has(n));
    const d = element('div', 'gruppe' + (i === aktiv ? ' aktiv' : '') + (namen.length ? '' : ' ohne'));
    d.dataset.g = i;
    const kopf = knopf('eigen-kopf', '');
    kopf.setAttribute('aria-pressed', i === aktiv);
    kopf.appendChild(element('b', '', 'Gruppe ' + (i + 1)));
    d.appendChild(kopf);
    if (!namen.length && gruppen.length > 1) d.appendChild(knopf('weg gruppe-weg', '✕', 'Gruppe ' + (i + 1) + ' entfernen'));
    namen.forEach(n => {
      const s = element('span', 'eigen-name');
      s.dataset.name = n;
      s.append(element('em', '', n), knopf('weg', '✕', n + ' entfernen'));
      d.appendChild(s);
    });
    return d;
  }), knopf('gruppe eigen-neu', '＋ Gruppe'));
  $('eigen-rest').disabled = !frei.length;
}
// ziel: Nummer der Gruppe, 'neu' oder null (zurück zu «Noch frei»)
function setzeInGruppe(name, ziel) {
  const e = kl().eigen;
  e.gruppen = e.gruppen.map(g => g.filter(n => n !== name));
  if (ziel === 'neu') ziel = e.gruppen.push([]) - 1;
  if (ziel !== null) {
    const konflikt = regeln().konflikt.get(name);
    const mit = konflikt && e.gruppen[ziel].find(n => konflikt.has(n));
    if (mit) toast('«Nicht nebeneinander»: ' + name + ' und ' + mit + '.');
    e.gruppen[ziel].push(name);
    e.aktiv = ziel;
  }
  speichere(); zeigeEigen();
}
function verteileRest() {
  const e = kl().eigen, frei = freieNamen(), da = new Set(anwesend());
  if (e.gruppen.length < 2) return toast('Leg zuerst mindestens zwei Gruppen an.');
  const { konflikt, zusammen } = regeln();
  const start = e.gruppen.map(g => g.filter(n => da.has(n)));
  let beste = null, besteNote = Infinity;
  for (let v = 0; v < 500 && besteNote > 1; v++) {
    const gr = start.map(g => g.slice()), neu = gr.map(() => []);
    let paare = 0;
    mische(frei.slice()).forEach(n => {
      const streit = i => gr[i].filter(m => konflikt.get(n)?.has(m)).length;
      const i = mische(gr.map((_, j) => j)).sort((a, b) => streit(a) - streit(b) || gr[a].length - gr[b].length)[0];
      paare += streit(i);
      gr[i].push(n); neu[i].push(n);
    });
    const fehlt = (zusammen || []).filter(({ a, opt }) => da.has(a) && [...opt].some(b => da.has(b)) && !gr.some(g => g.includes(a) && [...opt].some(b => g.includes(b)))).length;
    const groessen = gr.map(g => g.length);
    const note = (paare + fehlt) * 100 + Math.max(...groessen) - Math.min(...groessen);
    if (note < besteNote) { beste = neu; besteNote = note; }
  }
  e.gruppen = e.gruppen.map((g, i) => g.concat(beste[i]));
  if (besteNote >= 100) toast('Nicht alle Regeln liessen sich einhalten.');
  speichere(); zeigeEigen();
}
$('eigen-rest').addEventListener('click', verteileRest);
$('eigen-leeren').addEventListener('click', () => {
  if (kl().eigen.gruppen.flat().length && !confirm('Alle eigenen Gruppen leeren?')) return;
  kl().eigen = normiereEigen();
  speichere(); zeigeEigen();
});
let eigenZug = null, eigenGezogen = false;   // { name, x, y, geist }
$('teil-gruppen').addEventListener('click', ev => {
  if (kl().gruppenArt !== 'eigen' || BEAMER_FENSTER || eigenGezogen) return;
  const e = kl().eigen, t = ev.target, d = t.closest('.gruppe[data-g]'), name = t.closest('[data-name]')?.dataset.name;
  if (t.closest('.eigen-neu')) { e.aktiv = e.gruppen.push([]) - 1; }
  else if (t.closest('.gruppe-weg')) { e.gruppen.splice(+d.dataset.g, 1); e.aktiv = e.gruppen.length - 1; }
  else if (t.closest('.weg')) return setzeInGruppe(name, null);
  else if (name && !d) return setzeInGruppe(name, e.aktiv);
  else if (d) e.aktiv = +d.dataset.g;
  else return;
  speichere(); zeigeEigen();
});
function zugZiel(ev) {
  const t = document.elementFromPoint(ev.clientX, ev.clientY);
  return t && t.closest('#gruppen.eigen .gruppe, #eigen-pool');
}
function beendeZug() {
  eigenZug?.geist?.remove();
  document.querySelectorAll('#teil-gruppen .ziel').forEach(x => x.classList.remove('ziel'));
  eigenZug = null;
}
$('teil-gruppen').addEventListener('pointerdown', ev => {
  eigenGezogen = false;
  const q = ev.target.closest('[data-name]');
  if (!q || BEAMER_FENSTER || ev.button || !ev.isPrimary || ev.target.closest('.weg')) return;
  eigenZug = { name: q.dataset.name, x: ev.clientX, y: ev.clientY, geist: null };
});
document.addEventListener('pointermove', ev => {
  const z = eigenZug;
  if (!z) return;
  if (!z.geist) {
    if (Math.hypot(ev.clientX - z.x, ev.clientY - z.y) < 8) return;
    z.geist = document.body.appendChild(element('div', 'chip eigen-geist', z.name));
  }
  z.geist.style.left = ev.clientX + 'px';
  z.geist.style.top = ev.clientY + 'px';
  document.querySelectorAll('#teil-gruppen .ziel').forEach(x => x.classList.remove('ziel'));
  zugZiel(ev)?.classList.add('ziel');
});
document.addEventListener('pointerup', ev => {
  const z = eigenZug;
  if (!z) return;
  const ziel = z.geist && zugZiel(ev);
  eigenGezogen = !!z.geist;       // der folgende Klick gehört zum Ziehen
  beendeZug();
  if (ziel) setzeInGruppe(z.name, ziel.id === 'eigen-pool' ? null : ziel.classList.contains('eigen-neu') ? 'neu' : +ziel.dataset.g);
});
document.addEventListener('pointercancel', beendeZug);

document.querySelectorAll('[data-art]').forEach(b => b.addEventListener('click', () => {
  kl().gruppenArt = b.dataset.art;
  speichere(); zeigeGruppenArt();
}));
$('themen').addEventListener('input', () => { kl().themen = $('themen').value; speichere(); zeigePuzzleLeeren(); });
// Zeiten je Phase: je eine Karte, die als Ganzes die Ansicht wählt und den Timer startet
let gpPhase = null;          // für welche Phase der Timer gerade läuft
const gpSekunden = phase => (phase === 'stamm' ? kl().zeitStamm : kl().zeitExperten) * 60;
// Läuft oder pausiert der Timer dieser Phase?
const gpEigene = phase => gpPhase === phase && tRest > 0 && (!!tTakt || tRest < tDauer);
function zeigeGpStart() {
  const p = daten && kl().puzzle;
  if (!p) return;
  document.querySelectorAll('[data-gp]').forEach(karte => {
    const phase = karte.dataset.gp, knopf = karte.querySelector('.gp-start');
    const html = !gpEigene(phase) ? ic('play') + 'Start' : tTakt ? ic('pause') + 'Pause' : ic('play') + 'Weiter';
    if (knopf.dataset.stand !== html) { knopf.dataset.stand = html; knopf.innerHTML = html; }
    karte.querySelector('.gp-stopp').hidden = !gpEigene(phase);
    const voll = phase === p.ansicht;
    knopf.classList.toggle('btn-voll', voll);
    knopf.classList.toggle('btn-sec', !voll);
  });
}
function waehlePhase(phase) {
  const p = kl().puzzle;
  if (!p || p.ansicht === phase) return;
  p.ansicht = phase;
  tgPhaseAngleichen(kl());
  speichere();
  // Ist die Zeit der anderen Phase abgelaufen, soll sie nicht als 00:00 stehen bleiben
  if (gpPhase && gpPhase !== phase && !tTakt && tRest <= 0) setzeTimer(gpSekunden(phase));
  // Umschalten geht auch beim Sitzplan, wenn oben gerade andere Gruppen stehen
  if (kl().gruppenArt === 'puzzle') zeigePuzzle();
  zeichne();
}
document.querySelectorAll('[data-gp]').forEach(karte => karte.addEventListener('click', e => {
  if (!kl().puzzle) return;
  const phase = karte.dataset.gp;
  waehlePhase(phase);
  if (e.target.closest('.gp-stopp')) return setzeTimer(gpSekunden(phase));
  if (!e.target.closest('.gp-start')) return;
  if (!gpEigene(phase)) { setzeTimer(gpSekunden(phase)); gpPhase = phase; }
  timerStartPause();
}));
[['zeit-experten', 'zeitExperten', 15], ['zeit-stamm', 'zeitStamm', 20]].forEach(([id, feld, std]) => $(id).addEventListener('change', () => {
  kl()[feld] = zahl($(id).value, 1, 99, std);
  $(id).value = kl()[feld];
  speichere();
  // Neue Zeit für die angehaltene oder laufende Phase: Timer stoppen, «Start» nimmt die neue Zeit
  if (gpPhase === (feld === 'zeitStamm' ? 'stamm' : 'experten')) setzeTimer(kl()[feld] * 60);
  zeigeGpStart();
}));

/* ── Klänge (Web Audio, ohne Dateien) ─────────────────── */
let audio = null;
function ton() {
  if (!audio) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; audio = new AC(); }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}
// Ein angeschlagener Ton mit Obertönen, der weich ausklingt
function anschlag(ctx, zeit, freq, obertoene, dauer, lautstaerke) {
  const summe = ctx.createGain();
  summe.gain.setValueAtTime(0.0001, zeit);
  summe.gain.exponentialRampToValueAtTime(lautstaerke, zeit + 0.01);
  summe.gain.exponentialRampToValueAtTime(0.0001, zeit + dauer);
  summe.connect(ctx.destination);
  obertoene.forEach(([faktor, anteil]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq * faktor;
    g.gain.value = anteil;
    o.connect(g); g.connect(summe);
    o.start(zeit); o.stop(zeit + dauer + 0.05);
  });
  return summe;
}
// Klangfarben (Faktor, Anteil der Obertöne)
const KLANG = {
  rein: [[1, 1], [2, .25], [3, .08]],
  glocke: [[1, 1], [2.76, .35], [5.4, .12], [8.93, .05]],
  gong: [[1, 1], [1.48, .5], [2.03, .35], [2.74, .2], [3.9, .1]],
  schale: [[1, 1], [1.004, .9], [2.71, .35], [2.715, .3], [5.1, .12]],
  holz: [[1, 1], [3.93, .25], [9.2, .05]],
  metall: [[1, 1], [2.4, .5], [4.1, .3], [6.6, .2], [9.1, .1]]
};
const nn = n => 440 * Math.pow(2, (n - 69) / 12);   // MIDI-Notennummer → Hz
// ab: Startzeit auf der Audio-Uhr (für einen im Voraus geplanten Ton), sonst sofort
function folge(noten, abstand, klang, dauer, laut, ab) {
  const ctx = ton(); if (!ctx) return [];
  const t = (ab === undefined ? ctx.currentTime : ab) + 0.05;
  return noten.map((n, i) => n && anschlag(ctx, t + i * abstand, nn(n), klang, dauer, laut)).filter(Boolean);
}
const TIMER_TOENE = {
  gong:         ['Gong', ab => folge([43], 1, KLANG.gong, 6, .5, ab)],
  glockenspiel: ['Glockenspiel', ab => folge([84, 88, 91, 96], .22, KLANG.glocke, 1.8, .25, ab)],
  harfe:        ['Harfe', ab => folge([60, 64, 67, 72, 76, 79, 84, 88], .07, KLANG.rein, 2, .22, ab)]
};
const KLINGEL_TOENE = {
  tischglocke: ['Tischglocke', () => folge([88], 1, KLANG.glocke, 1.6, .4)],
  dingdong:    ['Ding-Dong', () => folge([76, 72], .3, KLANG.glocke, 1.6, .35)]
};
function waehleTon(selectId, toene, schluessel, std) {
  const sel = $(selectId);
  Object.entries(toene).forEach(([id, [name]]) => { const o = document.createElement('option'); o.value = id; o.textContent = name; sel.appendChild(o); });
  let gemerkt = std;
  try { gemerkt = localStorage.getItem(SPEICHER + schluessel) || std; } catch (e) {}
  sel.value = toene[gemerkt] ? gemerkt : std;
  sel.addEventListener('change', () => { try { localStorage.setItem(SPEICHER + schluessel, sel.value); } catch (e) {} toene[sel.value][1](); });
}
function dreiklang(ab) { return (TIMER_TOENE[$('timer-ton').value] || TIMER_TOENE.gong)[1](ab); }
// Safari und Chrome geben Ton erst nach einer Bedienung frei: bei jedem Klick und jeder Taste
// freischalten, damit auch Timer und Klingel aus dem Beamer-Fenster klingen.
['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { if (!BEAMER_FENSTER && (!audio || audio.state !== 'running')) ton(); }, true));
// Das Signal wird beim Start auf der Audio-Uhr vorausgeplant. So kommt es pünktlich, auch wenn
// der Browser die Seite im Hintergrund bremst (anderer Tab, PowerPoint im Vordergrund).
let geplanterTon = null;   // { zeit, knoten }
function brichTonAb() {
  if (!geplanterTon) return;
  geplanterTon.knoten.forEach(n => { try { n.disconnect(); } catch (e) {} });
  geplanterTon = null;
}
function tonVorplanen() {
  brichTonAb();
  const ctx = ton();
  if (!ctx || !tTakt) return;
  const zeit = ctx.currentTime + Math.max(0, (tEnde - Date.now()) / 1000);
  geplanterTon = { zeit, knoten: dreiklang(zeit - 0.05) };
}
function endTon() {
  // vorausgeplanter Ton läuft schon (Audio-Uhr ist mitgelaufen): nichts tun, sonst jetzt spielen
  if (geplanterTon && audio && audio.state === 'running' && audio.currentTime >= geplanterTon.zeit - 0.5) { geplanterTon = null; return; }
  brichTonAb();
  dreiklang();
}
function glocke() { (KLINGEL_TOENE[$('klingel-ton').value] || KLINGEL_TOENE.tischglocke)[1](); flyDingDong(); }

/* ── Timer ──────────────────────────────────────────────── */
const TIMER_VORGABEN = [30, 60, 120, 300, 600];
waehleTon('timer-ton', TIMER_TOENE, '-timer-ton', 'gong');
waehleTon('klingel-ton', KLINGEL_TOENE, '-klingel-ton', 'tischglocke');
let tDauer = 300, tRest = 300, tEnde = 0, tTakt = null;
TIMER_VORGABEN.forEach(sek => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.sek = sek;
  b.textContent = sek < 60 ? sek + ' s' : (sek / 60) + ' min';
  b.addEventListener('click', () => setzeTimer(sek));
  $('timer-presets').appendChild(b);
});
const mmss = s => { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function zeigeTimer() {
  const a = $('timer-anzeige');
  // Endspurt: Klasse wechselt jede Sekunde zwischen takt0 und takt1, damit der Puls neu startet
  const sek = Math.ceil(tRest), end = !!tTakt && tRest > 0 && sek <= 10;
  a.classList.toggle('endspurt', end);
  a.classList.toggle('takt0', end && sek % 2 === 0);
  a.classList.toggle('takt1', end && sek % 2 === 1);
  a.textContent = mmss(tRest);
  $('timer-fuell').style.width = (tDauer ? Math.max(0, Math.min(1, tRest / tDauer)) * 100 : 0) + '%';
  $('timer-start').innerHTML = tTakt ? ic('pause') + 'Pause' : ic('play') + (tRest < tDauer && tRest > 0 ? 'Weiter' : 'Start');
  $('timer-presets').querySelectorAll('.preset').forEach(b => b.classList.toggle('aktiv', +b.dataset.sek === tDauer));
  zeigeGpUhr();
  zeigeGpStart();
}
function stoppeTakt() { clearInterval(tTakt); tTakt = null; }
function setzeTimer(sek, felderLassen) {
  stoppeTakt();
  brichTonAb();
  tDauer = tRest = Math.max(1, Math.min(5999, sek));
  gpPhase = null;
  if (!felderLassen) {
    $('timer-min').value = Math.floor(tDauer / 60);
    $('timer-sek').value = tDauer % 60;
  }
  $('timer-anzeige').classList.remove('fertig');
  try { localStorage.setItem(SPEICHER + '-timer', tDauer); } catch (e) {}
  zeigeTimer();
}
function timerStartPause() {
  ton();   // Ton freischalten, solange ein Klick vorliegt
  if (tTakt) { tRest = (tEnde - Date.now()) / 1000; stoppeTakt(); brichTonAb(); return zeigeTimer(); }
  if (tRest <= 0) tRest = tDauer;
  $('timer-anzeige').classList.remove('fertig');
  tEnde = Date.now() + tRest * 1000;
  tTakt = setInterval(() => {
    tRest = (tEnde - Date.now()) / 1000;
    if (tRest <= 0) {
      tRest = 0; stoppeTakt(); zeigeTimer();
      $('timer-anzeige').classList.add('fertig');
      endTon();
      return;
    }
    zeigeTimer();
  }, 100);
  tonVorplanen();
  zeigeTimer();
}
$('timer-start').addEventListener('click', timerStartPause);
$('timer-reset').addEventListener('click', () => setzeTimer(tDauer));
$('timer-plus').addEventListener('click', () => {
  tRest = Math.max(0, tRest) + 60;
  if (tTakt) { tEnde += 60000; tonVorplanen(); }
  tDauer = Math.max(tDauer, tRest);
  $('timer-anzeige').classList.remove('fertig');
  zeigeTimer();
});
['timer-min', 'timer-sek'].forEach(id => $(id).addEventListener('change', () => {
  setzeTimer(zahl($('timer-min').value, 0, 99, 0) * 60 + zahl($('timer-sek').value, 0, 59, 0), true);
}));

/* ── Klingel ────────────────────────────────────────────── */
$('klingel-btn').addEventListener('click', () => glocke());
$('timer-ton').addEventListener('change', () => { if (tTakt) tonVorplanen(); });

/* ── Flyover: kleines schwebendes Fenster ─────────────────── */
// Chrome/Edge: Document Picture-in-Picture (bleibt immer im Vordergrund).
// Andere Browser: normales kleines Pop-up-Fenster.
let flyFenster = null, flyAnsicht = null, flyGeplant = false, flyDingTimer = null;
const FLY_QUELLE = {
  timer:   () => '<div class="timer-rahmen"><svg class="timer-ring" aria-hidden="true"><path class="spur"/><path class="rest" pathLength="100"/></svg><div class="timer-anzeige"></div></div>',
  klingel: () => '<div class="fly-klingel">' + ic('glocke') + 'Klingel</div>'
};
function flyTimerAktualisieren(d) {
  if (flyZeit(d)) return;
  const a = d.querySelector('.timer-anzeige');
  if (!a) return;
  a.textContent = $('timer-anzeige').textContent;
  a.className = $('timer-anzeige').className;
  zeichneRing(d.querySelector('.timer-ring'), timerAnteil());
}
// Rahmen um die Zeit, der mit der ablaufenden Zeit Stück für Stück verschwindet
function zeichneRing(svg, anteil) {
  if (!svg) return;
  const box = svg.parentNode.querySelector('.timer-anzeige');
  const W = box.offsetWidth, H = box.offsetHeight;
  if (!W || !H) return;
  const s = Math.max(4, Math.round(Math.min(W, H) * .05));
  const r0 = parseFloat(svg.ownerDocument.defaultView.getComputedStyle(box).borderTopLeftRadius) || 0;
  const k = [W, H, s, r0].join('x');
  if (svg.dataset.k !== k) {
    svg.dataset.k = k;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const o = s / 2, r = Math.max(0, Math.min(r0, W / 2 - o, H / 2 - o));
    const d = `M${W / 2},${o} H${W - o - r} A${r},${r} 0 0 1 ${W - o},${o + r} V${H - o - r} A${r},${r} 0 0 1 ${W - o - r},${H - o} H${o + r} A${r},${r} 0 0 1 ${o},${H - o - r} V${o + r} A${r},${r} 0 0 1 ${o + r},${o} Z`;
    svg.querySelectorAll('path').forEach(p => { p.setAttribute('d', d); p.setAttribute('stroke-width', s); });
  }
  svg.querySelector('.rest').setAttribute('stroke-dasharray', (anteil * 100).toFixed(3) + ' 100');
}
// Anteil der verbleibenden Zeit, laufend aus der Endzeit berechnet (nicht nur jede Sekunde)
function timerAnteil() {
  const t = BEAMER_FENSTER ? (letzterZustand && letzterZustand.timer) : { laeuft: !!tTakt, ende: tEnde, rest: tRest, dauer: tDauer };
  if (!t || !t.dauer) return 0;
  const rest = t.laeuft ? (t.ende - Date.now()) / 1000 : t.rest;
  return Math.max(0, Math.min(1, rest / t.dauer));
}
setInterval(() => {
  if (imBeamer() && document.body.dataset.beamer === 'timer') zeichneRing(document.querySelector('#timer-box .timer-ring'), timerAnteil());
  if (flyFenster && !flyFenster.closed && flyAnsicht === 'timer') zeichneRing(flyFenster.document.querySelector('.timer-ring'), timerAnteil());
}, 100);
function flyZeichne() {
  flyGeplant = false;
  if (!flyFenster || flyFenster.closed) return;
  const d = flyFenster.document;
  d.body.classList.toggle('sicht-lp', document.body.classList.contains('sicht-lp'));
  const ziel = d.getElementById('fly-inhalt');
  if (!ziel) return;
  if (ziel.dataset.ansicht !== flyAnsicht) { ziel.dataset.ansicht = flyAnsicht; ziel.innerHTML = FLY_QUELLE[flyAnsicht](); }
  if (flyAnsicht === 'timer') flyTimerAktualisieren(d);
}
function flyPlane() { if (flyFenster && !flyGeplant) { flyGeplant = true; setTimeout(flyZeichne, 0); } }   // kein rAF: läuft im Hintergrund-Tab nicht
new MutationObserver(() => { flyPlane(); planeZustand(); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
/* Safari: Bild-in-Bild über ein Video, das aus einer Zeichenfläche gespeist wird.
   Kein Adressfeld, bleibt im Vordergrund. Bedienen lässt es sich nicht, nur anzeigen. */
let vp = null;   // { canvas, ctx, video, takt, dingBis }
const videoPipMoeglich = () => !!document.pictureInPictureEnabled && !!HTMLCanvasElement.prototype.captureStream && !!HTMLVideoElement.prototype.requestPictureInPicture;
const GLOCKE_PFAD = ['M10.3 21a1.94 1.94 0 0 0 3.4 0', 'M3.3 15.3A1 1 0 0 0 4 17h16a1 1 0 0 0 .7-1.7C19.4 14 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.4 6-2.7 7.3'];
function vpZeichne() {
  if (!vp) return;
  const c = vp.canvas, g = vp.ctx, W = c.width, H = c.height;
  const BG = '#23b2c6', FG = '#1c1c1c', schrift = '"IBM Plex Sans","DejaVu Sans", Verdana, Tahoma, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (Date.now() < vp.dingBis) {
    g.fillStyle = FG; g.fillRect(0, 0, W, H);
    g.fillStyle = BG; g.font = '800 ' + Math.round(W * .13) + 'px ' + schrift;
    g.fillText('Ding-Dong!', W / 2, H / 2);
    return;
  }
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  if (flyAnsicht === 'timer' && zeitModus() === 'uhr') {
    g.fillStyle = FG; vpUhr(g, W, H, schrift);
  } else if (flyAnsicht === 'timer' && zeitModus() === 'stoppuhr') {
    g.fillStyle = FG; g.font = '800 ' + Math.round(Math.min(W * .2, H * .38)) + 'px ' + schrift;
    g.fillText(zeitKurz(), W / 2, H / 2);
  } else if (flyAnsicht === 'timer') {
    // wie im Beamer: Zeit in einem Feld, dessen Rahmen mit der Zeit verschwindet; am Ende invertiert und blinkend
    const rand = Math.round(Math.min(W, H) * .07), s = Math.round(Math.min(W, H) * .045);
    const w = W - 2 * rand, h = H - 2 * rand, o = s / 2, r = Math.min(w, h) * .22;
    const kasten = new Path2D(`M${rand + r},${rand} H${rand + w - r} A${r},${r} 0 0 1 ${rand + w},${rand + r} V${rand + h - r} A${r},${r} 0 0 1 ${rand + w - r},${rand + h} H${rand + r} A${r},${r} 0 0 1 ${rand},${rand + h - r} V${rand + r} A${r},${r} 0 0 1 ${rand + r},${rand} Z`);
    const ri = r - o;
    const ring = new Path2D(`M${rand + w / 2},${rand + o} H${rand + w - o - ri} A${ri},${ri} 0 0 1 ${rand + w - o},${rand + o + ri} V${rand + h - o - ri} A${ri},${ri} 0 0 1 ${rand + w - o - ri},${rand + h - o} H${rand + o + ri} A${ri},${ri} 0 0 1 ${rand + o},${rand + h - o - ri} V${rand + o + ri} A${ri},${ri} 0 0 1 ${rand + o + ri},${rand + o} Z`);
    const umfang = 2 * (w - 2 * o - 2 * ri) + 2 * (h - 2 * o - 2 * ri) + 2 * Math.PI * ri;
    const fertig = $('timer-anzeige').classList.contains('fertig');
    if (fertig && !vp.fertigSeit) vp.fertigSeit = Date.now();
    if (!fertig) vp.fertigSeit = 0;
    const blinkHell = fertig && Date.now() - vp.fertigSeit < 4000 && (Date.now() - vp.fertigSeit) % 1000 > 250 && (Date.now() - vp.fertigSeit) % 1000 < 750;
    const invertiert = fertig && !blinkHell;
    // Endspurt: kurzer Puls mit dunklem Aufblitzen zu Beginn jeder der letzten 10 Sekunden
    const restS = tTakt ? (tEnde - Date.now()) / 1000 : 0;
    const phase = Math.ceil(restS) - restS;
    const puls = tTakt && restS > 0 && restS <= 10 ? 1 : 0;
    const gross = 1 + .04 * puls * Math.max(0, 1 - phase / .35), dunkel = puls && phase < .32 ? 1 : 0;
    g.save(); g.translate(W / 2, H / 2); g.scale(gross, gross); g.translate(-W / 2, -H / 2);
    g.fillStyle = invertiert ? FG : 'rgba(28,28,28,.07)'; g.fill(kasten);
    if (dunkel) { g.globalAlpha = dunkel; g.fillStyle = FG; g.fill(kasten); g.globalAlpha = 1; }
    g.lineWidth = s; g.strokeStyle = dunkel ? '#fff' : FG;
    g.globalAlpha = .18; g.setLineDash([]); g.stroke(ring);
    g.globalAlpha = 1; g.setLineDash([timerAnteil() * umfang, umfang + 1]); g.stroke(ring); g.setLineDash([]);
    g.fillStyle = invertiert || dunkel > .5 ? BG : FG; g.font = '800 ' + Math.round(Math.min(W * .2, H * .38)) + 'px ' + schrift;
    g.fillText(tTakt ? mmss(restS) : $('timer-anzeige').textContent, W / 2, H / 2 + H * .02);
    g.restore();
  } else {
    const f = H * .4 / 24;
    g.save(); g.translate(W / 2 - 12 * f, H * .14); g.scale(f, f);
    g.strokeStyle = FG; g.globalAlpha = .7; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
    GLOCKE_PFAD.forEach(d => g.stroke(new Path2D(d)));
    g.restore();
    g.globalAlpha = .7; g.fillStyle = FG; g.font = '800 ' + Math.round(H * .1) + 'px ' + schrift;
    g.fillText('KLINGEL', W / 2, H * .8); g.globalAlpha = 1;
  }
}
// Vorbereiten, sobald die Maus über einem Flyover-Knopf ist: Safari verlangt,
// dass das Video beim Klick schon läuft.
function vpVorbereiten() {
  if (vp || window.documentPictureInPicture || !videoPipMoeglich()) return;
  const canvas = document.createElement('canvas');
  canvas.width = 880; canvas.height = 520;
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.autoplay = true;
  video.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0;pointer-events:none';
  document.body.appendChild(video);
  vp = { canvas, ctx: canvas.getContext('2d'), video, dingBis: 0 };
  vpZeichne();
  video.srcObject = canvas.captureStream(25);
  video.play().catch(() => {});
  vp.takt = setInterval(vpZeichne, 40);
  const abbau = () => { if (!vp) return; clearInterval(vp.takt); clearTimeout(vp.warte); video.pause(); video.remove(); vp = null; };
  vp.warte = setTimeout(() => { if (document.pictureInPictureElement !== video) abbau(); }, 30000);   // nur vorbereitet, nie geöffnet
  video.addEventListener('enterpictureinpicture', () => clearTimeout(vp && vp.warte));
  video.addEventListener('leavepictureinpicture', abbau);
}
async function oeffneVideoPip() {
  vpVorbereiten();
  vpZeichne();
  if (document.pictureInPictureElement === vp.video) return true;
  try { await vp.video.requestPictureInPicture(); return true; } catch (e) { return false; }
}
function flyDingDong() {
  if (vp) { vp.dingBis = Date.now() + 2500; vpZeichne(); }
  if (!flyFenster || flyFenster.closed) return;
  const el = flyFenster.document.getElementById('fly-dingdong');
  if (!el) return;
  el.hidden = false;
  clearTimeout(flyDingTimer);
  flyDingTimer = setTimeout(() => { el.hidden = true; }, 2500);
}
async function oeffneFlyover(ansicht) {
  flyAnsicht = ansicht;
  if (flyFenster && !flyFenster.closed) { flyZeichne(); try { flyFenster.focus(); } catch (e) {} return; }
  let w = null;
  if (window.documentPictureInPicture) {
    try { w = await documentPictureInPicture.requestWindow({ width: 440, height: 260 }); } catch (e) { w = null; }
  } else if (videoPipMoeglich() && await oeffneVideoPip()) {
    return;
  }
  if (!w) {
    w = window.open('', 'toolbox-flyover', 'popup,width=440,height=260');
    if (!w) return toast('Das Fenster wurde blockiert. Erlaube Pop-ups für diese Seite.');
    w.document.open();
    w.document.write('<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Toolbox</title></head><body></body></html>');
    w.document.close();
  }
  const d = w.document;
  d.title = 'Toolbox';
  // Stile als Text übernehmen: Verlinkte Dateien lädt das kleine Fenster nicht zuverlässig
  const stil = d.createElement('style');
  stil.textContent = [...document.styleSheets].map(blatt => {
    try {
      return [...blatt.cssRules].map(r => r.cssText).join('\n')
        .replace(/url\("(?!data:)([^"]+)"\)/g, (_, pfad) => `url("${new URL(pfad, blatt.href || location.href).href}")`);
    } catch (e) { return ''; }
  }).join('\n');
  d.head.appendChild(stil);
  d.body.className = 'flyover';
  d.body.innerHTML = '<div id="fly-inhalt"></div><div id="fly-dingdong" hidden>Ding-Dong!</div>';
  d.addEventListener('keydown', e => {
    if (e.key === '§' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); if (!e.repeat) klingeln(); }
    if (e.key === ' ' && flyAnsicht === 'timer') { e.preventDefault(); if (!e.repeat) leertaste(); }
  });
  d.addEventListener('click', e => { if (flyAnsicht === 'timer' && e.target.closest('.timer-rahmen, .fly-zeit')) leertaste(); });
  w.addEventListener('resize', () => flyZeichne());
  w.addEventListener('pagehide', () => { if (flyFenster === w) flyFenster = null; });
  flyFenster = w;
  flyZeichne();
}
document.querySelectorAll('.flyover-btn').forEach(b => {
  b.addEventListener('click', () => oeffneFlyover(b.dataset.fly));
  ['pointerenter', 'focus'].forEach(t => b.addEventListener(t, vpVorbereiten));
});
const klingeln = () => (BEAMER_FENSTER ? kanal.postMessage({ typ: 'befehl', was: 'klingeln', an: chef }) : glocke());
try { setzeTimer(parseInt(localStorage.getItem(SPEICHER + '-timer'), 10) || 300); } catch (e) { setzeTimer(300); }

/* ── Start ───────────────────────────────────────────────── */
daten = lade();
fuelleFormular();
/* Beamer: «Vollbild» bzw. «Schliessen» verschwindet, wenn die Maus ruht */
let zeigerRuhe = null;
function zeigerWach() {
  document.body.classList.add('zeiger');
  clearTimeout(zeigerRuhe);
  zeigerRuhe = setTimeout(() => document.body.classList.remove('zeiger'), 3000);
}
['mousemove', 'mousedown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, zeigerWach, { passive: true }));
// Das Beamer-Fenster zeigt immer die Sicht der Klasse
try { if (!BEAMER_FENSTER && localStorage.getItem(SPEICHER + '-sicht') === 'lp') setzeSicht(true); } catch (e) {}
if (BEAMER_FENSTER) {
  document.body.classList.add('beamer-fenster');
  document.title = 'Toolbox – Beamer';
  oeffneBeamer(['plan', 'ziehen', 'gruppen', 'timer'].includes(BEAMER_FENSTER) ? BEAMER_FENSTER : 'plan');
  kanal && kanal.postMessage({ typ: 'hallo' });
}

/* Im Ablauf eingebettet («?imraum=1»): nur Liste, Auslosen, Timer und Klingel */
if (new URLSearchParams(location.search).has('imraum')) document.documentElement.classList.add('imraum');
