'use strict';
const $ = id => document.getElementById(id);
const SPEICHER = 'checkin-v1';
const FOKUS = [
  ['alle', 'Alle'],
  ['k', 'Kennenlernen'],
  ['p', 'Kurz & praktisch'],
  ['s', 'Stimmung aufhellen'],
  ['r', 'Reflexion']
];
const ARTEN = [['in', 'Check-in'], ['out', 'Check-out']];

let zustand = { art: 'in', fokus: 'alle', saetze: {}, aktiv: '', eigeneIn: '', eigeneOut: '', nurEigene: false };
try { Object.assign(zustand, JSON.parse(localStorage.getItem(SPEICHER)) || {}); } catch (e) {}
/* Beschädigte oder veraltete Werte aus dem Speicher auf Standard zurücksetzen */
if (!ARTEN.some(([k]) => k === zustand.art)) zustand.art = 'in';
if (!FOKUS.some(([k]) => k === zustand.fokus)) zustand.fokus = 'alle';
if (typeof zustand.eigeneIn !== 'string') zustand.eigeneIn = '';
if (typeof zustand.eigeneOut !== 'string') zustand.eigeneOut = '';
/* Fragensätze: Name plus je eine Fragenliste für Check-in (ein) und Check-out (aus) */
const neueSatzId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
if (!zustand.saetze || typeof zustand.saetze !== 'object' || Array.isArray(zustand.saetze)) zustand.saetze = {};
for (const id of Object.keys(zustand.saetze)) {
  const x = zustand.saetze[id];
  if (!x || typeof x !== 'object') { delete zustand.saetze[id]; continue; }
  x.name = String(x.name || 'Fragensatz'); x.ein = typeof x.ein === 'string' ? x.ein : ''; x.aus = typeof x.aus === 'string' ? x.aus : '';
}
if (!Object.keys(zustand.saetze).length) {   // bisherige eigene Fragen übernehmen
  const id = neueSatzId();
  zustand.saetze[id] = { name: 'Mein Fragensatz', ein: zustand.eigeneIn, aus: zustand.eigeneOut };
  zustand.aktiv = id;
}
if (!zustand.saetze[zustand.aktiv]) zustand.aktiv = Object.keys(zustand.saetze)[0];
delete zustand.eigeneIn; delete zustand.eigeneOut;
const satz = () => zustand.saetze[zustand.aktiv];
zustand.nurEigene = zustand.nurEigene === true;
if (!['zufall', 'liste'].includes(zustand.reihum)) zustand.reihum = 'aus';
function speichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(zustand)); } catch (e) {} }

// ---------- Fragen zusammenstellen ----------
function eigeneListe(art) {
  const roh = art === 'in' ? satz().ein : satz().aus;
  return roh.split('\n').map(s => s.trim()).filter(Boolean)
    .map((text, i) => ({ id: 'e' + art + i, art, fokus: 'eigen', text, eigen: true }));
}
function pool() {
  const eigene = eigeneListe(zustand.art);
  if (zustand.nurEigene) return eigene;
  const basis = window.CHECKIN_FRAGEN.filter(f => f.art === zustand.art && (zustand.fokus === 'alle' || f.fokus === zustand.fokus));
  return zustand.fokus === 'alle' ? basis.concat(eigene) : basis;
}
function mischen(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Stapel: gemischt, ohne Wiederholung bis alle gezogen sind; Verlauf für «Zurück»
let stapel = [], verlauf = [], pos = -1;

function neuMischen(startFrage) {
  const p = pool();
  stapel = mischen(p.slice());
  if (startFrage) {
    stapel = stapel.filter(f => f.text !== startFrage.text);
    stapel.unshift(startFrage);
  }
  verlauf = []; pos = -1;
  weiter(true);
}

function weiter(erstes) {
  if (pos < verlauf.length - 1) { pos++; zeigen('rein'); return; }
  if (!stapel.length) {
    const p = pool();
    if (!p.length) { verlauf = []; pos = -1; zeigen(); return; }
    // neue Runde, aber nicht mit derselben Frage beginnen
    const letzte = verlauf[pos];
    stapel = mischen(p.slice());
    if (letzte && stapel.length > 1 && stapel[0].text === letzte.text) stapel.push(stapel.shift());
  }
  verlauf.push(stapel.shift());
  pos = verlauf.length - 1;
  zeigen(erstes ? null : 'rein');
}
function zurueck() {
  if (pos <= 0) return;
  pos--; zeigen('zurueck');
}

// ---------- Anzeige ----------
function artName(a) { return a === 'in' ? 'Check-in' : 'Check-out'; }
function fokusName(f) { return f === 'eigen' ? 'Eigene Frage' : (FOKUS.find(x => x[0] === f) || [, ''])[1]; }

function zeigen(richtung) {
  const f = verlauf[pos];
  const total = pool().length;
  const nr = pos + 1;
  const ett = artName(zustand.art) + (f && zustand.fokus !== 'alle' || (f && f.eigen) ? ' · ' + fokusName(f.fokus) : '');
  const zaehl = total ? (((nr - 1) % total) + 1) + ' / ' + total : '';
  for (const [fr, et, za] of [[$('frage'), $('etikett'), $('zaehler')], [$('b-frage'), $('b-etikett'), $('b-zaehler')]]) {
    fr.classList.remove('rein', 'zurueck');
    if (f) {
      fr.textContent = f.text;
    } else {
      fr.innerHTML = '<span class="leere">Keine Fragen in dieser Auswahl. Schreib eigene Fragen oder wähle einen anderen Fokus.</span>';
    }
    if (richtung) { void fr.offsetWidth; fr.classList.add(richtung); }
    et.textContent = ett; za.textContent = zaehl;
  }
  $('zurueck-btn').disabled = pos <= 0;
  $('weiter-btn').disabled = $('link-btn').disabled = !f;
  if (f) history.replaceState(null, '', '#' + hashFuer(f));
  letzteAnzeige = { typ: 'anzeige', html: $('frage').innerHTML, etikett: ett, zaehler: zaehl, richtung: richtung || null, reihum: reihumStand() };
  if (kanal && !BEAMER_FENSTER) kanal.postMessage(letzteAnzeige);
}

function knoepfe() {
  $('art').innerHTML = ARTEN.map(([k, n]) =>
    `<button class="preset${zustand.art === k ? ' aktiv' : ''}" data-art="${k}" aria-pressed="${zustand.art === k}">${n}</button>`).join('');
  const zahl = f => window.CHECKIN_FRAGEN.filter(x => x.art === zustand.art && (f === 'alle' || x.fokus === f)).length
    + (f === 'alle' ? eigeneListe(zustand.art).length : 0);
  $('fokus').innerHTML = FOKUS.map(([k, n]) =>
    `<button class="preset${zustand.fokus === k ? ' aktiv' : ''}" data-fokus="${k}" aria-pressed="${zustand.fokus === k}"${zustand.nurEigene ? ' disabled style="opacity:.4"' : ''}>${n}<span class="n">${zahl(k)}</span></button>`).join('');
}

// ---------- Reihum: wer ist dran ----------
// Namen aus den Listen der Toolbox (gleicher Browser); Abwesende fehlen.
let runde = [], dran = 0;
function toolboxListen() {
  try {
    const d = JSON.parse(localStorage.getItem('sitzplan-v1'));
    return Object.entries(d.klassen).map(([id, k]) => {
      const weg = new Set(k.abwesend || []);
      const namen = (k.namen || []).map(n => String(n).trim()).filter(n => n && !weg.has(n));
      return { id, name: String(k.name || 'Liste'), namen, aktiv: id === d.aktiv };
    }).filter(l => l.namen.length);
  } catch (e) { return []; }
}
const gewaehlteListe = () => { const l = toolboxListen(); return l.find(x => x.id === zustand.liste) || l.find(x => x.aktiv) || l[0]; };
function neueRunde() {
  const l = gewaehlteListe();
  runde = l && zustand.reihum !== 'aus' ? l.namen.slice() : [];
  if (zustand.reihum === 'zufall') mischen(runde);
  dran = 0;
}
function reihumStand() { return runde.length ? { jetzt: runde[dran], danach: runde[dran + 1] || '' } : null; }
function zeigeBand(el, r) {
  el.hidden = !r;
  el.textContent = '';
  if (!r) return;
  const jetzt = document.createElement('span');
  jetzt.className = 'jetzt'; jetzt.textContent = r.jetzt;
  el.appendChild(jetzt);
  if (!r.danach) return;
  const danach = document.createElement('span'), label = document.createElement('b');
  danach.className = 'danach'; label.textContent = 'Als Nächstes';
  danach.append(label, r.danach);
  el.appendChild(danach);
}
function zeigeReihum() {
  const listen = toolboxListen(), l = gewaehlteListe(), an = runde.length > 0;
  $('liste').replaceChildren(...listen.map(x => new Option(x.name, x.id, false, x === l || x.id === (l && l.id))));
  $('liste-zeile').hidden = $('reihum-art').hidden = !listen.length;
  document.querySelectorAll('[data-reihum]').forEach(b => {
    b.classList.toggle('aktiv', b.dataset.reihum === zustand.reihum);
    b.setAttribute('aria-pressed', b.dataset.reihum === zustand.reihum);
  });
  $('reihum-hint').innerHTML = listen.length ? 'Listen aus der Toolbox. Abwesende werden ausgelassen.' : 'Noch keine Namen. <a href="../toolbox/">Liste in der Toolbox anlegen →</a>';
  $('person-steuerung').hidden = !an;
  $('naechste-person').textContent = an && dran === runde.length - 1 ? 'Neue Runde →' : 'Nächste Person →';
  $('vor-person').disabled = dran === 0;
  $('weiter-btn').classList.toggle('btn-voll', !an);
  $('karte-fuss').hidden = an;
  zeigeBand($('band'), reihumStand());
  zeigeBand($('b-band'), reihumStand());
  document.body.classList.toggle('hat-band', an);
  if (letzteAnzeige) {
    letzteAnzeige = Object.assign({}, letzteAnzeige, { reihum: reihumStand(), richtung: null });
    if (kanal) kanal.postMessage(letzteAnzeige);
  }
}
function naechstePerson() {
  if (!runde.length) return;
  if (dran < runde.length - 1) dran++; else neueRunde();
  zeigeReihum();
}
function vorigePerson() { if (dran > 0) { dran--; zeigeReihum(); } }

// ---------- Links ----------
function hashFuer(f) {
  if (f.eigen) return 'a=' + f.art + '&t=' + encodeURIComponent(f.text);
  return 'f=' + f.id;
}
function ausHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('f')) {
    const f = window.CHECKIN_FRAGEN.find(x => x.id === h.get('f'));
    if (f) return f;
  }
  if (h.get('t')) {
    const art = h.get('a') === 'out' ? 'out' : 'in';
    return { id: 'link', art, fokus: 'eigen', text: h.get('t').slice(0, 300), eigen: true };
  }
  return null;
}
function toast(t) {
  const el = $('toast'); el.textContent = t; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800);
}
async function linkKopieren() {
  const f = verlauf[pos]; if (!f) return;
  const url = location.href.split('#')[0] + '#' + hashFuer(f);
  try { await navigator.clipboard.writeText(url); toast('Link zur Frage kopiert'); }
  catch (e) { prompt('Link kopieren:', url); }
}

// ---------- Beamer ----------
// Klick auf «Beamer»: eigenes Fenster, das auf den Beamer gezogen wird; dieses Fenster bleibt das Kontrollfenster.
// Mit Umschalttaste oder bei blockiertem Pop-up: ganzflächig in diesem Fenster.
const BEAMER_FENSTER = new URLSearchParams(location.search).has('beamer');
const kanal = 'BroadcastChannel' in window ? new BroadcastChannel('checkin-beamer') : null;
let beamerFenster = null, letzteAnzeige = null;

function beamerFensterAuf() {
  if (beamerFenster && !beamerFenster.closed) {
    try { beamerFenster.focus(); } catch (e) {}
    return toast('Das Beamer-Fenster ist schon offen.');
  }
  const w = kanal && window.open(location.pathname + '?beamer=1', 'checkin-beamer', 'popup,width=1280,height=800');
  if (!w) return beamerAuf();
  beamerFenster = w;
  toast('Beamer-Fenster geöffnet. Zieh es auf den Beamer und klick dort auf «Vollbild».');
}
function anzeigeAnwenden(m) {
  const fr = $('b-frage');
  fr.classList.remove('rein', 'zurueck');
  fr.innerHTML = m.html;
  if (m.richtung) { void fr.offsetWidth; fr.classList.add(m.richtung); }
  $('b-etikett').textContent = m.etikett;
  $('b-zaehler').textContent = m.zaehler;
  zeigeBand($('b-band'), m.reihum);
  document.body.classList.toggle('hat-band', !!m.reihum);
  document.title = m.etikett.split(' · ')[0] + ' · Beamer';
}
if (kanal) kanal.onmessage = ev => {
  const m = ev.data || {};
  if (BEAMER_FENSTER) {
    if (m.typ === 'anzeige') anzeigeAnwenden(m);
  } else {
    if (m.typ === 'hallo' && letzteAnzeige) kanal.postMessage(Object.assign({}, letzteAnzeige, { richtung: null }));
    if (m.typ === 'befehl' && m.was === 'weiter') weiter();
    if (m.typ === 'befehl' && m.was === 'zurueck') zurueck();
    if (m.typ === 'befehl' && m.was === 'person') naechstePerson();
  }
};
function vollbildUmschalten() {
  if (document.fullscreenElement) { document.exitFullscreen && document.exitFullscreen().catch(() => {}); return; }
  const el = document.documentElement;
  if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
}

/* Ersatzansicht in diesem Fenster: «Schliessen» blendet aus, wenn die Maus ruht */
let fussRuhe;
function fussZeigen() {
  $('beamer').classList.remove('still'); clearTimeout(fussRuhe);
  fussRuhe = setTimeout(() => $('beamer').classList.add('still'), 3000);
}
['pointermove', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, fussZeigen, { passive: true }));
function beamerAuf() {
  $('beamer').classList.add('offen');
  fussZeigen();
  document.activeElement && document.activeElement.blur();   // Leertaste soll die Frage wechseln, nicht den Knopf drücken
  const el = document.documentElement;
  if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
}
function beamerZu() {
  $('beamer').classList.remove('offen');
  if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) $('beamer').classList.remove('offen'); });

// ---------- Wischen ----------
function wischbar(el) {
  let x0 = null, y0 = null, gewischt = false;
  el.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; gewischt = false; });
  el.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { gewischt = true; dx < 0 ? weiter() : zurueck(); }
  });
  el.addEventListener('click', e => {
    if (gewischt || e.target.closest('button')) { gewischt = false; return; }
    if (window.getSelection && String(window.getSelection())) return;
    weiter();
  });
}

// ---------- Ereignisse ----------
$('art').addEventListener('click', e => {
  const b = e.target.closest('[data-art]'); if (!b || b.dataset.art === zustand.art) return;
  zustand.art = b.dataset.art; speichern(); knoepfe(); neuMischen();
});
$('fokus').addEventListener('click', e => {
  const b = e.target.closest('[data-fokus]'); if (!b || b.disabled) return;
  zustand.fokus = b.dataset.fokus; speichern(); knoepfe(); neuMischen();
});
let tippTimer;
for (const [id, key] of [['eigene-in', 'ein'], ['eigene-out', 'aus']]) {
  $(id).addEventListener('input', () => {
    satz()[key] = $(id).value; speichern(); knoepfe();
    clearTimeout(tippTimer); tippTimer = setTimeout(() => { if (zustand.nurEigene || zustand.fokus === 'alle') neuMischen(); }, 700);
  });
}
// ---------- Fragensätze verwalten, exportieren, importieren ----------
function fuelleSaetze() {
  $('satz').innerHTML = Object.entries(zustand.saetze).map(([id, x]) =>
    `<option value="${id}"${id === zustand.aktiv ? ' selected' : ''}>${x.name.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</option>`).join('');
  $('eigene-in').value = satz().ein;
  $('eigene-out').value = satz().aus;
}
function satzGewechselt() { speichern(); fuelleSaetze(); knoepfe(); neuMischen(); }
$('satz').addEventListener('change', () => { zustand.aktiv = $('satz').value; satzGewechselt(); });
$('satz-neu').addEventListener('click', () => {
  const name = (prompt('Name des neuen Fragensatzes:', '') || '').trim();
  if (!name) return;
  const id = neueSatzId();
  zustand.saetze[id] = { name, ein: '', aus: '' };
  zustand.aktiv = id; satzGewechselt();
  $(zustand.art === 'in' ? 'eigene-in' : 'eigene-out').focus();
});
$('satz-name').addEventListener('click', () => {
  const name = (prompt('Neuer Name des Fragensatzes:', satz().name) || '').trim();
  if (!name) return;
  satz().name = name; speichern(); fuelleSaetze();
});
$('satz-weg').addEventListener('click', () => {
  if (!confirm('Fragensatz «' + satz().name + '» mit allen Fragen löschen?')) return;
  delete zustand.saetze[zustand.aktiv];
  const ids = Object.keys(zustand.saetze);
  if (ids.length) zustand.aktiv = ids[0];
  else { const id = neueSatzId(); zustand.saetze[id] = { name: 'Mein Fragensatz', ein: '', aus: '' }; zustand.aktiv = id; }
  satzGewechselt();
});
const zeilen = t => t.split('\n').map(x => x.trim()).filter(Boolean);
function dateiname(n) { return n.toLowerCase().replace(/[^a-z0-9äöü]+/gi, '-').replace(/^-|-$/g, '') || 'export'; }
$('satz-export').addEventListener('click', () => {
  const x = satz();
  const blob = new Blob([JSON.stringify({ format: 'checkin-fragen-v1', name: x.name, checkin: zeilen(x.ein), checkout: zeilen(x.aus) }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'fragensatz-' + dateiname(x.name) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('satz-import').addEventListener('click', () => $('satz-datei').click());
$('satz-datei').addEventListener('change', ev => {
  const datei = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (!datei) return;
  const leser = new FileReader();
  leser.onload = () => {
    try {
      const x = JSON.parse(leser.result);
      if (!x || !Array.isArray(x.checkin) || !Array.isArray(x.checkout)) throw new Error('kein Fragensatz');
      const liste = a => a.filter(t => typeof t === 'string').map(t => t.trim()).filter(Boolean).join('\n');
      const id = neueSatzId();
      zustand.saetze[id] = { name: String(x.name || datei.name.replace(/\.json$/i, '')).trim() || 'Fragensatz', ein: liste(x.checkin), aus: liste(x.checkout) };
      zustand.aktiv = id; satzGewechselt();
      toast('«' + zustand.saetze[id].name + '» importiert.');
    } catch (e) { toast('Diese Datei ist kein gültiger Fragensatz.'); }
  };
  leser.readAsText(datei);
});

$('nur-eigene').checked = zustand.nurEigene;
$('nur-eigene').addEventListener('change', () => { zustand.nurEigene = $('nur-eigene').checked; speichern(); knoepfe(); neuMischen(); });

$('weiter-btn').onclick = () => weiter();
$('zurueck-btn').onclick = zurueck;
$('beamer-btn').onclick = e => (e.shiftKey ? beamerAuf() : beamerFensterAuf());
$('b-zu').onclick = beamerZu;
$('link-btn').onclick = linkKopieren;
wischbar($('karte'));
if (!BEAMER_FENSTER) wischbar($('beamer'));

document.addEventListener('keydown', e => {
  if (e.target.closest('textarea,input') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (BEAMER_FENSTER) {
    // Im Beamer-Fenster: Tasten (auch eines Presenters) ans Kontrollfenster weitergeben
    if ([' ', 'Enter', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); kanal && kanal.postMessage({ typ: 'befehl', was: 'weiter' }); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); kanal && kanal.postMessage({ typ: 'befehl', was: 'zurueck' }); }
    else if (e.key === 'n' || e.key === 'N') kanal && kanal.postMessage({ typ: 'befehl', was: 'person' });
    else if (e.key === 'f' || e.key === 'F') vollbildUmschalten();
    return;
  }
  const aufKnopf = !!e.target.closest('button');
  if (((e.key === ' ' || e.key === 'Enter') && !aufKnopf) || e.key === 'ArrowRight') { e.preventDefault(); weiter(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); zurueck(); }
  else if (e.key === 'b' || e.key === 'B') { $('beamer').classList.contains('offen') ? beamerZu() : beamerFensterAuf(); }
  else if (e.key === 'n' || e.key === 'N') naechstePerson();
  else if (e.key === 'Escape') beamerZu();
});

// ---------- Start ----------
if (BEAMER_FENSTER) {
  document.body.classList.add('fenster');
  $('b-frage').textContent = '';
  $('beamer').addEventListener('dblclick', vollbildUmschalten);
  // Mauszeiger nach kurzer Zeit ausblenden
  let ruhe;
  document.addEventListener('pointermove', () => {
    document.body.classList.remove('ruhig'); clearTimeout(ruhe);
    ruhe = setTimeout(() => document.body.classList.add('ruhig'), 2000);
  });
  if (kanal) kanal.postMessage({ typ: 'hallo' });
  else $('b-frage').textContent = 'Dieser Browser unterstützt kein separates Beamer-Fenster.';
} else {
  const geteilt = ausHash();
  if (geteilt) {
    zustand.art = geteilt.art;
    zustand.nurEigene = false;
    $('nur-eigene').checked = false;
    if (!geteilt.eigen && zustand.fokus !== 'alle' && zustand.fokus !== geteilt.fokus) zustand.fokus = 'alle';
  }
  fuelleSaetze();
  knoepfe();
  neueRunde();
  neuMischen(geteilt);
  zeigeReihum();
  $('naechste-person').onclick = naechstePerson;
  $('vor-person').onclick = vorigePerson;
  $('liste').onchange = () => { zustand.liste = $('liste').value; speichern(); neueRunde(); zeigeReihum(); };
  $('reihum-art').onclick = e => {
    const b = e.target.closest('[data-reihum]');
    if (!b || b.dataset.reihum === zustand.reihum) return;
    zustand.reihum = b.dataset.reihum; speichern(); neueRunde(); zeigeReihum();
  };
  // Liste in der Toolbox geändert: neue Runde nur, wenn sich die Namen ändern
  addEventListener('storage', e => {
    if (e.key !== 'sitzplan-v1') return;
    const l = gewaehlteListe(), neu = l && zustand.reihum !== 'aus' ? l.namen : [];
    if (neu.slice().sort().join('\n') !== runde.slice().sort().join('\n')) neueRunde();
    zeigeReihum();
  });
}

// ---------- Vorlage weitergeben ----------
const fragenZahl = n => n === 1 ? '1 Frage' : n + ' Fragen';
if (!BEAMER_FENSTER) {
  vorlageKnopf({
    tool: 'checkin', karte: $('nur-eigene').closest('.glass'), klasse: 'btn',
    holen: () => {
      const x = satz(), ein = zeilen(x.ein), aus = zeilen(x.aus);
      return ein.length || aus.length ? { name: x.name, ein, aus } : null;
    },
    dabei: d => 'Fragensatz «' + d.name + '», ' + fragenZahl(d.ein.length + d.aus.length)
  });
  vorlageEmpfang('checkin', d => {
    const liste = a => (Array.isArray(a) ? a : []).filter(t => typeof t === 'string').map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 200);
    const ein = liste(d.ein), aus = liste(d.aus);
    if (!ein.length && !aus.length) return null;
    const inhalt = { name: String(d.name || '').trim().slice(0, 80) || 'Fragensatz', ein: ein.join('\n'), aus: aus.join('\n') };
    return { inhalt, titel: inhalt.name, info: fragenZahl(ein.length + aus.length) };
  }, inhalt => {
    const id = neueSatzId();
    zustand.saetze[id] = inhalt;
    zustand.aktiv = id;
    satzGewechselt();
  });
}
