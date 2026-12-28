/* Ablauf planen: Schritte ordnen, einstellen, speichern, im Raum starten */
'use strict';
const ENTWURF = 'ablauf-entwurf', GESPEICHERT = 'ablauf-meine';
const MAX_SCHRITTE = 12;
const $ = id => document.getElementById(id);
let entwurf = null;   // {name, toolbox, schritte: [{typ, …}]}
let wahl = 0;         // Nummer des Schritts, dessen Einstellungen offen sind

const lies = (n, sonst) => { try { return JSON.parse(localStorage.getItem(n)) || sonst; } catch (e) { return sonst; } };
const speichere = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

function start() {
  const p = new URLSearchParams(location.search);
  const neu = (p.get('neu') || '').split(',').filter(t => SCHRITT_ARTEN.includes(t)).slice(0, MAX_SCHRITTE);
  if (p.has('neu') || p.has('tb')) {
    entwurf = { name: '', toolbox: p.get('tb') === '1', schritte: neu.map(neuerSchritt) };
    NEBEN.forEach(n => { entwurf[n.wahl] = p.get(n.wahl) === '1'; });
    speichere();
    history.replaceState(null, '', location.pathname);
  } else entwurf = lies(ENTWURF, null);
  if (!entwurf || !Array.isArray(entwurf.schritte)) entwurf = { name: '', toolbox: true, schritte: [] };
  $('testmodus').hidden = !!DB_URL;
  zeichneAlles();
  zeichneRaeume();
  zeichneGespeicherte();
}

function zeichneAlles() {
  $('name').value = entwurf.name;
  $('toolbox').checked = !!entwurf.toolbox;
  NEBEN.forEach(n => { $(n.wahl).checked = !!entwurf[n.wahl]; });
  zeichneSchritte();
  zeichneEinstellungen();
}

const untertitel = s => s.typ === 'auftrag' ? (s.frage || (s.art === 'pause' ? 'Ohne Hinweis' : 'Noch ohne Text')) : s.typ === 'checkin' ? 'Zufallsfrage zum ' + (s.art === 'out' ? 'Abschliessen' : 'Ankommen') : (s.frage || (['wortwolke', 'umfrage', 'exitticket', 'brief'].includes(s.typ) ? 'Noch ohne Frage' : 'Noch ohne Titel'));

function zeichneSchritte() {
  const box = $('schritte');
  box.innerHTML = '';
  wahl = Math.max(0, Math.min(wahl, entwurf.schritte.length - 1));
  entwurf.schritte.forEach((s, i) => {
    const z = el('div', 'schritt' + (i === wahl ? ' wahl' : ''));
    z.dataset.nr = i;
    z.tabIndex = 0;
    z.style.setProperty('--c', ARTEN[s.typ].farbe);
    z.style.setProperty('--cf', schriftAuf(s.typ));
    const griff = el('span', 'griff');
    griff.title = 'Ziehen (oder Alt + Pfeiltasten)';
    griff.innerHTML = '<span class="ic ic-griff" aria-hidden="true"></span>';
    const t = el('div', 'text');
    t.append(el('span', 'typ', schrittName(s)), el('div', '', untertitel(s) + (s.min ? ' · ' + s.min + ' Min' : '')));
    const weg = knopf('weg', '✕', e => {
      e.stopPropagation();
      entwurf.schritte.splice(i, 1);
      if (wahl > i) wahl--;
      speichere(); zeichneSchritte(); zeichneEinstellungen();
    });
    weg.title = 'Entfernen';
    weg.setAttribute('aria-label', schrittName(s) + ' entfernen');
    z.append(griff, t, weg);
    const waehle = () => { wahl = i; zeichneSchritte(); zeichneEinstellungen(); };
    z.addEventListener('click', waehle);
    z.addEventListener('keydown', e => { if (e.target === z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); waehle(); } });
    box.appendChild(z);
  });
  $('schritte-hint').hidden = entwurf.schritte.length < 2;
}

sortierbar($('schritte'), {
  griff: '.griff',
  fertig: reihe => {
    const gewaehlt = entwurf.schritte[wahl];
    entwurf.schritte = reihe.map(i => entwurf.schritte[i]);
    wahl = entwurf.schritte.indexOf(gewaehlt);
    speichere(); zeichneSchritte();
  }
});

SCHRITT_ARTEN.forEach(typ => {
  const b = knopf('btn btn-sec dazu-knopf', '＋ ' + ARTEN[typ].name, () => {
    if (entwurf.schritte.length >= MAX_SCHRITTE) return toast('Höchstens ' + MAX_SCHRITTE + ' Schritte.');
    wahl = entwurf.schritte.push(neuerSchritt(typ)) - 1;
    speichere(); zeichneSchritte(); zeichneEinstellungen();
  });
  b.style.setProperty('--c', ARTEN[typ].farbe);
  $('dazu').appendChild(b);
});

/* ── Einstellungen des gewählten Schritts ─────────────────── */
function zeichneEinstellungen() {
  const s = entwurf.schritte[wahl];
  const box = $('einstellungen');
  box.innerHTML = '';
  $('einstellungen-titel').textContent = s ? 'Einstellungen: ' + ARTEN[s.typ].name : 'Einstellungen';
  if (!s) return box.append(el('div', 'hint', 'Füge links einen Schritt hinzu.'));
  zeichneFelder(box, s, () => { speichere(); zeichneSchritte(); });
}

$('name').addEventListener('input', () => { entwurf.name = $('name').value; speichere(); });
$('toolbox').addEventListener('change', () => { entwurf.toolbox = $('toolbox').checked; speichere(); });
NEBEN.forEach(n => $(n.wahl).addEventListener('change', () => { entwurf[n.wahl] = $(n.wahl).checked; speichere(); }));

/* ── Speichern und laden ──────────────────────────────────── */
$('speichern-btn').addEventListener('click', () => {
  if (!entwurf.schritte.length) return toast('Der Ablauf ist noch leer.');
  const name = entwurf.name.trim();
  if (!name) { $('name').focus(); return toast('Bitte zuerst einen Namen eingeben.'); }
  const liste = lies(GESPEICHERT, []).filter(a => a.name !== name);
  liste.unshift({ ...entwurf, name });
  localStorage.setItem(GESPEICHERT, JSON.stringify(liste));
  zeichneGespeicherte();
  toast('Gespeichert.');
});

function zeichneGespeicherte() {
  const liste = lies(GESPEICHERT, []);
  $('meine').innerHTML = '';
  $('meine-leer').hidden = liste.length > 0;
  liste.forEach((a, i) => {
    const z = el('div', 'eintrag');
    const n = el('span', 'name', a.name);
    n.append(el('span', 'datum', a.schritte.length + (a.schritte.length === 1 ? ' Schritt' : ' Schritte')));
    z.append(n,
      knopf('btn btn-sec btn-klein', 'Öffnen', () => { entwurf = JSON.parse(JSON.stringify(a)); wahl = 0; speichere(); zeichneAlles(); window.scrollTo({ top: 0, behavior: 'smooth' }); }),
      knopf('btn btn-sec btn-klein', 'Löschen', () => {
        if (!confirm('«' + a.name + '» löschen?')) return;
        liste.splice(i, 1); localStorage.setItem(GESPEICHERT, JSON.stringify(liste)); zeichneGespeicherte();
      }));
    $('meine').appendChild(z);
  });
}

function zeichneRaeume() {
  const liste = meineRaeume().filter(r => r.ablauf > Date.now()).slice(0, 5);
  $('raeume-box').hidden = !liste.length;
  $('raeume').innerHTML = '';
  liste.forEach(r => {
    const z = el('div', 'eintrag');
    const n = el('span', 'name', r.name);
    const datum = el('span', 'datum', new Date(r.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' }));
    n.append(datum);
    const a = el('a', 'btn btn-sec btn-klein', 'Steuern');
    a.href = 'raum.html?r=' + r.id;
    const e = el('a', 'btn btn-sec btn-klein', 'Ergebnisse');
    e.href = 'ergebnisse.html?r=' + r.id;
    const ende = knopf('btn btn-sec btn-klein', 'Beenden', async () => {
      if (!confirm('«' + r.name + '» beenden? Die Ergebnisse bleiben.')) return;
      try { await beendeRaum(r.id); zeichneRaeume(); toast('Ablauf beendet.'); }
      catch (f) { toast('Nicht beendet (' + f.message + ').', 5000); }
    });
    const weg = knopf('btn btn-sec btn-klein', 'Löschen', () => loescheNachFrage(r, weg));
    const k = el('div', 'knoepfe');
    k.append(a, e, ende, weg);
    z.append(n, k);
    $('raeume').appendChild(z);
    /* Schon beendet? */
    raumStand(r.id).then(stand => {
      if (stand && stand.meta.pos < stand.schritte.length) return;
      ende.remove();
      if (stand) datum.textContent += ' · beendet';
    }).catch(() => {});
  });
}

async function loescheNachFrage(r, b) {
  b.disabled = true;
  try {
    const stand = await raumStand(r.id);
    if (stand && DB_URL && stand.meta.owner !== await raumKennung()) {
      if (confirm('Löschen kann «' + r.name + '» nur das Gerät, das den Ablauf gestartet hat. Hier aus der Liste entfernen?')) vergissRaum(r.id);
    } else {
      const briefe = stand && stand.schritte.some(s => s.typ === 'brief') ? ' Versiegelte Briefe bleiben erhalten.' : '';
      if (confirm('«' + r.name + '» mit allen Ergebnissen endgültig löschen?' + briefe)) {
        await loescheRaum(r.id);
        toast('Ablauf gelöscht.');
      }
    }
    zeichneRaeume();
  } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').', 5000); }
  b.disabled = false;
}
/* «Zurück» aus dem Raum: Stand neu lesen */
addEventListener('pageshow', e => { if (e.persisted) zeichneRaeume(); });

/* ── Exportieren und importieren ──────────────────────────── */
$('export-btn').addEventListener('click', () => {
  const liste = lies(GESPEICHERT, []);
  if (!liste.length) return toast('Noch nichts gespeichert.');
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ ablaeufe: liste }, null, 1)], { type: 'application/json' }));
  a.download = 'ablaeufe.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

/* Fremde Datei: nur bekannte Felder mit passender Art übernehmen */
function sauberSchritt(roh) {
  if (!roh || !SCHRITT_ARTEN.includes(roh.typ)) return null;
  const s = neuerSchritt(roh.typ);
  for (const k in s) if (k !== 'fragen' && typeof roh[k] === typeof s[k]) s[k] = typeof s[k] === 'string' ? roh[k].slice(0, k === 'karten' ? 30000 : 4000) : roh[k];
  if (!MINUTEN.includes(s.min)) s.min = 0;
  if (s.typ === 'standpunkt' && !ANSICHTEN.some(([w]) => w === s.ansicht)) s.ansicht = 'huegel';
  if (s.typ === 'auftrag' && s.art !== 'pause') s.art = 'arbeit';
  if (s.typ === 'brief' && !ABHOLEN.some(([w]) => w === s.abTage)) s.abTage = 42;
  if (roh.typ === 'exitticket' && Array.isArray(roh.fragen)) {
    s.fragen = roh.fragen.filter(q => q && FRAGETYPEN.some(([t]) => t === q.typ)).slice(0, 4).map(q => ({ typ: q.typ, text: String(q.text || '').slice(0, 160) }));
  }
  return s;
}

$('import-btn').addEventListener('click', () => $('import-datei').click());
$('import-datei').addEventListener('change', async () => {
  const datei = $('import-datei').files[0];
  $('import-datei').value = '';
  if (!datei) return;
  let neu = [];
  try {
    if (datei.size > 2000000) throw new Error('zu gross');
    neu = JSON.parse(await datei.text()).ablaeufe.map(a => ({
      name: sauber(a.name, 80) || 'Ablauf', toolbox: !!a.toolbox, fragen: !!a.fragen, schlange: !!a.schlange,
      schritte: a.schritte.map(sauberSchritt).filter(Boolean).slice(0, MAX_SCHRITTE)
    })).filter(a => a.schritte.length);
  } catch (e) { neu = []; }
  if (!neu.length) return toast('In dieser Datei sind keine Abläufe.');
  const liste = lies(GESPEICHERT, []);
  neu.forEach(a => {   // gleiche Namen nicht überschreiben
    const basis = a.name;
    for (let i = 2; liste.some(x => x.name === a.name); i++) a.name = basis + ' ' + i;
    liste.unshift(a);
  });
  localStorage.setItem(GESPEICHERT, JSON.stringify(liste));
  zeichneGespeicherte();
  toast(neu.length === 1 ? '1 Ablauf importiert.' : neu.length + ' Abläufe importiert.');
});

/* ── Start im Raum ────────────────────────────────────────── */
/* Fehlt etwas? Liefert [Schritt-Nummer, Meldung] */
function mangel() {
  for (const [i, s] of entwurf.schritte.entries()) {
    const m = mangelVon(s);
    if (m) return [i, m];
  }
  return null;
}

$('start-btn').addEventListener('click', async () => {
  if (!entwurf.schritte.length) return toast('Der Ablauf ist noch leer.');
  const m = mangel();
  if (m) { wahl = m[0]; zeichneSchritte(); zeichneEinstellungen(); return toast(m[1], 4000); }
  const b = $('start-btn');
  b.disabled = true;
  entwurf.schritte.forEach(s => { if (s.typ === 'checkin') s.frage = checkinFrage(s); });
  try { location.href = 'raum.html?r=' + await erzeugeRaum(entwurf); }
  catch (e) { toast('Der Ablauf konnte nicht gestartet werden (' + e.message + ').', 5000); b.disabled = false; }
});
/* «Zurück» aus dem Raum: Knopf wieder freigeben */
addEventListener('pageshow', () => { $('start-btn').disabled = false; });

start();

/* ── Vorlage weitergeben ──────────────────────────────────── */
const schrittZahl = n => n === 1 ? '1 Schritt' : n + ' Schritte';
vorlageKnopf({
  tool: 'ablauf', karte: $('dazu').closest('.glass'), nicht: 'Ergebnisse, Steuerung',
  holen: () => entwurf.schritte.length ? entwurf : null,
  dabei: d => 'Ablauf mit ' + schrittZahl(d.schritte.length) + ' und allen Einstellungen'
});
vorlageEmpfang('ablauf', d => {
  const schritte = (Array.isArray(d.schritte) ? d.schritte : []).map(sauberSchritt).filter(Boolean).slice(0, MAX_SCHRITTE);
  if (!schritte.length) return null;
  const inhalt = { name: sauber(d.name, 80), toolbox: !!d.toolbox, fragen: !!d.fragen, schlange: !!d.schlange, schritte };
  return { inhalt, titel: inhalt.name || 'Ablauf', info: schrittZahl(schritte.length) };
}, inhalt => {
  if (entwurf.schritte.length && !confirm('Den aktuellen Ablauf durch die Vorlage ersetzen? Gespeicherte Abläufe bleiben.')) return false;
  entwurf = inhalt;
  wahl = 0;
  speichere();
  zeichneAlles();
});
