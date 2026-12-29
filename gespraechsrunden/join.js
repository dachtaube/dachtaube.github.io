'use strict';

/* Notfall-Fragensatz: greift, wenn die Seite ohne Konfiguration und ohne
   erreichbare JSON-Datei geöffnet wird (z. B. lokal per Doppelklick). */
const DEFAULT_SLUG = 'demo-zum-ausprobieren';
const FALLBACK = {
  "titel": "Demo zum Ausprobieren",
  "timer_sekunden": 240,
  "fragen": [
    "Womit hast du dich heute Morgen als Erstes beschäftigt?",
    "Was gelingt dir gerade richtig gut?",
    "Worauf freust du dich in den nächsten Wochen?",
    "Was hast du zuletzt sein lassen – und war es eine Erleichterung?",
    "Welche Frage würdest du gern einmal gestellt bekommen?",
    "Wenn du eine Stunde geschenkt bekämst: wofür?",
    "Wobei vergisst du die Zeit?"
  ]
};
const DEFAULT_SEKUNDEN = 300;

/* ── Zustand ─────────────────────────────────────────────── */
let fragen      = [];        // alle Fragen des Satzes
let gestrichen  = new Set(); // Indizes der durchgestrichenen Fragen
let auswahl     = null;      // nach dem Fixieren: die verbleibenden Fragen
let dauer       = DEFAULT_SEKUNDEN;
let rest        = DEFAULT_SEKUNDEN;
let laeuft      = false;
let tick        = null;
let endeZeit    = 0;   // Zeitstempel, an dem die Runde ausläuft
let audioCtx    = null;
let meilensteine = [];       // Restzeiten, bei denen eine Meldung erscheint
let gemeldet     = new Set();

const $ = id => document.getElementById(id);

/* Ganzflächige Farbe je Phase: Auswahl Türkis, Interview Violett. */
const FARBEN = {
  auswahl:   ['#844c82', '#ffffff'],
  interview: ['#6169af', '#ffffff'],
  fehler:    ['#c6c6c6', '#1c1c1c']
};
function faerbe(name) {
  const [bg, fg] = FARBEN[name];
  document.documentElement.style.setProperty('--bg', bg);
  document.documentElement.style.setProperty('--fg', fg);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
}
function einblenden() {
  const el = $('intro');
  el.classList.remove('rise'); void el.offsetWidth; el.classList.add('rise');
}

/* ── Konfiguration aus dem Link ──────────────────────────── */
/* Zwei Wege: #d=… trägt den vollen Fragensatz im Link (aus der
   Vorbereitungsansicht), ?set=slug lädt eine JSON-Datei aus saetze/. */
(async function init() {
  const daten = (location.hash.match(/[#&]d=([A-Za-z0-9\-_]+)/) || [])[1];
  if (daten) {
    try { return starte(await auspacken(daten)); }
    catch (e) { return fehler(null, 'Der Link ist unvollständig oder beschädigt.'); }
  }
  const p = new URLSearchParams(location.search);
  const slug = p.get('set');
  try {
    const res = await fetch('saetze/' + encodeURIComponent(slug || DEFAULT_SLUG) + '.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const satz = await res.json();
    /* Kleine Abweichungen vom hinterlegten Satz reisen als Parameter mit,
       damit der QR-Code kurz bleibt. */
    if (p.get('t'))     satz.timer_sekunden = Number(p.get('t'));
    if (p.get('titel')) satz.titel = p.get('titel');
    starte(satz);
  } catch (e) {
    if (slug) fehler(slug); else starte(FALLBACK);
  }
})();

function starte(satz) {
  fragen = Array.isArray(satz.fragen) ? satz.fragen.map(f => String(f).trim()).filter(Boolean) : [];
  if (!fragen.length) return fehler(null);
  dauer = Number(satz.timer_sekunden) > 0 ? Math.round(Number(satz.timer_sekunden)) : DEFAULT_SEKUNDEN;
  rest  = dauer;
  setzeMeilensteine();
  $('titel').textContent = satz.titel || 'Partnerinterview';
  $('untertitel').textContent =
    'Tippe an, was du nicht gefragt werden möchtest.';
  document.title = $('titel').textContent + ' · Partnerinterview';
  zeichneListe();
  zeichneFooter();
  zeigeZeit();
  $('footer').hidden = false;
  $('eigene').hidden = false;
}

function fehler(slug, zusatz) {
  faerbe('fehler');
  $('intro').hidden = true;
  $('liste').innerHTML =
    '<li class="hinweis"><strong>Diesen Fragensatz gibt es nicht.</strong> ' +
    (zusatz ? esc(zusatz) + ' ' : '') +
    (slug ? 'Der Link verweist auf «' + esc(slug) + '», dazu ist hier nichts hinterlegt. ' : '') +
    'Bitte prüfe den QR-Code oder frag die Leitung nach dem richtigen Link.</li>';
}

/* ── Fragenliste ─────────────────────────────────────────── */
function zeichneListe() {
  const liste = $('liste');
  liste.innerHTML = '';
  if (auswahl) {
    auswahl.forEach((text, i) => liste.appendChild(zeile(text, i + 1, false, null)));
    return;
  }
  fragen.forEach((text, i) => {
    liste.appendChild(zeile(text, i + 1, gestrichen.has(i), () => streiche(i)));
  });
}

function zeile(text, nr, aus, onClick) {
  const li = document.createElement('li');
  li.className = 'frage' + (aus ? ' gestrichen' : '');
  li.innerHTML = '<span class="nr">' + String(nr).padStart(2, '0') + '</span><span class="txt">' + esc(text) + '</span>';
  if (onClick) {
    li.setAttribute('role', 'button');
    li.setAttribute('tabindex', '0');
    li.setAttribute('aria-pressed', aus ? 'true' : 'false');
    li.addEventListener('click', onClick);
    li.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onClick(); }
    });
  }
  return li;
}

/* Eigene Fragen landen am Ende der Liste und verhalten sich danach wie
   jede andere: antippbar, streichbar, in der nächsten Runde wieder dabei. */
function ergaenze() {
  const feld = $('eigene-text');
  const text = feld.value.trim();
  if (!text) return feld.focus();
  if (fragen.some(f => f.toLowerCase() === text.toLowerCase())) {
    feld.select();
    return toast('Diese Frage steht schon in der Liste.');
  }
  fragen.push(text);
  feld.value = '';
  zeichneListe();
  zeichneFooter();
  $('liste').lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'center' });
  toast('Frage ergänzt.');
}

$('eigene-btn').addEventListener('click', ergaenze);
$('eigene-text').addEventListener('keydown', ev => {
  if (ev.key === 'Enter') { ev.preventDefault(); ergaenze(); }
});

function streiche(i) {
  gestrichen.has(i) ? gestrichen.delete(i) : gestrichen.add(i);
  const hatteFokus = $('liste').contains(document.activeElement);
  zeichneListe();
  zeichneFooter();
  /* Die Liste wird neu gezeichnet: Tastaturfokus auf derselben Frage halten */
  if (hatteFokus && $('liste').children[i]) $('liste').children[i].focus();
}

function fixiere() {
  const bleibt = fragen.filter((_, i) => !gestrichen.has(i));
  if (!bleibt.length) return toast('Mindestens eine Frage muss stehen bleiben.');
  auswahl = bleibt;
  $('eigene').hidden = true;   // die Liste steht jetzt fest
  document.body.classList.add('interview');
  faerbe('interview'); einblenden();
  $('phase-tag').textContent = 'Interview';
  $('phase-tag').classList.add('interview');
  $('untertitel').textContent =
    'Eine Person fragt, die andere erzählt. Am Ende kurz Rückmeldung geben.';
  zeichneListe();
  zeichneFooter();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function neueRunde() {
  zurueck();
  auswahl = null;
  gestrichen.clear();
  $('eigene').hidden = false;
  document.body.classList.remove('interview');
  faerbe('auswahl'); einblenden();
  $('phase-tag').textContent = 'Auswahl';
  $('phase-tag').classList.remove('interview');
  $('untertitel').textContent =
    'Rollentausch: Tippe die Fragen an, die du nicht gestellt bekommen möchtest, und fixiere die Liste neu.';
  zeichneListe();
  zeichneFooter();
  zeigeZeit();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Fussleiste ──────────────────────────────────────────── */
function zeichneFooter() {
  const box = $('footer-inner');
  box.innerHTML = '';

  if (!auswahl) {
    const offen = fragen.length - gestrichen.size;
    const z = document.createElement('div');
    z.className = 'zaehler';
    z.textContent = offen + ' von ' + fragen.length + (offen === 1 ? ' Frage' : ' Fragen');
    box.appendChild(z);
    box.appendChild(knopf('<span class="ic ic-haken" aria-hidden="true"></span>', 'Interview fixieren', 'btn-primary', fixiere));
    return;
  }

  const t = document.createElement('div');
  t.id = 'restzeit';
  box.appendChild(t);
  box.appendChild(knopf(laeuft ? '<span class="ic ic-pause" aria-hidden="true"></span>' : '<span class="ic ic-start" aria-hidden="true"></span>', laeuft ? 'Pause' : 'Start', laeuft ? 'btn-pause' : 'btn-go', toggle));
  box.appendChild(knopf('<span class="ic ic-stopp" aria-hidden="true"></span>', 'Stopp', 'btn-sec', stopp));
  box.appendChild(knopf('<span class="ic ic-neu-laden" aria-hidden="true"></span>', 'Restart', 'btn-sec', restart));
  box.appendChild(knopf('<span class="ic ic-zuruecksetzen" aria-hidden="true"></span>', 'Neue Runde', 'btn-sec', neueRunde));
  zeigeZeit();
}

function knopf(zeichen, wort, cls, fn) {
  const b = document.createElement('button');
  b.className = 'btn ' + cls;
  b.innerHTML = '<span class="zeichen">' + zeichen + '</span><span class="wort"> ' + esc(wort) + '</span>';
  b.title = wort;
  b.setAttribute('aria-label', wort);
  b.addEventListener('click', () => { weckeAudio(); fn(); });
  return b;
}

/* ── Timer ───────────────────────────────────────────────── */
/* Halbzeit und letzte Minute ergeben sich aus der eingestellten Dauer –
   sie stehen nicht im Fragensatz und blähen den QR-Code deshalb nicht auf.
   Zu kurze Runden bekommen weniger Meldungen, damit sie nicht kollidieren. */
function setzeMeilensteine() {
  meilensteine = [];
  gemeldet.clear();
  const halb = Math.floor(dauer / 2);
  if (halb >= 120) {   // mindestens eine Minute Abstand zur Schlussmeldung
    meilensteine.push({ bei: halb, wort: 'Halbzeit', satz: 'Tauschen oder weitererzählen?' });
  }
  if (dauer >= 120) {
    meilensteine.push({ bei: 60, wort: 'Noch eine Minute', satz: 'Kommt zu einem guten Schluss.' });
  }
}

/* Ausgelöst wird beim Unterschreiten, nicht beim exakten Treffer – sonst
   fällt eine Meldung aus, wenn der Browser Sekunden überspringt. Wurden
   mehrere auf einmal überholt, zählt die jüngste. */
function pruefeMeilenstein(vorher) {
  const faellig = meilensteine.filter(x => vorher > x.bei && rest <= x.bei && !gemeldet.has(x.bei));
  if (!faellig.length) return;
  faellig.forEach(x => gemeldet.add(x.bei));
  zeigeMelder(faellig.reduce((a, b) => (a.bei <= b.bei ? a : b)));
}

function zeigeMelder(m) {
  $('melder-wort').textContent = m.wort;
  $('melder-satz').textContent = m.satz;
  const el = $('melder');
  el.className = 'offen ' + (m.bei === 60 ? 'endspurt' : 'halbzeit');
  pling(m.bei === 60 ? 660 : 520);
}

function schliesseMelder() { $('melder').className = ''; }

$('melder').addEventListener('click', schliesseMelder);
document.addEventListener('keydown', e => { if (e.key === 'Escape') schliesseMelder(); });

function toggle() { laeuft ? pause() : start(); }

/* Die Restzeit kommt aus einem Zeitstempel, nicht aus einem Zähler:
   Sperrt sich der Bildschirm oder wechselt die TN die App, drosselt der
   Browser das Intervall – ein Zähler würde dann nachgehen und einzelne
   Sekunden überspringen. */
function start() {
  if (laeuft) return;
  if (rest <= 0) { rest = dauer; gemeldet.clear(); }
  endeZeit = Date.now() + rest * 1000;
  laeuft = true;
  tick = setInterval(schlag, 250);
  zeichneFooter();
}

function schlag() {
  const vorher = rest;
  rest = Math.max(0, Math.round((endeZeit - Date.now()) / 1000));
  if (rest === vorher) return;
  zeigeZeit();
  if (rest === 0) { halte(); schliesseMelder(); gong(); zeichneFooter(); }
  else pruefeMeilenstein(vorher);
}

function halte()   { laeuft = false; clearInterval(tick); }
function zurueck() { halte(); rest = dauer; gemeldet.clear(); schliesseMelder(); }
function pause()   { halte(); zeichneFooter(); }
function stopp()   { zurueck(); zeichneFooter(); }
function restart() { zurueck(); start(); }

function zeigeZeit() {
  const anteil = dauer > 0 ? rest / dauer : 0;
  const fill = $('bar-fill');
  /* Abgelaufen: Balken bleibt voll und rot stehen – als sichtbares Signal. */
  fill.style.width = (rest === 0 ? 100 : anteil * 100).toFixed(2) + '%';
  fill.style.backgroundColor = farbe(anteil);

  const feld = $('restzeit');
  if (!feld) return;
  feld.textContent = Math.floor(rest / 60) + ':' + String(rest % 60).padStart(2, '0');
  feld.classList.toggle('aus', rest === 0);
}

/* Grün → Gelb → Orange → Rot, linear über die Restzeit interpoliert. */
function farbe(a) {
  const stops = [
    [0.00, [237, 106, 105]], // rot
    [0.25, [251, 185,   0]], // orange
    [0.55, [199, 210,   0]], // gelb
    [1.00, [ 90, 171, 110]]  // grün
  ];
  a = Math.min(1, Math.max(0, a));
  for (let i = 1; i < stops.length; i++) {
    if (a <= stops[i][0]) {
      const [p0, c0] = stops[i - 1], [p1, c1] = stops[i];
      const t = (a - p0) / (p1 - p0);
      return 'rgb(' + c0.map((v, k) => Math.round(v + (c1[k] - v) * t)).join(',') + ')';
    }
  }
  return 'rgb(90,171,110)';
}

/* ── Ton ─────────────────────────────────────────────────── */
function weckeAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

/* Ein Sinuston mit weichem Einsatz und Ausklang; verzoegerung in Sekunden. */
function ton(freq, verzoegerung, lautstaerke, anstieg, ausklang) {
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.type = 'sine'; osc.frequency.value = freq;
  const t = audioCtx.currentTime + verzoegerung;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(lautstaerke, t + anstieg);
  gain.gain.exponentialRampToValueAtTime(0.001, t + ausklang);
  osc.start(t); osc.stop(t + ausklang + 0.05);
}

/* Ein einzelner, kurzer Ton – deutlich zurückhaltender als der Schluss-Gong. */
function pling(freq) {
  if (!audioCtx) return;
  weckeAudio();
  ton(freq, 0, 0.22, 0.03, 0.55);
}

function gong() {
  if (!audioCtx) return;
  weckeAudio();
  [880, 660, 440].forEach((f, i) => ton(f, i * 0.3, 0.35, 0.04, 0.7));
}

/* ── Link-Nutzlast auspacken (Gegenstück zu presenter.html) ── */
async function auspacken(code) {
  const marke = code[0], rumpf = entb64u(code.slice(1));
  let bytes = rumpf;
  if (marke === '1') {
    const ds = new DecompressionStream('deflate-raw');
    const w  = ds.writable.getWriter(); w.write(rumpf); w.close();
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

/* ── Kleinkram ───────────────────────────────────────────── */
function esc(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
