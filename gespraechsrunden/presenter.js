'use strict';

const PRESETS  = [3, 5, 7, 10, 15];
const SPEICHER = 'gespraechsrunden-vorbereitung';
const SITZUNG  = 'gespraechsrunden-sitzung';

/* ── Konfiguration ─────────────────────────────────────────
   PUBLIC_BASE: öffentliche Adresse dieses Ordners, z. B.
   'https://deinname.github.io/gespraechsrunden/'. Wird nur gebraucht, wenn
   die Seite lokal von der Festplatte läuft (file://-Links öffnet kein Telefon).
   GITHUB_REPO: optional 'besitzer/repo'. Ist es gesetzt, liest die
   Auswahlliste den Ordner saetze/ direkt über die GitHub-API – eine neue JSON
   genügt dann. Leer: es gilt saetze/index.json. */
const PUBLIC_BASE = '';
const GITHUB_REPO = '';
const REPO_API = GITHUB_REPO ? 'https://api.github.com/repos/' + GITHUB_REPO + '/contents/saetze' : '';
const LOKAL = location.protocol === 'file:';

/* Eingebaute Vorlagen: greifen, wenn saetze/ nicht lesbar ist (z. B. lokal per Doppelklick). */
const EINGEBAUTE = [
  {"slug": "demo-zum-ausprobieren", "titel": "Demo zum Ausprobieren", "timer_sekunden": 240, "fragen": ["Womit hast du dich heute Morgen als Erstes beschäftigt?", "Was gelingt dir gerade richtig gut?", "Worauf freust du dich in den nächsten Wochen?", "Was hast du zuletzt sein lassen – und war es eine Erleichterung?", "Welche Frage würdest du gern einmal gestellt bekommen?", "Wenn du eine Stunde geschenkt bekämst: wofür?", "Wobei vergisst du die Zeit?"]},
  {"slug": "interview-praktikum-1", "titel": "Interview Praktikum 1", "timer_sekunden": 300, "fragen": ["Welches Bild von der Klasse hattest du während der Tagespraxis, und wie hat es sich im Lauf des Praktikums verändert?", "Welche Lektion, die du selbst gehalten hast, ist dir besonders gelungen und woran machst du das fest?", "Welche Lektion lief nicht wie geplant? Was würdest du heute anders machen?", "Wie hast du mit Unterrichtsstörungen oder Unruhe in der Klasse umgehen können?", "Wie bist du mit den unterschiedlichen Lernständen der Kinder umgegangen?", "Gibt es ein Kind, das dir besonders in Erinnerung bleibt? Weshalb?", "Wie hast du deine Rolle zwischen Praktikant:in und Leitung erlebt?", "Welche Rückmeldungen hast du von den Kindern erhalten, ausgesprochen oder unausgesprochen?", "Was hast du bei deiner Praxislehrperson beobachtet, das du später selbst übernehmen möchtest?", "Gab es etwas, das du bewusst anders machen würdest als sie oder er?", "Welche Inhalte aus dem Unterricht an der PMS konntest du im Praktikum anwenden?", "Welche Rückmeldung deiner Praxislehrperson hat dich am meisten weitergebracht?", "Welche Stärke hast du im Praktikum an dir entdeckt?", "In welchem Bereich möchtest du dich im nächsten Praktikum weiterentwickeln?", "Hat das Praktikum deinen Berufswunsch bestärkt oder ins Wanken gebracht? Inwiefern?", "Welchen Tipp würdest du einer Mitschülerin oder einem Mitschüler vor dem ersten Praxistag geben?"]}
];
const eingebaut = slug => EINGEBAUTE.find(s => s.slug === slug);

const $ = id => document.getElementById(id);
let aktuellerLink = '';
let kurzerLink    = false;   // zeigt der Link auf einen Satz aus saetze/?
let vorlagen      = {};      // slug → Fragensatz, für den Abgleich
let neuZeichnen   = null;
let toastTimer    = null;
let vorschauZaehler = 0;
let sitzung       = null;    // laufende Speeddating-Sitzung {id, code, ablauf}
let sitzungText   = '';      // zuletzt geschriebene Einstellungen
let qrLauf        = 0;       // nur das Ergebnis der jüngsten Eingabe zeichnen

PRESETS.forEach(m => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.min = m;
  b.textContent = m + ' min';
  b.addEventListener('click', () => { $('dauer').value = m; aktualisiere(); });
  $('presets').appendChild(b);
});

let dreier = false;   // bei ungerader Zahl: Dreiergruppe statt Pause
function setzeDreier(an) {
  dreier = !!an;
  document.querySelectorAll('[data-d]').forEach(b => {
    const aktiv = (b.dataset.d === '1') === dreier;
    b.classList.toggle('aktiv', aktiv);
    b.setAttribute('aria-pressed', aktiv);
  });
}
document.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => { setzeDreier(b.dataset.d === '1'); aktualisiere(); }));
['titel', 'fragen', 'dauer', 'rl-an', 'rl-n', 'rl-r', 'rl-w', 'rl-k'].forEach(id => $(id).addEventListener('input', aktualisiere));
$('beamer-btn').addEventListener('click', () => {
  if (!sitzung) return toast('Starte zuerst die Sitzung.');
  const w = window.open(basis() + 'speeddating.html?s=' + sitzung.id + '&b=1', 'speeddating-beamer-' + sitzung.id, 'popup,width=1280,height=800');
  if (!w) toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  else w.focus();
});
$('qr-beamer-btn').addEventListener('click', () => {
  if (!sitzung) return;
  sitzung.qr = sitzung.qr === false;
  localStorage.setItem(SITZUNG, JSON.stringify(sitzung));
  aktualisiere();
});
/* Fragenblatt für das Partnerinterview ohne Geräte, über ../drucken/ */
$('papier-btn').addEventListener('click', () => {
  const fragen = $('fragen').value.split('\n').map(z => z.trim()).filter(Boolean);
  if (!fragen.length) { $('fragen').focus(); return alert('Trag zuerst Fragen ein.'); }
  try { localStorage.setItem('druck-interview', JSON.stringify({ titel: $('titel').value.trim(), minuten: parseInt($('dauer').value, 10) || 5, fragen })); }
  catch (e) { return alert('Der Browser lässt das Speichern nicht zu.'); }
  if (!window.open('../drucken/#interview', 'druck-interview')) alert('Das Fenster wurde blockiert. Bitte Pop-ups erlauben.');
});
$('karten-btn').addEventListener('click', () => window.open(basis() + 'speeddating-karten.html?n=' + (lesen().rl ? lesen().rl.n : 12), '_blank', 'noopener'));
$('sitzung-start').addEventListener('click', starteSitzung);
$('st-los').addEventListener('click', () => setzeLauf(Date.now()));
$('st-wechsel').addEventListener('click', () => {
  const { dauer, w } = planung(), k = steuerZustand().k;
  setzeLauf(Date.now() - (k * (dauer + w) + dauer) * 1000);
});
$('st-stopp').addEventListener('click', () => setzeLauf(0));
$('st-zurueck').addEventListener('click', () => springe(-1));
$('st-weiter').addEventListener('click', () => springe(1));
$('sitzung-ende').addEventListener('click', beendeSitzung);
$('vorlage').addEventListener('change', ladeVorlage);
$('laden-btn').addEventListener('click', () => {
  if (!$('vorlage').value) return toast('Wähl zuerst einen Fragensatz aus der Liste.');
  delete vorlagen[$('vorlage').value];   // frisch holen, nicht aus dem Zwischenspeicher
  ladeVorlage().then(() => toast('Fragensatz neu geladen.'));
});
$('import-btn').addEventListener('click', () => $('datei').click());
$('datei').addEventListener('change', ladeDatei);
$('gross-btn').addEventListener('click', zeigeGross);
$('kopieren-btn').addEventListener('click', kopiere);
$('export-btn').addEventListener('click', exportiere);

$('vorschau-btn').addEventListener('click', oeffneVorschau);
$('vorschau-zu').addEventListener('click', () => $('vorschau').classList.remove('offen'));
$('vorschau-neu').addEventListener('click', oeffneVorschau);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  $('overlay').classList.remove('offen');
  $('vorschau').classList.remove('offen');
});

starte();

/* ── Start: gespeicherten Zustand oder erste Vorlage ─────── */
async function starte() {
  await ladeVorlagenliste();
  if (stelleWiederHer()) {
    /* Vorlage im Hintergrund nachladen, damit der Abgleich für den
       kurzen Link greift, ohne die wiederhergestellten Eingaben zu überschreiben. */
    await hinterlegeVorlage($('vorlage').value);
  } else {
    const erste = $('vorlage').options[1];
    if (erste) { $('vorlage').value = erste.value; await ladeVorlage(); }
  }
  try { const g = JSON.parse(localStorage.getItem(SITZUNG)); if (g && g.ablauf > Date.now()) sitzung = g; } catch (e) {}
  verbindeSteuerung();
  aktualisiere();
}

/* Holt einen Fragensatz aus saetze/; wirft, wenn die Datei fehlt. */
async function holeSatz(slug) {
  const res = await fetch('saetze/' + encodeURIComponent(slug) + '.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

async function hinterlegeVorlage(slug) {
  if (!slug || vorlagen[slug]) return;
  if (eingebaut(slug) && LOKAL) { vorlagen[slug] = eingebaut(slug); return; }
  try { vorlagen[slug] = await holeSatz(slug); }
  catch (e) { /* dann eben ohne Abgleich */ }
}

/* ── Vorlagen aus saetze/ ────────────────────────────────── */
async function ladeVorlagenliste() {
  let gefunden = (await ausRepo()) || (await ausIndexDatei());
  if (!gefunden || !gefunden.length) {
    EINGEBAUTE.forEach(s => { vorlagen[s.slug] = s; });
    gefunden = EINGEBAUTE.map(s => ({ slug: s.slug, titel: s.titel }));
  }
  gefunden.forEach(s => {
    const o = document.createElement('option');
    o.value = s.slug;
    o.textContent = s.titel || s.slug;
    $('vorlage').appendChild(o);
  });
  /* Titel und Inhalte im Hintergrund nachziehen – der Inhalt wird ohnehin
     für den Abgleich «passt das noch zum Satz im Repo?» gebraucht. */
  gefunden.forEach(s => hinterlegeVorlage(s.slug).then(() => {
    const satz = vorlagen[s.slug];
    if (!satz || !satz.titel) return;
    const o = [].find.call($('vorlage').options, x => x.value === s.slug);
    if (o) o.textContent = satz.titel;
  }));
}

async function ausRepo() {
  if (!REPO_API) return null;
  try {
    const res = await fetch(REPO_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(res.status);
    const dateien = await res.json();
    if (!Array.isArray(dateien)) throw new Error('unerwartete Antwort');
    return dateien
      .filter(f => f.type === 'file' && /\.json$/i.test(f.name) && f.name !== 'index.json')
      .map(f => ({ slug: f.name.replace(/\.json$/i, '') }))
      .sort((a, b) => a.slug.localeCompare(b.slug, 'de'));
  } catch (e) { return null; }
}

async function ausIndexDatei() {
  try {
    const res = await fetch('saetze/index.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    return (await res.json()).saetze || [];
  } catch (e) { return null; }
}

async function ladeVorlage() {
  const slug = $('vorlage').value;
  if (!slug) { $('titel').value = ''; $('fragen').value = ''; return aktualisiere(); }
  try {
    vorlagen[slug] = await holeSatz(slug);
  } catch (e) {
    if (!eingebaut(slug)) return toast('«' + slug + '» konnte nicht geladen werden – liegt die Datei in saetze/?');
    vorlagen[slug] = eingebaut(slug);
  }
  uebernimm(vorlagen[slug]);
}

function ladeDatei(ev) {
  const datei = ev.target.files && ev.target.files[0];
  if (!datei) return;
  const leser = new FileReader();
  leser.onload = () => {
    try {
      const satz = leseFragensatz(String(leser.result), datei.name);
      $('vorlage').value = '';
      uebernimm(satz);
      toast('«' + datei.name + '» geladen: ' + satz.fragen.length + (satz.fragen.length === 1 ? ' Frage.' : ' Fragen.'));
    } catch (e) {
      toast('Diese Datei ist kein gültiger Fragensatz (' + e.message + ').');
    }
  };
  leser.readAsText(datei);
  ev.target.value = '';   // dieselbe Datei soll erneut wählbar bleiben
}

/* JSON (wie exportiert) oder Text/CSV mit einer Frage pro Zeile (bei CSV zählt die erste Spalte) */
function leseFragensatz(text, dateiname) {
  text = text.replace(/^\uFEFF/, '');
  if (/\.json$/i.test(dateiname) || /^\s*[{[]/.test(text)) {
    const x = JSON.parse(text);
    const liste = Array.isArray(x) ? x : x.fragen;
    if (!Array.isArray(liste)) throw new Error('kein Feld «fragen»');
    const fragen = liste.map(f => String(f).trim()).filter(Boolean);
    if (!fragen.length) throw new Error('keine Fragen');
    return Array.isArray(x) ? { fragen } : { titel: x.titel, timer_sekunden: x.timer_sekunden, fragen, speeddating: x.speeddating };
  }
  const fragen = text.split(/\r?\n/).map(z => {
    z = z.trim();
    if (/\.csv$/i.test(dateiname)) { const m = z.match(/^"((?:[^"]|"")*)"|^[^;,\t]*/); z = m ? (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[0]).trim() : z; }
    return z;
  }).filter(Boolean);
  if (!fragen.length) throw new Error('keine Fragen gefunden');
  return { titel: dateiname.replace(/\.[^.]+$/, ''), fragen };
}

function uebernimm(satz) {
  $('titel').value  = satz.titel || '';
  $('fragen').value = (satz.fragen || []).join('\n');
  $('dauer').value  = Math.max(1, Math.round((satz.timer_sekunden || 300) / 60));
  const r = satz.speeddating;
  if (r && typeof r === 'object') {
    $('rl-an').checked = true;
    $('rl-n').value = parseInt(r.n, 10) || 12;
    $('rl-r').value = parseInt(r.r, 10) || 6;
    $('rl-w').value = Number.isFinite(parseInt(r.w, 10)) ? parseInt(r.w, 10) : 30;
    $('rl-k').checked = !!r.k;
    setzeDreier(r.d);
  }
  aktualisiere();
}

/* ── Zustand ─────────────────────────────────────────────── */
function lesen() {
  return {
    titel:  $('titel').value.trim(),
    fragen: $('fragen').value.split('\n').map(z => z.trim()).filter(Boolean),
    sekunden: Math.max(30, Math.min(3600, (parseInt($('dauer').value, 10) || 5) * 60)),
    rl: !$('rl-an').checked ? null : (() => {
      const n = Math.max(2, Math.min(200, parseInt($('rl-n').value, 10) || 12)), M = Math.ceil(n / 2);
      return { n: n, r: Math.max(1, Math.min(M, parseInt($('rl-r').value, 10) || M)), w: Math.max(0, Math.min(300, parseInt($('rl-w').value, 10) || 0)), k: $('rl-k').checked, d: dreier };
    })()
  };
}

function merke() {
  try {
    localStorage.setItem(SPEICHER, JSON.stringify({
      titel: $('titel').value, fragen: $('fragen').value,
      dauer: $('dauer').value, vorlage: $('vorlage').value,
      rl: { an: $('rl-an').checked, n: $('rl-n').value, r: $('rl-r').value, w: $('rl-w').value, k: $('rl-k').checked, d: dreier }
    }));
  } catch (e) { /* privater Modus: dann eben ohne Gedächtnis */ }
}

function stelleWiederHer() {
  try {
    const g = JSON.parse(localStorage.getItem(SPEICHER) || 'null');
    if (!g || !String(g.fragen || '').trim()) return false;
    $('titel').value = g.titel || '';
    $('fragen').value = g.fragen;
    $('dauer').value = g.dauer || 5;
    if (g.rl) { $('rl-an').checked = !!g.rl.an; $('rl-n').value = g.rl.n || 12; $('rl-r').value = g.rl.r || 6; $('rl-w').value = g.rl.w || 30; $('rl-k').checked = !!g.rl.k; setzeDreier(g.rl.d); }
    if (g.vorlage && [...$('vorlage').options].some(o => o.value === g.vorlage)) {
      $('vorlage').value = g.vorlage;
    }
    return true;
  } catch (e) { return false; }
}

/* Muss mit setzeMeilensteine() in join.html übereinstimmen. */
function meldeplan(sekunden) {
  const halb = Math.floor(sekunden / 2), plan = [];
  if (halb >= 120)     plan.push(['Halbzeit', halb]);
  if (sekunden >= 120) plan.push(['Noch eine Minute', 60]);
  return plan;
}

function mmss(sek) { return Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0'); }

function aktualisiere() {
  const s = lesen();
  $('anzahl').textContent = s.fragen.length + (s.fragen.length === 1 ? ' Frage' : ' Fragen');

  const plan = meldeplan(s.sekunden);
  $('meldeplan').innerHTML = plan.length
    ? 'Bildschirmfüllende Meldungen bei dieser Dauer: '
      + plan.map(([w, t]) => '<b>' + w + '</b> bei ' + mmss(t) + ' Restzeit').join(' und ')
      + '. Die Teilnehmenden tippen sie weg.'
    : 'Zu kurz für Zwischenmeldungen – erst ab 2 Minuten kommt «Noch eine Minute», '
      + 'ab 4 Minuten zusätzlich die Halbzeit.';
  const min = Math.round(s.sekunden / 60);
  document.querySelectorAll('.preset').forEach(b =>
    b.classList.toggle('aktiv', Number(b.dataset.min) === min));
  $('hint-kein-server').hidden = $('rl-an').checked;
  zeigeSitzung();
  $('rl-optionen').hidden = !$('rl-an').checked;
  $('beamer-btn').hidden = !$('rl-an').checked;
  $('qr-beamer-btn').hidden = !$('rl-an').checked || !sitzung;
  const qrAn = !sitzung || sitzung.qr !== false;
  $('qr-beamer-btn').setAttribute('aria-pressed', qrAn);
  $('qr-beamer-btn').textContent = qrAn ? 'QR-Code auf Beamer ausblenden' : 'QR-Code auf Beamer einblenden';
  $('dauer-hint').textContent = $('rl-an').checked ? 'Du startest den Timer für alle.' : 'Die Teilnehmenden starten den Timer selbst.';
  $('karten-btn').hidden = !$('rl-an').checked;
  $('papier-btn').hidden = $('rl-an').checked;
  if (s.rl) {
    const gesamt = s.rl.r * s.sekunden + (s.rl.r - 1) * s.rl.w;
    $('rl-plan').innerHTML = 'Es entstehen <b>' + Math.ceil(s.rl.n / 2) + ' Plätze pro Reihe</b>'
      + (s.rl.n % 2 ? (s.rl.d ? ' (jede Runde eine Dreiergruppe)' : ' (eine Person macht jede Runde abwechselnd Pause)') : '') + '. Gesamtdauer etwa <b>' + Math.ceil(gesamt / 60)
      + ' Minuten</b>. Maximal ' + Math.ceil(s.rl.n / 2) + ' Runden, danach hätten sich alle Paare aus A und B getroffen. Die Leitfragen kommen der Reihe nach aus der Liste.';
  }
  $('rl-ungerade').hidden = !s.rl || s.rl.n % 2 === 0;
  merke();

  /* Der QR-Dienst wird erst nach kurzer Ruhe angefragt, nicht bei jedem Tastendruck. */
  clearTimeout(neuZeichnen);
  neuZeichnen = setTimeout(() => zeichneQR(s), 350);
}

/* ── Link und QR-Code ────────────────────────────────────── */
function qrBild(link) {
  return '<img src="' + qrDatenUrl(link, 4) + '" alt="QR-Code zum Fragensatz">';
}

function basis() {
  return (LOKAL && PUBLIC_BASE) ? PUBLIC_BASE : new URL('./', location.href).href;
}

/* Nur die Fragen entscheiden, ob der kurze Link genügt – sie machen den
   Löwenanteil der Nutzlast aus. Abweichende Dauer oder ein anderer Titel
   reisen als kurze Parameter mit, statt den ganzen Satz in den Link zu zwingen. */
function passenderSlug(s) {
  const slug = $('vorlage').value;
  const v = slug && vorlagen[slug];
  if (!v || !Array.isArray(v.fragen)) return null;
  const gleich = v.fragen.length === s.fragen.length
    && v.fragen.every((f, i) => String(f).trim() === s.fragen[i]);
  return gleich ? slug : null;
}

function rlParameter(s) {
  return s.rl ? '&n=' + s.rl.n + '&r=' + s.rl.r + '&w=' + s.rl.w + (s.rl.k ? '&k=1' : '') + (s.rl.d && s.rl.n % 2 ? '&d=1' : '') : '';
}

async function baueLink(s) {
  if (s.rl) { kurzerLink = true; return sitzung ? basis() + 'speeddating.html?s=' + sitzung.id : ''; }
  const slug = passenderSlug(s);
  if (slug) {
    kurzerLink = true;
    const v = vorlagen[slug];
    let link = basis() + 'join.html?set=' + encodeURIComponent(slug);
    if (s.sekunden !== Number(v.timer_sekunden || 300)) link += '&t=' + s.sekunden;
    if (s.titel !== (v.titel || '')) link += '&titel=' + encodeURIComponent(s.titel);
    return link;
  }
  kurzerLink = false;
  return basis() + 'join.html#d=' + await einpacken(s);
}

/* Ohne Link weder leeres QR-Feld noch Knopf */
function zeigeQrFeld(bild) {
  $('qr-bild').innerHTML = bild;
  $('qr-bild').hidden = $('qr-gross').hidden = !bild;
}

async function zeichneQR(s) {
  const st = $('status');
  if (!s.fragen.length) {
    qrLauf++;
    aktuellerLink = '';
    zeigeQrFeld('');
    $('link-feld').textContent = 'Trag mindestens eine Frage ein, dann entsteht hier der Link.';
    st.hidden = true;
    return;
  }
  if (s.rl) {
    await synchronisiere(s);
    if (!sitzung) {
      qrLauf++;
      aktuellerLink = '';
      zeigeQrFeld('');
      $('link-feld').textContent = 'Starte die Sitzung (Abschnitt Speeddating), dann erscheint hier der QR-Code.';
      st.hidden = true;
      return;
    }
  }
  const lauf = ++qrLauf;
  const link = await baueLink(s);
  if (lauf !== qrLauf) return;   // inzwischen weitergetippt
  aktuellerLink = link;
  zeigeQrFeld(qrBild(aktuellerLink));
  $('link-feld').textContent = aktuellerLink;

  st.hidden = kurzerLink && !(s.rl && sitzung);
  if (kurzerLink) {
    st.className = 'status kurz';
    st.textContent = s.rl && sitzung
      ? 'Kurzcode ' + sitzung.code + ' auf ' + kurzcodeAdresse() + ' – oder QR-Code scannen. Gestartet wird in der Vorbereitung.'
      : '';
  } else {
    st.className = 'status lang';
    st.textContent = 'Feiner QR-Code: am besten mit «QR-Code gross» scannen.';
  }
  $('lokal').hidden = !LOKAL;
  if (LOKAL) {
    $('lokal').className = 'status lang';
    $('lokal').innerHTML = PUBLIC_BASE
      ? 'Diese Seite läuft lokal von der Festplatte. Andere Geräte können solche Links nicht '
        + 'öffnen, deshalb zeigt der QR-Code auf <code>' + PUBLIC_BASE + '</code> – der Fragensatz muss dort '
        + 'also veröffentlicht sein.'
      : 'Diese Seite läuft lokal von der Festplatte – andere Geräte können diesen Link nicht öffnen. '
        + 'Lade den Ordner auf einen Webserver (z. B. GitHub Pages) oder trag in presenter.html '
        + 'unter <code>PUBLIC_BASE</code> die öffentliche Adresse ein.';
  }
}

/* ── Speeddating-Sitzung ─────────────────────────────────── */
/* ── Steuerung: Start und Runden für alle Handys und den Beamer ── */
let lauf = 0, abo = null, steuerTick = null;

function verbindeSteuerung() {
  if (abo) { abo.trenne(); abo = null; }
  lauf = 0;
  $('steuerung').hidden = !sitzung;
  if (!sitzung) { clearInterval(steuerTick); steuerTick = null; return; }
  abo = abonniere(sitzung.id, { beiStatus() {}, beiAenderung: b => { lauf = Number(b && b.lauf) > 0 ? Number(b.lauf) : 0; zeigeSteuerung(); } });
  if (!steuerTick) steuerTick = setInterval(zeigeSteuerung, 500);
}

function planung() {
  const s = lesen();
  return { dauer: s.sekunden, w: s.rl ? s.rl.w : 0, R: s.rl ? s.rl.r : 1 };
}

function steuerZustand() {
  const { dauer, w, R } = planung(), slot = dauer + w;
  if (!lauf) return { z: 'bereit', k: 0, rest: dauer };
  const t = (Date.now() - lauf) / 1000, k = Math.floor(t / slot);
  if (k >= R) return { z: 'ende', k: R - 1, rest: 0 };
  const innen = t - k * slot;
  if (innen < dauer) return { z: 'gespraech', k, rest: Math.ceil(dauer - innen) };
  if (k === R - 1) return { z: 'ende', k, rest: 0 };
  return { z: 'wechsel', k, rest: Math.ceil(slot - innen) };
}

function zeigeSteuerung() {
  if (!sitzung) return;
  const st = steuerZustand(), { R } = planung();
  $('steuer-zeit').textContent = st.z === 'ende' ? '–' : mmss(st.rest);
  $('steuer-text').textContent = st.z === 'bereit' ? 'Bereit. Mit «Los» starten alle Geräte und der Beamer gleichzeitig.'
    : st.z === 'ende' ? 'Alle Runden sind durch.'
    : (st.z === 'wechsel' ? 'Wechsel, gleich Runde ' + (st.k + 2) : 'Runde ' + (st.k + 1)) + ' von ' + R;
  $('st-los').hidden = !(st.z === 'bereit' || st.z === 'ende');
  $('st-wechsel').hidden = st.z !== 'gespraech';
  $('st-stopp').hidden = st.z === 'bereit';
  $('st-zurueck').hidden = $('st-weiter').hidden = st.z === 'bereit';
}

async function setzeLauf(wert) {
  if (!sitzung) return;
  lauf = wert; zeigeSteuerung();
  try { await schreibeWurzel({ ['speeddating/' + sitzung.id + '/lauf']: wert || null }); }
  catch (e) { toast('Nicht gespeichert: ' + e.message); }
}

function springe(d) {
  const { dauer, w, R } = planung(), k = Math.max(0, steuerZustand().k + d);
  if (k >= R) return toast('Das war die letzte Runde.');
  setzeLauf(Date.now() - k * (dauer + w) * 1000);
}

function zeigeSitzung() {
  $('sitzung-start').hidden = !!sitzung;
  $('sitzung-ende').hidden = !sitzung;
  $('sitzung-box').innerHTML = sitzung
    ? 'Sitzung läuft, Kurzcode <b>' + sitzung.code + '</b>. Änderungen gelten sofort. Die Sitzung läuft 24 Stunden.'
    : 'Noch keine Sitzung. Mit «Sitzung starten» entstehen QR-Code und Kurzcode. '
      + 'Gespeichert werden nur Fragen und Einstellungen, keine Namen und keine Antworten, für 24 Stunden.';
}

/* Einstellungen in die laufende Sitzung schreiben, sobald sie sich ändern */
async function synchronisiere(s) {
  zeigeSitzung();
  if (!sitzung) return;
  const meta = sitzungMeta(s, await meineKennung(), sitzung.ablauf, sitzung.code);
  if (sitzung.qr === false) meta.qr = false;
  const text = JSON.stringify(meta);
  if (text === sitzungText) return;
  try { await schreibeWurzel({ ['speeddating/' + sitzung.id + '/meta']: meta }); sitzungText = text; }
  catch (e) { toast('Sitzung nicht aktualisiert: ' + e.message); }
}

async function starteSitzung() {
  const s = lesen();
  if (!s.rl || !s.fragen.length) return toast('Trag zuerst ein paar Fragen ein.');
  $('sitzung-start').disabled = true;
  try {
    const id = neueId(12), ablauf = Date.now() + SITZUNG_DAUER;
    await schreibeWurzel({ ['speeddating/' + id + '/meta']: sitzungMeta(s, await meineKennung(), ablauf) });
    let code = '';
    try { code = await vergebeKurzcode('speeddating', id, 'speeddating/' + id, schreibeWurzel); }
    catch (e) { toast('Kurzcode nicht vergeben – der QR-Code funktioniert trotzdem.'); }
    sitzung = { id, code, ablauf };
    sitzungText = '';
    localStorage.setItem(SITZUNG, JSON.stringify(sitzung));
    verbindeSteuerung();
    aktualisiere();
  } catch (e) {
    toast('Sitzung konnte nicht gestartet werden: ' + e.message);
  }
  $('sitzung-start').disabled = false;
}

async function beendeSitzung() {
  if (!sitzung) return;
  const ae = { ['speeddating/' + sitzung.id]: null };
  if (sitzung.code) ae['kurzcodes/' + sitzung.code] = null;
  try { await schreibeWurzel(ae); } catch (e) { return toast('Sitzung konnte nicht beendet werden: ' + e.message); }
  sitzung = null; sitzungText = '';
  localStorage.removeItem(SITZUNG);
  verbindeSteuerung();
  toast('Sitzung beendet.');
  aktualisiere();
}

/* ── Nutzlast packen (Gegenstück zu join.html) ─────────── */
async function einpacken(s) {
  const roh = new TextEncoder().encode(JSON.stringify({ t: s.titel, s: s.sekunden, f: s.fragen }));
  if (typeof CompressionStream === 'function') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const wr = cs.writable.getWriter(); wr.write(roh); wr.close();
      return '1' + b64u(new Uint8Array(await new Response(cs.readable).arrayBuffer()));
    } catch (e) { /* fällt unten auf unkomprimiert zurück */ }
  }
  return '0' + b64u(roh);
}

function b64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* ── Aktionen ────────────────────────────────────────────── */
function zeigeGross() {
  if (!aktuellerLink) return toast('Es gibt noch keinen Link.');
  $('overlay-titel').textContent = lesen().titel || 'Partnerinterview';
  $('overlay-bild').innerHTML = qrBild(aktuellerLink);
  $('overlay').classList.add('offen');
}

/* Vorschau läuft im Rahmen auf dieser Seite – kein Verlassen, keine
   verlorenen Eingaben. Sie zeigt immer den lokalen Stand. */
function oeffneVorschau() {
  const s = lesen();
  if (!s.fragen.length) return toast('Trag zuerst ein paar Fragen ein.');
  einpacken(s).then(code => {
    /* Nur der Hash zu ändern lädt ein iframe nicht neu – der Zähler erzwingt es. */
    $('vorschau-rahmen').src =
      new URL(s.rl ? 'speeddating.html' : 'join.html', location.href).href + '?v=' + (++vorschauZaehler) + '#d=' + code + rlParameter(s);
    $('vorschau').classList.add('offen');
  });
}

async function kopiere() {
  if (!aktuellerLink) return toast('Es gibt noch keinen Link.');
  try {
    await navigator.clipboard.writeText(aktuellerLink);
    toast('Link kopiert.');
  } catch (e) {
    toast('Kopieren hat nicht geklappt – markier den Link im Feld von Hand.');
  }
}

function exportiere() {
  const s = lesen();
  if (!s.fragen.length) return toast('Trag zuerst ein paar Fragen ein.');
  const slug = machSlug($('vorlage').value || s.titel || 'fragensatz');
  const obj = { slug: slug, titel: s.titel, timer_sekunden: s.sekunden, fragen: s.fragen };
  if (s.rl) obj.speeddating = { n: s.rl.n, r: s.rl.r, w: s.rl.w, k: s.rl.k, d: s.rl.d };
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = slug + '.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);   // sofort freigeben bricht den Download in manchen Browsern ab
  toast('Exportiert als «' + slug + '.json».');
}

function machSlug(text) {
  return String(text).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60).replace(/^-+|-+$/g, '') || 'fragensatz';   // erst kuerzen, dann Striche trimmen
}

function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
}

/* ── Vorlage weitergeben ─────────────────────────────────── */
const fragenZahl = n => n === 1 ? '1 Frage' : n + ' Fragen';
vorlageKnopf({
  tool: 'gespraechsrunden', karte: $('export-btn').closest('.glass'), klasse: 'btn btn-sec',
  holen: () => {
    const s = lesen();
    if (!s.fragen.length) return null;
    const obj = { titel: s.titel, timer_sekunden: s.sekunden, fragen: s.fragen };
    if (s.rl) obj.speeddating = { n: s.rl.n, r: s.rl.r, w: s.rl.w, k: s.rl.k, d: s.rl.d };
    return obj;
  },
  dabei: d => 'Titel, ' + fragenZahl(d.fragen.length) + ', Einstellungen'
});
vorlageEmpfang('gespraechsrunden', d => {
  const fragen = (Array.isArray(d.fragen) ? d.fragen : []).map(f => String(f).replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 200);
  if (!fragen.length) return null;
  const inhalt = { titel: String(d.titel || '').slice(0, 120), timer_sekunden: Number(d.timer_sekunden) || 300, fragen, speeddating: d.speeddating };
  return { inhalt, titel: inhalt.titel || 'Fragensatz', info: fragenZahl(fragen.length) };
}, inhalt => {
  if ($('fragen').value.trim() && !confirm('Die aktuellen Fragen durch die Vorlage ersetzen?')) return false;
  $('vorlage').value = '';
  if (!inhalt.speeddating) $('rl-an').checked = false;
  uebernimm(inhalt);
});
