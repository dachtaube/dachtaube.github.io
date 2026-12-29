'use strict';

/* Speeddating: Zwei Reihen sitzen sich gegenüber, Reihe A bleibt
   sitzen, Reihe B rückt nach jeder Runde einen Platz weiter. Alles ergibt sich
   aus Platz, Runde und Zeit. Mit Sitzung (?s=…) gibt die Leitung den Start für alle
   Handys vor (speeddating-sync.js); ohne Sitzung läuft alles lokal auf dem Gerät. */
const FALLBACK = { titel: 'Kennenlernen', timer_sekunden: 180, fragen: [
  'Wie bist du zu diesem Kurs oder Team gekommen?',
  'Was machst du, wenn du nicht arbeitest oder lernst?',
  'Welche Stärke bringst du mit, die man nicht sofort sieht?'] };

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

let fragen = [], titel = '';
let dauer = 180, wechsel = 30, n = 12, M = 6, R = 6, notizen = false, dreier = false, beamer = false;
let t0 = 0;                    // Zeitstempel des Starts (0 = noch nicht gestartet)
let platz = null;              // { reihe: 'A'|'B', nr: 1..M }
let zuletzt = '';              // letzter Zustand, für Töne bei Übergängen
let tick = null, audioCtx = null;
let eingaben = {};             // Stichworte pro Runde
let sitzung = null;            // Sitzungs-Kennung (?s=…); sonst läuft alles lokal
let sitzungsCode = '';
let qrAn = true;               // Beamer: QR-Code zeigen (meta.qr, Schalter in der Vorbereitung)
let leitung = true;            // darf starten und stoppen
let verbindung = '';           // Hinweis zur Verbindung
let geladen = false;
const SPEICHER = 'speeddating-' + location.pathname + location.search.replace(/[&?]b=1/, '');

const FARBEN = { bereit: ['#844c82', '#ffffff'], gespraech: ['#6169af', '#ffffff'], wechsel: ['#fbb900', '#1c1c1c'], ende: ['#844c82', '#ffffff'], fehler: ['#c6c6c6', '#1c1c1c'] };
function faerbe(name) {
  const [bg, fg] = FARBEN[name];
  document.documentElement.style.setProperty('--bg', bg);
  document.documentElement.style.setProperty('--fg', fg);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
}

/* ── Konfiguration aus dem Link ──────────────────────────── */
const Q = new URLSearchParams(location.search), H = new URLSearchParams(location.hash.replace(/^#/, ''));
const par = k => H.get(k) !== null ? H.get(k) : Q.get(k);

(async function init() {
  if (par('s')) return starteSitzung(par('s'));
  let satz;
  try {
    const d = H.get('d');
    if (d) satz = await auspacken(d);
    else {
      const res = await fetch('saetze/' + encodeURIComponent(par('set') || 'kennenlernen') + '.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      satz = await res.json();
    }
  } catch (e) {
    if (par('set') || H.get('d')) return fehler();
    satz = FALLBACK;
  }
  fragen = (satz.fragen || []).map(f => String(f).trim()).filter(Boolean);
  if (!fragen.length) return fehler();
  uebernimm({
    titel: par('titel') || satz.titel, t: par('t') || satz.timer_sekunden, w: par('w'),
    n: par('n'), r: par('r'), k: par('k') === '1', d: par('d') === '1'
  });
  beamer = par('b') === '1';
  starteAnzeige(true);
})();

function uebernimm(m) {
  titel = m.titel || 'Speeddating';
  dauer = Number(m.t) > 0 ? Number(m.t) : 180;
  wechsel = m.w !== null && m.w !== undefined && m.w !== '' ? Math.max(0, Math.min(300, Number(m.w) || 0)) : 30;
  n = Math.max(2, Math.min(200, parseInt(m.n, 10) || 12));
  M = Math.ceil(n / 2);
  R = Math.max(1, Math.min(M, parseInt(m.r, 10) || M));
  notizen = !!m.k;
  dreier = !!m.d && n % 2 === 1;
  document.title = titel + ' · Speeddating';
}

function starteAnzeige(lokal) {
  document.body.classList.toggle('beamer', beamer);
  try {
    const g = JSON.parse(sessionStorage.getItem(SPEICHER) || 'null');
    if (g) { if (lokal) t0 = g.t0 || 0; platz = g.platz || null; eingaben = g.eingaben || {}; }
  } catch (e) {}
  if (platz && platz.nr > M) platz = null;
  geladen = true;
  zeichne();
  if (!tick) tick = setInterval(schlag, 250);
}

/* Mit Sitzung: Einstellungen und Startzeit kommen live aus der Datenbank */
let sitzungMetaText = '';
async function starteSitzung(id) {
  beamer = par('b') === '1';
  if (!SITZUNG_ID.test(id)) return fehler();
  let ich = null;
  try { ich = await meineKennung(); } catch (e) {}
  abonniere(id, {
    beiStatus: (text, ok) => { verbindung = ok ? '' : text; if (geladen) zeichneFooter(); },
    beiAenderung: baum => {
      const m = baum && baum.meta;
      if (!m || typeof m.fragen !== 'string') { geladen = false; t0 = 0; sitzungMetaText = ''; return fehler(); }
      const neu = JSON.stringify(m);
      const meta = neu !== sitzungMetaText;
      sitzungMetaText = neu;
      fragen = m.fragen.split('\n').map(f => f.trim()).filter(Boolean);
      sitzungsCode = m.code || '';
      qrAn = m.qr !== false;
      leitung = !!ich && m.owner === ich;
      const alt = t0;
      t0 = Number(baum.lauf) > 0 ? Number(baum.lauf) : 0;
      if (meta) uebernimm({ titel: m.titel, t: m.t, w: m.w, n: m.n, r: m.r, k: m.k });
      if (!geladen) { sitzung = id; starteAnzeige(false); }
      else if (meta || alt !== t0) { zuletzt = ''; zeichne(); }
    }
  });
}

function fehler() {
  clearInterval(tick); tick = null; geladen = false;
  document.body.classList.remove('beamer', 'buehne-an');
  if ($('buehne')) $('buehne').hidden = true;
  $('qr-ecke').hidden = true;
  $('footer').hidden = true;
  faerbe('fehler');
  $('inhalt').innerHTML = '<h1>Diese Sitzung gibt es nicht (mehr).</h1><p class="lead">Sie ist abgelaufen, wurde beendet, oder der Link ist unvollständig. Frag die Leitung nach dem aktuellen QR-Code.</p>';
}

function merke() {
  try { sessionStorage.setItem(SPEICHER, JSON.stringify({ t0: sitzung ? 0 : t0, platz, eingaben })); } catch (e) {}
}

/* ── Ablauf: Wer sitzt wann wo? ──────────────────────────── */
/* Reihe A: Platz i bleibt. Reihe B: Person j sitzt in Runde k gegenüber von A((j + k) mod M).
   Bei ungerader Zahl fehlt die letzte Person in Reihe B; wer ihr gegenübersitzt, macht Pause. */
const fehlt = j => n % 2 === 1 && j === M - 1;
const partnerVonA = (i, k) => { const j = ((i - k) % M + M) % M; return fehlt(j) ? null : j; };
/* Dreiergruppe: Wer in Reihe A allein wäre, setzt sich zum Nachbarpaar davor. */
const freiA      = k => (k + M - 1) % M;
const gastgeberA = k => (freiA(k) + M - 1) % M;
const platzVonB   = (j, k) => (j + k) % M;
const partnerVonB = (j, k) => platzVonB(j, k);
const name = (r, i) => r + (i + 1);
const frageZu = k => fragen[k % fragen.length];

const slot = () => dauer + wechsel;

/* Zustand aus der Uhr: Alles kommt aus dem Startzeitpunkt, so bleibt die Anzeige
   richtig, wenn sich der Bildschirm sperrt. */
function zustand() {
  if (!t0) return { z: 'bereit', k: 0, rest: dauer, gesamt: dauer };
  const s = (Date.now() - t0) / 1000;
  const k = Math.floor(s / slot());
  if (k >= R) return { z: 'ende', k: R - 1, rest: 0, gesamt: dauer };
  const innen = s - k * slot();
  if (innen < dauer) return { z: 'gespraech', k, rest: Math.max(0, Math.ceil(dauer - innen)), gesamt: dauer };
  if (k === R - 1) return { z: 'ende', k, rest: 0, gesamt: dauer };
  return { z: 'wechsel', k, rest: Math.max(0, Math.ceil(slot() - innen)), gesamt: wechsel };
}

function schlag() {
  const st = zustand();
  const marke = st.z + st.k;
  if (marke !== zuletzt) {
    const erste = zuletzt === '';
    zuletzt = marke;
    if (!erste) {
      if (st.z === 'wechsel' || st.z === 'ende') gong(); else if (st.z === 'gespraech') pling();
    }
    zeichne();
  } else zeigeZeit(st);
}

/* ── Anzeige ─────────────────────────────────────────────── */
function zeichne() {
  const st = zustand();
  zuletzt = st.z + st.k;
  faerbe(platz || beamer ? st.z : 'bereit');
  $('header-platz').textContent = !beamer && platz ? 'Du: ' + platz.reihe + (platz.nr) : '';
  if (beamer) zeichneBeamer(st); else if (!platz) zeichnePlatzwahl(); else zeichneHandy(st);
  zeichneFooter(st);
  zeigeZeit(st);
  zeigeQr(st);
}

/* Beamer: vor dem Start grosser QR-Code, danach klein in der Ecke */
function zeigeQr(st) {
  if (!beamer || !sitzung) return;
  const link = new URL('speeddating.html?s=' + sitzung, location.href).href;
  const gross = st.z === 'bereit' && qrAn;
  beitrittsBuehne(gross, { titel, link, code: sitzungsCode, beschreibung: 'zum Speeddating' });
  const e = $('qr-ecke');
  if (!e.firstChild) { const img = qrBildFuer(link, 'zum Speeddating'); img.addEventListener('load', () => zeigeQr(zustand())); e.appendChild(img); }
  if (sitzungsCode && !e.querySelector('.eck-code')) {
    const c = document.createElement('div'); c.className = 'eck-code';
    c.append(kurzcodeAdresse(), codeFett(sitzungsCode)); e.appendChild(c);
  }
  e.hidden = gross || !qrAn;
  document.body.style.setProperty('--qr-platz', e.hidden ? '0px' : (e.offsetWidth + 16) + 'px');
}

function zeichnePlatzwahl() {
  const b = (r) => '<button class="reihe" data-r="' + r + '">Reihe ' + r + '</button>';
  $('inhalt').innerHTML =
    '<div class="phase-tag">Speeddating</div><h1>' + esc(titel) + '</h1>' +
    '<p class="lead">Wähle die Bezeichnung auf deinem Kärtchen.</p>' +
    '<div class="label">Reihe</div><div class="reihen">' + b('A') + b('B') + '</div>' +
    '<div class="label" id="nummern-label" hidden>Nummer</div><div class="nummern" id="nummern"></div>';
  let reihe = null;
  document.querySelectorAll('.reihe').forEach(el => el.addEventListener('click', () => {
    reihe = el.dataset.r;
    document.querySelectorAll('.reihe').forEach(x => x.classList.toggle('aktiv', x === el));
    $('nummern-label').hidden = false;
    const box = $('nummern'); box.innerHTML = '';
    for (let i = 0; i < M; i++) {
      const bt = document.createElement('button');
      bt.className = 'nummer'; bt.textContent = i + 1;
      if (reihe === 'B' && fehlt(i)) bt.disabled = true;
      bt.addEventListener('click', () => { platz = { reihe, nr: i + 1 }; merke(); weckeAudio(); zeichne(); });
      box.appendChild(bt);
    }
  }));
}

/* Wen treffe ich in Runde k, wo sitze ich? */
function beschreibe(k) {
  const i = platz.nr - 1;
  if (platz.reihe === 'A') {
    if (dreier && i === freiA(k)) {
      const h = gastgeberA(k);
      return { mit: name('A', h) + ' und ' + name('B', partnerVonA(h, k)), sitz: 'Ihr seid zu dritt. Setz dich zu ' + name('A', h) + '.' };
    }
    const j = partnerVonA(i, k);
    if (dreier && i === gastgeberA(k)) {
      // Der Gastgeber war in der Runde davor selbst unterwegs
      return { mit: name('B', j) + ' und ' + name('A', freiA(k)), sitz: 'Ihr seid zu dritt. ' + (k ? 'Geh zurück auf deinen Stuhl.' : 'Du bleibst auf deinem Stuhl sitzen.') };
    }
    return { mit: j === null ? null : name('B', j), sitz: 'Du bleibst auf deinem Stuhl sitzen.' };
  }
  const a = partnerVonB(i, k);
  if (dreier && a === gastgeberA(k)) {
    return { mit: name('A', a) + ' und ' + name('A', freiA(k)), sitz: 'Setz dich auf den Stuhl gegenüber von A' + (a + 1) + '. Ihr seid zu dritt.' };
  }
  return { mit: name('A', a), sitz: 'Setz dich auf den Stuhl gegenüber von A' + (a + 1) + '.' };
}

function zeichneHandy(st) {
  const k = st.z === 'wechsel' ? st.k + 1 : st.k;
  const info = beschreibe(k);
  const tag = st.z === 'bereit' ? 'Bereit · Runde 1 von ' + R
    : st.z === 'ende' ? 'Geschafft'
    : st.z === 'wechsel' ? 'Wechsel · gleich Runde ' + (k + 1) + ' von ' + R
    : 'Runde ' + (k + 1) + ' von ' + R;
  let h = '<div class="phase-tag">' + esc(tag) + '</div>';
  if (st.z === 'ende') {
    h += '<h1>Alle Runden sind durch.</h1><p class="lead">Danke für die Gespräche.</p>' + rueckblick();
  } else {
    if (st.z === 'wechsel') h += '<h1>Platzwechsel</h1>';
    h += info.mit
      ? '<div class="label">' + (st.z === 'wechsel' ? 'Als Nächstes sprichst du mit' : 'Du sprichst mit') + '</div><div class="partner">' + esc(info.mit) + '</div>'
      : '<div class="label">In dieser Runde</div><div class="partner">Pause</div>';
    h += '<p class="sitz">' + (info.mit ? esc(info.sitz) : 'Dir sitzt niemand gegenüber. Nutz die Zeit für Notizen oder schau bei einem Gespräch zu.') + '</p>';
    h += '<div class="frage-karte"><div class="label">Leitfrage</div><div class="frage-text">' + esc(frageZu(k)) + '</div></div>';
    if (st.z === 'bereit') h += '<p class="lead">' + (sitzung ? 'Die Leitung startet die erste Runde, dann läuft hier alles von selbst.' : 'Sobald die Leitung «Los» sagt, tippst du unten auf «Los».') + '</p>';
    if (st.z === 'wechsel' && platz.reihe === 'B') h += '<p class="lead">Reihe B rückt jetzt einen Stuhl weiter.</p>';
    if (notizen && st.z !== 'bereit') {
      const kk = st.z === 'wechsel' ? st.k : k;
      h += '<div class="notiz"><div class="label">Stichwort zum Gespräch mit ' + esc(beschreibe(kk).mit || '–') + '</div>' +
        '<input type="text" id="notiz" maxlength="80" autocomplete="off" placeholder="Was nimmst du mit?" value="' + esc(eingaben[kk] || '') + '"></div>';
    }
    h += '<button class="btn btn-text" id="platz-aendern">Bezeichnung ändern</button>';
  }
  $('inhalt').innerHTML = h;
  const nf = $('notiz');
  if (nf) {
    const kk = st.z === 'wechsel' ? st.k : k;
    nf.addEventListener('input', () => { eingaben[kk] = nf.value; merke(); });
  }
  if ($('kopieren')) $('kopieren').addEventListener('click', kopiereStichworte);
  if ($('datei')) $('datei').addEventListener('click', sichereStichworte);
  const pa = $('platz-aendern');
  if (pa) pa.addEventListener('click', () => { platz = null; merke(); zeichne(); });
}

function rueckblick() {
  if (!notizen) return '';
  let h = '<div class="label">Meine Stichworte</div><ul class="rueckblick">';
  for (let k = 0; k < R; k++) {
    const mit = beschreibe(k).mit || 'Pause';
    h += '<li><span class="nr">Runde ' + (k + 1) + ' · ' + esc(mit) + '</span><span>' + esc(eingaben[k] || '–') + '</span></li>';
  }
  h += '</ul>';
  if (!Object.values(eingaben).some(t => String(t).trim())) return h;
  return h + '<div class="sichern"><button class="btn" id="kopieren">Kopieren</button><button class="btn" id="datei">Als Datei sichern</button></div>' +
    '<p class="lead">Deine Stichworte liegen nur auf diesem Gerät.</p>';
}

/* Stichworte als reiner Text: eine Zeile pro Runde */
function stichworteText() {
  const zeilen = [titel + ' · ' + new Date().toLocaleDateString('de-CH'), ''];
  for (let k = 0; k < R; k++) zeilen.push('Runde ' + (k + 1) + ' · ' + (beschreibe(k).mit || 'Pause') + ': ' + (String(eingaben[k] || '').trim() || '–'));
  return zeilen.join('\n') + '\n';
}
async function kopiereStichworte() {
  try { await navigator.clipboard.writeText(stichworteText()); toast('Kopiert.'); }
  catch (e) { prompt('Stichworte kopieren:', stichworteText()); }
}
function sichereStichworte() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([stichworteText()], { type: 'text/plain;charset=utf-8' }));
  a.download = 'speeddating-stichworte.txt';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function zeichneBeamer(st) {
  const k = st.z === 'wechsel' ? st.k + 1 : st.k;
  const tag = st.z === 'bereit' ? 'Bereit' : st.z === 'ende' ? 'Geschafft' : st.z === 'wechsel' ? 'Wechsel' : 'Runde ' + (k + 1) + ' von ' + R;
  let h = '<div class="b-kopf"><div class="b-links"><div class="phase-tag">' + esc(tag) + '</div><h1 class="b-titel">' + esc(titel) + '</h1></div><div class="b-zeit" id="b-zeit"></div></div>';
  if (st.z === 'ende') {
    h += '<div class="b-wechsel">Danke für die Gespräche.</div>';
  } else {
    let marke = 'Leitfrage';
    if (st.z === 'wechsel') {
      h += '<div class="b-wechsel">Reihe B rückt einen Stuhl weiter.</div><div class="b-sub">Wer auf dem letzten Stuhl sitzt, setzt sich auf den ersten.</div>';
      marke = 'Nächste Leitfrage · Runde ' + (k + 1);
    } else if (st.z === 'bereit') {
      h += '<div class="b-sub">Reihe A bleibt sitzen, Reihe B rückt nach jeder Runde einen Stuhl weiter.</div>';
      marke = 'Erste Leitfrage';
    }
    h += '<div class="b-karte"><div class="b-label">' + esc(marke) + '</div><div class="b-frage">' + esc(frageZu(k)) + '</div></div>';
    h += '<div class="b-unten"><div class="paare">';
    for (let i = 0; i < M; i++) {
      const j = partnerVonA(i, k);
      if (dreier && i === freiA(k)) continue;
      const drei = dreier && i === gastgeberA(k);
      h += '<span class="paar' + (drei ? ' drei' : '') + '">A' + (i + 1) + (drei ? ' – A' + (freiA(k) + 1) : '') + ' – ' + (j === null ? 'Pause' : 'B' + (j + 1)) + '</span>';
    }
    h += '</div>';
    if (st.z === 'bereit' && sitzungsCode) h += '<div class="b-mit"><div class="b-label">Mitmachen</div><div class="b-code">' + esc(sitzungsCode) + '</div><div class="b-adresse">auf ' + esc(kurzcodeAdresse()) + ' eingeben</div></div>';
    h += '</div>';
  }
  $('beamer').innerHTML = h;
}

function zeichneFooter() {
  const st = zustand();
  const box = $('footer-inner');
  box.innerHTML = '';
  $('footer').hidden = beamer || !platz;
  const t = document.createElement('div'); t.id = 'restzeit'; box.appendChild(t);
  if (verbindung) { const v = document.createElement('div'); v.className = 'label'; v.textContent = verbindung; box.appendChild(v); }
  if (!leitung || beamer) { zeigeZeit(st); return; }
  if (st.z === 'bereit' || st.z === 'ende') box.appendChild(knopf('<span class="ic ic-start" aria-hidden="true"></span>', 'Los', 'btn-go', los));
  else box.appendChild(knopf('<span class="ic ic-stopp" aria-hidden="true"></span>', 'Stopp', 'btn-sec', stopp));
  if (st.z !== 'bereit') {
    box.appendChild(knopf('←', 'Runde zurück', 'btn-sec', () => springe(-1)));
    box.appendChild(knopf('→', 'Runde weiter', 'btn-sec', () => springe(1)));
  }
}

function knopf(zeichen, wort, cls, fn) {
  const b = document.createElement('button');
  b.className = 'btn ' + cls;
  b.innerHTML = '<span>' + zeichen + '</span><span class="wort"> ' + esc(wort) + '</span>';
  b.title = wort; b.setAttribute('aria-label', wort);
  b.addEventListener('click', () => { weckeAudio(); fn(); });
  return b;
}

function zeigeZeit(st) {
  st = st || zustand();
  const anteil = st.gesamt > 0 ? st.rest / st.gesamt : 0;
  const fill = $('bar-fill');
  fill.style.width = (st.z === 'bereit' ? 100 : anteil * 100).toFixed(2) + '%';
  const text = st.z === 'ende' ? '' : Math.floor(st.rest / 60) + ':' + String(st.rest % 60).padStart(2, '0');
  if ($('restzeit')) $('restzeit').textContent = text;
  if ($('b-zeit')) $('b-zeit').textContent = text;
}

/* ── Steuerung ───────────────────────────────────────────── */
/* Mit Sitzung schreibt nur die Leitung; alle Handys folgen live. */
function setzeStart(wert) {
  if (sitzung) {
    if (!leitung) return;
    t0 = wert || 0; zuletzt = ''; zeichne();   // sofort anzeigen, die Datenbank bestätigt gleich
    schreibeWurzel({ ['speeddating/' + sitzung + '/lauf']: wert || null })
      .catch(() => toast('Nicht gespeichert – bitte erneut versuchen.'));
    return;
  }
  t0 = wert || 0; zuletzt = ''; merke(); zeichne();
}
function los()   { setzeStart(Date.now()); }
function stopp() { setzeStart(0); }
/* Zur Anfangszeit der Nachbarrunde springen – gleicht die Handys bei Abweichung an. */
function springe(d) {
  const st = zustand();
  const k = Math.max(0, st.k + d);
  if (k >= R) return toast('Das war die letzte Runde.');
  setzeStart(Date.now() - k * slot() * 1000);
}
document.addEventListener('keydown', e => {
  if (!beamer || !leitung || e.target.tagName === 'INPUT') return;   // Tasten nur als Reserve, Knöpfe gibt es in der Vorbereitung
  const st = zustand();
  if (e.key === ' ') { e.preventDefault(); (st.z === 'bereit' || st.z === 'ende') ? los() : stopp(); }
  if (e.key === 'ArrowRight' && st.z !== 'bereit') springe(1);
  if (e.key === 'ArrowLeft' && st.z !== 'bereit') springe(-1);
});

/* ── Ton ─────────────────────────────────────────────────── */
function weckeAudio() {
  if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
function ton(freq, verz, laut, anstieg, ausklang) {
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.type = 'sine'; osc.frequency.value = freq;
  const t = audioCtx.currentTime + verz;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(laut, t + anstieg);
  gain.gain.exponentialRampToValueAtTime(0.001, t + ausklang);
  osc.start(t); osc.stop(t + ausklang + 0.05);
}
function pling() { if (!audioCtx) return; weckeAudio(); ton(660, 0, 0.22, 0.03, 0.55); }
function gong()  { if (!audioCtx) return; weckeAudio(); [880, 660, 440].forEach((f, i) => ton(f, i * 0.3, 0.35, 0.04, 0.7)); }

/* ── Link-Nutzlast auspacken (wie join.html) ─────────────── */
async function auspacken(code) {
  const marke = code[0], rumpf = entb64u(code.slice(1));
  let bytes = rumpf;
  if (marke === '1') {
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter(); w.write(rumpf); w.close();
    bytes = new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  const o = JSON.parse(new TextDecoder().decode(bytes));
  return { titel: o.t, timer_sekunden: o.s, fragen: o.f };
}
function entb64u(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - s.length % 4) % 4));
  const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}
