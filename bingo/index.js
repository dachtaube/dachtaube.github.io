'use strict';
const ENTWURF = 'bingo-entwurf';
const $ = id => document.getElementById(id);

let bingoId = null;          // null: Entwurf, noch nicht erstellt
let entwurf = null;          // {titel, vorlage, aussagen, groesse, mehrfach}
let live = null;             // Verbindung zum geladenen Bingo
let stand = { meta: null, spieler: {} };
let speicherTimer = null;

$('testmodus').hidden = !!DB_URL;
$('titel').addEventListener('input', titelGeaendert);
$('aussagen').addEventListener('input', () => {
  if (bingoId) return;
  entwurf.aussagen = $('aussagen').value;
  entwurf.vorlage = 'eigene';
  speichereEntwurf();
  zeichneEinstellungen();
});
$('g9').addEventListener('click', () => entwurfSetze({ groesse: 9 }));
$('g16').addEventListener('click', () => entwurfSetze({ groesse: 16 }));
$('mehrfach-ja').addEventListener('click', () => setze({ mehrfach: true }));
$('mehrfach-nein').addEventListener('click', () => setze({ mehrfach: false }));
$('erstellen-btn').addEventListener('click', erstelle);
$('kopieren-btn').addEventListener('click', kopiere);
$('gross-btn').addEventListener('click', zeigeGross);
$('bingo-neu').addEventListener('click', () => { if (!bingoId) { $('titel').focus(); return toast('Du bist schon bei einem neuen Bingo.'); } location.hash = ''; });
$('auswahl').addEventListener('change', () => { location.hash = $('auswahl').value ? 'b=' + $('auswahl').value : ''; });
$('bingo-umbenennen').addEventListener('click', () => {
  if (!bingoId) { $('titel').focus(); return; }
  const titel = (prompt('Neuer Titel des Bingos:', $('titel').value) || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
  if (!titel) return;
  $('titel').value = titel;
  titelGeaendert();
});
$('bingo-export').addEventListener('click', () => {
  const m = einst();
  const liste = bingoId ? aussagenListe(stand.meta).map(([, x]) => x) : aussagenAusText(entwurf.aussagen, MAX_AUSSAGE, MAX_AUSSAGEN);
  const obj = { format: 'bingo-v1', titel: $('titel').value.trim(), vorlage: m.vorlage || 'eigene', groesse: m.groesse === 16 ? 16 : 9, mehrfach: m.mehrfach === true, aussagen: liste };
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'bingo-' + (obj.titel.toLowerCase().replace(/[^a-z0-9äöü]+/gi, '-').replace(/^-|-$/g, '') || 'export') + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('bingo-import').addEventListener('click', () => $('import-datei').click());
$('import-datei').addEventListener('change', ev => {
  const datei = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (!datei) return;
  const dateiName = datei.name.replace(/\.(json|txt|csv)$/i, '');
  const leser = new FileReader();
  leser.onload = () => {
    const text = String(leser.result || '').replace(/^\uFEFF/, '');
    let neu = null;
    try {
      const x = JSON.parse(text);
      if (x && Array.isArray(x.aussagen)) neu = { titel: String(x.titel || dateiName), vorlage: 'eigene', groesse: x.groesse === 16 ? 16 : 9, mehrfach: x.mehrfach === true, aussagen: x.aussagen.map(String).join('\n') };
    } catch (e) {
      /* Textdatei: eine Aussage pro Zeile; bei CSV die erste Spalte */
      const csv = /\.csv$/i.test(datei.name);
      const zeilen = text.split(/\r?\n/).map(z => csv ? z.split(/[;\t]/)[0].replace(/^"|"$/g, '') : z).join('\n');
      if (aussagenAusText(zeilen, MAX_AUSSAGE, MAX_AUSSAGEN).length) neu = { titel: dateiName, vorlage: 'eigene', groesse: 9, mehrfach: false, aussagen: zeilen };
    }
    const n = neu ? aussagenAusText(neu.aussagen, MAX_AUSSAGE, MAX_AUSSAGEN).length : 0;
    if (!n) return toast('In dieser Datei wurden keine Aussagen gefunden.');
    neu.aussagen = aussagenAusText(neu.aussagen, MAX_AUSSAGE, MAX_AUSSAGEN).join('\n');
    if (!bingoId && ($('aussagen').value.trim() !== '') && !confirm('Den aktuellen Entwurf durch die Datei ersetzen?')) return;
    try { localStorage.setItem(ENTWURF, JSON.stringify(neu)); } catch (e) {}
    if (bingoId) location.hash = ''; else ladeEntwurf();
    toast('Importiert als neuer Entwurf: ' + n + ' Aussagen.');
  };
  leser.readAsText(datei);
});
$('bingo-loeschen').addEventListener('click', () => {
  if (!bingoId) {
    if (confirm('Den Entwurf verwerfen?')) { localStorage.removeItem(ENTWURF); ladeEntwurf(); zeichneListe(); }
    return;
  }
  const u = meineBingos().find(x => x.id === bingoId) || { id: bingoId, titel: $('titel').value };
  loescheMit(u);
});
$('beamer-btn').addEventListener('click', oeffneBeamer);
$('offen-btn').addEventListener('click', () => setze({ gesperrt: false }));
$('zu-btn').addEventListener('click', () => setze({ gesperrt: true }));
$('qr-beamer-btn').addEventListener('click', () => setze({ qr: !(stand.meta && stand.meta.qr !== false) }));
$('hell-btn').addEventListener('click', () => setze({ darstellung: 'hell' }));
$('dunkel-btn').addEventListener('click', () => setze({ darstellung: 'dunkel' }));
$('leitung-btn').addEventListener('click', kopiereLeitungsLink);
$('neue-runde').addEventListener('click', () => {
  const n = spielerListe(stand).length;
  if (!n) return toast('Es hat noch niemand eine Karte.');
  if (!confirm('Alle ' + n + ' Karten mit den Bestätigungen entfernen und neu beginnen?')) return;
  live.schreibe('spieler', null);
  if (stand.meta.finale) setze({ finale: null });
});
$('schluss-ja').addEventListener('click', () => setze({ schlussrunde: true }));
$('schluss-nein').addEventListener('click', () => setze({ schlussrunde: null, finale: null }));
let schlussFolge = [];          // noch nicht gezeigte Treffer
function zeigeTreffer(nr) {
  if (!schlussFolge.length) {
    const alle = schlussTreffer(stand);
    const jetzt = stand.meta.finale;
    schlussFolge = jetzt ? alle.filter(t => t.a !== jetzt.a) : alle;
    nr = 1;
    if (!schlussFolge.length) return toast('Noch keine Treffer.');
  }
  const von = nr + schlussFolge.length - 1;
  setze({ finale: Object.assign(schlussFolge.shift(), { nr, von, auf: false }) });
}
$('schluss-start').addEventListener('click', () => { schlussFolge = []; zeigeTreffer(1); });
$('schluss-weiter').addEventListener('click', () => stand.meta.finale && zeigeTreffer(stand.meta.finale.nr + 1));
$('schluss-auf').addEventListener('click', () => stand.meta.finale && setze({ finale: Object.assign({}, stand.meta.finale, { auf: true }) }));
$('schluss-ende').addEventListener('click', () => { schlussFolge = []; setze({ finale: null }); });
BINGO_VORLAGEN.forEach(v => {
  const b = document.createElement('button');
  b.className = 'vorlage';
  b.dataset.vorlage = v.id;
  b.innerHTML = '<b></b><small></small>';
  b.querySelector('b').textContent = v.name;
  b.querySelector('small').textContent = v.text;
  b.addEventListener('click', () => {
    if (bingoId) return;
    if (entwurf.aussagen.trim() && entwurf.vorlage === 'eigene' && v.aussagen.length && !confirm('Die eigenen Aussagen durch die Vorlage «' + v.name + '» ersetzen?')) return;
    entwurf.vorlage = v.id;
    entwurf.aussagen = v.aussagen.join('\n');
    speichereEntwurf();
    $('aussagen').value = entwurf.aussagen;
    if (!v.aussagen.length) $('aussagen').focus();
    zeichneEinstellungen();
  });
  $('vorlagen').appendChild(b);
});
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

async function start() {
  const m = location.hash.match(/b=([a-z0-9]{12})/);
  const k = location.hash.match(/k=([a-z0-9]{16,40})/);
  if (m && k) {
    /* Steuerungs-Link: Rechte für diesen Browser holen, Schlüssel aus der Adresse entfernen */
    history.replaceState(null, '', '#b=' + m[1]);
    try {
      if (await werdeLeitung(m[1], k[1])) {
        merkeBingo(m[1], (meineBingos().find(u => u.id === m[1]) || {}).titel || '', k[1]);
        toast('Du leitest jetzt dieses Bingo.');
      } else toast('Dieser Steuerungs-Link ist ungültig oder das Bingo gibt es nicht mehr.');
    } catch (e) { toast('Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  if (m) ladeBingo(m[1]); else ladeEntwurf();
  zeichneListe();
}

/* ── Entwurf (vor dem Erstellen, nur in diesem Browser) ───── */
function ladeEntwurf() {
  trenneLive();
  $('erstellen-btn').disabled = false;
  bingoId = null;
  try { entwurf = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) {}
  if (!entwurf || typeof entwurf !== 'object') {
    const v = BINGO_VORLAGEN[0];
    entwurf = { titel: '', vorlage: v.id, aussagen: v.aussagen.join('\n'), groesse: 9, mehrfach: false };
  }
  $('titel').value = entwurf.titel || '';
  $('aussagen').value = entwurf.aussagen || '';
  zeigeTeilen();
  zeichneEinstellungen();
}
const speichereEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };
function entwurfSetze(w) { if (!bingoId) { Object.assign(entwurf, w); speichereEntwurf(); zeichneEinstellungen(); } }

function trenneLive() {
  if (live) live.trenne();
  live = null;
  stand = { meta: null, spieler: {} };
}

/* ── Bingo laden und live verfolgen (Kontrollzentrum) ───── */
function ladeBingo(id) {
  trenneLive();
  bingoId = id;
  let erstes = true;
  zeigeTeilen();
  live = verbinde(id, {
    beiAenderung: baum => {
      if (bingoId !== id) return;
      stand = { meta: baum.meta || null, spieler: baum.spieler || {} };
      if (!stand.meta) {
        if (erstes) { toast('Dieses Bingo gibt es nicht mehr.'); vergissBingo(id); location.hash = ''; }
        return;
      }
      if (erstes) {
        erstes = false;
        meineKennung().then(ich => binLeitung(id, stand.meta, ich)).then(ok => {
          if (bingoId !== id) return;
          $('keine-leitung').hidden = ok;
          if (ok) { verlaengere(); if (!meineBingos().some(u => u.id === id && u.titel)) { merkeBingo(id, stand.meta.titel); zeichneListe(); } }
          if (ok && stand.meta && !stand.meta.code) vergebeKurzcode('bingo', id, 'bingos/' + id, schreibeWurzel).catch(() => {});
        }).catch(() => {});
      }
      if (document.activeElement !== $('titel')) $('titel').value = stand.meta.titel || '';
      $('aussagen').value = aussagenListe(stand.meta).map(([, t]) => t).join('\n');
      zeigeCode();
      zeichneEinstellungen();
      zeichneLive();
    },
    beiStatus: (text, ok) => { if (!ok) { $('gespeichert').innerHTML = '<span class="ic ic-warnung" aria-hidden="true"></span> '; $('gespeichert').append(text); } }
  });
}

/* Aktuelle Einstellungen, egal ob Entwurf oder live */
const einst = () => bingoId ? (stand.meta || {}) : entwurf;

async function setze(werte) {
  if (!bingoId) { Object.assign(entwurf, werte); speichereEntwurf(); zeichneEinstellungen(); return; }
  if (!live || !stand.meta) return;
  const ok = await live.ergaenze('meta', werte);
  $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
}

function titelGeaendert() {
  if (!bingoId) { entwurf.titel = $('titel').value; speichereEntwurf(); return; }
  $('gespeichert').textContent = '…';
  clearTimeout(speicherTimer);
  const id = bingoId;
  speicherTimer = setTimeout(async () => {
    if (!live || bingoId !== id) return;
    const titel = $('titel').value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
    await setze({ titel: titel || 'Eisbrecher-Bingo' });
    merkeBingo(id, titel);
    zeichneListe();
  }, 600);
}

function zeichneEinstellungen() {
  const m = einst();
  const g = m.groesse === 16 ? 16 : 9;
  const liste = bingoId ? aussagenListe(stand.meta).map(([, t]) => t) : aussagenAusText(entwurf.aussagen, MAX_AUSSAGE, MAX_AUSSAGEN);
  $('g9').setAttribute('aria-pressed', g === 9);
  $('g16').setAttribute('aria-pressed', g === 16);
  $('g9').disabled = $('g16').disabled = !!bingoId;
  $('mehrfach-ja').setAttribute('aria-pressed', m.mehrfach === true);
  $('mehrfach-nein').setAttribute('aria-pressed', m.mehrfach !== true);
  $('aussagen').readOnly = !!bingoId;
  $('anzahl').textContent = liste.length;
  document.querySelectorAll('.vorlage').forEach(b => {
    b.setAttribute('aria-pressed', !bingoId && m.vorlage === b.dataset.vorlage);
    b.disabled = !!bingoId;
  });
  const min = g;
  $('aussagen-hint').textContent = bingoId
    ? 'Die Aussagen sind festgelegt, weil die Karten darauf aufbauen. Für andere Aussagen ein neues Bingo erstellen.'
    : liste.length < min
      ? 'Für ' + g + ' Felder braucht es mindestens ' + min + ' Aussagen, besser etwa doppelt so viele (höchstens ' + MAX_AUSSAGEN + ').'
      : liste.length < 2 * g
        ? 'Das reicht. Mit etwa ' + 2 * g + ' Aussagen unterscheiden sich die Karten deutlicher.'
        : 'Jede Karte zeigt ' + g + ' davon, zufällig gewählt.';
  if (!bingoId) return;
  $('offen-btn').setAttribute('aria-pressed', !m.gesperrt);
  $('zu-btn').setAttribute('aria-pressed', !!m.gesperrt);
  const qrAn = m.qr !== false;
  $('qr-beamer-btn').setAttribute('aria-pressed', qrAn);
  $('qr-beamer-text').textContent = qrAn ? 'QR-Code auf Beamer ausblenden' : 'QR-Code auf Beamer einblenden';
  $('qr-beamer-btn').querySelector('.ic').className = 'ic ' + (qrAn ? 'ic-auge-zu' : 'ic-auge');
  $('hell-btn').setAttribute('aria-pressed', m.darstellung !== 'dunkel');
  $('dunkel-btn').setAttribute('aria-pressed', m.darstellung === 'dunkel');
  $('schluss-ja').setAttribute('aria-pressed', m.schlussrunde === true);
  $('schluss-nein').setAttribute('aria-pressed', m.schlussrunde !== true);
  $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === (m.frist || 'nie')));
  const f = FRISTEN.find(x => x.id === m.frist);
  $('frist-info').textContent = m.ablauf && f
    ? 'Wird nach ' + f.name.replace('Monate', 'Monaten') + ' ohne Öffnen gelöscht (zurzeit am '
      + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ').'
    : 'Bleibt, bis du es löschst.';
}

/* ── Live-Zahlen ──────────────────────────────────────────── */
const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);
function zeichneLive() {
  const w = auswerten(stand);
  $('z-personen').textContent = w.personen;
  const prozent = Math.round(w.anteil * 100);
  $('z-prozent').textContent = prozent + ' %';
  $('z-reihen').textContent = w.mitReihe;
  $('z-voll').textContent = w.voll;
  $('z-balken').style.width = prozent + '%';
  const u = w.ueberraschung;
  $('ueber').hidden = !u;
  if (u) {
    $('ueber-text').textContent = u.text;
    $('ueber-zahl').textContent = 'Nur ' + mz(u.zahl, 'Mal', 'Mal') + ' bestätigt, obwohl diese Aussage auf ' + mz(u.karten, 'Karte', 'Karten') + ' stand.';
  }
  const zeilen = w.zeilen.slice().sort((a, b) => b.zahl - a.zahl || a.i - b.i);
  const max = Math.max(1, ...zeilen.map(z => z.zahl));
  const box = $('haeufig');
  box.innerHTML = '';
  zeilen.forEach(z => {
    const r = document.createElement('div');
    r.className = 'zeile-h';
    const t = document.createElement('div');
    t.className = 'text';
    t.textContent = z.text;
    const bahn = document.createElement('div');
    bahn.className = 'bahn';
    const i = document.createElement('i');
    i.style.width = (z.zahl ? Math.max(3, Math.round(z.zahl / max * 100)) : 0) + '%';
    bahn.appendChild(i);
    const n = document.createElement('div');
    n.className = 'n';
    n.textContent = z.zahl + (z.karten ? ' / ' + z.karten : '');
    n.title = 'bestätigt / auf Karten';
    r.append(t, bahn, n);
    box.appendChild(r);
  });
  $('neue-runde').disabled = !w.personen;
  const meta = stand.meta || {}, fi = meta.schlussrunde === true ? meta.finale : null;
  $('schluss-teil').hidden = meta.schlussrunde !== true;
  $('schluss-start').hidden = !!fi;
  $('schluss-start').disabled = !w.summe;
  $('schluss-auf').hidden = !fi;
  $('schluss-auf').disabled = !!(fi && fi.auf);
  $('schluss-weiter').hidden = !fi;
  $('schluss-weiter').disabled = !!(fi && fi.nr >= fi.von);
  $('schluss-ende').hidden = !fi;
  $('schluss-stand').hidden = !fi;
  if (fi) {
    const text = (aussagenListe(meta).find(([i]) => i === fi.a) || [0, ''])[1];
    $('schluss-stand').textContent = fi.nr + ' von ' + fi.von + ' · ' + aussageSatz(text) + (fi.auf ? ' · ' + fi.wer : '');
  }
}

/* ── Erstellen und Teilen ─────────────────────────────────── */
async function erstelle() {
  const titel = $('titel').value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
  if (!titel) { $('titel').focus(); return toast('Bitte zuerst einen Titel eingeben, z. B. den Kursnamen.'); }
  const g = entwurf.groesse === 16 ? 16 : 9;
  const liste = aussagenAusText(entwurf.aussagen, MAX_AUSSAGE, MAX_AUSSAGEN);
  if (liste.length < g) { $('aussagen').focus(); return toast('Für ' + g + ' Felder braucht es mindestens ' + g + ' Aussagen (jetzt ' + liste.length + ').'); }
  if ($('erstellen-btn').disabled) return;   // Doppelklick: nur ein Bingo anlegen
  $('erstellen-btn').disabled = true;
  let ich;
  try { ich = await meineKennung(); } catch (e) { $('erstellen-btn').disabled = false; return toast(e.message); }
  const id = neueId(12);
  const frist = FRISTEN.find(f => f.id === STANDARD_FRIST);
  const jetzt = Date.now();
  const m = {
    titel, owner: ich, t: jetzt, gesperrt: false, groesse: g, mehrfach: entwurf.mehrfach === true,
    vorlage: String(entwurf.vorlage || 'eigene').slice(0, 20), aussagen: Object.assign({}, liste),
    darstellung: 'hell', frist: frist.id, ablauf: jetzt + frist.ms
  };
  const k = neueId(24);
  const aenderungen = { ['bingos/' + id + '/meta']: m, ['bingo-ablauf/' + id]: m.ablauf, ['bingo-geheim/' + id]: k };
  try {
    /* Mit Kurzcode; ist der Code schon vergeben, lehnt die Datenbank ab und es gibt einen neuen */
    for (let versuch = 0; ; versuch++) {
      delete aenderungen['kurzcodes/' + m.code];
      m.code = neuerKurzcode();
      aenderungen['kurzcodes/' + m.code] = { typ: 'bingo', id };
      try { await schreibeWurzel(aenderungen); break; }
      catch (e) { if (versuch >= 4) throw e; }
    }
    merkeBingo(id, titel, k);
    merkeBingoCode(id, m.code);
    localStorage.removeItem(ENTWURF);
    location.hash = 'b=' + id;
  } catch (e) {
    toast('Bingo konnte nicht erstellt werden (' + e.message + ').');
    $('erstellen-btn').disabled = false;
  }
  /* Bei Erfolg bleibt der Knopf gesperrt, bis wieder ein Entwurf geladen wird */
}

const bingoLink = id => new URL('bingo.html?b=' + id, location.href).href;

function zeigeTeilen() {
  $('vor-erstellen').hidden = !!bingoId;
  $('nach-erstellen').hidden = !bingoId;
  $('steuerung').hidden = !bingoId;
  $('live-box').hidden = !bingoId;
  $('gespeichert').textContent = '';
  $('keine-leitung').hidden = true;
  if (!bingoId) return;
  const link = bingoLink(bingoId);
  $('link-feld').textContent = link;
  $('oeffnen-btn').href = link;
  $('qr-bild').innerHTML = '';
  $('qr-bild').appendChild(qrBild(link));
  zeigeCode();
}

/* Kurzcode für den Beitritt ohne QR-Code (z. B. am Laptop) */
function zeigeCode() {
  const code = bingoId && stand.meta && stand.meta.code;
  $('code-feld').hidden = !code;
  if (!code) return;
  $('code-wert').textContent = code;
  $('code-adresse').textContent = kurzcodeAdresse();
  merkeBingoCode(bingoId, code);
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

function qrBild(link) { return qrBildFuer(link, 'zum Bingo'); }

function zeigeGross() {
  $('overlay-titel').textContent = $('titel').value.trim() || 'Eisbrecher-Bingo';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(bingoLink(bingoId)));
  zeigeOverlayCode((stand.meta && stand.meta.code) || null);
  $('overlay').classList.add('offen');
}

async function kopiere() {
  try { await navigator.clipboard.writeText(bingoLink(bingoId)); toast('Link kopiert.'); }
  catch (e) { toast('Kopieren nicht möglich – Link bitte markieren und kopieren.'); }
}

function oeffneBeamer() {
  const w = window.open(bingoLink(bingoId) + '&beamer=1', 'bingo-beamer-' + bingoId, 'popup,width=1280,height=800');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  w.focus();
  toast('Beamer-Fenster geöffnet. Zieh es auf den Beamer.');
}

/* Frist ab jetzt neu setzen */
async function setzeFrist(f, still) {
  if (!bingoId) return;
  const ablauf = f.ms ? Date.now() + f.ms : null;
  try {
    await schreibeWurzel({ ['bingos/' + bingoId + '/meta/frist']: f.id, ['bingos/' + bingoId + '/meta/ablauf']: ablauf, ['bingo-ablauf/' + bingoId]: ablauf });
  } catch (e) { if (!still) toast('Nicht gespeichert (' + e.message + ').'); }
}

/* Beim Öffnen im Kontrollzentrum beginnt die Frist neu (höchstens einmal am Tag) */
function verlaengere() {
  const m = stand.meta;
  const f = FRISTEN.find(x => x.id === m.frist);
  if (f && f.ms && m.ablauf && Date.now() + f.ms - m.ablauf > 864e5) setzeFrist(f, true);
}

async function kopiereLeitungsLink() {
  let k = schluesselVon(bingoId);
  if (!k) {
    k = neueId(24);
    try { await schreibeWurzel({ ['bingo-geheim/' + bingoId]: k }); }
    catch (e) { return toast('Für dieses Bingo lässt sich hier kein Steuerungs-Link erstellen.'); }
    merkeBingo(bingoId, stand.meta && stand.meta.titel, k);
  }
  const link = new URL('./#b=' + bingoId + '&k=' + k, location.href).href;
  try { await navigator.clipboard.writeText(link); toast('Steuerungs-Link kopiert. Gut aufbewahren!'); }
  catch (e) { prompt('Steuerungs-Link (gut aufbewahren):', link); }
}

/* ── Auswahl «Meine Bingos» ───────────────────────────────── */
async function loescheMit(u) {
  if (!confirm('Bingo «' + (u.titel || 'Eisbrecher-Bingo') + '» mit allen Karten endgültig löschen? Link und QR-Code funktionieren danach nicht mehr.')) return;
  try {
    await loescheBingo(u.id);
    vergissBingo(u.id);
    if (u.id === bingoId) location.hash = ''; else zeichneListe();
    toast('Bingo gelöscht.');
  } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
}

function zeichneListe() {
  const sel = $('auswahl');
  sel.textContent = '';
  sel.add(new Option('＋ Neues Bingo', ''));
  meineBingos().forEach(u => sel.add(new Option((u.titel || 'Eisbrecher-Bingo') + ' · ' + new Date(u.t).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' }), u.id)));
  sel.value = bingoId || '';
  $('bingo-umbenennen').disabled = !bingoId;
}

start();
raeumeAuf().then(ids => { ids.forEach(vergissBingo); if (ids.length) zeichneListe(); }).catch(() => {});

/* ── Auf Papier ───────────────────────────────────────────── */
$('druck-btn').addEventListener('click', () => {
  const g = einst().groesse === 16 ? 16 : 9;
  const aussagen = bingoId ? aussagenListe(stand.meta).map(([, t]) => t) : aussagenAusText(entwurf.aussagen, MAX_AUSSAGE, MAX_AUSSAGEN);
  if (aussagen.length < g) return toast('Für ' + g + ' Felder braucht es mindestens ' + g + ' Aussagen.');
  druckVorlage('bingo', { groesse: g, aussagen });
});

/* ── Vorlage weitergeben ──────────────────────────────────── */
vorlageKnopf({
  tool: 'bingo', karte: $('aussagen').closest('.glass'), nicht: 'Karten der Teilnehmenden, Steuerung',
  holen: () => {
    const m = einst();
    const aussagen = bingoId ? aussagenListe(stand.meta).map(([, t]) => t) : aussagenAusText(entwurf.aussagen, MAX_AUSSAGE, MAX_AUSSAGEN);
    return aussagen.length ? { titel: $('titel').value.trim(), groesse: m.groesse, mehrfach: m.mehrfach === true, aussagen } : null;
  },
  dabei: d => 'Titel, ' + mz(d.aussagen.length, 'Aussage', 'Aussagen') + ', Einstellungen'
});
vorlageEmpfang('bingo', d => {
  const aussagen = aussagenAusText((Array.isArray(d.aussagen) ? d.aussagen : []).map(String).join('\n'), MAX_AUSSAGE, MAX_AUSSAGEN);
  if (!aussagen.length) return null;
  const inhalt = { titel: String(d.titel || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL), vorlage: 'eigene', groesse: d.groesse === 16 ? 16 : 9, mehrfach: d.mehrfach === true, aussagen: aussagen.join('\n') };
  return { inhalt, titel: inhalt.titel || 'Bingo', info: mz(aussagen.length, 'Aussage', 'Aussagen') };
}, inhalt => {
  if (localStorage.getItem(ENTWURF) && !confirm('Den aktuellen Entwurf durch die Vorlage ersetzen?')) return false;
  localStorage.setItem(ENTWURF, JSON.stringify(inhalt));
  if (bingoId) location.hash = ''; else ladeEntwurf();
});
