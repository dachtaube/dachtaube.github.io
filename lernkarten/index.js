'use strict';
const ENTWURF = 'duell-entwurf';
const $ = id => document.getElementById(id);
const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);

let duellId = null;          // null: Entwurf, noch nicht erstellt
let entwurf = null;          // {titel, vorlage, karten (Text), modus, teams, anzahl, zeit}
let live = null;             // Verbindung zum geladenen Duell
let stand = { meta: null, spieler: {}, lauf: null, antw: {} };
let istLeitung = false;
let speicherTimer = null, kartenTimer = null;
const erledigt = new Set();  // Fragen, die diese Seite schon aufgelöst hat

$('testmodus').hidden = !!DB_URL;
$('titel').addEventListener('input', titelGeaendert);
$('karten').addEventListener('input', kartenGeaendert);
$('karten').addEventListener('blur', () => { if (duellId && stand.meta && !$('karten').readOnly) $('karten').value = kartenAlsText(kartenListe(stand.meta).map(([, c]) => c)); });
$('erstellen-btn').addEventListener('click', erstelle);
$('kopieren-btn').addEventListener('click', kopiere);
$('ueben-btn').addEventListener('click', kopiereUeben);
$('gross-btn').addEventListener('click', zeigeGross);
$('qr-beamer-btn').addEventListener('click', () => setze({ qr: !(stand.meta && stand.meta.qr !== false) }));
$('duell-neu').addEventListener('click', () => { if (!duellId) { $('titel').focus(); return toast('Du bist schon bei einem neuen Duell.'); } location.hash = ''; });
$('auswahl').addEventListener('change', () => { location.hash = $('auswahl').value ? 'd=' + $('auswahl').value : ''; });
$('duell-umbenennen').addEventListener('click', () => {
  if (!duellId) { $('titel').focus(); return; }
  const titel = (prompt('Neuer Titel des Duells:', $('titel').value) || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
  if (!titel) return;
  $('titel').value = titel;
  titelGeaendert();
});
$('duell-export').addEventListener('click', async () => {
  const m = einst();
  const karten = await Promise.all(aktuelleKarten().map(async c => {
    const { b, ...o } = c;
    const bild = b && (duellId ? await ladeBild(duellId, b) : b);
    if (b && !bild) toast('Ein Bild liess sich nicht laden und fehlt in der Datei.', 5000);
    return bild ? { ...o, bild } : o;
  }));
  const obj = { format: 'lernkarten-v1', titel: $('titel').value.trim(), modus: MODI[m.modus] ? m.modus : STANDARD_MODUS, teams: m.teams || STANDARD_TEAMS, anzahl: ANZAHLEN.includes(m.anzahl) ? m.anzahl : STANDARD_ANZAHL, zeit: ZEITEN.includes(m.zeit) ? m.zeit : STANDARD_ZEIT, fuellen: !!m.fuellen, karten };
  lade('lernkarten-' + (obj.titel.toLowerCase().replace(/[^a-z0-9äöü]+/gi, '-').replace(/^-|-$/g, '') || 'export') + '.json', JSON.stringify(obj, null, 2), 'application/json');
});
/* Fremde Daten (Datei oder Vorlagen-Link) prüfen → Entwurf oder null */
function entwurfAusObjekt(x, ersatzTitel) {
  if (!x || !Array.isArray(x.karten)) return null;
  const liste = x.karten.map(c => c && typeof c === 'object' ? c : {}).map(c => ({ f: bereinigeText(c.f).slice(0, MAX_FRAGE), a: bereinigeText(c.a).slice(0, MAX_ANTWORT), w: (Array.isArray(c.w) ? c.w : []).slice(0, MAX_FALSCH).map(t => bereinigeText(t).slice(0, MAX_ANTWORT)), bild: gueltigesBild(c.bild) ? c.bild : null })).filter(c => c.f && c.a).slice(0, MAX_KARTEN);
  let n = 0;
  const bilder = liste.map((c, i) => c.bild && n++ < MAX_BILDER ? { f: c.f, i, b: c.bild, aktiv: true } : null).filter(Boolean);
  return { ...(bilder.length ? { bilder: { n: liste.length, liste: bilder } } : {}), titel: String(x.titel || ersatzTitel).slice(0, MAX_TITEL), vorlage: 'eigene', karten: kartenAlsText(liste), modus: MODI[x.modus] ? x.modus : STANDARD_MODUS, teams: x.teams >= 2 && x.teams <= 6 ? x.teams : STANDARD_TEAMS, anzahl: ANZAHLEN.includes(x.anzahl) ? x.anzahl : STANDARD_ANZAHL, zeit: ZEITEN.includes(x.zeit) ? x.zeit : STANDARD_ZEIT, fuellen: !!x.fuellen };
}
$('duell-import').addEventListener('click', () => $('import-datei').click());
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
      neu = entwurfAusObjekt(x, dateiName);
    } catch (e) {
      /* Textdatei oder CSV: «Frage; richtige Antwort; falsch 1; falsch 2; falsch 3» pro Zeile */
      const k = kartenAusText(text);
      if (k.karten.length) neu = { titel: dateiName, vorlage: 'eigene', karten: kartenAlsText(k.karten), modus: STANDARD_MODUS, teams: STANDARD_TEAMS, anzahl: STANDARD_ANZAHL, zeit: STANDARD_ZEIT };
    }
    const n = neu ? kartenAusText(neu.karten).karten.length : 0;
    if (!n) return toast('In dieser Datei wurden keine Karten gefunden (Frage und Antwort mit Semikolon trennen).');
    if (!duellId && $('karten').value.trim() !== '' && !confirm('Den aktuellen Entwurf durch die Datei ersetzen?')) return;
    try { localStorage.setItem(ENTWURF, JSON.stringify(neu)); } catch (e) {}
    if (duellId) location.hash = ''; else ladeEntwurf();
    toast('Importiert als neuer Entwurf: ' + mz(n, 'Karte', 'Karten') + '.');
  };
  leser.readAsText(datei);
});
$('duell-loeschen').addEventListener('click', () => {
  if (!duellId) {
    if (confirm('Den Entwurf verwerfen?')) { localStorage.removeItem(ENTWURF); ladeEntwurf(); zeichneListe(); }
    return;
  }
  loescheMit(meineDuelle().find(x => x.id === duellId) || { id: duellId, titel: $('titel').value });
});
$('beamer-btn').addEventListener('click', oeffneBeamer);
$('offen-btn').addEventListener('click', () => setze({ gesperrt: false }));
$('zu-btn').addEventListener('click', () => setze({ gesperrt: true }));
$('hell-btn').addEventListener('click', () => setze({ darstellung: 'hell' }));
$('dunkel-btn').addEventListener('click', () => setze({ darstellung: 'dunkel' }));
$('leitung-btn').addEventListener('click', kopiereLeitungsLink);
$('liste-btn').addEventListener('click', exportiereKarten);
$('vorlage-csv').addEventListener('click', () => lade('Lernkarten-Vorlage.csv', vorlageAlsCsv(), 'text/csv;charset=utf-8'));
$('fuellen').addEventListener('change', () => setze({ fuellen: $('fuellen').checked }));
$('pdf-btn').addEventListener('click', exportierePdf);
$('haupt-btn').addEventListener('click', hauptAktion);
$('beenden-btn').addEventListener('click', () => { if (confirm('Die Runde jetzt beenden und die Auswertung zeigen?')) live.ergaenze('lauf', { phase: 'ende' }); });
$('teams-reset').addEventListener('click', () => {
  const n = spielerListe(stand).length;
  if (!n) return toast('Es hat noch niemand ein Team gewählt.');
  if (!confirm('Alle ' + n + ' Teamzuteilungen entfernen? Alle wählen danach ihr Team neu.')) return;
  live.schreibe('spieler', null);
});
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') $('overlay').classList.remove('offen');
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  if (!duellId || /INPUT|TEXTAREA|SELECT|BUTTON/.test(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); hauptAktion(); }
});
window.addEventListener('hashchange', start);

/* Auswahlfelder */
Object.entries(MODI).forEach(([id, m]) => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.modus = id;
  b.textContent = m.name;
  b.addEventListener('click', () => setze({ modus: id }));
  $('modi').appendChild(b);
});
for (let n = 2; n <= 6; n++) {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.n = n;
  b.textContent = n;
  b.addEventListener('click', () => setze({ teams: n }));
  $('teamzahl').appendChild(b);
}
ANZAHLEN.forEach(n => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.n = n;
  b.textContent = n || 'Alle';
  b.addEventListener('click', () => setze({ anzahl: n }));
  $('anzahlen').appendChild(b);
});
ZEITEN.forEach(n => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.n = n;
  b.textContent = n + ' s';
  b.addEventListener('click', () => setze({ zeit: n }));
  $('zeiten').appendChild(b);
});
DUELL_VORLAGEN.forEach(v => {
  const b = document.createElement('button');
  b.className = 'vorlage';
  b.dataset.vorlage = v.id;
  b.innerHTML = '<b></b><small></small>';
  b.querySelector('b').textContent = v.name;
  b.querySelector('small').textContent = v.text;
  b.addEventListener('click', () => {
    if (duellId) return;
    if (entwurf.karten.trim() && entwurf.vorlage === 'eigene' && v.karten && !confirm('Die eigenen Karten durch die Vorlage «' + v.name + '» ersetzen?')) return;
    entwurf.vorlage = v.id;
    entwurf.karten = v.karten;
    delete entwurf.bilder;
    /* Titel folgt der Vorlage, ausser er wurde selbst geschrieben */
    if (!entwurf.titel.trim() || DUELL_VORLAGEN.some(x => x.name === entwurf.titel.trim())) { entwurf.titel = v.karten ? v.name : ''; $('titel').value = entwurf.titel; }
    speichereEntwurf();
    $('karten').value = entwurf.karten;
    if (!v.karten) $('karten').focus();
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

async function start() {
  const m = location.hash.match(/d=([a-z0-9]{12})/);
  const k = location.hash.match(/k=([a-z0-9]{16,40})/);
  if (m && k) {
    /* Steuerungs-Link: Rechte für diesen Browser holen, Schlüssel aus der Adresse entfernen */
    history.replaceState(null, '', '#d=' + m[1]);
    try {
      if (await werdeLeitung(m[1], k[1])) {
        merkeDuell(m[1], (meineDuelle().find(u => u.id === m[1]) || {}).titel || '', k[1]);
        toast('Du leitest jetzt dieses Duell.');
      } else toast('Dieser Steuerungs-Link ist ungültig oder das Duell gibt es nicht mehr.');
    } catch (e) { toast('Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  if (m) ladeDuell(m[1]); else ladeEntwurf();
  zeichneListe();
}

/* ── Entwurf (vor dem Erstellen, nur in diesem Browser) ───── */
function ladeEntwurf() {
  trenneLive();
  $('erstellen-btn').disabled = false;
  duellId = null;
  gedaechtnis = null;
  try { entwurf = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) {}
  if (!entwurf || typeof entwurf !== 'object' || typeof entwurf.karten !== 'string') {
    const v = DUELL_VORLAGEN[1];
    entwurf = { titel: v.name, vorlage: v.id, karten: v.karten, modus: STANDARD_MODUS, teams: STANDARD_TEAMS, anzahl: STANDARD_ANZAHL, zeit: STANDARD_ZEIT };
  }
  $('titel').value = entwurf.titel || '';
  $('karten').value = entwurf.karten || '';
  zeigeTeilen();
  zeichneEinstellungen();
  zeichneSpiel();
}
const speichereEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

function trenneLive() {
  gedaechtnis = null;
  if (live) live.trenne();
  live = null;
  istLeitung = false;
  stand = { meta: null, spieler: {}, lauf: null, antw: {} };
}

/* ── Duell laden und live verfolgen (Kontrollzentrum) ─────── */
function ladeDuell(id) {
  trenneLive();
  duellId = id;
  let erstes = true;
  zeigeTeilen();
  live = verbinde(id, {
    beiAenderung: baum => {
      if (duellId !== id) return;
      stand = { meta: baum.meta || null, spieler: baum.spieler || {}, lauf: baum.lauf || null, antw: baum.antw || {} };
      if (!stand.meta) {
        if (erstes) { toast('Dieses Duell gibt es nicht mehr.'); vergissDuell(id); location.hash = ''; }
        return;
      }
      if (erstes) {
        erstes = false;
        meineKennung().then(ich => binLeitung(id, stand.meta, ich)).then(ok => {
          if (duellId !== id) return;
          istLeitung = ok;
          $('keine-leitung').hidden = ok;
          if (ok) { verlaengere(); if (!meineDuelle().some(u => u.id === id && u.titel)) { merkeDuell(id, stand.meta.titel); zeichneListe(); } }
          if (ok && stand.meta && !stand.meta.code) vergebeKurzcode('duell', id, 'duelle/' + id, schreibeWurzel).catch(() => {});
        }).catch(() => {});
      }
      merkeBilder();
      if (document.activeElement !== $('titel')) $('titel').value = stand.meta.titel || '';
      if (document.activeElement !== $('karten')) $('karten').value = kartenAlsText(kartenListe(stand.meta).map(([, c]) => c));
      zeigeCode();
      zeichneEinstellungen();
      zeichneSpiel();
    },
    beiStatus: (text, ok) => { if (!ok) { $('gespeichert').innerHTML = '<span class="ic ic-warnung" aria-hidden="true"></span> '; $('gespeichert').append(text); } }
  });
}

/* Aktuelle Einstellungen, egal ob Entwurf oder live */
const einst = () => duellId ? (stand.meta || {}) : entwurf;

async function setze(werte) {
  if (!duellId) { Object.assign(entwurf, werte); speichereEntwurf(); zeichneEinstellungen(); return; }
  if (!live || !stand.meta) return;
  const ok = await live.ergaenze('meta', werte);
  $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
}

function titelGeaendert() {
  if (!duellId) { entwurf.titel = $('titel').value; speichereEntwurf(); return; }
  $('gespeichert').textContent = '…';
  clearTimeout(speicherTimer);
  const id = duellId;
  speicherTimer = setTimeout(async () => {
    if (!live || duellId !== id) return;
    const titel = $('titel').value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
    await setze({ titel: titel || 'Lernkarten-Duell' });
    merkeDuell(id, titel);
    zeichneListe();
  }, 600);
}

/* Karten bearbeiten: im Entwurf immer, live solange keine Frage läuft */
const kartenGesperrt = () => !!duellId && laeuft(laufStand(stand));
function kartenGeaendert() {
  if (!duellId) {
    entwurf.karten = $('karten').value;
    entwurf.vorlage = 'eigene';
    speichereEntwurf();
    zeichneEinstellungen();
    return;
  }
  if (kartenGesperrt()) return;
  $('gespeichert').textContent = '…';
  clearTimeout(kartenTimer);
  const id = duellId;
  kartenTimer = setTimeout(async () => {
    if (!live || duellId !== id || kartenGesperrt()) return;
    const k = kartenAusText($('karten').value);
    if (!k.karten.length) return zeichneEinstellungen();
    /* ersetzt den ganzen Zweig, damit gelöschte Karten verschwinden */
    const ok = await live.schreibe('meta/karten', kartenObjekt(mitBildern(k.karten)));
    $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
    zeichneEinstellungen();
  }, 800);
}

function zeichneEinstellungen() {
  const m = einst();
  const modus = MODI[m.modus] ? m.modus : STANDARD_MODUS;
  const teams = m.teams >= 2 && m.teams <= 6 ? m.teams : STANDARD_TEAMS;
  const anzahl = ANZAHLEN.includes(m.anzahl) ? m.anzahl : STANDARD_ANZAHL;
  const zeit = ZEITEN.includes(m.zeit) ? m.zeit : STANDARD_ZEIT;
  const text = duellId ? kartenListe(stand.meta).map(([, c]) => c) : kartenAusText(entwurf.karten).karten;
  const gelesen = kartenAusText($('karten').value);
  $('modi').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.modus === modus));
  $('modus-info').textContent = MODI[modus].info;
  $('fuellen-teil').style.display = modus === 'wahl' ? 'flex' : 'none';
  $('fuellen').checked = !!m.fuellen;
  if (duellId) {
    const qrAn = m.qr !== false;
    $('qr-beamer-btn').setAttribute('aria-pressed', qrAn);
    $('qr-beamer-text').textContent = qrAn ? 'QR-Code auf Beamer ausblenden' : 'QR-Code auf Beamer einblenden';
    $('qr-beamer-btn').querySelector('.ic').className = 'ic ' + (qrAn ? 'ic-auge-zu' : 'ic-auge');
  }
  $('teamzahl').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.n) === teams));
  $('anzahlen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.n) === anzahl));
  $('zeiten').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.n) === zeit));
  $('zeit-teil').style.opacity = modus === 'selbst' ? .5 : 1;
  $('karten').readOnly = kartenGesperrt();
  $('anzahl').textContent = text.length;
  document.querySelectorAll('.vorlage').forEach(b => {
    b.setAttribute('aria-pressed', !duellId && m.vorlage === b.dataset.vorlage);
    b.disabled = !!duellId;
  });
  const teile = [];
  if (kartenGesperrt()) teile.push('Während einer Frage lassen sich die Karten nicht ändern.');
  else if (text.length < MIN_KARTEN) teile.push('Für ein Duell braucht es mindestens ' + MIN_KARTEN + ' Karten (jetzt ' + text.length + '), besser 10 oder mehr.');
  else teile.push(mz(text.length, 'Karte', 'Karten') + '' + '.');
  if (modus === 'wahl' && !m.fuellen) {
    const ohne = text.filter(c => !(c.w || []).some(Boolean)).length;
    if (ohne) teile.push(mz(ohne, 'Karte hat', 'Karten haben') + ' keine falsche Antwort und kommt bei der Mehrfachauswahl nicht dran.');
  }
  if (gelesen.uebersprungen) teile.push(mz(gelesen.uebersprungen, 'Zeile ohne', 'Zeilen ohne') + ' Antwort oder Frage wird übersprungen.');
  if (text.length > MAX_KARTEN) teile.push('Nur die ersten ' + MAX_KARTEN + ' Karten werden verwendet.');
  $('karten-hint').textContent = teile.join(' ');
  zeichneBilder();
  if (!duellId) return;
  $('offen-btn').setAttribute('aria-pressed', !m.gesperrt);
  $('zu-btn').setAttribute('aria-pressed', !!m.gesperrt);
  $('hell-btn').setAttribute('aria-pressed', m.darstellung !== 'dunkel');
  $('dunkel-btn').setAttribute('aria-pressed', m.darstellung === 'dunkel');
  $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === (m.frist || 'nie')));
  const f = FRISTEN.find(x => x.id === m.frist);
  $('frist-info').textContent = m.ablauf && f
    ? 'Wird nach ' + f.name.replace('Monate', 'Monaten') + ' ohne Öffnen gelöscht (zurzeit am '
      + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ').'
    : 'Bleibt, bis du es löschst.';
}

/* ── Bilder zu den Fragen ─────────────────────────────────── */
let gedaechtnis = null;      // Zuordnung im geladenen Duell, auch für kurz verschwundene Zeilen
const bekannteBilder = () => duellId ? gedaechtnis : entwurf.bilder;
function merkeBilder() {
  const karten = kartenListe(stand.meta).map(([, c]) => c);
  const neu = karten.map((c, i) => c.b ? { f: c.f, i, b: c.b, aktiv: true } : null).filter(Boolean);
  const alt = ((gedaechtnis && gedaechtnis.liste) || []).filter(x => !neu.some(y => bildPlatz(y.b) === bildPlatz(x.b))).map(x => ({ ...x, aktiv: false }));
  gedaechtnis = { n: karten.length, liste: neu.concat(alt) };
}
/* Karten aus dem Text mit ihren Bildern; merkt sich die neue Zuordnung */
function mitBildern(karten) {
  const o = ordneBilder(karten, bekannteBilder());
  karten.forEach((c, i) => { if (o.werte[i]) c.b = o.werte[i]; });
  if (duellId) gedaechtnis = o.bekannt;
  else if (entwurf.bilder) { entwurf.bilder = o.bekannt; speichereEntwurf(); }
  return karten;
}
/* b ist im Entwurf das Bild selbst, im Duell dessen Kennung */
function aktuelleKarten() {
  if (duellId) return kartenListe(stand.meta).map(([, c]) => c);
  return mitBildern(kartenAusText(entwurf.karten).karten);
}

let bilderSig = null, bildZiel = null;
function zeichneBilder() {
  const karten = duellId ? kartenListe(stand.meta).map(([, c]) => c) : aktuelleKarten();
  const anzahl = karten.filter(c => c.b).length;
  const teilen = document.querySelector('.vt-knopf');
  if (teilen) teilen.disabled = anzahl > 0;
  $('teilen-hinweis').hidden = !anzahl;
  $('bilder-teil').hidden = !karten.length;
  $('bilder-zahl').textContent = anzahl;
  const sig = JSON.stringify([duellId, kartenGesperrt(), karten.map(c => [c.f, c.b && c.b.slice(-40), c.b && c.b.length])]);
  if (sig === bilderSig) return;
  bilderSig = sig;
  $('bilder-liste').replaceChildren(...karten.map((c, i) => {
    const z = el('div', 'bild-zeile');
    z.append(el('b', null, i + 1), el('span', null, c.f));
    const knopf = el('button', 'btn btn-sec btn-klein', c.b ? '✕' : '＋ Bild');
    knopf.type = 'button';
    knopf.disabled = kartenGesperrt() || (!c.b && anzahl >= MAX_BILDER);
    if (c.b) {
      const img = duellId ? bildElement(duellId, c.b, 'bild-klein') : Object.assign(el('img', 'bild-klein'), { src: c.b, alt: 'Bild zur Frage' });
      z.append(img);
      knopf.title = 'Bild entfernen';
      knopf.setAttribute('aria-label', 'Bild zu Frage ' + (i + 1) + ' entfernen');
      knopf.addEventListener('click', () => entferneBild(c.b));
    } else knopf.addEventListener('click', () => { bildZiel = { id: duellId, i, f: c.f }; $('bild-datei').click(); });
    z.append(knopf);
    return z;
  }));
}
$('bild-datei').accept = BILD_TYPEN;
$('bild-datei').addEventListener('change', async ev => {
  const datei = ev.target.files && ev.target.files[0], ziel = bildZiel;
  ev.target.value = '';
  if (!datei || !ziel) return;
  let daten;
  try { daten = await verkleinereBild(datei); }
  catch (e) { return toast(/hei[cf]$/i.test(datei.name) ? 'HEIC kann dieser Browser nicht lesen. Bitte als JPG speichern.' : 'Dieses Bild lässt sich nicht lesen. Erlaubt: JPG, PNG, WebP, GIF.', 6000); }
  if (duellId !== ziel.id) return;
  const karten = duellId ? kartenListe(stand.meta).map(([, c]) => c) : aktuelleKarten();
  const i = karten[ziel.i] && karten[ziel.i].f === ziel.f ? ziel.i : karten.findIndex(c => c.f === ziel.f);
  if (i < 0 || kartenGesperrt()) return toast('Die Karte hat sich geändert. Bitte nochmals versuchen.');
  if (!duellId) {
    const alle = (entwurf.bilder && entwurf.bilder.liste || []).filter(x => x.i !== i || x.f !== ziel.f);
    entwurf.bilder = { n: karten.length, liste: alle.concat({ f: ziel.f, i, b: daten, aktiv: true }) };
    try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); }
    catch (e) { entwurf.bilder.liste.pop(); toast('Kein Platz mehr im Browser für dieses Bild.'); }
    return zeichneEinstellungen();
  }
  const belegt = new Set(karten.filter(c => c.b).map(c => bildPlatz(c.b)));
  const platz = [...Array(MAX_BILDER).keys()].find(n => !belegt.has(String(n)));
  if (platz === undefined) return toast('Höchstens ' + MAX_BILDER + ' Bilder pro Duell.');
  const b = platz + '.' + neueId(6), id = duellId;
  $('gespeichert').textContent = '…';
  try { await schreibeWurzel({ [bildPfad(id, b)]: daten }); }
  catch (e) { $('gespeichert').textContent = ''; return toast('Bild nicht gespeichert (' + e.message + ').', 5000); }
  if (duellId !== id) return;
  bildSpeicher.set(id + '/' + b, Promise.resolve(daten));
  karten[i].b = b;
  await speichereKarten(karten);
});
async function speichereKarten(karten) {
  const ok = await live.schreibe('meta/karten', kartenObjekt(karten));
  $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
  zeichneEinstellungen();
}
async function entferneBild(b) {
  if (kartenGesperrt()) return;
  const ohne = bekannt => bekannt && { n: bekannt.n, liste: bekannt.liste.filter(x => x.b !== b) };
  if (!duellId) { entwurf.bilder = ohne(entwurf.bilder); speichereEntwurf(); return zeichneEinstellungen(); }
  gedaechtnis = ohne(gedaechtnis);
  const karten = kartenListe(stand.meta).map(([, c]) => { if (c.b === b) delete c.b; return c; });
  const id = duellId;
  await speichereKarten(karten);
  schreibeWurzel({ [bildPfad(id, b)]: null }).catch(() => {});
}

/* ── Spiel steuern ────────────────────────────────────────── */
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

function zeichneSpiel() {
  $('spiel-box').hidden = !duellId || !stand.meta;
  if (!duellId || !stand.meta) return;
  const l = laufStand(stand);
  const meta = stand.meta;
  const karten = new Map(kartenListe(meta));
  const w = auswerten(stand);
  const fs = frageStand(stand);
  const karte = l.k !== null ? karten.get(l.k) : null;
  $('beenden-btn').hidden = !laeuft(l);
  $('haupt-btn').disabled = !istLeitung;
  /* Statuszeile und Hauptknopf je Abschnitt der Runde */
  let gross = '', klein = '', haupt = '', hint = '';
  if (l.phase === 'bereit') {
    gross = 'Bereit zum Start';
    klein = mz(w.personen, 'Person', 'Personen') + ' in Teams';
    haupt = 'Runde starten';
    hint = karten.size < MIN_KARTEN ? 'Es braucht mindestens ' + MIN_KARTEN + ' Karten.' : 'Zeige den Beamer und lass alle Personen ein Team wählen. Dann startest du die Runde.';
    $('haupt-btn').disabled = !istLeitung || karten.size < MIN_KARTEN;
  } else if (l.phase === 'frage') {
    gross = 'Frage ' + (l.nr + 1) + ' von ' + l.n;
    klein = l.m === 'selbst' ? 'Antwort wird gezeigt, wenn du es sagst' : fs.geantwortet + ' von ' + fs.personen + ' geantwortet';
    haupt = l.m === 'selbst' ? 'Antwort zeigen' : 'Jetzt auflösen';
    hint = l.m === 'selbst' ? 'Gib den Teams Zeit zum Überlegen, dann zeigst du die Antwort.' : 'Die Frage wird automatisch aufgelöst, sobald die Zeit abläuft oder alle geantwortet haben.';
  } else if (l.phase === 'aufloesung') {
    gross = 'Frage ' + (l.nr + 1) + ' von ' + l.n + ' · aufgelöst';
    klein = l.m === 'selbst' ? fs.gewusst + ' von ' + fs.personen + ' gewusst' : fs.richtig + ' von ' + fs.personen + ' richtig';
    haupt = l.nr + 1 < l.n ? 'Nächste Frage' : 'Zur Auswertung';
    hint = l.m === 'selbst' ? 'Die Teilnehmenden melden jetzt «gewusst» oder «nicht gewusst».' : 'Auf dem Beamer sehen alle die richtige Antwort.';
  } else {
    gross = 'Runde beendet';
    klein = mz(w.fertig, 'Frage', 'Fragen') + ' gespielt';
    haupt = 'Neue Runde';
    hint = 'Neue Runde löscht die Antworten. Vorher exportieren, falls nötig.';
  }
  $('status-gross').textContent = gross;
  $('status-klein').textContent = klein;
  $('haupt-btn').textContent = haupt;
  $('haupt-hint').textContent = hint;
  const zeigeFrage = (l.phase === 'frage' || l.phase === 'aufloesung') && karte;
  $('aktuelle').hidden = !zeigeFrage;
  if (zeigeFrage) {
    $('aktuelle-f').textContent = karte.f;
    const alt = $('aktuelle').querySelector('.bild-aktuell');
    const sig = karte.b || '';
    if ((alt ? alt.dataset.b : '') !== sig) {
      if (alt) alt.remove();
      if (sig) { const img = bildElement(duellId, sig, 'bild-aktuell'); img.dataset.b = sig; $('aktuelle-f').after(img); }
    }
    $('aktuelle-a').hidden = false;
    $('aktuelle-a').innerHTML = '';
    $('aktuelle-a').append('Antwort: ', el('b', null, loesungAnzeige(karte.a)));
  }
  /* Teams */
  const tb = $('teams');
  tb.innerHTML = '';
  w.teams.forEach(t => {
    const c = el('div', 'team-chip');
    const punkt = el('i');
    punkt.style.setProperty('--c', t.farbe);
    c.append(punkt, el('b', null, teamName(t.n)), el('span', null, mz(t.personen, 'Person', 'Personen') + (w.fertig ? ' · Ø ' + zahlText(t.schnitt) : '')));
    tb.appendChild(c);
  });
  /* Wertung */
  $('wertung').hidden = !w.fertig;
  const rl = $('rangliste');
  rl.innerHTML = '';
  const maxS = Math.max(1, ...w.rang.map(t => t.schnitt));
  w.rang.forEach(t => {
    const r = el('div', 'rang');
    const name = el('span', 'name');
    const punkt = el('i');
    punkt.style.setProperty('--c', t.farbe);
    name.append(punkt, teamName(t.n));
    const bahn = el('div', 'bahn');
    const fuell = el('i');
    fuell.style.width = Math.max(t.schnitt ? 3 : 0, Math.round(t.schnitt / maxS * 100)) + '%';
    bahn.appendChild(fuell);
    r.append(el('span', 'platz', t.rang), name, el('span', 'wert', 'Ø ' + zahlText(t.schnitt)), bahn,
      el('span', 'klein', mz(t.punkte, 'Punkt', 'Punkte') + ' · ' + mz(t.personen, 'Person', 'Personen')));
    rl.appendChild(r);
  });
  const sb = $('schwer');
  sb.innerHTML = '';
  $('schwer-label').hidden = !w.schwer.length;
  w.schwer.slice(0, 5).forEach(c => {
    const z = el('div', 'z');
    z.append(el('b', null, c.f), el('span', 'n', c.richtig + ' / ' + c.antworten + ' richtig'), el('small', null, loesungAnzeige(c.a)));
    sb.appendChild(z);
  });
  $('teams-reset').disabled = !w.personen;
  /* Alle haben geantwortet: kurz warten, dann auflösen */
  if (istLeitung && l.phase === 'frage' && l.m !== 'selbst' && fs.personen > 0 && fs.geantwortet >= fs.personen) {
    const schluessel = l.runde + ':' + l.q;
    if (!erledigt.has(schluessel)) { erledigt.add(schluessel); setTimeout(() => { const j = laufStand(stand); if (j.phase === 'frage' && j.q === l.q) live.ergaenze('lauf', { phase: 'aufloesung' }); }, 900); }
  }
}

/* Zeit der laufenden Frage: Anzeige und Auflösung bei Ablauf */
setInterval(() => {
  if (!duellId || !stand.meta) return;
  const l = laufStand(stand);
  if (l.phase !== 'frage' || l.m === 'selbst' || !l.dauer) { if ($('status-klein').dataset.rest) { delete $('status-klein').dataset.rest; zeichneSpiel(); } return; }
  const rest = Math.max(0, Math.ceil((l.start + l.dauer * 1000 - Date.now()) / 1000));
  const fs = frageStand(stand);
  $('status-klein').dataset.rest = rest;
  $('status-klein').textContent = 'noch ' + rest + ' s · ' + fs.geantwortet + ' von ' + fs.personen + ' geantwortet';
  const schluessel = l.runde + ':' + l.q;
  if (rest <= 0 && istLeitung && !erledigt.has(schluessel)) { erledigt.add(schluessel); live.ergaenze('lauf', { phase: 'aufloesung' }); }
}, 250);

function hauptAktion() {
  if (!duellId || !live || !istLeitung || !stand.meta) return;
  const l = laufStand(stand);
  if (l.phase === 'bereit') return starteRunde();
  if (l.phase === 'frage') return void live.ergaenze('lauf', { phase: 'aufloesung' });
  if (l.phase === 'aufloesung') {
    if (l.nr + 1 < l.n) return schreibeFrage(l.reihe, l.nr + 1, l.runde);
    return void live.ergaenze('lauf', { phase: 'ende', nr: l.n });
  }
  neueRunde(l);
}

async function neueRunde(l) {
  await live.schreibe('antw', null);
  await live.schreibe('lauf', { phase: 'bereit', runde: l.runde + 1 });
}

async function starteRunde() {
  const l = laufStand(stand);
  const karten = kartenListe(stand.meta);
  if (karten.length < MIN_KARTEN) return toast('Es braucht mindestens ' + MIN_KARTEN + ' Karten.');
  const a = stand.meta.anzahl;
  const n = ANZAHLEN.includes(a) && a > 0 ? Math.min(a, karten.length) : karten.length;
  const modus = MODI[stand.meta.modus] ? stand.meta.modus : STANDARD_MODUS;
  const geeignet = modus === 'wahl' ? karten.filter(([i]) => ziehOptionen(karten, i, 4, !!stand.meta.fuellen).length >= 2) : karten;
  if (geeignet.length < 1) return toast('Für die Mehrfachauswahl braucht es falsche Antworten. Trage sie in die Karten ein oder ergänze sie aus den anderen Karten.');
  if (geeignet.length < karten.length) toast(mz(karten.length - geeignet.length, 'Karte ohne', 'Karten ohne') + ' falsche Antwort ' + (karten.length - geeignet.length === 1 ? 'wird' : 'werden') + ' übersprungen.');
  const reihe = mischen(geeignet.map(([i]) => i)).slice(0, Math.min(n, geeignet.length));
  const runde = l.runde + 1;
  await live.schreibe('antw', null);
  schreibeFrage(reihe, 0, runde);
}

function schreibeFrage(reihe, nr, runde) {
  const meta = stand.meta;
  const karten = kartenListe(meta);
  const modus = MODI[meta.modus] ? meta.modus : STANDARD_MODUS;
  const k = reihe[nr];
  const lauf = { runde, phase: 'frage', nr, q: String(nr), reihe: reihe.join(','), k, m: modus, dauer: modus === 'selbst' ? 0 : (ZEITEN.includes(meta.zeit) ? meta.zeit : STANDARD_ZEIT), start: Date.now() };
  if (modus === 'wahl') {
    const opt = ziehOptionen(karten, k, 4, !!meta.fuellen);
    if (opt.length >= 2) lauf.opt = opt.join(',');
    else lauf.m = 'eingabe';   // Karte ohne falsche Antworten (nach Änderung der Karten): freie Eingabe
  }
  live.schreibe('lauf', lauf);
}

/* ── Erstellen und Teilen ─────────────────────────────────── */
async function erstelle() {
  const titel = $('titel').value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);
  if (!titel) { $('titel').focus(); return toast('Bitte zuerst einen Titel eingeben, z. B. das Thema.'); }
  const liste = kartenAusText(entwurf.karten).karten;
  if (liste.length < MIN_KARTEN) { $('karten').focus(); return toast('Für ein Duell braucht es mindestens ' + MIN_KARTEN + ' Karten (jetzt ' + liste.length + ').'); }
  if ($('erstellen-btn').disabled) return;   // Doppelklick: nur ein Duell anlegen
  $('erstellen-btn').disabled = true;
  let ich;
  try { ich = await meineKennung(); } catch (e) { $('erstellen-btn').disabled = false; return toast(e.message); }
  const id = neueId(12);
  const frist = FRISTEN.find(f => f.id === STANDARD_FRIST);
  const jetzt = Date.now();
  /* Bilder auf die Plätze 0–19 verteilen; die Karte merkt sich Platz und Version */
  const bilder = {};
  let platz = 0;
  const mitBild = ordneBilder(liste, entwurf.bilder).werte;
  liste.forEach((c, i) => {
    if (!mitBild[i] || platz >= MAX_BILDER) return;
    c.b = platz + '.' + neueId(6);
    bilder['duell-bilder/' + id + '/' + platz++] = mitBild[i];
  });
  const m = {
    titel, owner: ich, t: jetzt, gesperrt: false, karten: kartenObjekt(liste),
    modus: MODI[entwurf.modus] ? entwurf.modus : STANDARD_MODUS,
    teams: entwurf.teams >= 2 && entwurf.teams <= 6 ? entwurf.teams : STANDARD_TEAMS,
    anzahl: ANZAHLEN.includes(entwurf.anzahl) ? entwurf.anzahl : STANDARD_ANZAHL,
    zeit: ZEITEN.includes(entwurf.zeit) ? entwurf.zeit : STANDARD_ZEIT,
    fuellen: !!entwurf.fuellen, qr: true,
    darstellung: 'hell', frist: frist.id, ablauf: jetzt + frist.ms
  };
  const k = neueId(24);
  const aenderungen = { ...bilder, ['duelle/' + id + '/meta']: m, ['duell-ablauf/' + id]: m.ablauf, ['duell-geheim/' + id]: k };
  try {
    /* Mit Kurzcode; ist der Code schon vergeben, lehnt die Datenbank ab und es gibt einen neuen */
    for (let versuch = 0; ; versuch++) {
      delete aenderungen['kurzcodes/' + m.code];
      m.code = neuerKurzcode();
      aenderungen['kurzcodes/' + m.code] = { typ: 'duell', id };
      try { await schreibeWurzel(aenderungen); break; }
      catch (e) { if (versuch >= 4) throw e; }
    }
    merkeDuell(id, titel, k);
    merkeDuellCode(id, m.code);
    localStorage.removeItem(ENTWURF);
    location.hash = 'd=' + id;
  } catch (e) {
    toast('Duell konnte nicht erstellt werden (' + e.message + ').');
    $('erstellen-btn').disabled = false;
  }
  /* Bei Erfolg bleibt der Knopf gesperrt, bis wieder ein Entwurf geladen wird */
}

const duellLink = id => new URL('duell.html?d=' + id, location.href).href;
const uebenLink = id => new URL('ueben.html?d=' + id, location.href).href;

function zeigeTeilen() {
  $('vor-erstellen').hidden = !!duellId;
  $('nach-erstellen').hidden = !duellId;
  $('steuerung').hidden = !duellId;
  $('gespeichert').textContent = '';
  $('keine-leitung').hidden = true;
  if (!duellId) return;
  const link = duellLink(duellId);
  $('link-feld').textContent = link;
  $('oeffnen-btn').href = link;
  $('qr-bild').innerHTML = '';
  $('qr-bild').appendChild(qrBild(link));
  zeigeCode();
}

/* Kurzcode für den Beitritt ohne QR-Code (z. B. am Laptop) */
function zeigeCode() {
  const code = duellId && stand.meta && stand.meta.code;
  $('code-feld').hidden = !code;
  if (!code) return;
  $('code-wert').textContent = code;
  $('code-adresse').textContent = kurzcodeAdresse();
  merkeDuellCode(duellId, code);
}

function zeigeOverlayCode(code) {
  const e = $('overlay-code');
  e.hidden = !code;
  $('overlay').classList.toggle('mit-code', !!code);
  if (!code) return;
  e.innerHTML = '';
  const b = document.createElement('b');
  b.textContent = code;
  e.append('Code auf ' + kurzcodeAdresse(), b);
}

function qrBild(link) { return qrBildFuer(link, 'zum Lernkarten-Duell'); }

function zeigeGross() {
  $('overlay-titel').textContent = $('titel').value.trim() || 'Lernkarten-Duell';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(duellLink(duellId)));
  zeigeOverlayCode((stand.meta && stand.meta.code) || null);
  $('overlay').classList.add('offen');
}

async function kopiere() {
  try { await navigator.clipboard.writeText(duellLink(duellId)); toast('Link kopiert.'); }
  catch (e) { toast('Kopieren nicht möglich – Link bitte markieren und kopieren.'); }
}
async function kopiereUeben() {
  try { await navigator.clipboard.writeText(uebenLink(duellId)); toast('Übungslink kopiert.'); }
  catch (e) { prompt('Übungslink:', uebenLink(duellId)); }
}

function oeffneBeamer() {
  const w = window.open(duellLink(duellId) + '&beamer=1', 'duell-beamer-' + duellId, 'popup,width=1280,height=800');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  w.focus();
  toast('Beamer-Fenster geöffnet. Zieh es auf den Beamer.');
}

/* Frist ab jetzt neu setzen */
async function setzeFrist(f, still) {
  if (!duellId) return;
  const ablauf = f.ms ? Date.now() + f.ms : null;
  try {
    await schreibeWurzel({ ['duelle/' + duellId + '/meta/frist']: f.id, ['duelle/' + duellId + '/meta/ablauf']: ablauf, ['duell-ablauf/' + duellId]: ablauf });
  } catch (e) { if (!still) toast('Nicht gespeichert (' + e.message + ').'); }
}

/* Beim Öffnen im Kontrollzentrum beginnt die Frist neu (höchstens einmal am Tag) */
function verlaengere() {
  const m = stand.meta;
  const f = FRISTEN.find(x => x.id === m.frist);
  if (f && f.ms && m.ablauf && Date.now() + f.ms - m.ablauf > 864e5) setzeFrist(f, true);
}

async function kopiereLeitungsLink() {
  let k = schluesselVon(duellId);
  if (!k) {
    k = neueId(24);
    try { await schreibeWurzel({ ['duell-geheim/' + duellId]: k }); }
    catch (e) { return toast('Für dieses Duell lässt sich hier kein Steuerungs-Link erstellen.'); }
    merkeDuell(duellId, stand.meta && stand.meta.titel, k);
  }
  const link = new URL('./#d=' + duellId + '&k=' + k, location.href).href;
  try { await navigator.clipboard.writeText(link); toast('Steuerungs-Link kopiert. Gut aufbewahren!'); }
  catch (e) { prompt('Steuerungs-Link (gut aufbewahren):', link); }
}

/* ── Export ────────────────────────────────────────────────── */
function lade(name, inhalt, typ) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([inhalt], { type: typ }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const dateiname = endung => (((stand.meta && stand.meta.titel) || $('titel').value || 'Lernkarten').slice(0, 60).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'Lernkarten') + '.' + endung;

function exportiereKarten() {
  const liste = duellId ? kartenListe(stand.meta).map(([, c]) => c) : kartenAusText(entwurf.karten).karten;
  if (!liste.length) return toast('Es gibt noch keine Karten.');
  lade(dateiname('csv'), kartenAlsCsv(liste), 'text/csv;charset=utf-8');
}

function exportierePdf() {
  if (!stand.meta) return;
  const w = auswerten(stand);
  if (!w.fertig) return toast('Es gibt noch keine Auswertung. Spiele zuerst eine Frage.');
  const esc = t => String(t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
  const maxS = Math.max(1, ...w.rang.map(t => t.schnitt));
  const teams = '<table>' + w.rang.map(t => '<tr><td class="n">' + t.rang + '. ' + esc(teamName(t.n)) + '</td><td class="bar"><span style="width:' + (t.schnitt / maxS * 100) + '%"></span></td><td class="z">Ø ' + zahlText(t.schnitt)
    + '</td><td class="k">' + mz(t.punkte, 'Punkt', 'Punkte') + ', ' + mz(t.personen, 'Person', 'Personen') + '</td></tr>').join('') + '</table>';
  const schwer = w.schwer.length ? '<table>' + w.schwer.map(c => '<tr><td class="f">' + esc(c.f) + '<br><small>' + esc(loesungAnzeige(c.a)) + '</small></td><td class="z">' + c.richtig + ' / ' + c.antworten + ' richtig</td></tr>').join('') + '</table>' : '<p>Zu wenige Antworten.</p>';
  const pw = window.open('', '_blank');
  if (!pw) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  const titel = esc(stand.meta.titel || 'Lernkarten-Duell');
  pw.document.write('<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>' + titel + '</title><link rel="stylesheet" href="' + new URL('../schriften/schrift.css', location.href).href + '"><style>'
    + "body{font-family:'IBM Plex Sans','DejaVu Sans',Verdana,sans-serif;color:#1c1c1c;margin:0;font-size:10pt}"
    + 'h1{font-size:13pt;margin:0 0 .15cm;line-height:1.3}h2{font-size:11pt;margin:.6cm 0 .2cm}p{margin:0 0 .3cm;opacity:.7;font-size:9pt}'
    + 'table{width:100%;border-collapse:collapse}td{padding:.12cm .15cm;border-bottom:1px solid #ddd;vertical-align:middle}small{opacity:.75}'
    + 'td.n{width:4cm;font-weight:700}td.z{text-align:right;width:3cm;white-space:nowrap}td.k{width:5cm;font-size:9pt}td.bar span{display:block;height:.35cm;min-width:1px;background:#3a78b8;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + '@page{size:A4;margin:1.5cm 1.8cm}@media screen{body{max-width:19cm;margin:1.5cm auto;padding:0 1cm}}'
    + '</style></head><body><h1>' + titel + '</h1><p>' + esc(new Date().toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' })) + ' · ' + mz(w.fertig, 'Frage', 'Fragen') + ' · ' + mz(w.personen, 'Person', 'Personen')
    + '</p><h2>Teamwertung (Punkte je Person)</h2>' + teams + '<h2>Schwierigste Karten</h2>' + schwer + '</body></html>');
  pw.document.close();
  setTimeout(() => pw.document.fonts.ready.then(() => { try { pw.focus(); pw.print(); } catch (e) {} }), 500);
}

/* ── Auswahl «Meine Duelle» ───────────────────────────────── */
async function loescheMit(u) {
  if (!confirm('Duell «' + (u.titel || 'Lernkarten-Duell') + '» mit allen Teams und Antworten endgültig löschen? Link, QR-Code und Übungslink funktionieren danach nicht mehr.')) return;
  try {
    await loescheDuell(u.id);
    vergissDuell(u.id);
    if (u.id === duellId) location.hash = ''; else zeichneListe();
    toast('Duell gelöscht.');
  } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
}

function zeichneListe() {
  const sel = $('auswahl');
  sel.textContent = '';
  sel.add(new Option('＋ Neues Duell', ''));
  meineDuelle().forEach(u => sel.add(new Option((u.titel || 'Lernkarten-Duell') + ' · ' + new Date(u.t).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' }), u.id)));
  sel.value = duellId || '';
  $('duell-umbenennen').disabled = !duellId;
}

start();
raeumeAuf().then(ids => { ids.forEach(vergissDuell); if (ids.length) zeichneListe(); }).catch(() => {});

/* ── Auf Papier ───────────────────────────────────────────── */
$('druck-btn').addEventListener('click', async () => {
  const m = einst() || {};
  const liste = aktuelleKarten();
  if (!liste.length) return toast('Es gibt noch keine Karten.');
  const karten = await Promise.all(liste.map(async c => c.b && duellId ? { ...c, b: await ladeBild(duellId, c.b) } : c));
  druckVorlage('lernkarten', { titel: $('titel').value.trim(), karten, fuellen: !!m.fuellen, teams: m.teams || STANDARD_TEAMS });
});

/* ── Vorlage weitergeben ──────────────────────────────────── */
vorlageKnopf({
  tool: 'lernkarten', karte: $('karten').closest('.glass'), nicht: 'Teams, Antworten, Steuerung',
  holen: () => {
    const m = einst();
    const karten = aktuelleKarten();
    if (karten.some(c => c.b)) return null;
    return karten.length ? { titel: $('titel').value.trim(), modus: m.modus, teams: m.teams, anzahl: m.anzahl, zeit: m.zeit, fuellen: !!m.fuellen, karten } : null;
  },
  dabei: d => 'Titel, ' + mz(d.karten.length, 'Karte', 'Karten') + ', Einstellungen'
});
zeichneEinstellungen();   // der Knopf ist erst jetzt da: mit Bildern sperren
vorlageEmpfang('lernkarten', d => {
  const inhalt = entwurfAusObjekt(d, 'Lernkarten');
  const n = inhalt ? kartenAusText(inhalt.karten).karten.length : 0;
  return n ? { inhalt, titel: inhalt.titel, info: mz(n, 'Karte', 'Karten') } : null;
}, inhalt => {
  if (localStorage.getItem(ENTWURF) && !confirm('Den aktuellen Entwurf durch die Vorlage ersetzen?')) return false;
  localStorage.setItem(ENTWURF, JSON.stringify(inhalt));
  if (duellId) location.hash = ''; else ladeEntwurf();
});
