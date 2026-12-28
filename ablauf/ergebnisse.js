/* Alle Ergebnisse eines Ablaufs auf einer Seite (Leitung) */
'use strict';
const $ = id => document.getElementById(id);
const raumId = new URLSearchParams(location.search).get('r') || '';

async function lade(pfad, praefixId) {
  if (!DB_URL && /^(standpunkte|briefe)\//.test(pfad)) {
    let k = {};
    try { k = JSON.parse(localStorage.getItem('test-datenbank')) || {}; } catch (e) {}
    for (const t of teile(pfad)) k = (k || {})[t];
    return k || {};
  }
  if (!DB_URL) {
    try { return JSON.parse(localStorage.getItem(praefixId)) || {}; } catch (e) { return {}; }
  }
  const r = await fetch(wurzelUrl(pfad, await token()));
  if (!r.ok) throw new Error(r.status);
  return await r.json() || {};
}

function el(tag, text, klasse) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (klasse) e.className = klasse;
  return e;
}
const eintraege = o => Object.values(o || {}).filter(x => x && typeof x === 'object').sort((a, b) => (a.t || 0) - (b.t || 0));
const liste = texte => { const u = el('ul'); texte.forEach(t => u.append(el('li', t))); return u; };
const leer = () => el('p', 'Keine Antworten.', 'wenig');

/* Balken: [[Name, Anzahl]] */
function balken(reihen) {
  const t = el('table'), max = Math.max(1, ...reihen.map(r => r[1]));
  reihen.forEach(([name, n]) => {
    const z = el('tr'), b = el('td', undefined, 'bar'), s = el('span');
    s.style.width = n / max * 100 + '%';
    b.append(s);
    z.append(el('td', name, 'n'), b, el('td', String(n), 'z'));
    t.append(z);
  });
  return t;
}

/* Gleiche Wörter zusammenfassen wie in der Wortwolke */
function zaehle(texte) {
  const m = new Map();
  texte.forEach(t => {
    const k = t.toLocaleLowerCase('de-CH').replace(/^[\s.,;:!?«»"'()\-–]+|[\s.,;:!?«»"'()\-–]+$/g, '');
    if (!k) return;
    const w = m.get(k) || [t, 0];
    w[1]++;
    m.set(k, w);
  });
  return [...m.values()].sort((a, b) => b[1] - a[1]);
}

function zeigeWortwolke(box, baum) {
  const texte = eintraege(baum.beitraege).filter(o => !o.aus).map(o => sauber(o.text, 400)).filter(Boolean);
  if (!texte.length) return box.append(leer());
  box.append((baum.meta || {}).modus === 'karten' ? liste(texte) : balken(zaehle(texte)));
}

function zeigeUmfrage(box, baum) {
  const r = eintraege(baum.antworten).filter(o => !o.aus && typeof o.text === 'string')
    .map(o => [sauber(o.text, 200), Object.keys(o.stimmen || {}).length]).sort((a, b) => b[1] - a[1]);
  box.append(r.length ? balken(r) : leer());
}

function zeigeExitticket(box, baum) {
  const antworten = eintraege(baum.antworten);
  if (!antworten.length) return box.append(leer());
  Object.entries((baum.meta || {}).fragen || {}).sort().forEach(([key, q]) => {
    box.append(el('h3', q.text));
    if (q.typ === 'text') {
      const texte = antworten.filter(o => o['aus' + key.slice(1)] !== true && typeof o[key] === 'string').map(o => sauber(o[key], 600)).filter(Boolean);
      return box.append(texte.length ? liste(texte) : leer());
    }
    const namen = q.typ === 'ampel' ? ['Noch unsicher', 'Teils, teils', 'Sicher'] : ['1', '2', '3', '4', '5'];
    const r = namen.map((n, i) => [n, antworten.filter(o => o[key] === i + 1).length]).reverse();
    box.append(balken(r));
  });
}

function zeigeFragenwand(box, baum) {
  const f = eintraege(baum.fragen).filter(o => typeof o.text === 'string')
    .map(o => [sauber(o.text, 500) + (o.name ? ' (' + sauber(o.name, 30) + ')' : ''), Object.values(o.stimmen || {}).reduce((a, b) => a + (Number(b) || 0), 0), sauber(o.antwort, 1000)])
    .sort((a, b) => b[1] - a[1]);
  if (!f.length) return box.append(el('p', 'Keine Fragen.', 'wenig'));
  box.append(liste(f.map(([text, n, antwort]) => text + (n ? ' · ' + n : '') + (antwort ? ' → ' + antwort : ''))));
}

function zeigeBoard(box, baum) {
  const bloecke = Object.values((baum.meta || {}).bloecke || {});
  const zettel = eintraege(baum.notes).filter(o => !o.aus && sauber(o.text, 300));
  if (!zettel.length) return box.append(el('p', 'Keine Zettel.', 'wenig'));
  const vergeben = new Set();
  const gruppe = (titel, z) => {
    if (!z.length) return;
    box.append(el('h3', titel), liste(z.map(o => { const n = Object.keys(o.stimmen || {}).length; return sauber(o.text, 300) + (n ? ' · ' + n : ''); })));
  };
  /* Zuordnung wie im Board: Kennung, Nummer, sonst Farbe */
  const blockVon = o => {
    let i = bloecke.findIndex(b => b.id && b.id === o.block);
    if (i < 0 && typeof o.block === 'number' && bloecke[o.block]) i = o.block;
    return i < 0 ? bloecke.findIndex(b => b.farbe === o.farbe) : i;
  };
  bloecke.forEach((b, i) => {
    const z = zettel.filter(o => blockVon(o) === i);
    z.forEach(o => vergeben.add(o));
    gruppe(sauber(b.text, 80) || 'Zettel', z);
  });
  gruppe('Weitere', zettel.filter(o => !vergeben.has(o)));
}

/* Rangliste und Häufigkeiten zeigt das Tool selbst; hier steht, was gespielt wurde */
function zeigeSpiel(box, baum, punkte) {
  const n = Object.keys(baum.spieler || {}).length;
  box.append(el('p', n + (n === 1 ? ' Person hat' : ' Personen haben') + ' mitgespielt.'), liste(punkte));
}
const zeigeDuell = (box, baum) => zeigeSpiel(box, baum, Object.values((baum.meta || {}).karten || {}).map(c => sauber(c.f, 160) + ' → ' + sauber(c.a, 100)));
const zeigeBingo = (box, baum) => zeigeSpiel(box, baum, Object.values((baum.meta || {}).aussagen || {}).map(t => sauber(t, 80)));
function zeigeStandpunkt(box, baum) {
  const punkte = Object.values(baum.punkte || {}).filter(p => p && Number.isInteger(p.a));
  if (!punkte.length) return box.append(leer());
  const runde = (titel, werte) => {
    box.append(el('h3', titel), balken([['Nein (0–3)', werte.filter(w => w <= 3).length], ['Mitte (4–6)', werte.filter(w => w > 3 && w < 7).length], ['Ja (7–10)', werte.filter(w => w >= 7).length]]));
  };
  runde('1. Runde', punkte.map(p => p.a));
  if (punkte.some(p => Number.isInteger(p.b))) runde('2. Runde', punkte.map(p => Number.isInteger(p.b) ? p.b : p.a));
}
function zeigeBrief(box, baum, s) {
  const n = Object.keys(baum.marken || {}).length;
  const link = new URL('../brief/brief.html?b=' + s.id + '&abholen=1', location.href).href;
  const a = el('a', link);
  a.href = link;
  box.append(el('p', n + (n === 1 ? ' Brief' : ' Briefe') + ' versiegelt. Abholen ab ' + new Date(baum.meta.ab).toLocaleDateString('de-CH', { dateStyle: 'long' }) + ':'), a);
}
const ZEIGE = { standpunkt: zeigeStandpunkt, brief: zeigeBrief, wortwolke: zeigeWortwolke, umfrage: zeigeUmfrage, exitticket: zeigeExitticket, fragenwand: zeigeFragenwand, board: zeigeBoard, duell: zeigeDuell, bingo: zeigeBingo };

async function starte() {
  const melde = t => $('inhalt').replaceChildren(el('p', t));
  if (!RAUM_ID.test(raumId)) return melde('Dieser Link ist unvollständig.');
  try {
    const raum = await lade('raeume/' + raumId, 'raum-test-' + raumId);
    if (!raum.meta) return melde('Diesen Ablauf gibt es nicht (mehr).');
    if (!await binRaumLeitung(raumId, raum.meta, await raumKennung())) return melde('Die Ergebnisse sieht nur die Leitung.');
    const teile = [];
    const reihe = schrittListe(raum);
    if (raum.meta.wand) reihe.push({ typ: 'fragenwand', id: raum.meta.wand, titel: 'Fragen zwischendurch' });
    for (const [i, s] of reihe.filter(s => s.art !== 'pause').entries()) {
      const box = el('section'), art = ARTEN[s.typ];
      const h = el('h2');
      h.append(el('small', (i + 1) + ' · ' + art.name), s.id ? s.titel : s.frage || s.titel);
      box.append(h);
      if (s.id) {
        const baum = await lade(art.sammlung + '/' + s.id + (art.zweig || ''), art.test(s.id));
        if (!baum.meta) box.append(el('p', 'Nicht mehr vorhanden.', 'wenig'));
        else ZEIGE[s.typ](box, baum, s);
      }
      teile.push(box);
    }
    const da = Object.keys(raum.da || {}).length;
    $('name').textContent = raum.meta.name;
    document.title = raum.meta.name + ' · Ergebnisse';
    $('datum').textContent = new Date(raum.meta.t).toLocaleDateString('de-CH', { dateStyle: 'long' }) + ' · ' + da + (da === 1 ? ' Person' : ' Personen');
    $('inhalt').replaceChildren(...teile);
    $('druck-btn').hidden = $('neu-btn').hidden = false;
  } catch (e) { melde('Die Ergebnisse konnten nicht geladen werden (' + e.message + ').'); }
}

$('druck-btn').addEventListener('click', () => print());
$('neu-btn').addEventListener('click', () => location.reload());
starte();
