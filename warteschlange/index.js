'use strict';
const ENTWURF = 'schlange-entwurf';
const $ = id => document.getElementById(id);

let schlangeId = null;         // null: Entwurf, noch nicht erstellt
let entwurf = null;          // {titel, namen, fertig, dringend}
let live = null;             // Verbindung zur geladenen Warteschlange
let stand = { meta: null, meldungen: {} };
let bekannte = null;         // Ids beim letzten Stand (für den Signalton)
let speicherTimer = null;
let tonAn = localStorage.getItem('schlange-ton-an') === 'an';

$('testmodus').hidden = !!DB_URL;
$('titel').addEventListener('input', () => textGeaendert('titel'));
$('namen').addEventListener('input', () => textGeaendert('namen'));

/* ── Klassen: dieselben wie in der Toolbox (localStorage «sitzplan-v1», gleiche Seite) ── */
const KLASSEN = 'sitzplan-v1';
const klasseKey = () => 'schlange-klasse-' + (schlangeId || 'entwurf');
function ladeKlassen() {
  try {
    const d = JSON.parse(localStorage.getItem(KLASSEN));
    if (d && d.klassen && typeof d.klassen === 'object') return d;
  } catch (e) {}
  return { aktiv: null, klassen: {}, raeume: {}, zoom: {} };
}
function speichereKlassen(d) {
  try { localStorage.setItem(KLASSEN, JSON.stringify(d)); } catch (e) { toast('Listen konnten nicht gespeichert werden.'); }
}
const neueKlassenId = () => 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const gewaehlteKlasse = () => { const id = localStorage.getItem(klasseKey()) || ''; return ladeKlassen().klassen[id] ? id : ''; };
const zeilen = text => String(text || '').split('\n').map(z => z.trim()).filter(Boolean);

function zeichneKlassen() {
  const d = ladeKlassen(), id = gewaehlteKlasse(), sel = $('klasse');
  sel.textContent = '';
  const ohne = new Option('Ohne Namensliste', ''); sel.add(ohne);
  Object.entries(d.klassen).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'de'))
    .forEach(([kid, k]) => sel.add(new Option(String(k.name || 'Liste'), kid)));
  sel.value = id;
  ['klasse-umbenennen', 'klasse-loeschen', 'klasse-export'].forEach(b => { $(b).disabled = !id; });
  $('anzahl').textContent = zeilen($('namen').value).length;
}
/* Namen der gewählten Klasse ins Feld und in die Warteschlange übernehmen */
function setzeNamen(liste) {
  $('namen').value = liste.join('\n');
  textGeaendert('namen');
}
function waehleKlasse(id) {
  localStorage.setItem(klasseKey(), id);
  const k = ladeKlassen().klassen[id];
  setzeNamen(k && Array.isArray(k.namen) ? k.namen.map(String) : []);
  zeichneKlassen();
}
/* Änderungen im Feld auch in der Klasse speichern (sichtbar in der Toolbox) */
function namenInKlasse() {
  const id = gewaehlteKlasse();
  $('anzahl').textContent = zeilen($('namen').value).length;
  if (!id) return;
  const d = ladeKlassen();
  d.klassen[id].namen = zeilen($('namen').value);
  speichereKlassen(d);
}
$('namen').addEventListener('input', namenInKlasse);
$('klasse').addEventListener('change', () => waehleKlasse($('klasse').value));
$('klasse-neu').addEventListener('click', () => {
  const name = (prompt('Name der neuen Liste:', '') || '').trim();
  if (!name) return;
  const d = ladeKlassen(), id = neueKlassenId();
  d.klassen[id] = { name, namen: zeilen($('namen').value) };
  if (!d.aktiv) d.aktiv = id;
  speichereKlassen(d);
  localStorage.setItem(klasseKey(), id);
  zeichneKlassen();
  $('namen').focus();
});
$('klasse-umbenennen').addEventListener('click', () => {
  const id = gewaehlteKlasse(); if (!id) return;
  const d = ladeKlassen();
  const name = (prompt('Neuer Name der Liste:', d.klassen[id].name) || '').trim();
  if (!name) return;
  d.klassen[id].name = name;
  speichereKlassen(d); zeichneKlassen();
});
$('klasse-loeschen').addEventListener('click', () => {
  const id = gewaehlteKlasse(); if (!id) return;
  const d = ladeKlassen();
  if (!confirm('Liste «' + d.klassen[id].name + '» löschen? Sie verschwindet auch in der Toolbox, mit Raum und Sitzplan. Die Namen in dieser Warteschlange bleiben.')) return;
  delete d.klassen[id];
  if (d.aktiv === id) d.aktiv = Object.keys(d.klassen)[0] || null;
  speichereKlassen(d);
  localStorage.setItem(klasseKey(), '');
  zeichneKlassen();
});
$('klasse-export').addEventListener('click', () => {
  const id = gewaehlteKlasse(); if (!id) return;
  const d = ladeKlassen(), k = d.klassen[id], raum = d.raeume && d.raeume[k.raum];
  const obj = Object.assign({ format: 'sitzplan-v1', reihen: 7, spalten: 9, plaetze: [] }, k, { raum: undefined, raumDaten: raum ? Object.assign({}, raum) : undefined });
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'sitzplan-' + (String(k.name).toLowerCase().replace(/[^a-z0-9äöü]+/gi, '-').replace(/^-|-$/g, '') || 'export') + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('klasse-import').addEventListener('click', () => $('import-datei').click());
$('import-datei').addEventListener('change', ev => {
  const datei = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (!datei) return;
  const dateiName = datei.name.replace(/\.(json|txt|csv)$/i, '');
  const leser = new FileReader();
  leser.onload = () => {
    const text = String(leser.result || '').replace(/^﻿/, '');
    let k = null;
    try {
      const x = JSON.parse(text);
      if (x && Array.isArray(x.namen)) {                     // Export aus der Toolbox
        k = Object.assign({}, x, { name: String(x.name || dateiName), namen: x.namen.map(String) });
        delete k.format;
      }
    } catch (e) {
      // Textdatei: ein Name pro Zeile; bei CSV die erste Spalte ohne Kopfzeile
      const csv = /\.csv$/i.test(datei.name);
      const namen = text.split(/\r?\n/).map(z => csv ? z.split(/[;,\t]/)[0].replace(/^"|"$/g, '') : z).map(z => z.trim())
        .filter((z, i) => z && !(i === 0 && /^(vor)?name$/i.test(z)));
      if (namen.length) k = { name: dateiName, namen };
    }
    if (!k || !k.namen.length) return toast('In dieser Datei wurden keine Namen gefunden.');
    const d = ladeKlassen(), id = neueKlassenId();
    if (k.raumDaten && typeof k.raumDaten === 'object') {
      // Raum wie in der Toolbox mitnehmen: gleichnamigen verwenden oder neu anlegen
      d.raeume = d.raeume || {};
      const gleich = Object.keys(d.raeume).find(r => String(d.raeume[r].name).toLowerCase() === String(k.raumDaten.name).toLowerCase());
      k.raum = gleich || neueKlassenId();
      if (!gleich) d.raeume[k.raum] = k.raumDaten;
    }
    delete k.raumDaten;
    d.klassen[id] = k;
    if (!d.aktiv) d.aktiv = id;
    speichereKlassen(d);
    waehleKlasse(id);
    toast('«' + k.name + '» importiert: ' + k.namen.length + ' Namen.');
  };
  leser.readAsText(datei);
});
/* In der Toolbox (anderer Tab) geändert: Liste und gewählte Namen nachführen */
function ausToolbox() {
  const id = gewaehlteKlasse();
  if (id && !(document.hasFocus() && document.activeElement === $('namen'))) {
    const neu = (ladeKlassen().klassen[id].namen || []).map(String);
    if (neu.join('\n') !== zeilen($('namen').value).join('\n')) setzeNamen(neu);
  }
  zeichneKlassen();
}
addEventListener('storage', e => { if (e.key === KLASSEN) ausToolbox(); });
addEventListener('focus', ausToolbox);
$('fertig-ja').addEventListener('click', () => setze({ fertig: true }));
$('fertig-nein').addEventListener('click', () => setze({ fertig: false }));
$('notiz-ja').addEventListener('click', () => setze({ notiz: true }));
$('notiz-nein').addEventListener('click', () => setze({ notiz: null }));
$('dringend-ja').addEventListener('click', () => setze({ dringend: true }));
$('dringend-nein').addEventListener('click', () => setze({ dringend: false }));
$('erstellen-btn').addEventListener('click', erstelle);
$('kopieren-btn').addEventListener('click', kopiere);
$('gross-btn').addEventListener('click', zeigeGross);
$('neue-btn').addEventListener('click', () => { location.hash = ''; });
$('beamer-btn').addEventListener('click', oeffneBeamer);
$('qr-beamer-btn').addEventListener('click', () => setze({ qr: !(stand.meta && stand.meta.qr !== false) }));
$('offen-btn').addEventListener('click', () => setze({ gesperrt: false }));
$('zu-btn').addEventListener('click', () => setze({ gesperrt: true }));
$('hell-btn').addEventListener('click', () => setze({ darstellung: 'hell' }));
$('dunkel-btn').addEventListener('click', () => setze({ darstellung: 'dunkel' }));
$('ton-an').addEventListener('click', () => setzeTon(true));
$('ton-aus').addEventListener('click', () => setzeTon(false));
$('ton-test').addEventListener('click', () => { localStorage.removeItem('schlange-ton'); tonFreigeben(); setTimeout(() => signalton(false), 60); });
$('jetzt-erledigt').addEventListener('click', () => {
  const erste = meldungListe(stand, schlangeId)[0];
  if (erste) erledigt(erste[0]);
});
$('alle-weg').addEventListener('click', () => {
  const n = meldungListe(stand, schlangeId).length;
  if (!n) return toast('Es wartet niemand.');
  if (!confirm(n === 1 ? 'Die eine Meldung entfernen?' : 'Alle ' + n + ' Meldungen entfernen?')) return;
  live.schreibe('meldungen', null);
});
$('leitung-btn').addEventListener('click', kopiereLeitungsLink);
FRISTEN.forEach(f => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.frist = f.id;
  b.textContent = f.name;
  b.addEventListener('click', () => setzeFrist(f));
  $('fristen').appendChild(b);
});
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
window.addEventListener('hashchange', start);
setInterval(() => schlangeId && stand.meta && zeichneStrahlHier(), 20000);   // Wartezeiten nachführen

async function start() {
  const m = location.hash.match(/s=([a-z0-9]{12})/);
  const k = location.hash.match(/k=([a-z0-9]{16,40})/);
  if (m && k) {
    /* Steuerungs-Link: Rechte für diesen Browser holen, Schlüssel aus der Adresse entfernen */
    history.replaceState(null, '', '#s=' + m[1]);
    try {
      if (await werdeLeitung(m[1], k[1])) {
        merkeSchlange(m[1], (meineSchlangen().find(u => u.id === m[1]) || {}).titel || '', k[1]);
        toast('Du leitest jetzt diese Warteschlange.');
      } else toast('Dieser Steuerungs-Link ist ungültig oder die Warteschlange gibt es nicht mehr.');
    } catch (e) { toast('Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  if (m) ladeSchlange(m[1]); else ladeEntwurf();
  zeichneListe();
}

/* ── Entwurf (vor dem Erstellen, nur in diesem Browser) ───── */
function ladeEntwurf() {
  trenneLive();
  $('erstellen-btn').disabled = false;
  schlangeId = null;
  try { entwurf = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) {}
  if (!entwurf || typeof entwurf !== 'object') entwurf = { titel: '', namen: '', fertig: true, dringend: true };
  $('titel').value = entwurf.titel || '';
  $('namen').value = entwurf.namen || '';
  starteSchutz();
  zeichneKlassen();
  zeigeTeilen();
  zeichneEinstellungen();
}
const speichereEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

function trenneLive() {
  if (live) live.trenne();
  live = null;
  bekannte = null;
  stand = { meta: null, meldungen: {} };
}

/* ── Warteschlange laden und live verfolgen (Kontrollzentrum) ───── */
function ladeSchlange(id) {
  trenneLive();
  schlangeId = id;
  let erstes = true;
  starteSchutz();
  zeigeTeilen();
  live = verbinde(id, {
    beiAenderung: baum => {
      if (schlangeId !== id) return;
      stand = { meta: baum.meta || null, meldungen: baum.meldungen || {} };
      if (!stand.meta) {
        if (erstes) { toast('Diese Warteschlange gibt es nicht mehr.'); vergissSchlange(id); location.hash = ''; }
        return;
      }
      if (erstes) {
        erstes = false;
        meineKennung().then(ich => binLeitung(id, stand.meta, ich)).then(ok => {
          if (schlangeId !== id) return;
          $('keine-leitung').hidden = ok;
          /* Ältere Warteschlangen: Schutz einschalten, dann laden */
          if (ok) (stand.meta.schutz ? Promise.resolve() : setze({ schutz: true })).then(ladeSchutz);
          if (ok) { verlaengere(); if (!meineSchlangen().some(u => u.id === id && u.titel)) { merkeSchlange(id, stand.meta.titel); zeichneListe(); } }
          /* Warteschlange ohne Kurzcode: jetzt einen vergeben */
          if (ok && stand.meta && !stand.meta.code) vergebeKurzcode('schlange', id, 'schlangen/' + id, schreibeWurzel).catch(() => {});
        }).catch(() => {});
      }
      if (document.activeElement !== $('titel')) $('titel').value = stand.meta.titel || '';
      /* Namen liegen nur in diesem Browser; in der Datenbank stehen Nummern. Alte Warteschlangen mit Klarnamen werden hier umgestellt. */
      const dbNamen = namenListe(stand.meta.namen);
      if (!lokaleNamen(schlangeId).length && dbNamen.length && dbNamen.some(n => !/^\d+$/.test(n))) {
        speichereLokaleNamen(schlangeId, dbNamen);
        setze({ namen: nummernListe(dbNamen.length) });
      }
      if (document.activeElement !== $('namen')) { $('namen').value = lokaleNamen(schlangeId).join('\n'); zeichneKlassen(); }
      /* Signalton bei neuen Meldungen */
      const ids = meldungListe(stand, schlangeId).map(([kid]) => kid);
      if (bekannte && tonAn) {
        const neu = ids.filter(kid => !bekannte.has(kid));
        if (neu.length) signalton(neu.some(kid => stand.meldungen[kid].dringend));
      }
      bekannte = new Set(ids);
      zeigeCode();
      zeichneEinstellungen();
      zeichneStrahlHier();
    },
    beiStatus: (text, ok) => { if (!ok) { $('gespeichert').innerHTML = '<span class="ic ic-warnung" aria-hidden="true"></span> '; $('gespeichert').append(text); } }
  });
}

/* Aktuelle Einstellungen, egal ob Entwurf oder live */
const einst = () => schlangeId ? (stand.meta || {}) : entwurf;

async function setze(werte) {
  if (!schlangeId) { Object.assign(entwurf, werte); speichereEntwurf(); zeichneEinstellungen(); return; }
  if (!live || !stand.meta) return;
  const ok = await live.ergaenze('meta', werte);
  $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
}

function textGeaendert(feld) {
  const roh = $(feld).value;
  if (!schlangeId) { entwurf[feld] = roh; speichereEntwurf(); if (feld === 'namen') { zeichneNamenHinweis(); zeichneWortSchalter(); } return; }
  $('gespeichert').textContent = '…';
  clearTimeout(speicherTimer);
  const id = schlangeId;
  speicherTimer = setTimeout(async () => {
    if (!live || schlangeId !== id) return;   // inzwischen andere Warteschlange geöffnet
    const titel = $('titel').value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
    const liste = namenListe($('namen').value);
    const alt = lokaleNamen(id);
    speichereLokaleNamen(id, liste);
    zeigeLink();
    await setze({ titel: titel || 'Warteschlange', namen: nummernListe(liste.length) });
    await listeGeaendert(id, alt, liste);
    zeichneWortSchalter();
    merkeSchlange(id, titel);
    zeichneListe();
  }, 600);
  if (feld === 'namen') zeichneNamenHinweis();
}

function zeichneNamenHinweis() {
  const n = namenListe($('namen').value).length;
  $('namen-hint').textContent = n
    ? n + (n === 1 ? ' Name' : ' Namen') + '. Dieselben Listen wie in der Toolbox. Die Namen bleiben ausserhalb der Datenbank.'
    : 'Dieselben Listen wie in der Toolbox. Leer: Alle schreiben ihren Namen selbst. Mit Liste bleiben die Namen ausserhalb der Datenbank.';
}

function zeichneEinstellungen() {
  const m = einst();
  zeichneQrSchalter(m.qr !== false);
  $('fertig-ja').setAttribute('aria-pressed', m.fertig === true);
  $('fertig-nein').setAttribute('aria-pressed', m.fertig !== true);
  $('dringend-ja').setAttribute('aria-pressed', m.dringend === true);
  $('dringend-nein').setAttribute('aria-pressed', m.dringend !== true);
  $('notiz-ja').setAttribute('aria-pressed', m.notiz === true);
  $('notiz-nein').setAttribute('aria-pressed', m.notiz !== true);
  zeichneNamenHinweis();
  zeichneWortSchalter();
  if (!schlangeId) return;
  $('offen-btn').setAttribute('aria-pressed', !m.gesperrt);
  $('zu-btn').setAttribute('aria-pressed', !!m.gesperrt);
  $('ton-an').setAttribute('aria-pressed', tonAn);
  $('ton-aus').setAttribute('aria-pressed', !tonAn);
  $('hell-btn').setAttribute('aria-pressed', m.darstellung !== 'dunkel');
  $('dunkel-btn').setAttribute('aria-pressed', m.darstellung === 'dunkel');
  $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === (m.frist || 'nie')));
  const f = FRISTEN.find(x => x.id === m.frist);
  $('frist-info').textContent = m.ablauf && f
    ? 'Wird nach ' + f.name.replace('Monate', 'Monaten') + ' ohne Öffnen gelöscht (zurzeit am '
      + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ').'
    : 'Bleibt, bis du sie löschst.';
}

function setzeTon(an) {
  tonAn = an;
  localStorage.setItem('schlange-ton-an', an ? 'an' : 'aus');
  if (an) tonFreigeben();
  zeichneEinstellungen();
}

/* ── Zeitstrahl mit Erledigt-Knöpfen ─────────────────────── */
/* Doppelklick: Nach dem Entfernen rückt die nächste Person sofort nach und
   würde mit dem zweiten Klick gleich mit entfernt. Deshalb kurz sperren. */
let letztesErledigt = 0;
function erledigt(id) {
  if (!live || Date.now() - letztesErledigt < 700) return;
  letztesErledigt = Date.now();
  live.schreibe('meldungen/' + id, null);
}
function zeichneStrahlHier() {
  const liste = meldungListe(stand, schlangeId);
  const erste = liste[0];
  $('jetzt').hidden = !erste;
  if (erste) {
    $('jetzt-name').textContent = erste[1].name;
    const w = wartezeit(erste[1].t);
    $('jetzt-info').textContent = [erste[1].notiz, ART[artVon(erste[1])].name, w === 'jetzt' ? 'gerade gemeldet' : 'wartet ' + w.replace('seit ', '')].filter(Boolean).join(' · ');
  }
  /* Die erste steht oben gross, im Zeitstrahl darunter alle mit Erledigt-Knopf */
  zeichneStrahl($('strahl-box'), liste, {
    richtung: 'hoch',
    abnehmen: erledigt,
    knopf: true,
    notiz: true,
    leer: 'Niemand wartet. Sobald sich jemand meldet, erscheint die Person hier.'
  });
  const zahl = { frage: 0, dringend: 0, fertig: 0 };
  liste.forEach(([, k]) => zahl[artVon(k)]++);
  $('live-zahl').textContent = liste.length ? '· ' + liste.length : '';
  $('summe').textContent = liste.length
    ? [zahl.frage && (zahl.frage + (zahl.frage === 1 ? ' Frage' : ' Fragen')), zahl.dringend && (zahl.dringend + ' dringend'), zahl.fertig && (zahl.fertig + ' fertig')].filter(Boolean).join(' · ')
    : '';
  $('alle-weg').disabled = !liste.length;
}

/* ── Erstellen und Teilen ─────────────────────────────────── */
async function erstelle() {
  const titel = $('titel').value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
  if (!titel) { $('titel').focus(); return toast('Bitte zuerst einen Titel eingeben, z. B. 2b oder Team.'); }
  if ($('erstellen-btn').disabled) return;   // Doppelklick: nur eine Warteschlange anlegen
  $('erstellen-btn').disabled = true;
  let ich;
  try { ich = await meineKennung(); } catch (e) { $('erstellen-btn').disabled = false; return toast(e.message); }
  const id = neueId(12);
  const frist = FRISTEN.find(f => f.id === STANDARD_FRIST);
  const jetzt = Date.now();
  const m = {
    titel, owner: ich, t: jetzt, gesperrt: false, namen: nummernListe(namenListe(entwurf.namen).length),
    fertig: entwurf.fertig !== false, dringend: entwurf.dringend !== false, schutz: true, darstellung: 'hell', frist: frist.id, ablauf: jetzt + frist.ms
  };
  if (entwurf.notiz === true) m.notiz = true;
  const k = neueId(24);
  const aenderungen = { ['schlangen/' + id + '/meta']: m, ['schlange-ablauf/' + id]: m.ablauf, ['schlange-geheim/' + id]: k };
  try {
    /* Mit Kurzcode; ist der Code schon vergeben, lehnt die Datenbank ab und es gibt einen neuen */
    for (let versuch = 0; ; versuch++) {
      delete aenderungen['kurzcodes/' + m.code];
      m.code = neuerKurzcode();
      aenderungen['kurzcodes/' + m.code] = { typ: 'schlange', id };
      try { await schreibeWurzel(aenderungen); break; }
      catch (e) { if (versuch >= 4) throw e; }
    }
    /* Zufallswörter: erst nach dem Anlegen, die Regeln kennen dann die Leitung */
    const namen = namenListe(entwurf.namen);
    if (entwurf.wort && namen.length) {
      try {
        await schreibeWurzel({ ['schlange-worte/' + id]: await verteileWorte(id, namen) });
        await schreibeWurzel({ ['schlangen/' + id + '/meta/wort']: true });
      } catch (e) { toast('Zufallswörter nicht gespeichert. Bitte nochmals einschalten.'); }
    }
    speichereLokaleNamen(id, namenListe(entwurf.namen));
    merkeSchlange(id, titel, k);
    merkeSchlangeCode(id, m.code);
    localStorage.setItem('schlange-klasse-' + id, localStorage.getItem('schlange-klasse-entwurf') || '');
    localStorage.removeItem('schlange-klasse-entwurf');
    localStorage.removeItem(ENTWURF);
    location.hash = 's=' + id;
  } catch (e) {
    toast('Warteschlange konnte nicht erstellt werden (' + e.message + ').');
    $('erstellen-btn').disabled = false;
  }
  /* Bei Erfolg bleibt der Knopf gesperrt, bis wieder ein Entwurf geladen wird */
}

const schlangeBasis = id => new URL('schlange.html?s=' + id, location.href).href;
const schlangeLink = id => schlangeBasis(id) + namenFragment(id);   // mit Klassenliste: Namen hinter dem «#»

function zeigeTeilen() {
  $('vor-erstellen').hidden = !!schlangeId;
  $('nach-erstellen').hidden = !schlangeId;
  $('steuerung').hidden = !schlangeId;
  $('live-box').hidden = !schlangeId;
  $('gespeichert').textContent = '';
  $('keine-leitung').hidden = true;
  $('strahl-box').innerHTML = '';
  $('strahl-box')._strahl = null;
  if (!schlangeId) return;
  zeigeLink();
  zeigeCode();
}

/* Link und QR-Code enthalten die Namen: nach Änderungen der Liste neu zeigen */
function zeigeLink() {
  const link = schlangeLink(schlangeId);
  $('link-feld').textContent = link;
  $('oeffnen-btn').href = link;
  $('qr-bild').innerHTML = '';
  $('qr-bild').appendChild(qrBild(link, 300));
}

/* Kurzcode für den Beitritt ohne QR-Code (z. B. am Laptop) */
function zeigeCode() {
  const code = schlangeId && stand.meta && stand.meta.code;
  $('code-feld').hidden = !code;
  if (!code) return;
  $('code-wert').textContent = code;
  $('code-adresse').textContent = kurzcodeAdresse();
  merkeSchlangeCode(schlangeId, code);
}

function zeigeOverlayCode(code) {
  const el = $('overlay-code');
  el.hidden = !code;
  $('overlay').classList.toggle('mit-code', !!code);
  if (!code) return;
  el.innerHTML = '';
  const b = document.createElement('b');
  b.textContent = code;
  el.append('Code auf ' + kurzcodeAdresse(), b);
}

function qrBild(link, px) {
  const img = new Image();
  img.alt = 'QR-Code zur Warteschlange';
  img.src = qrDatenUrl(link);
  return img;
}

function zeigeGross() {
  $('overlay-titel').textContent = $('titel').value.trim() || 'Warteschlange';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(schlangeLink(schlangeId), 800));
  zeigeOverlayCode((stand.meta && stand.meta.code) || null);
  $('overlay').classList.add('offen');
}

async function kopiere() {
  try { await navigator.clipboard.writeText(schlangeLink(schlangeId)); toast('Link kopiert.'); }
  catch (e) { toast('Kopieren nicht möglich – Link bitte markieren und kopieren.'); }
}

function oeffneBeamer() {
  const w = window.open(schlangeBasis(schlangeId) + '&beamer=1', 'schlange-beamer-' + schlangeId, 'popup,width=1280,height=800');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  w.focus();
  toast('Beamer-Fenster geöffnet. Zieh es auf den Beamer – «Erledigt» drückst du hier.');
}

/* Frist ab jetzt neu setzen */
async function setzeFrist(f, still) {
  if (!schlangeId) return;
  const ablauf = f.ms ? Date.now() + f.ms : null;
  try {
    await schreibeWurzel({ ['schlangen/' + schlangeId + '/meta/frist']: f.id, ['schlangen/' + schlangeId + '/meta/ablauf']: ablauf, ['schlange-ablauf/' + schlangeId]: ablauf });
  } catch (e) { if (!still) toast('Nicht gespeichert (' + e.message + ').'); }
}

/* Beim Öffnen im Kontrollzentrum beginnt die Frist neu (höchstens einmal am Tag) */
function verlaengere() {
  const m = stand.meta;
  const f = FRISTEN.find(x => x.id === m.frist);
  if (f && f.ms && m.ablauf && Date.now() + f.ms - m.ablauf > 864e5) setzeFrist(f, true);
}

async function kopiereLeitungsLink() {
  let k = schluesselVon(schlangeId);
  if (!k) {
    k = neueId(24);
    try { await schreibeWurzel({ ['schlange-geheim/' + schlangeId]: k }); }
    catch (e) { return toast('Für diese Warteschlange lässt sich hier kein Steuerungs-Link erstellen.'); }
    merkeSchlange(schlangeId, stand.meta && stand.meta.titel, k);
  }
  const link = new URL('./#s=' + schlangeId + '&k=' + k, location.href).href;
  try { await navigator.clipboard.writeText(link); toast('Steuerungs-Link kopiert. Gut aufbewahren!'); }
  catch (e) { prompt('Steuerungs-Link (gut aufbewahren):', link); }
}

/* ── Meine Warteschlangen──────────────────────────────────── */
function zeichneListe() {
  const liste = meineSchlangen();
  $('liste').innerHTML = '';
  $('liste-leer').hidden = liste.length > 0;
  liste.forEach(u => {
    const el = document.createElement('div');
    el.className = 'eintrag' + (u.id === schlangeId ? ' aktiv' : '');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = u.titel || 'Warteschlange';
    const datum = document.createElement('span');
    datum.className = 'datum';
    datum.textContent = 'erstellt ' + new Date(u.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' });
    name.appendChild(datum);
    const bearb = document.createElement('button');
    bearb.className = 'btn btn-sec btn-klein';
    bearb.textContent = 'Steuern';
    bearb.onclick = () => { location.hash = 's=' + u.id; window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const oeff = document.createElement('a');
    oeff.className = 'btn btn-sec btn-klein';
    oeff.textContent = 'Öffnen';
    oeff.href = schlangeLink(u.id);
    oeff.target = '_blank';
    const weg = document.createElement('button');
    weg.className = 'btn btn-sec btn-klein';
    weg.textContent = 'Löschen';
    weg.onclick = async () => {
      if (!confirm('Warteschlange «' + (u.titel || 'Warteschlange') + '» mit Namensliste und allen Meldungen endgültig löschen? Link und QR-Code funktionieren danach nicht mehr.')) return;
      try {
        await loescheSchlange(u.id);
        vergissSchlange(u.id);
        if (u.id === schlangeId) location.hash = ''; else zeichneListe();
        toast('Warteschlange gelöscht.');
      } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
    };
    el.append(name, bearb, oeff, weg);
    $('liste').appendChild(el);
  });
}

start();
raeumeAuf().then(ids => { ids.forEach(vergissSchlange); if (ids.length) zeichneListe(); }).catch(() => {});
