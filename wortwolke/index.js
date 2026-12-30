'use strict';
const ENTWURF = 'wolke-entwurf';
const ANZAHLEN = [1, 2, 3, 5, 10];
const $ = id => document.getElementById(id);

let wolkeId = null;          // null: Entwurf, noch nicht erstellt
let entwurf = null;          // {frage, modus, anzahl, ergebnisse}
let live = null;             // Verbindung zur geladenen Wortwolke
let stand = { meta: null, beitraege: {} };
let speicherTimer = null;

$('testmodus').hidden = !!DB_URL;
$('frage').addEventListener('input', frageGeaendert);
$('modus-wolke').addEventListener('click', () => setze({ modus: 'wolke' }));
$('modus-karten').addEventListener('click', () => setze({ modus: 'karten' }));
$('ergebnis-live').addEventListener('click', () => setze({ ergebnisse: 'live' }));
$('ergebnis-verborgen').addEventListener('click', () => setze({ ergebnisse: 'verborgen' }));
ANZAHLEN.forEach(n => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.n = n;
  b.textContent = n;
  b.addEventListener('click', () => setze({ anzahl: n }));
  $('anzahl').appendChild(b);
});
$('erstellen-btn').addEventListener('click', erstelle);
$('kopieren-btn').addEventListener('click', () => kopiereLink(wolkeLink(wolkeId)));
$('gross-btn').addEventListener('click', zeigeGross);
$('neue-btn').addEventListener('click', () => { location.hash = ''; });
$('beamer-btn').addEventListener('click', oeffneBeamer);
$('qr-beamer-btn').addEventListener('click', () => setze({ qr: !(stand.meta && stand.meta.qr !== false) }));
$('offen-btn').addEventListener('click', () => setze({ gesperrt: false }));
$('beendet-btn').addEventListener('click', () => setze({ gesperrt: true }));
$('rosa-btn').addEventListener('click', () => setze({ darstellung: 'rosa' }));
$('weiss-btn').addEventListener('click', () => setze({ darstellung: 'weiss' }));
$('dunkel-btn').addEventListener('click', () => setze({ darstellung: 'dunkel' }));
$('stat-gross').addEventListener('click', () => setze({ statistik: 'gross' }));
$('stat-klein').addEventListener('click', () => setze({ statistik: 'klein' }));
$('stat-aus').addEventListener('click', () => setze({ statistik: 'aus' }));
$('alle-weg').addEventListener('click', () => {
  const ids = Object.keys(stand.beitraege);
  if (!ids.length) return toast('Es gibt keine Beiträge.');
  if (!confirm('Alle ' + ids.length + ' Beiträge endgültig löschen?')) return;
  /* Einzeln auf null setzen: Die Regeln erlauben das Löschen pro Beitrag, nicht das des ganzen Zweigs. */
  live.ergaenze('beitraege', Object.fromEntries(ids.map(i => [i, null])));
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
$('pdf-btn').addEventListener('click', exportierePdf);
$('csv-btn').addEventListener('click', exportiereCsv);
$('png-btn').addEventListener('click', exportiereBild);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
window.addEventListener('hashchange', start);

async function start() {
  const m = location.hash.match(/w=([a-z0-9]{12})/);
  const k = location.hash.match(/k=([a-z0-9]{16,40})/);
  if (m && k) {
    /* Steuerungs-Link: Rechte für diese Browser holen, Schlüssel aus der Adresse entfernen */
    history.replaceState(null, '', '#w=' + m[1]);
    try {
      if (await werdeLeitung(m[1], k[1])) {
        merkeWolke(m[1], (meineWolken().find(u => u.id === m[1]) || {}).frage || '', k[1]);
        toast('Du leitest jetzt diese Wortwolke.');
      } else toast('Dieser Steuerungs-Link ist ungültig oder die Wortwolke gibt es nicht mehr.');
    } catch (e) { toast('Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  if (m) ladeWolke(m[1]); else ladeEntwurf();
  zeichneListe();
}

/* ── Entwurf (vor dem Erstellen, nur in diesem Browser) ───── */
function ladeEntwurf() {
  trenneLive();
  $('erstellen-btn').disabled = false;
  wolkeId = null;
  try { entwurf = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) {}
  if (!entwurf || typeof entwurf !== 'object') entwurf = { frage: '', modus: 'wolke', anzahl: 3, ergebnisse: 'live' };
  $('frage').value = entwurf.frage || '';
  zeigeTeilen();
  zeichneEinstellungen();
  zeichneBeitraege();
}
const speichereEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

function trenneLive() {
  if (live) live.trenne();
  live = null;
  stand = { meta: null, beitraege: {} };
}

/* ── Wortwolke laden und live verfolgen (Kontrollzentrum) ─── */
function ladeWolke(id) {
  trenneLive();
  wolkeId = id;
  let erstes = true;
  zeigeTeilen();
  zeichneBeitraege();
  live = verbinde(id, {
    beiAenderung: baum => {
      if (wolkeId !== id) return;
      stand = { meta: baum.meta || null, beitraege: baum.beitraege || {} };
      if (!stand.meta) {   // abgelaufen, oder anderswo gelöscht
        toast('Diese Wortwolke gibt es nicht mehr.'); vergissWolke(id); location.hash = '';
        return;
      }
      if (erstes) {
        erstes = false;
        meineKennung().then(ich => binLeitung(id, stand.meta, ich)).then(ok => {
          if (wolkeId !== id) return;
          $('keine-leitung').hidden = ok;
          if (ok && !meineWolken().some(u => u.id === id && u.frage)) { merkeWolke(id, stand.meta.frage); zeichneListe(); }
          if (ok && stand.meta && !stand.meta.code) {
            vergebeKurzcode('wolke', id, 'wolken/' + id, schreibeWurzel).catch(() => {});
          }
        }).catch(() => {});
      }
      if (document.activeElement !== $('frage')) $('frage').value = stand.meta.frage || '';
      zeigeCode();
      zeichneEinstellungen();
      planeBeitraege();
    },
    beiStatus: (text, ok) => { if (!ok) { $('gespeichert').innerHTML = '<span class="ic ic-warnung" aria-hidden="true"></span> '; $('gespeichert').append(text); } }
  });
}

/* Aktuelle Einstellungen, egal ob Entwurf oder live */
const einst = () => wolkeId ? (stand.meta || {}) : entwurf;

async function setze(werte) {
  if (!wolkeId) { Object.assign(entwurf, werte); speichereEntwurf(); zeichneEinstellungen(); return; }
  if (!live || !stand.meta) return;
  /* Von Hand geschaltet oder andere Frage: Countdown beenden */
  if (stand.meta.ende && ('gesperrt' in werte || 'fid' in werte) && !('ende' in werte)) werte.ende = null;
  const ok = await live.ergaenze('meta', werte);
  $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
}

function frageGeaendert() {
  const frage = bereinigeText($('frage').value).slice(0, MAX_FRAGE).trim();
  if (!wolkeId) { entwurf.frage = $('frage').value; speichereEntwurf(); return; }
  $('gespeichert').textContent = '…';
  clearTimeout(speicherTimer);
  const id = wolkeId;
  speicherTimer = setTimeout(async () => {
    if (!live || wolkeId !== id) return;
    await setze({ frage: frage || 'Wortwolke', t: Date.now() });
    merkeWolke(id, frage);
    zeichneListe();
  }, 500);
}

function zeichneEinstellungen() {
  const m = einst();
  zeichneQrSchalter(m.qr !== false);
  $('modus-wolke').setAttribute('aria-pressed', m.modus !== 'karten');
  $('modus-karten').setAttribute('aria-pressed', m.modus === 'karten');
  $('ergebnis-live').setAttribute('aria-pressed', m.ergebnisse !== 'verborgen');
  $('ergebnis-verborgen').setAttribute('aria-pressed', m.ergebnisse === 'verborgen');
  $('anzahl').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.n) === (m.anzahl || 3)));
  if (!wolkeId) return;
  $('offen-btn').setAttribute('aria-pressed', !m.gesperrt);
  $('beendet-btn').setAttribute('aria-pressed', !!m.gesperrt);
  if (wolkeId) countdownSteuerung(m.ende, m.gesperrt, setze);
  $('rosa-btn').setAttribute('aria-pressed', m.darstellung !== 'dunkel' && m.darstellung !== 'weiss');
  $('dunkel-btn').setAttribute('aria-pressed', m.darstellung === 'dunkel');
  $('weiss-btn').setAttribute('aria-pressed', m.darstellung === 'weiss');
  const st = m.statistik === 'aus' || m.statistik === 'klein' ? m.statistik : 'gross';
  $('stat-gross').setAttribute('aria-pressed', st === 'gross');
  $('stat-klein').setAttribute('aria-pressed', st === 'klein');
  $('stat-aus').setAttribute('aria-pressed', st === 'aus');
  $('stat-teil').hidden = m.modus === 'karten';
  $('png-btn').hidden = m.modus === 'karten';
  $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === (m.frist || 'nie')));
  $('frist-info').textContent = m.ablauf
    ? 'Wird am ' + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ' gelöscht. Vorher exportieren, falls nötig.'
    : 'Bleibt, bis du sie löschst.';
}

/* ── Beiträge (Moderation) ────────────────────────────────── */
function knopf(inhalt, titel, aktion) {
  const b = document.createElement('button');
  b.innerHTML = inhalt;
  b.title = titel;
  b.setAttribute('aria-label', titel);
  b.addEventListener('click', aktion);
  return b;
}

const beitraegeEls = new Map();
/* Zum Zusammenlegen angetippte Wörter (Wortschlüssel) */
const wahl = new Set();
/* Zeilen der Liste: einzelne Beiträge, Zusammengelegtes in einer Zeile */
function beitragZeilen(liste) {
  if (einst().modus === 'karten') return liste.map(([id, o]) => ({ id, ids: [id], beitraege: [o], k: '', ziel: '' }));
  const gruppen = zusammengelegt(liste);
  const zeilen = [], nach = new Map();
  for (const [id, o] of liste) {
    const ziel = zielBegriff(o, gruppen);
    const k = wortSchluessel(ziel || o.text);
    let z = ziel && nach.get(k);
    if (!z) {
      z = { id: ziel ? 'g:' + k : id, ids: [], beitraege: [], k, ziel };
      if (ziel) nach.set(k, z);
      zeilen.push(z);
    }
    z.ids.push(id);
    z.beitraege.push(o);
  }
  return zeilen;
}
const aendereAlle = (ids, werte) => ids.forEach(id => live.ergaenze('beitraege/' + id, werte));
function waehle(k) {
  if (!wahl.delete(k)) wahl.add(k);
  zeichneBeitraege();
}
function zeichneBeitraege() {
  $('beitraege-box').hidden = !wolkeId;
  const box = $('beitraege');
  if (!wolkeId || !stand.meta) { box.innerHTML = ''; beitraegeEls.clear(); wahl.clear(); $('wahl-leiste').hidden = true; return; }
  /* Neueste zuerst */
  const liste = beitragListe(stand, true).reverse();
  const sichtbar = liste.filter(([, o]) => !o.aus);
  const zeilen = beitragZeilen(liste);
  const da = new Set(zeilen.map(z => z.id));
  for (const [id, el] of beitraegeEls) if (!da.has(id)) { el.remove(); beitraegeEls.delete(id); }
  for (const k of wahl) if (!zeilen.some(z => z.k === k)) wahl.delete(k);
  zeilen.forEach((z, i) => {
    let el = beitraegeEls.get(z.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'beitrag';
      el.innerHTML = '<span class="haken" aria-hidden="true"></span><div class="txt"><button type="button" class="wort"></button><small></small></div><div class="aktionen"></div>';
      el.querySelector('.txt').addEventListener('click', e => { if (el.dataset.k && !e.target.closest('small button')) waehle(el.dataset.k); });
      beitraegeEls.set(z.id, el);
    }
    /* Nur verschieben, wenn nötig: sonst geht der Tastaturfokus verloren */
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
    const aus = z.beitraege.every(o => o.aus);
    const gewaehlt = !!z.k && wahl.has(z.k);
    el.dataset.k = z.k;
    el.classList.toggle('aus', aus);
    el.classList.toggle('waehlbar', !!z.k);
    el.classList.toggle('gewaehlt', gewaehlt);
    const wort = el.querySelector('.wort');
    wort.disabled = !z.k;
    if (z.k) wort.setAttribute('aria-pressed', gewaehlt);
    else wort.removeAttribute('aria-pressed');
    el.querySelector('.wort').textContent = z.ziel ? z.ziel + ' · ' + z.ids.length : z.beitraege[0].text;
    /* Knöpfe nur neu bauen, wenn sich der Zustand geändert hat (spart bei vielen Beiträgen Arbeit) */
    const formen = z.ziel ? [...new Set(z.beitraege.map(o => o.text))].join(', ') : '';
    const zustand = [aus, z.ids.join(), formen].join('|');
    if (el.dataset.zustand === zustand) return;
    el.dataset.zustand = zustand;
    const klein = el.querySelector('small');
    klein.textContent = '';
    klein.hidden = !z.ziel;
    if (z.ziel) {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = 'trennen';
      t.textContent = 'Trennen';
      t.addEventListener('click', () => { wahl.delete(z.k); aendereAlle(z.ids, { zu: null }); });
      klein.append(formen + ' · ', t);
    }
    const ak = el.querySelector('.aktionen');
    ak.innerHTML = '';
    ak.append(
      knopf('<span class="ic ' + (aus ? 'ic-auge' : 'ic-auge-zu') + '" aria-hidden="true"></span>', aus ? 'Einblenden' : 'Ausblenden', () => aendereAlle(z.ids, { aus: !aus })),
      knopf('<span class="ic ic-eimer" aria-hidden="true"></span>', 'Beitrag löschen', () => {
        if (z.ids.length > 1 && !confirm('Alle ' + z.ids.length + ' Beiträge zu «' + z.ziel + '» löschen?')) return;
        z.ids.forEach(id => live.schreibe('beitraege/' + id, null));
      })
    );
  });
  zeichneWahl(zeilen);
  $('wahl-hint').hidden = einst().modus === 'karten' || !liste.length;
  $('beitraege-zahl').textContent = liste.length ? '· ' + liste.length : '';
  $('beitraege-leer').hidden = liste.length > 0;
  $('alle-weg').hidden = liste.length === 0;
  const personen = teilnehmende(sichtbar);
  $('summe').textContent = mzahl(sichtbar.length, 'Beitrag', 'Beiträge') + ' von ' + mzahl(personen, 'Person', 'Personen');
}
/* Der gemeinsame Begriff ist der kürzeste unter den gewählten */
function gewaehlterBegriff(zeilen) {
  const namen = zeilen.filter(z => wahl.has(z.k)).flatMap(z => z.ziel ? [z.ziel] : [z.beitraege[0].text.trim()]);
  return namen.sort((a, b) => a.length - b.length)[0] || '';
}
function zeichneWahl(zeilen) {
  $('wahl-leiste').hidden = !wahl.size;
  $('wahl-los').disabled = wahl.size < 2;
  $('wahl-los').textContent = wahl.size < 2 ? 'Noch ein Wort antippen' : 'Zusammenlegen als «' + gewaehlterBegriff(zeilen) + '»';
}
$('wahl-los').addEventListener('click', () => {
  const zeilen = beitragZeilen(beitragListe(stand, true).reverse());
  const zu = gewaehlterBegriff(zeilen);
  if (wahl.size < 2 || !zu) return;
  const ids = zeilen.filter(z => wahl.has(z.k)).flatMap(z => z.ids);
  wahl.clear();
  aendereAlle(ids, { zu });
  zeichneBeitraege();
});
$('wahl-ab').addEventListener('click', () => { wahl.clear(); zeichneBeitraege(); });
/* Viele Beiträge in kurzer Zeit: nur einmal pro Moment neu zeichnen */
let beitraegeTimer = null;
function planeBeitraege() {
  if (beitraegeTimer) return;
  beitraegeTimer = setTimeout(() => { beitraegeTimer = null; zeichneBeitraege(); }, 100);
}
const mzahl = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);

/* ── Erstellen und Teilen ─────────────────────────────────── */
async function erstelle() {
  const frage = bereinigeText($('frage').value).slice(0, MAX_FRAGE).trim();
  if (!frage) { $('frage').focus(); return toast('Bitte zuerst eine Frage eingeben.'); }
  if ($('erstellen-btn').disabled) return;   // Doppelklick: nur eine Wortwolke anlegen
  $('erstellen-btn').disabled = true;
  let ich;
  try { ich = await meineKennung(); } catch (e) { $('erstellen-btn').disabled = false; return toast(e.message); }
  const id = neueId(12);
  const frist = FRISTEN.find(f => f.id === STANDARD_FRIST);
  const jetzt = Date.now();
  const m = {
    frage, owner: ich, t: jetzt, gesperrt: false, modus: entwurf.modus === 'karten' ? 'karten' : 'wolke', anzahl: ANZAHLEN.includes(entwurf.anzahl) ? entwurf.anzahl : 3,
    ergebnisse: entwurf.ergebnisse === 'verborgen' ? 'verborgen' : 'live', darstellung: 'rosa', frist: frist.id, ablauf: jetzt + frist.ms
  };
  const k = neueId(24);
  const aenderungen = { ['wolken/' + id + '/meta']: m, ['wolke-ablauf/' + id]: m.ablauf, ['wolke-geheim/' + id]: k };
  try {
    /* Mit Kurzcode; ist der Code schon vergeben, lehnt die Datenbank ab und es gibt einen neuen */
    for (let versuch = 0; ; versuch++) {
      delete aenderungen['kurzcodes/' + m.code];
      m.code = neuerKurzcode();
      aenderungen['kurzcodes/' + m.code] = { typ: 'wolke', id };
      try { await schreibeWurzel(aenderungen); break; }
      catch (e) { if (versuch >= 4) throw e; }
    }
    merkeWolke(id, frage, k);
    merkeWolkeCode(id, m.code);
    localStorage.removeItem(ENTWURF);
    location.hash = 'w=' + id;
  } catch (e) {
    toast('Wortwolke konnte nicht erstellt werden (' + e.message + ').');
    $('erstellen-btn').disabled = false;
  }
  /* Bei Erfolg bleibt der Knopf gesperrt, bis wieder ein Entwurf geladen wird */
}

const wolkeLink = id => new URL('wolke.html?w=' + id, location.href).href;

function zeigeTeilen() {
  $('vor-erstellen').hidden = !!wolkeId;
  $('nach-erstellen').hidden = !wolkeId;
  $('steuerung').hidden = !wolkeId;
  $('gespeichert').textContent = '';
  $('keine-leitung').hidden = true;
  if (!wolkeId) return;
  const link = wolkeLink(wolkeId);
  $('link-feld').textContent = link;
  $('oeffnen-btn').href = link;
  $('qr-bild').innerHTML = '';
  $('qr-bild').appendChild(qrBildFuer(link, 'zur Wortwolke'));
  zeigeCode();
}

/* Kurzcode für den Beitritt ohne QR-Code (z. B. am Laptop) */
function zeigeCode() {
  const code = wolkeId && stand.meta && stand.meta.code;
  if (zeigeKurzcode(code)) merkeWolkeCode(wolkeId, code);
}

function zeigeGross() {
  zeigeOverlay({
    titel: $('frage').value.trim() || 'Wortwolke', link: wolkeLink(wolkeId),
    code: stand.meta && stand.meta.code, beschreibung: 'zur Wortwolke'
  });
}

function oeffneBeamer() {
  const w = window.open(wolkeLink(wolkeId) + '&beamer=1', 'wolke-beamer-' + wolkeId, 'popup,width=1280,height=800');
  if (!w) toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  else w.focus();
}

function setzeFrist(f) {
  if (!wolkeId) return;
  return speichereFrist(f, 'wolken/' + wolkeId, 'wolke-ablauf/' + wolkeId);
}

function kopiereLeitungsLink() {
  return kopiereSteuerung({
    schluessel: schluesselVon(wolkeId), geheim: 'wolke-geheim/' + wolkeId,
    merke: k => merkeWolke(wolkeId, stand.meta && stand.meta.frage, k), anker: 'w=' + wolkeId, sache: 'diese Wortwolke'
  });
}

/* ── Export ────────────────────────────────────────────────── */
function ergebnis() {
  const liste = beitragListe(stand, false);
  const kart = stand.meta.modus === 'karten';
  const zeilen = kart ? liste.map(([, o]) => ({ text: o.text, n: 1 })) : woerter(liste).map(w => ({ text: w.text, n: w.n }));
  return { zeilen, summe: liste.length, personen: teilnehmende(liste), kart };
}

const dateiname = endung => ((stand.meta && stand.meta.frage) || 'Wortwolke').slice(0, 60).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '.' + endung;

function exportiereCsv() {
  if (!stand.meta) return;
  const { zeilen, kart } = ergebnis();
  if (!zeilen.length) return toast('Es gibt noch keine Beiträge.');
  /* Beiträge sind fremde Eingaben: Beginnt ein Feld mit = + - @ (oder Tab/Zeilenumbruch), würde Excel es als Formel auslesen. Ein vorangestelltes ' verhindert das. */
  const feld = t => { let s = String(t); if (/^[=+\-@\t\r\n]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const kopf = kart ? [feld('Beitrag')] : [feld('Wort'), feld('Anzahl')];
  const rows = [kopf.join(';')].concat(zeilen.map(z => kart ? feld(z.text) : [feld(z.text), z.n].join(';')));
  const blob = new Blob(['﻿' + feld(stand.meta.frage) + '\r\n' + rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = dateiname('csv');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* Wolke als Bild (1600 × 900) in der gewählten Darstellung */
async function exportiereBild() {
  if (!stand.meta) return;
  const liste = beitragListe(stand, false);
  if (!liste.length) return toast('Es gibt noch keine Beiträge.');
  await document.fonts.load('700 40px "IBM Plex Sans"');
  const B = 1600, H = 900, rand = 60, oben = 150;
  const d = stand.meta.darstellung;
  const [grund, schrift, palette] = d === 'dunkel' ? ['#26282b', '#f2f2f2', FARBEN_DUNKEL] : d === 'weiss' ? ['#ffffff', '#1c1c1c', FARBEN_WEISS] : ['#e66fa5', '#1c1c1c', FARBEN_ROSA];
  const c = document.createElement('canvas');
  c.width = B; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = grund; x.fillRect(0, 0, B, H);
  x.textBaseline = 'middle';
  x.fillStyle = schrift;
  const familie = getComputedStyle(document.body).fontFamily;
  x.font = '700 52px ' + familie;
  x.fillText(stand.meta.frage || 'Wortwolke', rand, 80, B - 2 * rand);
  x.textAlign = 'center';
  (berechneWolke(woerter(liste).slice(0, MAX_WOERTER), B - 2 * rand, H - oben - rand) || []).forEach(p => {
    x.save();
    x.translate(rand + p.x, oben + p.y);
    if (p.dreh) x.rotate(-Math.PI / 2);
    x.font = '700 ' + p.fs + 'px ' + familie;
    x.fillStyle = palette[hash(p.w.schluessel) % palette.length];
    x.fillText(p.w.text, 0, 0);
    x.restore();
  });
  c.toBlob(blob => {
    if (!blob) return toast('Das Bild konnte nicht erstellt werden.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = dateiname('png');
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
}

function exportierePdf() {
  if (!stand.meta) return;
  const { zeilen, summe, personen, kart } = ergebnis();
  if (!zeilen.length) return toast('Es gibt noch keine Beiträge.');
  const esc = t => String(t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
  const max = Math.max(1, ...zeilen.map(z => z.n));
  const tr = zeilen.map(z => kart
    ? '<tr><td class="text">' + esc(z.text) + '</td></tr>'
    : '<tr><td class="text">' + esc(z.text) + '</td><td class="bar"><span style="width:' + (z.n / max * 100) + '%"></span></td><td class="z">' + z.n + '</td></tr>').join('');
  const w = window.open('', '_blank');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  const titel = esc(stand.meta.frage || 'Wortwolke');
  w.document.write('<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>' + titel + '</title><link rel="stylesheet" href="' + new URL('../schriften/schrift.css', location.href).href + '"><style>'
    + "body{font-family:'IBM Plex Sans','DejaVu Sans',Verdana,sans-serif;color:#1c1c1c;margin:0;font-size:10pt}"
    + 'h1{font-size:11pt;margin:0 0 .15cm;line-height:1.3}p{margin:0 0 .45cm;opacity:.7;font-size:9pt}'
    + 'table{width:100%;border-collapse:collapse}td{padding:.12cm .15cm;border-bottom:1px solid #ddd;vertical-align:middle}'
    + 'td.text{width:' + (kart ? '100%' : '45%') + '}td.z{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;width:1.6cm}'
    + 'td.bar span{display:block;height:.35cm;min-width:1px;background:#e66fa5;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + 'tr{break-inside:avoid}@page{size:A4;margin:1.5cm 1.8cm}@media screen{body{max-width:19cm;margin:1.5cm auto;padding:0 1cm}}'
    + '</style></head><body><h1>' + titel + '</h1><p>' + esc(new Date().toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' }))
    + ' · ' + mzahl(summe, 'Beitrag', 'Beiträge') + ' von ' + mzahl(personen, 'Person', 'Personen') + '</p>'
    + '<table>' + tr + '</table></body></html>');
  w.document.close();
  setTimeout(() => w.document.fonts.ready.then(() => { try { w.focus(); w.print(); } catch (e) {} }), 500);
}

/* ── Meine Wortwolken ─────────────────────────────────────── */
function zeichneListe() {
  const liste = meineWolken();
  $('liste').innerHTML = '';
  $('liste-leer').hidden = liste.length > 0;
  liste.forEach(u => {
    const el = document.createElement('div');
    el.className = 'eintrag' + (u.id === wolkeId ? ' aktiv' : '');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = u.frage || 'Wortwolke';
    const datum = document.createElement('span');
    datum.className = 'datum';
    datum.textContent = new Date(u.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' });
    name.appendChild(datum);
    const bearb = document.createElement('button');
    bearb.className = 'btn btn-sec btn-klein';
    bearb.textContent = 'Bearbeiten';
    bearb.onclick = () => { location.hash = 'w=' + u.id; window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const oeff = document.createElement('a');
    oeff.className = 'btn btn-sec btn-klein';
    oeff.textContent = 'Öffnen';
    oeff.href = wolkeLink(u.id);
    oeff.target = '_blank';
    const weg = document.createElement('button');
    weg.className = 'btn btn-sec btn-klein';
    weg.textContent = 'Löschen';
    weg.onclick = async () => {
      if (!confirm('Wortwolke «' + (u.frage || 'Wortwolke') + '» mit allen Beiträgen endgültig löschen?')) return;
      try {
        await loescheWolke(u.id);
        vergissWolke(u.id);
        if (u.id === wolkeId) location.hash = ''; else zeichneListe();
        toast('Wortwolke gelöscht.');
      } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
    };
    el.append(name, bearb, oeff, weg);
    $('liste').appendChild(el);
  });
}

start();
raeumeAuf().then(ids => { ids.forEach(vergissWolke); if (ids.length) zeichneListe(); }).catch(() => {});
