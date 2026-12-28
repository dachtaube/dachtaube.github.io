'use strict';
const ENTWURF = 'wand-entwurf';
const REGELN = { gesperrt: false, moderation: false, anonym: true, abstimmen: true, minus: false };
const $ = id => document.getElementById(id);

let wandId = null;           // null: Entwurf, noch nicht erstellt
let entwurf = null;          // {titel, …Regeln}
let live = null, eingangLive = null;
let stand = { meta: null, fragen: {} }, eingang = {};
let bekannte = null;         // Ids beim letzten Stand (für den Signalton)
let speicherTimer = null;
let tonAn = localStorage.getItem('wand-ton-an') === 'an';
let sortierung = localStorage.getItem('wand-sortierung') === 'neu' ? 'neu' : 'beliebt';
let filter = ['offen', 'erledigt'].includes(localStorage.getItem('wand-filter')) ? localStorage.getItem('wand-filter') : 'alle';
let antwortOffen = null;     // Frage, deren Antwortfeld offen ist
let neuZeichnen = false;

$('testmodus').hidden = !!DB_URL;
$('titel').addEventListener('input', textGeaendert);

/* Regeln: je zwei Knöpfe pro Eigenschaft */
$('gesperrt-nein').addEventListener('click', () => setze({ gesperrt: false }));
$('gesperrt-ja').addEventListener('click', () => setze({ gesperrt: true }));
$('moderation-nein').addEventListener('click', () => setze({ moderation: false }));
$('moderation-ja').addEventListener('click', () => setze({ moderation: true }));
$('anonym-ja').addEventListener('click', () => setze({ anonym: true }));
$('anonym-nein').addEventListener('click', () => setze({ anonym: false }));
$('abstimmen-nein').addEventListener('click', () => setze({ abstimmen: false, minus: false }));
$('minus-nein').addEventListener('click', () => setze({ abstimmen: true, minus: false }));
$('minus-ja').addEventListener('click', () => setze({ abstimmen: true, minus: true }));

$('erstellen-btn').addEventListener('click', erstelle);
$('kopieren-btn').addEventListener('click', kopiere);
$('gross-btn').addEventListener('click', zeigeGross);
$('neue-btn').addEventListener('click', () => { location.hash = ''; });
$('beamer-btn').addEventListener('click', oeffneBeamer);
$('qr-beamer-btn').addEventListener('click', () => setze({ qr: !(stand.meta && stand.meta.qr !== false) }));
$('hell-btn').addEventListener('click', () => setze({ darstellung: 'hell' }));
$('dunkel-btn').addEventListener('click', () => setze({ darstellung: 'dunkel' }));
$('ton-an').addEventListener('click', () => setzeTon(true));
$('ton-aus').addEventListener('click', () => setzeTon(false));
$('ton-test').addEventListener('click', () => { localStorage.removeItem('wand-ton'); tonFreigeben(); setTimeout(() => signalton(), 60); });
$('leitung-btn').addEventListener('click', kopiereLeitungsLink);
$('sort-beliebt').addEventListener('click', () => setzeSortierung('beliebt'));
$('sort-neu').addEventListener('click', () => setzeSortierung('neu'));
$('filter-alle').addEventListener('click', () => setzeFilter('alle'));
$('filter-offen').addEventListener('click', () => setzeFilter('offen'));
$('filter-erledigt').addEventListener('click', () => setzeFilter('erledigt'));
$('fokus-weg').addEventListener('click', () => setze({ fokus: null }));
$('alle-frei').addEventListener('click', () => Object.keys(eingang).forEach(freigeben));
$('alle-ab').addEventListener('click', () => {
  const n = Object.keys(eingang).length;
  if (n && confirm(n === 1 ? 'Die wartende Frage ablehnen?' : 'Alle ' + n + ' wartenden Fragen ablehnen?')) eingangLive.schreibe('', null);
});
$('alle-weg').addEventListener('click', () => {
  const n = Object.keys(stand.fragen).length;
  if (!n) return toast('Es gibt noch keine Fragen.');
  if (!confirm(n === 1 ? 'Die eine Frage löschen?' : 'Alle ' + n + ' Fragen endgültig löschen?')) return;
  live.schreibe('fragen', null);
  setze({ fokus: null });
});
$('export-btn').addEventListener('click', exportiere);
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
setInterval(() => wandId && stand.meta && zeichneFragen(), 30000);   // Zeitangaben nachführen
$('fragen-liste').addEventListener('focusout', () => setTimeout(() => {
  if (neuZeichnen && !$('fragen-liste').contains(document.activeElement)) zeichneFragen();
}, 0));

async function start() {
  const m = location.hash.match(/w=([a-z0-9]{12})/);
  const k = location.hash.match(/k=([a-z0-9]{16,40})/);
  if (m && k) {
    /* Steuerungs-Link: Rechte für diesen Browser holen, Schlüssel aus der Adresse entfernen */
    history.replaceState(null, '', '#w=' + m[1]);
    try {
      if (await werdeLeitung(m[1], k[1])) {
        merkeWand(m[1], (meineWaende().find(u => u.id === m[1]) || {}).titel || '', k[1]);
        toast('Du leitest jetzt diese Fragenwand.');
      } else toast('Dieser Steuerungs-Link ist ungültig oder die Fragenwand gibt es nicht mehr.');
    } catch (e) { toast('Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  if (m) ladeWand(m[1]); else ladeEntwurf();
  zeichneListe();
}

/* ── Entwurf (vor dem Erstellen, nur in diesem Browser) ───── */
function ladeEntwurf() {
  trenneLive();
  $('erstellen-btn').disabled = false;
  wandId = null;
  try { entwurf = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) {}
  if (!entwurf || typeof entwurf !== 'object') entwurf = {};
  entwurf = Object.assign({ titel: '' }, REGELN, entwurf);
  $('titel').value = entwurf.titel || '';
  zeigeTeilen();
  zeichneEinstellungen();
}
const speichereEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

function trenneLive() {
  if (live) live.trenne();
  if (eingangLive) eingangLive.trenne();
  live = eingangLive = null;
  bekannte = null;
  antwortOffen = null;
  themaOffen = null; themaNeu = false; themaFilter = '';
  wahl.clear();
  stand = { meta: null, fragen: {} };
  eingang = {};
}

/* ── Fragenwand laden und live verfolgen (Kontrollzentrum) ───── */
function ladeWand(id) {
  trenneLive();
  wandId = id;
  let erstes = true;
  zeigeTeilen();
  live = verbinde('waende/' + id, {
    beiAenderung: baum => {
      if (wandId !== id) return;
      stand = { meta: baum.meta || null, fragen: baum.fragen || {} };
      if (!stand.meta) {
        if (erstes) { toast('Diese Fragenwand gibt es nicht mehr.'); vergissWand(id); location.hash = ''; }
        return;
      }
      if (erstes) {
        erstes = false;
        meineKennung().then(ich => binLeitung(id, stand.meta, ich)).then(ok => {
          if (wandId !== id) return;
          $('keine-leitung').hidden = ok;
          if (ok) {
            verlaengere();
            if (!meineWaende().some(u => u.id === id && u.titel)) { merkeWand(id, stand.meta.titel); zeichneListe(); }
            /* Wartende Fragen: nur für die Leitung lesbar */
            eingangLive = verbinde('wand-eingang/' + id, {
              beiAenderung: b => { if (wandId === id) { eingang = b || {}; zeichneEingang(); } },
              beiStatus: () => {}
            });
          }
          /* Fragenwand ohne Kurzcode: jetzt einen vergeben */
          if (ok && stand.meta && !stand.meta.code) vergebeKurzcode('wand', id, 'waende/' + id, schreibeWurzel).catch(() => {});
        }).catch(() => {});
      }
      if (document.activeElement !== $('titel')) $('titel').value = stand.meta.titel || '';
      /* Signalton bei neuen Fragen */
      const ids = Object.keys(stand.fragen).concat(Object.keys(eingang));
      if (bekannte && tonAn && ids.some(k => !bekannte.has(k))) signalton();
      bekannte = new Set(ids);
      zeigeCode();
      zeichneEinstellungen();
      planeFragen();
    },
    beiStatus: (text, ok) => { if (!ok) { $('gespeichert').innerHTML = '<span class="ic ic-warnung" aria-hidden="true"></span> '; $('gespeichert').append(text); } }
  });
}

/* Aktuelle Einstellungen, egal ob Entwurf oder live */
const einst = () => wandId ? Object.assign({}, REGELN, stand.meta || {}) : entwurf;

async function setze(werte) {
  if (!wandId) { Object.assign(entwurf, werte); speichereEntwurf(); zeichneEinstellungen(); return; }
  if (!live || !stand.meta) return;
  const ok = await live.ergaenze('meta', werte);
  $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
}

function textGeaendert() {
  const roh = $('titel').value;
  if (!wandId) { entwurf.titel = roh; speichereEntwurf(); return; }
  $('gespeichert').textContent = '…';
  clearTimeout(speicherTimer);
  const id = wandId;
  speicherTimer = setTimeout(async () => {
    if (!live || wandId !== id) return;   // inzwischen andere Fragenwand geöffnet
    const titel = $('titel').value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
    await setze({ titel: titel || 'Fragenwand' });
    merkeWand(id, titel);
    zeichneListe();
  }, 600);
}

function zeichneEinstellungen() {
  const m = einst();
  zeichneQrSchalter(m.qr !== false);
  const an = (id, wert) => $(id).setAttribute('aria-pressed', !!wert);
  an('gesperrt-nein', !m.gesperrt); an('gesperrt-ja', m.gesperrt);
  an('moderation-nein', !m.moderation); an('moderation-ja', m.moderation);
  an('anonym-ja', m.anonym); an('anonym-nein', !m.anonym);
  an('abstimmen-nein', !m.abstimmen); an('minus-nein', m.abstimmen && !m.minus); an('minus-ja', m.abstimmen && m.minus);
  if (!wandId) return;
  an('ton-an', tonAn); an('ton-aus', !tonAn);
  an('hell-btn', m.darstellung !== 'dunkel'); an('dunkel-btn', m.darstellung === 'dunkel');
  $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === (m.frist || 'nie')));
  const f = FRISTEN.find(x => x.id === m.frist);
  $('frist-info').textContent = m.ablauf && f
    ? 'Wird nach ' + f.name.replace('Monate', 'Monaten') + ' ohne Öffnen gelöscht (zurzeit am '
      + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ').'
    : 'Bleibt, bis du sie löschst.';
}

function setzeTon(an) {
  tonAn = an;
  localStorage.setItem('wand-ton-an', an ? 'an' : 'aus');
  if (an) tonFreigeben();
  zeichneEinstellungen();
}
function setzeSortierung(s) { sortierung = s; localStorage.setItem('wand-sortierung', s); zeichneFragen(); }
function setzeFilter(f) { filter = f; localStorage.setItem('wand-filter', f); zeichneFragen(); }

/* ── Fragen mit Knöpfen ───────────────────────────────────── */
function antwortFeld(fid, f) {
  const form = document.createElement('div');
  form.className = 'f-antwort-form';
  const ta = document.createElement('textarea');
  ta.maxLength = MAX_ANTWORT;
  ta.value = f.antwort || '';
  ta.placeholder = 'Kurze Antwort (auch auf dem Beamer sichtbar)';
  ta.setAttribute('aria-label', 'Antwort');
  const z = document.createElement('div');
  z.className = 'f-aktionen';
  const ok = document.createElement('button');
  ok.className = 'f-knopf voll';
  ok.append(ic('haken'), 'Antwort speichern');
  ok.addEventListener('click', () => {
    const t = text1(ta.value, MAX_ANTWORT);
    antwortOffen = null;
    live.ergaenze('fragen/' + fid, { antwort: t || null, beantwortet: t ? true : !!f.beantwortet });
    neuZeichnen = false;
    zeichneFragen();
  });
  const ab = document.createElement('button');
  ab.className = 'f-knopf leise';
  ab.textContent = 'Abbrechen';
  ab.addEventListener('click', () => { antwortOffen = null; neuZeichnen = false; zeichneFragen(); });
  z.append(ok, ab);
  form.append(ta, z);
  return form;
}

/* Viele Änderungen in kurzer Zeit: nur einmal pro Moment neu zeichnen */
let fragenTimer = null;
function planeFragen() {
  if (fragenTimer) return;
  fragenTimer = setTimeout(() => { fragenTimer = null; if (stand.meta) zeichneFragen(); }, 100);
}

/* Themen: nur die Leitung vergibt und filtert sie */
const MAX_THEMA = 30;
let themaOffen = null, themaNeu = false, themaFilter = '';
function chip(text, an, aktion) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'preset';
  b.textContent = text;
  b.setAttribute('aria-pressed', an);
  b.addEventListener('click', aktion);
  return b;
}
function setzeThema(fid, thema) {
  themaOffen = null; themaNeu = false;
  live.ergaenze('fragen/' + fid, { thema: thema || null });
  zeichneFragen();
}
function themenWahl(fid, f, themen) {
  const box = document.createElement('div');
  box.className = 'f-themen';
  themen.forEach(([t]) => box.appendChild(chip(t, f.thema === t, () => setzeThema(fid, f.thema === t ? '' : t))));
  if (!themaNeu && themen.length) {
    box.appendChild(chip('+ Neu', false, () => { themaNeu = true; zeichneFragen(); }));
    return box;
  }
  const i = document.createElement('input');
  i.maxLength = MAX_THEMA;
  i.placeholder = 'Neues Thema, Enter';
  i.setAttribute('aria-label', 'Neues Thema');
  i.enterKeyHint = 'done';
  i.addEventListener('keydown', e => {
    if (e.key === 'Escape') { i.blur(); themaOffen = null; themaNeu = false; zeichneFragen(); }
    if (e.key !== 'Enter' || e.isComposing) return;
    const t = i.value.replace(/\s+/g, ' ').trim();
    if (!t) return;
    i.blur();
    setzeThema(fid, t);
  });
  i.addEventListener('blur', () => { if (neuZeichnen) planeFragen(); });
  box.appendChild(i);
  if (themaNeu || !themen.length) setTimeout(() => i.isConnected && i.focus());
  return box;
}

/* Zum Zusammenlegen angetippte Fragen */
const wahl = new Set();
function waehle(fid) {
  if (!wahl.delete(fid)) wahl.add(fid);
  zeichneFragen();
}
/* Oben bleibt die Frage mit den meisten Punkten, die anderen verweisen auf sie */
function legeZusammen() {
  const gewaehlt = fragenListe(stand.fragen, 'beliebt').filter(([fid]) => wahl.has(fid));
  if (gewaehlt.length < 2) return;
  const haupt = gewaehlt[0][0];
  const andere = gewaehlt.slice(1).flatMap(([fid, f]) => [fid, ...(f.kinder || [])]);
  wahl.clear();
  if (andere.includes(einst().fokus)) setze({ fokus: null });
  andere.forEach(fid => live.ergaenze('fragen/' + fid, { zu: haupt }));
  zeichneFragen();
}
const trenne = ids => ids.forEach(fid => live.ergaenze('fragen/' + fid, { zu: null }));
$('wahl-los').addEventListener('click', legeZusammen);
$('wahl-ab').addEventListener('click', () => { wahl.clear(); zeichneFragen(); });

function zeichneFragen() {
  const liste = $('fragen-liste');
  /* Beim Tippen einer Antwort nicht dazwischenfunken */
  if (liste.contains(document.activeElement) && ['TEXTAREA', 'INPUT'].includes(document.activeElement.tagName)) { neuZeichnen = true; return; }
  neuZeichnen = false;
  const m = einst();
  const alle = fragenListe(stand.fragen, sortierung);
  const zahl = new Map();
  alle.forEach(([, f]) => f.thema && zahl.set(f.thema, (zahl.get(f.thema) || 0) + 1));
  const themen = [...zahl].sort((a, b) => a[0].localeCompare(b[0], 'de-CH'));
  if (!zahl.has(themaFilter)) themaFilter = '';
  const sicht = alle.filter(([, f]) => (filter === 'offen' ? !f.beantwortet : filter === 'erledigt' ? !!f.beantwortet : true) && (!themaFilter || f.thema === themaFilter));
  const leiste = $('themen');
  leiste.hidden = !themen.length;
  leiste.textContent = '';
  const zeige = t => () => { themaFilter = t; zeichneFragen(); };
  leiste.append(chip('Alle Themen', !themaFilter, zeige('')), ...themen.map(([t, n]) => chip(t + ' · ' + n, themaFilter === t, zeige(t))));
  liste.textContent = '';
  sicht.forEach(([fid, f]) => {
    const knoepfe = [
      { text: f.beantwortet ? 'Beantwortet' : 'Beantwortet?', ic: 'haken', gedrueckt: !!f.beantwortet, titel: 'Als beantwortet markieren', klick: () => live.ergaenze('fragen/' + fid, { beantwortet: !f.beantwortet }) },
      { text: 'Thema', gedrueckt: themaOffen === fid, titel: 'Thema zuweisen', klick: () => { themaOffen = themaOffen === fid ? null : fid; themaNeu = false; zeichneFragen(); } },
      { text: 'Antwort', ic: 'stift', titel: 'Antwort dazu schreiben', klick: () => { themaOffen = null; antwortOffen = antwortOffen === fid ? null : fid; zeichneFragen(); } },
      { text: 'Wichtig', ic: 'stern', gedrueckt: !!f.stern, titel: 'Frage hervorheben', klick: () => live.ergaenze('fragen/' + fid, { stern: !f.stern }) },
      { text: m.fokus === fid ? 'Auf dem Beamer' : 'Beamer', ic: 'beamer', gedrueckt: m.fokus === fid, titel: 'Diese Frage gross auf dem Beamer zeigen', klick: () => setze({ fokus: m.fokus === fid ? null : fid }) },
      { text: 'Löschen', ic: 'eimer', leise: true, klick: () => { if (confirm('Diese Frage löschen?')) { if (m.fokus === fid) setze({ fokus: null }); live.schreibe('fragen/' + fid, null); } } }
    ];
    liste.appendChild(karteFrage(fid, f, {
      namen: !m.anonym, knoepfe, fokus: m.fokus === fid, unten: themaOffen === fid ? themenWahl(fid, f, themen) : antwortOffen === fid ? antwortFeld(fid, f) : null, thema: true,
      auch: true, trennen: () => trenne(f.kinder), gewaehlt: wahl.has(fid),
      waehlen: alle.length > 1 ? waehle : null
    }));
  });
  for (const fid of wahl) if (!sicht.some(([id]) => id === fid)) wahl.delete(fid);
  $('wahl-leiste').hidden = !wahl.size;
  $('wahl-los').disabled = wahl.size < 2;
  $('wahl-los').textContent = wahl.size < 2 ? 'Noch eine Frage antippen' : 'Zusammenlegen';
  $('wahl-hint').hidden = alle.length < 2;
  const offen = alle.filter(([, f]) => !f.beantwortet).length;
  $('live-zahl').textContent = alle.length ? '· ' + alle.length : '';
  $('leer').hidden = sicht.length > 0;
  $('leer').textContent = alle.length ? 'Keine Fragen in dieser Ansicht.' : 'Noch keine Fragen. Sobald jemand eine stellt, erscheint sie hier.';
  $('summe').textContent = alle.length ? offen + (offen === 1 ? ' offene Frage' : ' offene Fragen') + ' · ' + (alle.length - offen) + ' beantwortet' : '';
  $('alle-weg').disabled = !alle.length;
  $('export-btn').disabled = !alle.length;
  const fk = m.fokus && (alle.find(([id]) => id === m.fokus) || [])[1];
  $('fokus-leiste').hidden = !fk;
  if (fk) $('fokus-text').textContent = 'Auf dem Beamer: ' + fk.text;
  ['beliebt', 'neu'].forEach(s => $('sort-' + s).setAttribute('aria-pressed', sortierung === s));
  ['alle', 'offen', 'erledigt'].forEach(s => $('filter-' + s).setAttribute('aria-pressed', filter === s));
}

function zeichneEingang() {
  const l = fragenListe(eingang, 'neu').reverse();   // älteste zuerst
  $('eingang').hidden = !l.length;
  $('eingang-zahl').textContent = l.length;
  const ol = $('eingang-liste');
  ol.textContent = '';
  l.forEach(([fid, f]) => ol.appendChild(karteFrage(fid, f, {
    namen: !einst().anonym, wartet: true,
    knoepfe: [
      { text: 'Freigeben', ic: 'haken', voll: true, klick: () => freigeben(fid) },
      { text: 'Ablehnen', ic: 'eimer', klick: () => eingangLive.schreibe(fid, null) }
    ]
  })));
  if (bekannte && tonAn && l.some(([k]) => !bekannte.has(k))) signalton();
  l.forEach(([k]) => bekannte && bekannte.add(k));
}

/* Eine Frage freigeben: erscheint für alle, verschwindet aus dem Eingang (eine Änderung) */
async function freigeben(fid) {
  const f = eingang[fid];
  if (!f) return;
  const frage = { text: f.text, von: f.von, t: f.t };
  if (f.name) frage.name = f.name;
  try { await schreibeWurzel({ ['waende/' + wandId + '/fragen/' + fid]: frage, ['wand-eingang/' + wandId + '/' + fid]: null }); }
  catch (e) { toast('Freigeben fehlgeschlagen (' + e.message + ').'); return; }
  if (!DB_URL) { delete eingang[fid]; zeichneEingang(); }
}

/* Fragen als Textdatei sichern */
function exportiere() { sichereFragen(stand.meta, stand.fragen); }

/* ── Erstellen und Teilen ─────────────────────────────────── */
async function erstelle() {
  const titel = $('titel').value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
  if (!titel) { $('titel').focus(); return toast('Bitte zuerst einen Titel eingeben, z. B. 2b oder Team.'); }
  if ($('erstellen-btn').disabled) return;   // Doppelklick: nur eine Fragenwand anlegen
  $('erstellen-btn').disabled = true;
  let ich;
  try { ich = await meineKennung(); } catch (e) { $('erstellen-btn').disabled = false; return toast(e.message); }
  const id = neueId(12);
  const frist = FRISTEN.find(f => f.id === STANDARD_FRIST);
  const jetzt = Date.now();
  const m = {
    titel, owner: ich, t: jetzt, gesperrt: false, moderation: entwurf.moderation === true, anonym: entwurf.anonym !== false,
    abstimmen: entwurf.abstimmen !== false, minus: entwurf.abstimmen !== false && entwurf.minus === true,
    darstellung: 'hell', frist: frist.id, ablauf: jetzt + frist.ms
  };
  const k = neueId(24);
  const aenderungen = { ['waende/' + id + '/meta']: m, ['wand-ablauf/' + id]: m.ablauf, ['wand-geheim/' + id]: k };
  try {
    /* Mit Kurzcode; ist der Code schon vergeben, lehnt die Datenbank ab und es gibt einen neuen */
    for (let versuch = 0; ; versuch++) {
      delete aenderungen['kurzcodes/' + m.code];
      m.code = neuerKurzcode();
      aenderungen['kurzcodes/' + m.code] = { typ: 'wand', id };
      try { await schreibeWurzel(aenderungen); break; }
      catch (e) { if (versuch >= 4) throw e; }
    }
    merkeWand(id, titel, k);
    merkeWandCode(id, m.code);
    localStorage.removeItem(ENTWURF);
    location.hash = 'w=' + id;
  } catch (e) {
    toast('Fragenwand konnte nicht erstellt werden (' + e.message + ').');
    $('erstellen-btn').disabled = false;
  }
  /* Bei Erfolg bleibt der Knopf gesperrt, bis wieder ein Entwurf geladen wird */
}

const wandLink = id => new URL('frage.html?w=' + id, location.href).href;

function zeigeTeilen() {
  $('vor-erstellen').hidden = !!wandId;
  $('nach-erstellen').hidden = !wandId;
  $('steuerung').hidden = !wandId;
  $('live-box').hidden = !wandId;
  $('eingang').hidden = true;
  $('gespeichert').textContent = '';
  $('keine-leitung').hidden = true;
  $('fragen-liste').textContent = '';
  if (!wandId) return;
  const link = wandLink(wandId);
  $('link-feld').textContent = link;
  $('oeffnen-btn').href = link;
  $('qr-bild').innerHTML = '';
  $('qr-bild').appendChild(qrBild(link, 300));
  zeigeCode();
}

/* Kurzcode für den Beitritt ohne QR-Code (z. B. am Laptop) */
function zeigeCode() {
  const code = wandId && stand.meta && stand.meta.code;
  $('code-feld').hidden = !code;
  if (!code) return;
  $('code-wert').textContent = code;
  $('code-adresse').textContent = kurzcodeAdresse();
  merkeWandCode(wandId, code);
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
  img.alt = 'QR-Code zur Fragenwand';
  img.src = qrDatenUrl(link);
  return img;
}

function zeigeGross() {
  $('overlay-titel').textContent = $('titel').value.trim() || 'Fragenwand';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(wandLink(wandId), 800));
  zeigeOverlayCode((stand.meta && stand.meta.code) || null);
  $('overlay').classList.add('offen');
}

async function kopiere() {
  try { await navigator.clipboard.writeText(wandLink(wandId)); toast('Link kopiert.'); }
  catch (e) { toast('Kopieren nicht möglich – Link bitte markieren und kopieren.'); }
}

function oeffneBeamer() {
  const w = window.open(wandLink(wandId) + '&beamer=1', 'wand-beamer-' + wandId, 'popup,width=1280,height=800');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  w.focus();
  toast('Beamer-Fenster geöffnet. Zieh es auf den Beamer – gesteuert wird hier.');
}

/* Frist ab jetzt neu setzen */
async function setzeFrist(f, still) {
  if (!wandId) return;
  const ablauf = f.ms ? Date.now() + f.ms : null;
  try {
    await schreibeWurzel({ ['waende/' + wandId + '/meta/frist']: f.id, ['waende/' + wandId + '/meta/ablauf']: ablauf, ['wand-ablauf/' + wandId]: ablauf });
  } catch (e) { if (!still) toast('Nicht gespeichert (' + e.message + ').'); }
}

/* Beim Öffnen im Kontrollzentrum beginnt die Frist neu (höchstens einmal am Tag) */
function verlaengere() {
  const m = stand.meta;
  const f = FRISTEN.find(x => x.id === m.frist);
  if (f && f.ms && m.ablauf && Date.now() + f.ms - m.ablauf > 864e5) setzeFrist(f, true);
}

async function kopiereLeitungsLink() {
  let k = schluesselVon(wandId);
  if (!k) {
    k = neueId(24);
    try { await schreibeWurzel({ ['wand-geheim/' + wandId]: k }); }
    catch (e) { return toast('Für diese Fragenwand lässt sich hier kein Steuerungs-Link erstellen.'); }
    merkeWand(wandId, stand.meta && stand.meta.titel, k);
  }
  const link = new URL('./#w=' + wandId + '&k=' + k, location.href).href;
  try { await navigator.clipboard.writeText(link); toast('Steuerungs-Link kopiert. Gut aufbewahren!'); }
  catch (e) { prompt('Steuerungs-Link (gut aufbewahren):', link); }
}

/* ── Meine Fragenwände ────────────────────────────────────── */
function zeichneListe() {
  const liste = meineWaende();
  $('liste').innerHTML = '';
  $('liste-leer').hidden = liste.length > 0;
  liste.forEach(u => {
    const el = document.createElement('div');
    el.className = 'eintrag' + (u.id === wandId ? ' aktiv' : '');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = u.titel || 'Fragenwand';
    const datum = document.createElement('span');
    datum.className = 'datum';
    datum.textContent = 'erstellt ' + new Date(u.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' });
    name.appendChild(datum);
    const bearb = document.createElement('button');
    bearb.className = 'btn btn-sec btn-klein';
    bearb.textContent = 'Steuern';
    bearb.onclick = () => { location.hash = 'w=' + u.id; window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const oeff = document.createElement('a');
    oeff.className = 'btn btn-sec btn-klein';
    oeff.textContent = 'Öffnen';
    oeff.href = wandLink(u.id);
    oeff.target = '_blank';
    const weg = document.createElement('button');
    weg.className = 'btn btn-sec btn-klein';
    weg.textContent = 'Löschen';
    weg.onclick = async () => {
      if (!confirm('Fragenwand «' + (u.titel || 'Fragenwand') + '» mit allen Fragen endgültig löschen? Link und QR-Code funktionieren danach nicht mehr.')) return;
      try {
        await loescheWand(u.id);
        vergissWand(u.id);
        if (u.id === wandId) location.hash = ''; else zeichneListe();
        toast('Fragenwand gelöscht.');
      } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
    };
    el.append(name, bearb, oeff, weg);
    $('liste').appendChild(el);
  });
}

start();
raeumeAuf().then(ids => { ids.forEach(vergissWand); if (ids.length) zeichneListe(); }).catch(() => {});
