'use strict';
const ENTWURF = 'umfrage-entwurf';
const PUNKTE = [1, 2, 3, 5];
const MAX_FRAGEN = 20;
const $ = id => document.getElementById(id);

let umfrageId = null;        // null: Entwurf, noch nicht erstellt
let entwurf = null;          // {frage, antworten: [text], punkte, vorschlaege, ergebnisse}
let live = null;             // Verbindung zur geladenen Umfrage
let stand = { meta: null, antworten: {} };
let speicherTimer = null;

$('testmodus').hidden = !!DB_URL;
$('frage').addEventListener('input', frageGeaendert);
/* ── Art der Frage ── */
const loesungSchluessel = (id, fid) => 'umfrage-loesung-' + id + (fid === 'a' ? '' : ':' + fid);
const leseLoesung = () => {
  if (!umfrageId) return entwurf.loesung || '';
  try { return localStorage.getItem(loesungSchluessel(umfrageId, fidVon(stand.meta))) || ''; } catch (e) { return ''; }
};
['auswahl', 'skala', 'schaetz'].forEach(a => $('art-' + a).addEventListener('click', () => {
  if (umfrageId || artVon(entwurf) === a) return;
  if (a === 'auswahl') delete entwurf.art; else entwurf.art = a;
  /* Schätzungen sollen sich nicht gegenseitig beeinflussen */
  entwurf.ergebnisse = a === 'schaetz' ? 'verborgen' : 'live';
  speichereEntwurf(); zeichneEinstellungen(); zeichneAntworten();
}));
for (let n = STUFEN_MIN; n <= STUFEN_MAX; n++) {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.stufen = n;
  b.textContent = n;
  b.addEventListener('click', () => { if (umfrageId) return; entwurf.stufen = n; speichereEntwurf(); zeichneEinstellungen(); });
  $('stufen-wahl').appendChild(b);
}
for (const [feld, name] of [['skala-links', 'links'], ['skala-rechts', 'rechts']]) {
  let t = null;
  $(feld).addEventListener('input', () => {
    if (!umfrageId) { entwurf[name] = $(feld).value; return speichereEntwurf(); }
    clearTimeout(t);
    const id = umfrageId, fid = fidVon(stand.meta);
    t = setTimeout(() => { if (umfrageId === id && fidVon(stand.meta) === fid) setze({ [name]: $(feld).value.trim().slice(0, MAX_ENDE_SKALA) }); }, 500);
  });
}
$('loesung').addEventListener('input', () => {
  if (!umfrageId) { entwurf.loesung = $('loesung').value; return speichereEntwurf(); }
  try { localStorage.setItem(loesungSchluessel(umfrageId, fidVon(stand.meta)), $('loesung').value); } catch (e) {}
  if (umfrageId && typeof (stand.meta || {}).loesung === 'number') {
    const n = zahlAus($('loesung').value);
    if (n !== null) setze({ loesung: n });
  }
});
$('aufloesen-btn').addEventListener('click', () => {
  if (typeof stand.meta.loesung === 'number') return setze({ loesung: null });
  const n = zahlAus($('loesung').value);
  if (n === null) { $('loesung').focus(); return toast('Bitte zuerst die richtige Zahl eingeben.'); }
  setze({ loesung: n, gesperrt: true });
});
$('neu-btn').addEventListener('click', neueAntwort);
$('neu-text').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); neueAntwort(); } });
$('vorschlag-ja').addEventListener('click', () => setze({ vorschlaege: true }));
$('vorschlag-nein').addEventListener('click', () => setze({ vorschlaege: false }));
$('ergebnis-live').addEventListener('click', () => setze({ ergebnisse: 'live' }));
$('ergebnis-verborgen').addEventListener('click', () => setze({ ergebnisse: 'verborgen' }));
PUNKTE.forEach(n => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.n = n;
  b.textContent = n + (n === 1 ? ' Stimme' : ' Stimmen');
  b.addEventListener('click', () => setze({ punkte: n }));
  $('punkte').appendChild(b);
});
$('erstellen-btn').addEventListener('click', erstelle);
$('kopieren-btn').addEventListener('click', kopiere);
$('gross-btn').addEventListener('click', zeigeGross);
$('neue-btn').addEventListener('click', () => { location.hash = ''; });
$('beamer-btn').addEventListener('click', oeffneBeamer);
$('qr-beamer-btn').addEventListener('click', () => setze({ qr: !(stand.meta && stand.meta.qr !== false) }));
$('offen-btn').addEventListener('click', () => setze(typeof (stand.meta || {}).loesung === 'number' ? { gesperrt: false, loesung: null } : { gesperrt: false }));
$('beendet-btn').addEventListener('click', () => setze({ gesperrt: true }));
$('hell-btn').addEventListener('click', () => setze({ darstellung: 'hell' }));
$('dunkel-btn').addEventListener('click', () => setze({ darstellung: 'dunkel' }));
$('stimmen-weg').addEventListener('click', () => {
  if (artVon(stand.meta) === 'schaetz') {
    const alle = antwortListe(stand, true);
    if (!alle.length) return toast('Es sind keine Schätzungen abgegeben.');
    if (confirm('Alle Schätzungen löschen?')) alle.forEach(([id]) => live.schreibe('antworten/' + id, null));
    return;
  }
  const mit = antwortListe(stand, true).filter(([, o]) => o.stimmen);
  if (!mit.length) return toast('Es sind keine Stimmen abgegeben.');
  if (!confirm('Alle Stimmen bei allen Antworten zurücksetzen?')) return;
  mit.forEach(([id]) => live.schreibe('antworten/' + id + '/stimmen', null));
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
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
window.addEventListener('hashchange', start);

async function start() {
  const m = location.hash.match(/u=([a-z0-9]{12})/);
  const k = location.hash.match(/k=([a-z0-9]{16,40})/);
  if (m && k) {
    /* Steuerungs-Link: Rechte für diesen Browser holen, Schlüssel aus der Adresse entfernen */
    history.replaceState(null, '', '#u=' + m[1]);
    try {
      if (await werdeLeitung(m[1], k[1])) {
        merkeUmfrage(m[1], (meineUmfragen().find(u => u.id === m[1]) || {}).frage || '', k[1]);
        toast('Du leitest jetzt diese Umfrage.');
      } else toast('Dieser Steuerungs-Link ist ungültig oder die Umfrage gibt es nicht mehr.');
    } catch (e) { toast('Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  if (m) ladeUmfrage(m[1]); else ladeEntwurf();
  zeichneListe();
}

/* ── Entwurf (vor dem Erstellen, nur in diesem Browser) ───── */
function ladeEntwurf() {
  trenneLive();
  $('erstellen-btn').disabled = false;
  umfrageId = null;
  try { entwurf = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) {}
  if (!entwurf || !Array.isArray(entwurf.antworten)) entwurf = { frage: '', antworten: ['', ''], punkte: 1, vorschlaege: true, ergebnisse: 'live' };
  $('frage').value = entwurf.frage || '';
  zeigeTeilen();
  zeichneEinstellungen();
  zeichneAntworten();
}
const speichereEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

function trenneLive() {
  if (live) live.trenne();
  live = null;
  stand = { meta: null, antworten: {} };
  zeichneAntworten.zeilen = new Map();
}

/* ── Umfrage laden und live verfolgen (Kontrollzentrum) ───── */
function ladeUmfrage(id) {
  trenneLive();
  umfrageId = id;
  let erstes = true;
  zeigeTeilen();
  $('antworten').innerHTML = '';
  live = verbinde(id, {
    beiAenderung: baum => {
      if (umfrageId !== id) return;
      stand = { meta: baum.meta || null, antworten: baum.antworten || {} };
      if (!stand.meta) {
        if (erstes) { toast('Diese Umfrage gibt es nicht mehr.'); vergissUmfrage(id); location.hash = ''; }
        return;
      }
      if (erstes) {
        erstes = false;
        meineKennung().then(ich => binLeitung(id, stand.meta, ich)).then(ok => {
          if (umfrageId !== id) return;
          $('keine-leitung').hidden = ok;
          if (ok && !meineUmfragen().some(u => u.id === id && u.frage)) { merkeUmfrage(id, stand.meta.frage); zeichneListe(); }
          /* Umfrage von früher ohne Kurzcode: jetzt einen vergeben */
          if (ok && stand.meta && !stand.meta.code) {
            vergebeKurzcode('umfrage', id, 'umfragen/' + id, schreibeWurzel).catch(() => {});
          }
        }).catch(() => {});
      }
      if (document.activeElement !== $('frage')) $('frage').value = stand.meta.frage || '';
      zeigeCode();
      zeichneEinstellungen();
      zeichneAntworten();
    },
    beiStatus: (text, ok) => { if (!ok) { $('gespeichert').innerHTML = '<span class="ic ic-warnung" aria-hidden="true"></span> '; $('gespeichert').append(text); } }
  });
}

/* Aktuelle Einstellungen, egal ob Entwurf oder live */
const einst = () => umfrageId ? (stand.meta || {}) : entwurf;

async function setze(werte) {
  if (!umfrageId) { Object.assign(entwurf, werte); speichereEntwurf(); zeichneEinstellungen(); return; }
  if (!live || !stand.meta) return;
  const ok = await live.ergaenze('meta', werte);
  $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
}

function frageGeaendert() {
  const frage = $('frage').value.replace(/\s+/g, ' ').trim().slice(0, MAX_FRAGE);
  if (!umfrageId) { entwurf.frage = $('frage').value; speichereEntwurf(); zeichneFragen(); return; }
  $('gespeichert').textContent = '…';
  clearTimeout(speicherTimer);
  const id = umfrageId, fid = fidVon(stand.meta);
  speicherTimer = setTimeout(async () => {
    if (!live || umfrageId !== id || fidVon(stand.meta) !== fid) return;   // inzwischen andere Umfrage oder Frage
    await setze({ frage: frage || 'Umfrage', t: Date.now() });
    if (fid !== 'a') return;   // in der Liste heisst die Umfrage nach der ersten Frage
    merkeUmfrage(id, frage);
    zeichneListe();
  }, 500);
}

function zeichneEinstellungen() {
  const m = einst(), art = artVon(m);
  zeichneFragen();
  zeichneQrSchalter(m.qr !== false);
  for (const a of ['auswahl', 'skala', 'schaetz']) {
    $('art-' + a).setAttribute('aria-pressed', art === a);
    $('art-' + a).disabled = !!umfrageId && art !== a;
  }
  $('art-hint').hidden = !umfrageId;
  $('frage-neu-teil').hidden = !!umfrageId;
  $('skala-box').hidden = art !== 'skala';
  $('loesung-box').hidden = art !== 'schaetz';
  $('antworten-box').hidden = art === 'skala' || (art === 'schaetz' && !umfrageId);
  $('antworten-titel').textContent = art === 'schaetz' ? 'Schätzungen' : 'Antworten';
  $('antworten').classList.toggle('schaetz', art === 'schaetz');
  document.querySelectorAll('.nur-auswahl').forEach(e => { e.hidden = art !== 'auswahl'; });
  const stufen = umfrageId ? antwortListe(stand, true).length : entwurf.stufen || 5;
  $('stufen-wahl').querySelectorAll('.preset').forEach(b => {
    b.setAttribute('aria-pressed', Number(b.dataset.stufen) === stufen);
    b.disabled = !!umfrageId && Number(b.dataset.stufen) !== stufen;
  });
  for (const [feld, name] of [['skala-links', 'links'], ['skala-rechts', 'rechts']]) if (document.activeElement !== $(feld)) $(feld).value = m[name] || '';
  if (document.activeElement !== $('loesung')) $('loesung').value = typeof m.loesung === 'number' ? String(m.loesung) : leseLoesung();
  $('aufloesen-teil').hidden = !umfrageId || art !== 'schaetz';
  $('aufloesen-btn').textContent = typeof m.loesung === 'number' ? 'Auflösung verbergen' : 'Auflösen';
  $('stimmen-weg').textContent = art === 'schaetz' ? 'Alle Schätzungen löschen' : 'Alle Stimmen zurücksetzen';
  $('vorschlag-ja').setAttribute('aria-pressed', m.vorschlaege === true);
  $('vorschlag-nein').setAttribute('aria-pressed', m.vorschlaege !== true);
  $('ergebnis-live').setAttribute('aria-pressed', m.ergebnisse !== 'verborgen');
  $('ergebnis-verborgen').setAttribute('aria-pressed', m.ergebnisse === 'verborgen');
  $('punkte').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.n) === (m.punkte || 1)));
  if (!umfrageId) return;
  $('offen-btn').setAttribute('aria-pressed', !m.gesperrt);
  $('beendet-btn').setAttribute('aria-pressed', !!m.gesperrt);
  $('hell-btn').setAttribute('aria-pressed', m.darstellung !== 'dunkel');
  $('dunkel-btn').setAttribute('aria-pressed', m.darstellung === 'dunkel');
  $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === (m.frist || 'nie')));
  $('frist-info').textContent = m.ablauf
    ? 'Wird am ' + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ' gelöscht. Vorher exportieren, falls nötig.'
    : 'Bleibt, bis du sie löschst.';
}

/* ── Mehrere Fragen ───────────────────────────────────────── */
const ENTWURF_FELDER = ['frage', 'antworten', 'punkte', 'vorschlaege', 'ergebnisse', 'art', 'stufen', 'links', 'rechts', 'loesung'];
const leereFrage = () => ({ frage: '', antworten: ['', ''], punkte: 1, vorschlaege: true, ergebnisse: 'live' });
const ausEntwurf = () => JSON.parse(JSON.stringify(Object.fromEntries(ENTWURF_FELDER.filter(k => entwurf[k] !== undefined).map(k => [k, entwurf[k]]))));
/* Alle Fragen des Entwurfs; die bearbeitete steht oben im Entwurf */
const entwurfFragen = () => (entwurf.fragen ? entwurf.fragen.map((q, i) => (i === entwurf.nr ? ausEntwurf() : q)) : [ausEntwurf()]);
function zeigeFrage(liste, nr) {
  ENTWURF_FELDER.forEach(k => delete entwurf[k]);
  Object.assign(entwurf, leereFrage(), liste[nr]);
  if (liste.length > 1) Object.assign(entwurf, { fragen: liste, nr }); else { delete entwurf.fragen; delete entwurf.nr; }
  speichereEntwurf();
  $('frage').value = entwurf.frage;
  zeichneEinstellungen();
  zeichneAntworten();
}
$('frage-neu').addEventListener('click', () => {
  if (umfrageId) return;
  const liste = entwurfFragen();
  if (liste.length >= MAX_FRAGEN) return toast('Höchstens ' + MAX_FRAGEN + ' Fragen.');
  liste.push(leereFrage());
  zeigeFrage(liste, liste.length - 1);
  $('frage').focus();
});

/* Live: eine andere Frage an den Beamer und auf die Geräte holen */
async function wechsle(fid) {
  const m = stand.meta, ziel = m && m.fragen && m.fragen[fid];
  if (!ziel || fid === fidVon(m)) return;
  clearTimeout(speicherTimer);
  const alt = frageFelder(m);   // samt noch nicht gespeicherter Eingaben
  alt.frage = $('frage').value.replace(/\s+/g, ' ').trim().slice(0, MAX_FRAGE) || alt.frage;
  if (artVon(m) === 'skala') Object.assign(alt, { links: $('skala-links').value.trim().slice(0, MAX_ENDE_SKALA), rechts: $('skala-rechts').value.trim().slice(0, MAX_ENDE_SKALA) });
  const werte = { ['fragen/' + fidVon(m)]: Object.assign({ nr: m.fragen[fidVon(m)].nr }, alt), fid: fid === 'a' ? null : fid };
  FRAGE_FELDER.forEach(k => { if (ziel[k] !== undefined || m[k] !== undefined) werte[k] = ziel[k] ?? null; });
  if (fid === 'a' && m.fid === undefined) delete werte.fid;
  document.activeElement && document.activeElement.blur();
  await setze(werte);
}
const schritt = d => {
  const liste = fragenListe(stand.meta);
  const ziel = liste[liste.findIndex(([fid]) => fid === fidVon(stand.meta)) + d];
  if (ziel) wechsle(ziel[0]);
};
$('frage-zurueck').addEventListener('click', () => schritt(-1));
$('frage-weiter').addEventListener('click', () => schritt(1));

function zeichneFragen() {
  const live_ = !!umfrageId;
  const liste = live_ ? fragenListe(stand.meta) : entwurf.fragen ? entwurfFragen().map((q, i) => [i, q]) : [];
  const aktiv = live_ ? fidVon(stand.meta) : entwurf.nr;
  const nr = liste.findIndex(([k]) => k === aktiv);
  $('fragen-box').hidden = liste.length < 2;
  $('weiter-teil').hidden = !live_ || liste.length < 2;
  $('fragen-zahl').textContent = '· ' + liste.length;
  $('fragen-hint').textContent = live_ ? 'Die markierte Frage ist am Beamer und darunter bearbeitbar.' : 'Die markierte Frage bearbeitest du darunter.';
  $('weiter-stand').textContent = 'Am Beamer: Frage ' + (nr + 1) + ' von ' + liste.length;
  $('frage-zurueck').disabled = nr <= 0;
  $('frage-weiter').disabled = nr >= liste.length - 1;
  $('fragen').replaceChildren(...liste.map(([k, q], i) => {
    const zeile = document.createElement('div');
    zeile.className = 'frage-zeile' + (k === aktiv ? ' aktiv' : '');
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', k === aktiv);
    const t = document.createElement('span'), a = document.createElement('small');
    t.textContent = (i + 1) + ' · ' + (q.frage || 'Neue Frage');
    a.textContent = { auswahl: 'Auswahl', skala: 'Skala', schaetz: 'Schätzfrage' }[artVon(q)];
    b.append(t, a);
    b.addEventListener('click', () => {
      if (live_) return wechsle(k);
      if (k !== entwurf.nr) zeigeFrage(entwurfFragen(), k);
    });
    zeile.appendChild(b);
    if (!live_) {
      const weg = knopf('✕', 'Frage entfernen', () => {
        const alle = entwurfFragen();
        if (alle[k].frage.trim() && !confirm('Die Frage «' + alle[k].frage.trim() + '» entfernen?')) return;
        alle.splice(k, 1);
        zeigeFrage(alle, Math.min(alle.length - 1, entwurf.nr > k ? entwurf.nr - 1 : entwurf.nr));
      }, 'weg');
      zeile.appendChild(weg);
    }
    return zeile;
  }));
}

/* ── Antworten ────────────────────────────────────────────── */
function neueAntwort() {
  const text = $('neu-text').value.replace(/\s+/g, ' ').trim().slice(0, MAX_ANTWORT);
  if (!text) { $('neu-text').focus(); return; }
  if (!umfrageId) {
    const leer = entwurf.antworten.findIndex(a => !a.trim());
    if (leer >= 0) entwurf.antworten[leer] = text; else entwurf.antworten.push(text);
    speichereEntwurf();
    zeichneAntworten();
  } else {
    if (antwortListe(stand, true).length >= MAX_ANTWORTEN) return toast('Höchstens ' + MAX_ANTWORTEN + ' Antworten.');
    const verbindung = live, meta = stand.meta;
    meineKennung().then(ich => verbindung.schreibe('antworten/' + neueId(10), zurFrage(meta, { text, von: ich, t: Date.now(), aus: false })))
      .catch(() => toast('Antwort nicht gespeichert – keine Verbindung.'));
  }
  $('neu-text').value = '';
  $('neu-text').focus();
}

function knopf(inhalt, titel, aktion, klasse) {
  const b = document.createElement('button');
  b.innerHTML = inhalt;
  b.title = titel;
  b.setAttribute('aria-label', titel);
  if (klasse) b.className = klasse;
  b.addEventListener('click', aktion);
  return b;
}

function zeichneAntworten() {
  const box = $('antworten');
  if (!umfrageId) {
    /* Entwurf: einfache Liste mit Eingabefeldern */
    box.innerHTML = '';
    entwurf.antworten.forEach((text, i) => {
      const el = document.createElement('div');
      el.className = 'antwort';
      el.innerHTML = '<span class="nr">' + (i + 1) + '</span><input type="text" maxlength="140" placeholder="Antwort ' + (i + 1) + '">';
      const inp = el.querySelector('input');
      inp.value = text;
      inp.addEventListener('input', () => { entwurf.antworten[i] = inp.value; speichereEntwurf(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('neu-text').focus(); } });
      const ak = document.createElement('div');
      ak.className = 'aktionen';
      const tausche = j => { [entwurf.antworten[i], entwurf.antworten[j]] = [entwurf.antworten[j], entwurf.antworten[i]]; speichereEntwurf(); zeichneAntworten(); };
      const hoch = knopf('↑', 'Nach oben', () => tausche(i - 1));
      const runter = knopf('↓', 'Nach unten', () => tausche(i + 1));
      hoch.disabled = i === 0;
      runter.disabled = i === entwurf.antworten.length - 1;
      ak.append(hoch, runter, knopf('✕', 'Antwort entfernen', () => { entwurf.antworten.splice(i, 1); speichereEntwurf(); zeichneAntworten(); }));
      el.append(ak);
      box.appendChild(el);
    });
    $('antworten-zahl').textContent = '';
    $('antworten-hint').hidden = false;
    $('neu-btn').disabled = entwurf.antworten.length >= MAX_ANTWORTEN;
    return;
  }

  /* Live: Zeilen wiederverwenden, damit Eingaben beim Tippen nicht verloren gehen */
  const liste = antwortListe(stand, true);
  const zeilen = zeichneAntworten.zeilen || (zeichneAntworten.zeilen = new Map());
  const sichtbare = liste.filter(([, o]) => !o.aus);
  const summe = sichtbare.reduce((s, [, o]) => s + stimmenVon(o), 0);
  const max = Math.max(1, ...sichtbare.map(([, o]) => stimmenVon(o)));
  const owner = stand.meta.owner;
  for (const [id, z] of zeilen) if (!liste.some(([i]) => i === id)) { z.remove(); zeilen.delete(id); }
  liste.forEach(([id, o], i) => {
    let z = zeilen.get(id);
    if (!z) {
      z = document.createElement('div');
      z.className = 'antwort';
      z.innerHTML = '<span class="balken"></span><span class="nr"></span><input type="text" maxlength="140" aria-label="Antwort"><span class="zahl"></span><div class="aktionen"></div>';
      const inp = z.querySelector('input');
      const verbindung = live;   // auch nach einem Wechsel der Umfrage in die richtige schreiben
      let t = null;
      inp.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
          const text = inp.value.replace(/\s+/g, ' ').trim().slice(0, MAX_ANTWORT);
          if (text) verbindung.ergaenze('antworten/' + id, { text });
        }, 500);
      });
      inp.addEventListener('blur', () => { if (!inp.value.trim()) inp.value = (stand.antworten[id] || {}).text || ''; });
      zeilen.set(id, z);
    }
    box.appendChild(z);   // Reihenfolge herstellen
    z.classList.toggle('aus', !!o.aus);
    z.querySelector('.nr').textContent = i + 1;
    const inp = z.querySelector('input');
    if (document.activeElement !== inp) inp.value = o.text;
    const st = stimmenVon(o);
    z.querySelector('.balken').style.width = o.aus ? '0' : (st / max * 100) + '%';
    z.querySelector('.zahl').innerHTML = '';
    z.querySelector('.zahl').append(st + (st === 1 ? ' Stimme' : ' Stimmen'));
    if (o.von && o.von !== owner) {
      const v = document.createElement('span');
      v.className = 'von';
      v.textContent = o.aus ? 'Vorschlag · aus' : 'Vorschlag';
      z.querySelector('.zahl').appendChild(v);
    } else if (o.aus) {
      const v = document.createElement('span');
      v.className = 'von';
      v.textContent = 'ausgeblendet';
      z.querySelector('.zahl').appendChild(v);
    }
    const ak = z.querySelector('.aktionen');
    ak.innerHTML = '';
    const tausche = j => {
      const [aid, a] = liste[j];
      const ta = a.t || 0, tb = o.t || 0;
      if (ta === tb) return live.ergaenze('antworten/' + id, { t: ta + (j > i ? 1 : -1) });
      live.ergaenze('antworten/' + id, { t: ta });
      live.ergaenze('antworten/' + aid, { t: tb });
    };
    const hoch = knopf('↑', 'Nach oben', () => tausche(i - 1));
    const runter = knopf('↓', 'Nach unten', () => tausche(i + 1));
    hoch.disabled = i === 0;
    runter.disabled = i === liste.length - 1;
    const aus = knopf('<span class="ic ' + (o.aus ? 'ic-auge' : 'ic-auge-zu') + '" aria-hidden="true"></span>', o.aus ? 'Einblenden' : 'Ausblenden',
      () => live.ergaenze('antworten/' + id, { aus: !o.aus }));
    const weg = knopf('<span class="ic ic-eimer" aria-hidden="true"></span>', 'Antwort löschen', () => {
      if (st && !confirm('«' + o.text + '» hat ' + st + (st === 1 ? ' Stimme' : ' Stimmen') + '. Trotzdem löschen?')) return;
      live.schreibe('antworten/' + id, null);
    });
    ak.append(hoch, runter, aus, weg);
  });
  const vorschlaege = liste.filter(([, o]) => o.von && o.von !== owner).length;
  $('antworten-zahl').textContent = liste.length ? '· ' + liste.length : '';
  $('antworten-hint').hidden = liste.length > 0 || artVon(stand.meta) !== 'auswahl';
  $('neu-btn').disabled = liste.length >= MAX_ANTWORTEN;
  const personen = teilnehmende(sichtbare);
  if (artVon(stand.meta) === 'schaetz') {
    $('summe').textContent = sichtbare.length + (sichtbare.length === 1 ? ' Schätzung' : ' Schätzungen');
    return;
  }
  $('summe').textContent = summe + (summe === 1 ? ' Stimme' : ' Stimmen') + ' von ' + personen + (personen === 1 ? ' Person' : ' Personen')
    + (vorschlaege ? ' · ' + vorschlaege + (vorschlaege === 1 ? ' Vorschlag' : ' Vorschläge') : '');
}

/* ── Erstellen und Teilen ─────────────────────────────────── */
async function erstelle() {
  const sauber = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const alle = entwurfFragen(), fragen = [];
  for (let i = 0; i < alle.length; i++) {
    const q = alle[i], art = artVon(q), frage = sauber(q.frage, MAX_FRAGE);
    const texte = art === 'skala' ? Array.from({ length: q.stufen || 5 }, (_, n) => String(n + 1))
      : art === 'schaetz' ? [] : q.antworten.map(a => sauber(a, MAX_ANTWORT)).filter(Boolean);
    const fehlt = !frage ? 'Bitte zuerst eine Frage eingeben.'
      : art === 'auswahl' && !texte.length && !q.vorschlaege ? 'Gib Antworten vor oder erlaube eigene Vorschläge.' : '';
    if (fehlt) {
      if (alle.length > 1) zeigeFrage(alle, i);
      $('frage').focus();
      return toast((alle.length > 1 ? 'Frage ' + (i + 1) + ': ' : '') + fehlt);
    }
    const s = { frage, punkte: q.punkte || 1, vorschlaege: !!q.vorschlaege, ergebnisse: q.ergebnisse === 'verborgen' ? 'verborgen' : 'live', gesperrt: false };
    if (art === 'skala') Object.assign(s, { art, punkte: 1, vorschlaege: false, links: sauber(q.links, MAX_ENDE_SKALA), rechts: sauber(q.rechts, MAX_ENDE_SKALA) });
    if (art === 'schaetz') Object.assign(s, { art, punkte: 1, vorschlaege: true });
    fragen.push({ fid: i ? 'f' + neueId(6) : 'a', s, texte, loesung: art === 'schaetz' ? q.loesung || '' : '' });
  }
  if ($('erstellen-btn').disabled) return;   // Doppelklick: nur eine Umfrage anlegen
  $('erstellen-btn').disabled = true;
  let ich;
  try { ich = await meineKennung(); } catch (e) { $('erstellen-btn').disabled = false; return toast(e.message); }
  const id = neueId(12);
  const frist = FRISTEN.find(f => f.id === STANDARD_FRIST);
  const jetzt = Date.now();
  const frage = fragen[0].s.frage;
  const m = Object.assign({ owner: ich, t: jetzt, darstellung: 'hell', frist: frist.id, ablauf: jetzt + frist.ms }, fragen[0].s);
  if (fragen.length > 1) m.fragen = Object.fromEntries(fragen.map((q, nr) => [q.fid, Object.assign({ nr }, q.s)]));
  const k = neueId(24);
  const aenderungen = { ['umfragen/' + id + '/meta']: m, ['umfrage-ablauf/' + id]: m.ablauf, ['umfrage-geheim/' + id]: k };
  fragen.forEach(q => q.texte.forEach((text, i) => {
    aenderungen['umfragen/' + id + '/antworten/' + neueId(10)] = zurFrage({ fid: q.fid }, { text, von: ich, t: jetzt + i, aus: false });
  }));
  try {
    /* Mit Kurzcode; ist der Code schon vergeben, lehnt die Datenbank ab und es gibt einen neuen */
    for (let versuch = 0; ; versuch++) {
      delete aenderungen['kurzcodes/' + m.code];
      m.code = neuerKurzcode();
      aenderungen['kurzcodes/' + m.code] = { typ: 'umfrage', id };
      try { await schreibeWurzel(aenderungen); break; }
      catch (e) { if (versuch >= 4) throw e; }
    }
    merkeUmfrage(id, frage, k);
    merkeUmfrageCode(id, m.code);
    localStorage.removeItem(ENTWURF);
    fragen.forEach(q => { if (q.loesung) localStorage.setItem(loesungSchluessel(id, q.fid), q.loesung); });
    location.hash = 'u=' + id;
  } catch (e) {
    toast('Umfrage konnte nicht erstellt werden (' + e.message + ').');
    $('erstellen-btn').disabled = false;
  }
  /* Bei Erfolg bleibt der Knopf gesperrt, bis wieder ein Entwurf geladen wird */
}

const umfrageLink = id => new URL('umfrage.html?u=' + id, location.href).href;

function zeigeTeilen() {
  $('vor-erstellen').hidden = !!umfrageId;
  $('nach-erstellen').hidden = !umfrageId;
  $('steuerung').hidden = !umfrageId;
  $('gespeichert').textContent = '';
  $('keine-leitung').hidden = true;
  if (!umfrageId) return;
  const link = umfrageLink(umfrageId);
  $('link-feld').textContent = link;
  $('oeffnen-btn').href = link;
  $('qr-bild').innerHTML = '';
  $('qr-bild').appendChild(qrBild(link, 300));
  zeigeCode();
}

/* Kurzcode für den Beitritt ohne QR-Code (z. B. am Laptop) */
function zeigeCode() {
  const code = umfrageId && stand.meta && stand.meta.code;
  $('code-feld').hidden = !code;
  if (!code) return;
  $('code-wert').textContent = code;
  $('code-adresse').textContent = kurzcodeAdresse();
  merkeUmfrageCode(umfrageId, code);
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
  img.alt = 'QR-Code zur Umfrage';
  img.src = qrDatenUrl(link);
  return img;
}

function zeigeGross() {
  $('overlay-titel').textContent = $('frage').value.trim() || 'Umfrage';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(umfrageLink(umfrageId), 800));
  zeigeOverlayCode((stand.meta && stand.meta.code) || null);
  $('overlay').classList.add('offen');
}

async function kopiere() {
  try { await navigator.clipboard.writeText(umfrageLink(umfrageId)); toast('Link kopiert.'); }
  catch (e) { toast('Kopieren nicht möglich – Link bitte markieren und kopieren.'); }
}

function oeffneBeamer() {
  const w = window.open(umfrageLink(umfrageId) + '&beamer=1', 'umfrage-beamer-' + umfrageId, 'popup,width=1280,height=800');
  if (!w) toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  else w.focus();
}

async function setzeFrist(f) {
  if (!umfrageId) return;
  const ablauf = f.ms ? Date.now() + f.ms : null;
  try {
    await schreibeWurzel({ ['umfragen/' + umfrageId + '/meta/frist']: f.id, ['umfragen/' + umfrageId + '/meta/ablauf']: ablauf, ['umfrage-ablauf/' + umfrageId]: ablauf });
  } catch (e) { toast('Nicht gespeichert (' + e.message + ').'); }
}

async function kopiereLeitungsLink() {
  let k = schluesselVon(umfrageId);
  if (!k) {
    k = neueId(24);
    try { await schreibeWurzel({ ['umfrage-geheim/' + umfrageId]: k }); }
    catch (e) { return toast('Für diese Umfrage lässt sich hier kein Steuerungs-Link erstellen.'); }
    merkeUmfrage(umfrageId, stand.meta && stand.meta.frage, k);
  }
  const link = new URL('./#u=' + umfrageId + '&k=' + k, location.href).href;
  try { await navigator.clipboard.writeText(link); toast('Steuerungs-Link kopiert. Gut aufbewahren!'); }
  catch (e) { prompt('Steuerungs-Link (gut aufbewahren):', link); }
}

/* ── Export ────────────────────────────────────────────────── */
/* Der Stand je Frage, als wäre sie am Beamer */
function alleFragen() {
  const liste = fragenListe(stand.meta);
  if (!liste.length) return [stand];
  return liste.map(([fid, q]) => ({ meta: Object.assign({}, stand.meta, { art: undefined }, q, { fid }), antworten: stand.antworten }));
}
function ergebnis(stand) {
  const liste = antwortListe(stand, false).map(([, o]) => ({ text: o.text, stimmen: stimmenVon(o), vorschlag: !!(o.von && o.von !== stand.meta.owner) }))
    .sort((a, b) => b.stimmen - a.stimmen);
  if (artVon(stand.meta) === 'skala') liste.sort((a, b) => a.text - b.text);
  const summe = liste.reduce((s, a) => s + a.stimmen, 0);
  liste.forEach(a => { a.prozent = summe ? Math.round(a.stimmen / summe * 100) : 0; });
  return { liste, summe, personen: teilnehmende(antwortListe(stand, false)) };
}

const dateiname = endung => ((stand.meta && stand.meta.frage) || 'Umfrage').slice(0, 60).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '.' + endung;

function exportiereCsv() {
  if (!stand.meta) return;
  const feld = t => '"' + String(t).replace(/^(?=[=+\-@\t\r\n])/, "'").replace(/"/g, '""') + '"';
  const teile = alleFragen().map(f => {
    if (artVon(f.meta) === 'schaetz') {
      const werte = schaetzungen(antwortListe(f, false));
      return werte.length ? feld(f.meta.frage) + '\r\nSchätzung\r\n' + werte.join('\r\n') + '\r\n' : '';
    }
    const { liste } = ergebnis(f);
    if (!liste.length) return '';
    const zeilen = [['Antwort', 'Stimmen', 'Prozent', 'Vorschlag von Teilnehmenden'].map(feld).join(';')]
      .concat(liste.map(a => [feld(a.text), a.stimmen, a.prozent, a.vorschlag ? 'ja' : 'nein'].join(';')));
    return feld(f.meta.frage) + '\r\n' + zeilen.join('\r\n') + '\r\n';
  }).filter(Boolean);
  if (!teile.length) return toast('Es gibt noch keine Antworten.');
  ladeHerunter(teile.join('\r\n'));
}

function ladeHerunter(text) {
  const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = dateiname('csv');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function exportierePdf() {
  if (!stand.meta) return;
  const esc = t => String(t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
  const wann = esc(new Date().toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' }));
  const teile = alleFragen().map(f => {
    const { liste, summe, personen } = ergebnis(f);
    if (!liste.length) return '';
    const schaetz = artVon(f.meta) === 'schaetz';
    if (schaetz) liste.sort((a, b) => zahlAus(a.text) - zahlAus(b.text));
    const max = Math.max(1, ...liste.map(a => a.stimmen));
    const zeilen = schaetz ? liste.map(a => '<tr><td>' + esc(a.text) + '</td></tr>').join('') : liste.map(a => '<tr><td class="text">' + esc(a.text) + (a.vorschlag ? ' <small>(Vorschlag)</small>' : '') + '</td>'
      + '<td class="bar"><span style="width:' + (a.stimmen / max * 100) + '%"></span></td>'
      + '<td class="z">' + a.stimmen + '</td><td class="z">' + a.prozent + '&nbsp;%</td></tr>').join('');
    return '<h1>' + esc(f.meta.frage || 'Umfrage') + '</h1><p>' + wann + ' · '
      + (schaetz ? liste.length + (liste.length === 1 ? ' Schätzung' : ' Schätzungen') : summe + (summe === 1 ? ' Stimme' : ' Stimmen') + ' von ' + personen + (personen === 1 ? ' Person' : ' Personen'))
      + '</p><table>' + zeilen + '</table>';
  }).filter(Boolean);
  if (!teile.length) return toast('Es gibt noch keine Antworten.');
  const w = window.open('', '_blank');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  const titel = esc(stand.meta.frage || 'Umfrage');
  w.document.write('<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>' + titel + '</title><link rel="stylesheet" href="' + new URL('../schriften/schrift.css', location.href).href + '"><style>'
    + "body{font-family:'IBM Plex Sans','DejaVu Sans',Verdana,sans-serif;color:#1c1c1c;margin:0;font-size:10pt}"
    + 'h1{font-size:11pt;margin:0 0 .15cm;line-height:1.3}p{margin:0 0 .45cm;opacity:.7;font-size:9pt}'
    + 'table{width:100%;border-collapse:collapse}td{padding:.12cm .15cm;border-bottom:1px solid #ddd;vertical-align:middle}'
    + 'td.text{width:45%}td.text small{opacity:.6}td.z{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;width:1.6cm}'
    + 'td.bar span{display:block;height:.35cm;min-width:1px;background:#63b85c;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + 'tr{break-inside:avoid}@page{size:A4;margin:1.5cm 1.8cm}@media screen{body{max-width:19cm;margin:1.5cm auto;padding:0 1cm}}'
    + 'table+h1{margin-top:.8cm}</style></head><body>' + teile.join('') + '</body></html>');
  w.document.close();
  setTimeout(() => w.document.fonts.ready.then(() => { try { w.focus(); w.print(); } catch (e) {} }), 500);
}

/* ── Meine Umfragen ───────────────────────────────────────── */
function zeichneListe() {
  const liste = meineUmfragen();
  $('liste').innerHTML = '';
  $('liste-leer').hidden = liste.length > 0;
  liste.forEach(u => {
    const el = document.createElement('div');
    el.className = 'eintrag' + (u.id === umfrageId ? ' aktiv' : '');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = u.frage || 'Umfrage';
    const datum = document.createElement('span');
    datum.className = 'datum';
    datum.textContent = new Date(u.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' });
    name.appendChild(datum);
    const bearb = document.createElement('button');
    bearb.className = 'btn btn-sec btn-klein';
    bearb.textContent = 'Bearbeiten';
    bearb.onclick = () => { location.hash = 'u=' + u.id; window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const oeff = document.createElement('a');
    oeff.className = 'btn btn-sec btn-klein';
    oeff.textContent = 'Öffnen';
    oeff.href = umfrageLink(u.id);
    oeff.target = '_blank';
    const weg = document.createElement('button');
    weg.className = 'btn btn-sec btn-klein';
    weg.textContent = 'Löschen';
    weg.onclick = async () => {
      if (!confirm('Umfrage «' + (u.frage || 'Umfrage') + '» mit allen Stimmen endgültig löschen?')) return;
      try {
        await loescheUmfrage(u.id);
        vergissUmfrage(u.id);
        if (u.id === umfrageId) location.hash = ''; else zeichneListe();
        toast('Umfrage gelöscht.');
      } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
    };
    el.append(name, bearb, oeff, weg);
    $('liste').appendChild(el);
  });
}

start();
raeumeAuf().then(ids => { ids.forEach(vergissUmfrage); if (ids.length) zeichneListe(); }).catch(() => {});

/* ── Vorlage weitergeben ──────────────────────────────────── */
const antwortZahl = n => n === 1 ? '1 Antwort' : n + ' Antworten';
const antwortKarte = $('frage').closest('.glass');   // bei allen Fragearten sichtbar
vorlageKnopf({
  tool: 'umfrage', karte: antwortKarte, nicht: 'Stimmen, Vorschläge der Teilnehmenden, Steuerung',
  holen: () => {
    const fragen = (umfrageId ? vorlageLive() : entwurfFragen().map(q => vorlageFrage(q, q.antworten, q.stufen)))
      .filter(q => q.frage || q.antworten.length || q.art);
    if (!fragen.length) return null;
    return fragen.length > 1 ? Object.assign({}, fragen[0], { fragen }) : fragen[0];
  },
  dabei: d => (d.fragen ? d.fragen.length + ' Fragen' : 'Frage' + (d.art ? '' : ', ' + antwortZahl(d.antworten.length))) + ', Einstellungen'
});
function vorlageFrage(q, antworten, stufen) {
  const art = artVon(q);
  const d = { frage: String(q.frage || '').trim(), antworten: art === 'auswahl' ? antworten.map(a => a.trim()).filter(Boolean) : [], punkte: q.punkte, vorschlaege: q.vorschlaege, ergebnisse: q.ergebnisse };
  if (art !== 'auswahl') Object.assign(d, { art, links: q.links || '', rechts: q.rechts || '', stufen: stufen || 5 });
  return d;
}
const vorlageLive = () => alleFragen().map(f => {
  const liste = antwortListe(f, false).map(([, o]) => o);
  return vorlageFrage(f.meta, liste.filter(o => !o.von || o.von === f.meta.owner).map(o => o.text), liste.length);
});
vorlageEmpfang('umfrage', d => {
  const sauber = (t, n) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, n);
  const frage = d => {
    const q = {
      frage: sauber(d.frage, MAX_FRAGE),
      antworten: (Array.isArray(d.antworten) ? d.antworten : []).map(a => sauber(a, MAX_ANTWORT)).filter(Boolean).slice(0, MAX_ANTWORTEN),
      punkte: PUNKTE.includes(d.punkte) ? d.punkte : 1,
      vorschlaege: d.vorschlaege === true,
      ergebnisse: d.ergebnisse === 'verborgen' ? 'verborgen' : 'live'
    };
    if (d.art === 'skala' || d.art === 'schaetz') Object.assign(q, { art: d.art, links: sauber(d.links, MAX_ENDE_SKALA), rechts: sauber(d.rechts, MAX_ENDE_SKALA), stufen: Math.min(STUFEN_MAX, Math.max(STUFEN_MIN, Math.round(d.stufen) || 5)) });
    return q;
  };
  const fragen = Array.isArray(d.fragen) ? d.fragen.filter(q => q && typeof q === 'object').slice(0, MAX_FRAGEN).map(frage) : [];
  const inhalt = fragen.length > 1 ? Object.assign({}, fragen[0], { fragen, nr: 0 }) : frage(d);
  if (!inhalt.frage && !inhalt.antworten.length && fragen.length < 2) return null;
  return { inhalt, titel: inhalt.frage || 'Umfrage', info: fragen.length > 1 ? fragen.length + ' Fragen' : antwortZahl(inhalt.antworten.length) };
}, inhalt => {
  if (localStorage.getItem(ENTWURF) && !confirm('Den aktuellen Entwurf durch die Vorlage ersetzen?')) return false;
  localStorage.setItem(ENTWURF, JSON.stringify(inhalt));
  if (umfrageId) location.hash = ''; else ladeEntwurf();
});
