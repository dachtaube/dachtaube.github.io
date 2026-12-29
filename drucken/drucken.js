/* Druckvorlagen: Die Vorbereitungsseite legt ihren Inhalt unter «druck-<tool>»
   im Browser ab (druckVorlage in gemeinsam.js), hier wird er gesetzt.
   Nichts davon verlässt das Gerät. */
'use strict';
const $ = id => document.getElementById(id);
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
const mischen = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const grenzen = (w, min, max, sonst) => Math.max(min, Math.min(max, parseInt(w, 10) || sonst));
const linien = n => '<div class="linie"></div>'.repeat(n);

function blatt(inhalt, klasse = '') {
  const b = document.createElement('section');
  b.className = 'blatt ' + klasse;
  b.innerHTML = inhalt;
  $('blaetter').appendChild(b);
  return b;
}
/* Schrift verkleinern, bis der Inhalt in seinen Kasten passt */
function einpassen(el, min = 2) {
  let mm = parseFloat(getComputedStyle(el).fontSize) * 25.4 / 96;
  while (mm > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
    mm -= .2;
    el.style.fontSize = mm + 'mm';
  }
}
const seitenFormat = quer => { $('format').textContent = '@page{size:A4' + (quer ? ' landscape' : '') + ';margin:0}'; };

/* Rückfrage mit beschrifteten Antworten; Esc bricht ab */
function frage(text, antworten) {
  const d = document.createElement('dialog');
  d.innerHTML = '<p></p><div></div>';
  d.firstElementChild.textContent = text;
  antworten.forEach(([name, tu]) => {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = name;
    b.addEventListener('click', () => { d.close(); tu(); });
    d.lastElementChild.appendChild(b);
  });
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  d.showModal();
}

/* Schalter und Zahlenfelder in der Leiste */
function schalter(liste, start, beiWahl) {
  const knoepfe = liste.map(([wert, name]) => {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = name;
    b.setAttribute('aria-pressed', wert === start);
    b.addEventListener('click', () => { knoepfe.forEach(k => k.setAttribute('aria-pressed', k === b)); beiWahl(wert); });
    $('wahl').appendChild(b);
    return b;
  });
}
function zahl(name, wert, min, max, beiWahl) {
  const l = document.createElement('label');
  l.textContent = name;
  const i = document.createElement('input');
  i.type = 'number';
  i.min = min;
  i.max = max;
  i.value = wert;
  i.addEventListener('input', () => { if (i.value !== '') beiWahl(grenzen(i.value, min, max, wert)); });
  l.appendChild(i);
  $('wahl').appendChild(l);
  return l;
}
const leeren = () => { $('blaetter').innerHTML = ''; };

/* ── Eisbrecher-Bingo ─────────────────────────────────────── */
function bingo(d) {
  const n = d.groesse === 16 ? 4 : 3;
  let anzahl = 12, karten = [];
  function zeichne() {
    while (karten.length < anzahl) karten.push(mischen(d.aussagen).slice(0, n * n));
    leeren();
    for (let i = 0; i < anzahl; i += 2) {
      blatt(karten.slice(i, Math.min(i + 2, anzahl)).map(k =>
        '<div class="bingo"><div class="bingo-kopf">Eisbrecher-Bingo<span>Name: ______________</span></div>'
        + '<p>Finde für jedes Feld eine andere Person. Sie schreibt ihren Vornamen hinein.</p>'
        + '<div class="gitter" style="grid-template-columns:repeat(' + n + ',1fr);grid-auto-rows:' + (n === 3 ? 34 : 24) + 'mm">'
        + k.map(a => '<div class="feld" style="font-size:' + (n === 3 ? 3.9 : 3.1) + 'mm"><span>' + esc(a.charAt(0).toUpperCase() + a.slice(1)) + '</span><i></i></div>').join('')
        + '</div></div>').join(''));
    }
    document.querySelectorAll('.feld').forEach(f => einpassen(f));
  }
  zahl('Karten', anzahl, 1, 200, w => { anzahl = w; zeichne(); });
  $('hinweis').textContent = 'Zwei Karten pro Blatt, jede anders gemischt. An der Linie in der Mitte schneiden.';
  zeichne();
}

/* ── Lernkarten-Duell ─────────────────────────────────────── */
function lernkarten(d) {
  const erste = t => String(t).split('|')[0].trim();
  const fragen = d.karten.map((k, i) => {
    const richtig = erste(k.a);
    let falsch = [...new Set((k.w || []).filter(x => x && x !== richtig))];
    if (d.fuellen && falsch.length < 3) {
      const andere = mischen([...new Set(d.karten.filter((_, j) => j !== i).map(c => erste(c.a)))].filter(x => x !== richtig && !falsch.includes(x)));
      falsch = falsch.concat(andere.slice(0, 3 - falsch.length));
    }
    return { f: k.f, bild: typeof k.b === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(k.b) ? k.b : null, alle: k.a.split('|').map(x => x.trim()).filter(Boolean).join(' / '), richtig, optionen: falsch.length ? mischen([richtig, ...falsch.slice(0, 3)]) : null };
  });
  let art = 'wahl', teams = grenzen(d.teams, 2, 6, 4);

  const zeile = (q, nr) => {
    const bild = q.bild ? '<img class="frage-bild" alt="" src="' + q.bild + '">' : '';
    const inhalt = bild + (art === 'wahl' && q.optionen
      ? '<b>' + esc(q.f) + '</b><div class="optionen">' + q.optionen.map((o, i) => '<span' + (o === q.richtig ? ' class="loesung"' : '') + '>' + 'ABCD'[i] + ' ' + esc(o) + '</span>').join('') + '</div>'
      : '<div class="ohne"><b>' + esc(q.f) + '</b><span class="loesung">' + esc(q.alle) + '</span></div>');
    return '<tr class="karte"><td class="nr">' + nr + '</td><td class="f">' + inhalt + '</td>' + '<td></td>'.repeat(6) + '</tr>';
  };
  function neuesBlatt(erstes) {
    const anleitung = art === 'wahl'
      ? 'Lies eine Frage mit A–D vor. Jedes Team berät leise und legt seine Antwortkarte verdeckt hin. Auf «Zeigen!» decken alle gleichzeitig auf. Jedes richtige Team bekommt ein Kreuz. Die Lösung ist <mark>blau markiert</mark>.'
      : 'Lies eine Frage vor. Jedes Team berät leise und schreibt seine Antwort auf. Auf «Zeigen!» decken alle gleichzeitig auf. Jedes richtige Team bekommt ein Kreuz. Die Lösung ist <mark>rechts blau</mark>.';
    return blatt('<div class="duell">' + (erstes ? '<div class="band">Lernkarten-Duell für die Leitung: ' + esc(d.titel || 'Lernkarten') + '</div><p>' + anleitung + '</p>' : '')
      + '<table><colgroup><col style="width:8mm"><col>' + '<col style="width:10mm">'.repeat(6) + '</colgroup><tbody><tr><th>Nr.</th><th class="frage">Frage</th>'
      + [1, 2, 3, 4, 5, 6].map(i => '<th>T' + i + '</th>').join('') + '</tr></tbody></table></div>', 'fuer-leitung');
  }
  /* Passt die letzte Zeile nicht mehr, kommt sie auf das nächste Blatt */
  const zuHoch = b => b.firstElementChild.scrollHeight > b.clientHeight;
  function anhaengen(b, html) {
    b.querySelector('tbody').insertAdjacentHTML('beforeend', html);
    return b.querySelector('tbody').lastElementChild;
  }
  function zeichne() {
    leeren();
    let b = neuesBlatt(true);
    const setze = html => {
      const tr = anhaengen(b, html);
      if (zuHoch(b)) { tr.remove(); b = neuesBlatt(false); anhaengen(b, html); }
    };
    fragen.forEach((q, i) => setze(zeile(q, i + 1)));
    setze('<tr class="total"><td colspan="2">Total</td>' + '<td></td>'.repeat(6) + '</tr>');
    if (art === 'wahl') {
      for (let t = 0; t < teams; t++) blatt('<div class="antwort">' + [...'ABCD'].map(l => '<div><b>' + l + '</b></div>').join('') + '</div>');
    }
    feld.hidden = art !== 'wahl';
    $('hinweis').textContent = 'Zuerst das Blatt für die Leitung' + (art === 'wahl' ? ', danach ein Blatt Antwortkarten pro Team (schwarze Linien schneiden).' : '.')
      + (art === 'wahl' && fragen.some(q => !q.optionen) ? ' Karten ohne falsche Antworten stehen ohne Auswahl da.' : '');
  }
  schalter([['wahl', 'Mit Auswahl A–D'], ['frei', 'Ohne Auswahl']], art, w => { art = w; zeichne(); });
  const feld = zahl('Antwortkarten für Teams', teams, 0, 30, w => { teams = w; zeichne(); });
  zeichne();
}

/* ── Standpunkt-Linie ─────────────────────────────────────── */
function standpunkt(d) {
  const these = esc(d.these);
  const stufen = f => Array.from({ length: 11 }, (_, i) => f(i)).join('');
  /* Alles in einem Auftrag: A4 quer, die Auswertung (Hochformat) liegt beim Drucken gedreht darauf */
  seitenFormat(true);
  function zeichne(mitPolen) {
    leeren();
    /* Die Plakate stehen ohne These da und lassen sich wiederverwenden */
    if (mitPolen) [['Nein', '←'], ['Ja', '→']].forEach(([wort, pfeil]) =>
      blatt('<div class="pol"><div class="wort">' + wort + '</div><div class="pfeil">' + pfeil + '</div></div>', 'quer'));
    const b = blatt('<div class="these-blatt"><h2>' + these + '</h2><div class="strahl">' + stufen(i => '<i style="left:' + i * 10 + '%"></i>') + '</div>'
      + '<div class="enden"><span>Nein</span><span>Mitte</span><span>Ja</span></div></div>', 'quer');
    /* Lange These kleiner setzen */
    const t = b.firstElementChild, h = t.firstElementChild;
    for (let mm = 19; mm > 8 && t.scrollHeight > t.clientHeight; mm--) h.style.fontSize = mm - 1 + 'mm';

    const skala = '<div class="skala">' + stufen(i => '<i style="left:' + i * 10 + '%"><b>' + i + '</b></i>') + '</div><div class="enden"><span>Nein</span><span>Ja</span></div>';
    const a = blatt('<div class="poster"><div class="band">' + these + '</div><p>Ein Kreuz oder Klebepunkt pro Person, übereinander stapeln.</p>'
      + '<h3>1. Runde</h3>' + skala + '<h3>2. Runde, nach der Diskussion</h3>' + skala + '<h3>Was hat bewegt?</h3>' + linien(3) + '</div>', 'auswertung');
    /* Lange These: Skalen etwas niedriger */
    const p = a.firstElementChild;
    for (let hoehe = 64; hoehe > 40 && p.scrollHeight > a.clientHeight; hoehe -= 2) p.style.setProperty('--hoehe', hoehe + 'mm');
  }
  zeichne(true);
  $('hinweis').textContent = '«Nein» und «Ja» an die beiden Enden des Raums, die These gut sichtbar, die Auswertung zum Festhalten. Die Plakate passen zu jeder These. Alles A4.';

  /* Wurden die Plakate hier schon einmal gedruckt, vor dem Drucken nachfragen */
  const GEDRUCKT = 'druck-standpunkt-plakate';
  return weiter => {
    const drucke = mitPolen => {
      zeichne(mitPolen);
      if (mitPolen) { try { localStorage.setItem(GEDRUCKT, '1'); } catch (e) {} }
      else addEventListener('afterprint', () => zeichne(true), { once: true });
      weiter();
    };
    let schon = false;
    try { schon = !!localStorage.getItem(GEDRUCKT); } catch (e) {}
    if (!schon) return drucke(true);
    frage('Plakate «Ja» und «Nein» nochmals drucken?', [['Nein, nur These und Auswertung', () => drucke(false)], ['Ja, alles drucken', () => drucke(true)]]);
  };
}

/* ── Brief an mich ────────────────────────────────────────── */
function brief(d) {
  const falz = [99, 198].map(y => '<div class="falz l" style="top:' + y + 'mm"></div><div class="falz r" style="top:' + y + 'mm"></div>').join('');
  blatt('<div class="drittel" style="padding:12mm 18mm 0"><div class="brief-titel" style="font-size:8mm">Brief an mich</div>'
    + '<div style="font-size:4.6mm;font-weight:700;margin-top:4mm;overflow-wrap:anywhere">' + esc(d.frage) + '</div><div class="fuell">' + linien(12) + '</div></div>'
    + '<div style="height:197.8mm;padding:2mm 18mm 10mm;display:flex;flex-direction:column"><div class="fuell">' + linien(24) + '</div>'
    + '<div style="font-size:4mm;margin-top:6mm">Datum: __________</div></div>' + falz);
  blatt('<div class="drittel" style="padding:12mm 18mm"><div style="height:100%;border:.8mm solid #9b2c43;border-radius:4mm;color:#9b2c43;display:flex;align-items:center;justify-content:center;gap:4mm;font-size:8mm;font-weight:700">'
    + '<span>Nicht vor dem</span><span style="border-bottom:.4mm solid #9b2c43;width:48mm;height:9mm"></span><span>öffnen</span></div></div>'
    + '<div class="drittel" style="padding:30mm 30mm 0"><div class="brief-titel" style="font-size:10mm">Brief an mich</div>'
    + '<div style="display:flex;gap:4mm;align-items:flex-end;margin-top:12mm;font-size:5mm"><span>von</span><span style="flex:1;border-bottom:.3mm solid #999"></span></div></div>' + falz);
  $('hinweis').textContent = 'Beidseitig drucken (an der langen Seite wenden). Zweimal gefaltet passt der Brief in ein Couvert C5/6.';
}

/* ── Exit-Ticket ──────────────────────────────────────────── */
function exitticket(d) {
  const fragen = d.fragen.slice(0, 4);
  const texte = fragen.filter(q => q.typ === 'text').length;
  /* «3 Dinge …» bekommt drei Linien, sonst richtet sich die Zahl nach der Anzahl Textfragen */
  const zeilen = t => { const m = /^([1-5])\s/.exec(t); return m ? +m[1] : texte === 1 ? 5 : texte < 4 ? 3 : 2; };
  const teil = q => '<div class="q">' + esc(q.text) + '</div>' + (
    q.typ === 'ampel' ? '<div class="kreise">' + [['#d6423a', 'Noch unsicher'], ['#f2b705', 'Teils, teils'], ['#3f9b4f', 'Sicher']].map(([c, n]) => '<div><i style="border:1.6mm solid ' + c + '"></i>' + n + '</div>').join('') + '</div>'
    : q.typ === 'skala' ? '<div class="kreise" style="font-size:4mm">' + [1, 2, 3, 4, 5].map(n => '<div><i></i>' + n + '</div>').join('') + '</div><div class="skala-enden"><span>gar nicht</span><span>voll und ganz</span></div>'
    : linien(zeilen(q.text)));
  const zettel = '<div class="zettel"><div class="innen"><div class="band">' + esc(d.titel || 'Exit-Ticket') + '</div>' + fragen.map(teil).join('')
    + '<div class="name"><span>Name (freiwillig)</span><span></span></div></div></div>';
  const b = blatt('<div class="zettel-blatt">' + zettel.repeat(4) + '</div>');
  /* Viel Inhalt: zuerst engere Linien und Abstände, zuletzt alles verkleinern */
  b.querySelectorAll('.innen').forEach(i => {
    const platz = i.clientHeight;
    const hoehe = () => [...i.children].reduce((s, k) => s + k.offsetHeight + parseFloat(getComputedStyle(k).marginTop || 0), 0)
      - parseFloat(getComputedStyle(i.lastElementChild).marginTop);
    for (let h = 8.5; h >= 6.5 && hoehe() > platz; h -= .5) i.style.setProperty('--zh', h + 'mm');
    if (hoehe() > platz) i.style.setProperty('--qa', '3mm');
    for (let f = .97; f > .5 && hoehe() * (i.style.zoom || 1) > platz; f -= .03) {
      i.style.zoom = f;
      i.style.height = platz / f + 'px';
    }
  });
  $('hinweis').textContent = 'Vier Zettel pro Blatt, an den schwarzen Linien schneiden.';
}

/* ── Warteschlange: Zufallswörter ─────────────────────────── */
function schlange(d) {
  const teile = (liste, n) => Array.from({ length: Math.ceil(liste.length / n) }, (_, i) => liste.slice(i * n, (i + 1) * n));
  if (d.was === 'liste') {
    teile(d.liste, 28).forEach(l => blatt('<div class="woerter"><div class="band">' + esc(d.titel) + ' · Wörter (nur für die Leitung)</div>'
      + '<table><tr><th>Nr.</th><th>Name</th><th>Wort</th></tr>'
      + l.map(p => '<tr><td>' + p.nr + '</td><td>' + esc(p.name) + '</td><td><b>' + esc(p.wort) + '</b></td></tr>').join('') + '</table></div>'));
    $('hinweis').textContent = 'Nicht auflegen oder projizieren: Hier stehen alle Wörter.';
    return;
  }
  teile(d.liste, 16).forEach(l => {
    const b = blatt('<div class="wort-zettel">' + l.map(p => '<div><span>Warteschlange · ' + esc(d.titel) + '</span><strong>' + p.nr + ' · ' + esc(p.name)
      + '</strong><span>Dein Wort (nicht weitergeben)</span><b>' + esc(p.wort) + '</b></div>').join('') + '</div>');
    b.querySelectorAll('.wort-zettel > div').forEach(z => einpassen(z));
  });
  $('hinweis').textContent = 'An den schwarzen Linien schneiden.';
}

/* ── Gruppen aus der Toolbox: ein Blatt je Teil ───────────── */
function gruppen(d) {
  const datum = new Date().toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' });
  d.teile.forEach(t => {
    const b = blatt('<div class="gruppen-blatt"><h2><span>' + esc(t.titel) + (d.liste ? ' · ' + esc(d.liste) : '') + '</span><small>' + datum + '</small></h2><div class="kaesten">'
      + t.gruppen.map(g => '<div><b>' + esc(g.kopf) + '</b>' + g.namen.map(n => '<p>' + esc(n) + '</p>').join('') + '</div>').join('') + '</div></div>');
    einpassen(b.firstElementChild);
  });
}

/* ── Partnerinterview: 2 Fragenblätter (A5) ───────────────── */
function interview(d) {
  const zettel = '<div class="interview"><div class="innen"><h2><span>' + esc(d.titel || 'Partnerinterview') + '</span><small>Partnerinterview · ' + esc(d.minuten) + ' Min</small></h2>'
    + '<p>Streiche, was du nicht gefragt werden möchtest. Dann gib das Blatt deinem Gegenüber.</p>'
    + d.fragen.map(f => '<div class="f"><i></i><span>' + esc(f) + '</span></div>').join('')
    + '<div class="eigene"><span>Eigene Frage:</span><span></span></div></div></div>';
  blatt(zettel + zettel).querySelectorAll('.innen').forEach(i => einpassen(i));
}

/* ── Start ────────────────────────────────────────────────── */
const VORLAGEN_DRUCK = {
  bingo: { name: 'Eisbrecher-Bingo', farbe: '#d9c28f', auf: '#1c1c1c', baue: bingo, gut: d => Array.isArray(d.aussagen) && d.aussagen.length },
  lernkarten: { name: 'Lernkarten-Duell', farbe: '#8fc1ef', auf: '#1c1c1c', baue: lernkarten, gut: d => Array.isArray(d.karten) && d.karten.length },
  standpunkt: { name: 'Standpunkt-Linie', farbe: '#146c68', auf: '#ffffff', baue: standpunkt, gut: d => d.these },
  brief: { name: 'Brief an mich', farbe: '#9b2c43', auf: '#ffffff', baue: brief, gut: d => d.frage },
  schlange: { name: 'Warteschlange', farbe: '#0027a9', auf: '#ffffff', baue: schlange, gut: d => Array.isArray(d.liste) && d.liste.length },
  gruppen: { name: 'Gruppen', farbe: '#23b2c6', auf: '#1c1c1c', baue: gruppen, gut: d => Array.isArray(d.teile) && d.teile.length },
  interview: { name: 'Partnerinterview', farbe: '#844c82', auf: '#ffffff', baue: interview, gut: d => Array.isArray(d.fragen) && d.fragen.length },
  exitticket: { name: 'Exit-Ticket', farbe: '#a99bf0', auf: '#1c1c1c', baue: exitticket, gut: d => Array.isArray(d.fragen) && d.fragen.length }
};
async function start() {
  const tool = location.hash.slice(1), v = VORLAGEN_DRUCK[tool];
  let d = null;
  try { d = JSON.parse(localStorage.getItem('druck-' + tool)); } catch (e) {}
  if (!v || !d || !v.gut(d)) {
    $('druck').hidden = true;
    $('hinweis').textContent = 'Keine Vorlage vorhanden. Öffne ein Tool und wähle dort «Drucken».';
    return;
  }
  document.title = v.name + ': Druckvorlage';
  $('kopf').textContent = v.name;
  document.documentElement.style.setProperty('--farbe', v.farbe);
  document.documentElement.style.setProperty('--auf', v.auf);
  /* Erst mit geladener Schrift messen */
  await Promise.all(['400', '700'].map(g => document.fonts.load(g + ' 4mm "IBM Plex Sans"'))).catch(() => {});
  /* Ein Tool kann vor dem Drucken noch etwas klären */
  vorDemDrucken = v.baue(d) || vorDemDrucken;
}
let vorDemDrucken = weiter => weiter();
/* Kurz warten, damit geänderte Seiten gesetzt sind */
$('druck').addEventListener('click', () => vorDemDrucken(() => setTimeout(() => window.print(), 50)));
addEventListener('hashchange', () => location.reload());
start();
