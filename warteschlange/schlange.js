'use strict';
const $ = id => document.getElementById(id);
const param = new URLSearchParams(location.search);
const schlangeId = (param.get('s') || '').toLowerCase();
const beamer = param.get('beamer') === '1';
/* Namen aus dem Link (hinter dem «#») nur auf diesem Gerät merken */
{ const m = location.hash.match(/n=([A-Za-z0-9_-]+)/); const l = m ? entpackeNamen(m[1]) : [];
  if (l.length && /^[a-z0-9]{12}$/.test(schlangeId)) speichereLokaleNamen(schlangeId, l); }
const NAME_KEY = 'schlange-name-' + schlangeId;
document.body.classList.toggle('beamer', beamer);

let ich = null, verbindung = null;
let daten = { meta: null, meldungen: {} };
let meinName = localStorage.getItem(NAME_KEY) || '';
let nameWaehlen = false;          // «Name ändern» gedrückt
let hatteMeldung = null;          // war ich beim letzten Stand gemeldet?
let selbstZurueck = false;
/* Schutz: an welchen Namen dieses Gerät gebunden ist (null: an keinen, undefined: noch unbekannt) */
let bindung;
let bindungStand = null;          // meta.frei / meta.wort beim letzten Nachsehen
let wortNr = null;                // Name gewählt, Wort noch offen
let sperrText = '';
let warSchonJemand = false;       // Beamer: nach der ersten Meldung keine grosse Bühne mehr
let qrEcke = beamer;            // auf dem Beamer steuert die Kontrollseite (meta/qr), Standard: an


$('qr-btn').addEventListener('click', zeigeGross);
$('qr-ecke').addEventListener('click', zeigeGross);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
$('name-form').addEventListener('submit', e => { e.preventDefault(); waehleName($('name-text').value); });
$('name-aendern').addEventListener('click', () => { nameWaehlen = true; sperrText = ''; zeichne(); });
$('wort-zurueck').addEventListener('click', () => { wortNr = null; sperrText = ''; zeichne(); });
$('wort-form').addEventListener('submit', e => { e.preventDefault(); sendeWort(); });
$('melde-frage').addEventListener('click', () => melde('frage', false));
$('melde-dringend').addEventListener('click', () => melde('frage', true));
$('melde-fertig').addEventListener('click', () => melde('fertig', false));
$('zurueck-btn').addEventListener('click', zurueckziehen);
$('dringend-btn').addEventListener('click', () => {
  const k = meineMeldung();
  if (k) verbindung.ergaenze('meldungen/' + ich, { dringend: !k.dringend });
});
addEventListener('resize', () => beamer && einpassen());
setInterval(() => daten.meta && zeichne(), 20000);   // regelmässig neu zeichnen

starte();

async function starte() {
  if (!SCHLANGE_ID.test(schlangeId)) return zeigeMeldung('Dieser Link ist unvollständig. Bitte den Link, QR-Code oder Code der Leitung verwenden.');
  try { ich = await meineKennung(); }
  catch (e) { ich = null; beiStatus('Anmeldung fehlgeschlagen', false); }
  verbindung = verbinde(schlangeId, { beiAenderung, beiStatus });
}

function beiStatus(text, ok) {
  $('status').firstElementChild.textContent = text;
  $('status').classList.toggle('aus', !ok);
}

function zeigeMeldung(text) {
  $('meldung').hidden = false;
  $('inhalt').hidden = true;
  $('meldung').firstElementChild.textContent = text;
}

const meineMeldung = () => ich && daten.meldungen[ich] && typeof daten.meldungen[ich].t === 'number' ? daten.meldungen[ich] : null;
const geschlossen = () => !!daten.meta.gesperrt;

function beiAenderung(baum) {
  raumMeta(baum.meta);
  daten = { meta: baum.meta || null, meldungen: baum.meldungen || {} };
  if (!daten.meta) return zeigeMeldung('Diese Warteschlange gibt es nicht (mehr). Vielleicht wurde sie gelöscht oder ist abgelaufen.');
  const m = daten.meta;
  $('meldung').hidden = true;
  $('inhalt').hidden = false;
  document.body.classList.toggle('dunkel', m.darstellung === 'dunkel');
  document.querySelector('meta[name=theme-color]').content = m.darstellung === 'dunkel' ? '#36383d' : '#0027a9';
  document.title = (m.titel || 'Warteschlange') + ' · Warteschlange';

  /* Die Leitung hat meine Meldung als erledigt markiert */
  const jetztDa = !!meineMeldung();
  if (hatteMeldung && !jetztDa && !selbstZurueck && !beamer) {
    toast('Erledigt – du bist nicht mehr in der Warteschlange.');
    if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
  }
  if (!jetztDa) selbstZurueck = false;
  hatteMeldung = jetztDa;

  const marke = m.schutz ? String(m.frei || 0) + '/' + !!m.wort : null;
  if (marke && marke !== bindungStand && ich && !beamer) { bindungStand = marke; ladeBindung(); }

  zeichne();
}

function zeichne() {
  const m = daten.meta;
  const liste = meldungListe(daten, beamer ? schlangeId : null);
  $('titel').textContent = m.titel || 'Warteschlange';
  $('sperre').hidden = !geschlossen();

  if (beamer) zeichneBeamerKopf(liste);
  else {
    /* Ohne Namensliste auf diesem Gerät (z. B. Beitritt per Kurzcode): Name selbst eintippen */
    const namen = lokaleNamen(schlangeId).length ? namenListe(m.namen) : [];
    const meine = meineMeldung();
    if (bindung) meinName = bindung.n;
    /* Mit Zufallswort braucht es zuerst die Bindung */
    const wortFehlt = mitWort() && !bindung;
    const ohneName = !meinName || nameWaehlen || wortFehlt || (namen.length && !namen.includes(meinName) && !meine);
    const wartet = geschuetzt() && bindung === undefined;
    const wortOhneListe = wortFehlt && !namen.length;
    $('wer').hidden = !ohneName || wartet;
    $('melden').hidden = ohneName || wartet || !!meine;
    $('position').hidden = !meine || ohneName || wartet;
    if (ohneName) zeichneNamen(namen);
    /* Wort-Eingabe statt Namenswahl */
    const wort = wortFehlt && (wortOhneListe || wortNr !== null);
    $('wort-form').hidden = !wort;
    $('wer').firstElementChild.hidden = wort && !wortOhneListe;
    if (wort) { $('namen').hidden = true; $('name-form').hidden = true; }
    $('wort-wer').hidden = wortOhneListe;
    $('wort-titel').hidden = wortOhneListe;
    $('wort-nr').hidden = !wortOhneListe;
    $('wort-name').textContent = wortNr === null ? '' : aufloesen(schlangeId, wortNr);
    $('wort-hinweis').textContent = wortOhneListe ? 'Nummer und Wort stehen auf deinem Zettel.' : 'Es steht auf deinem Zettel. Nur beim ersten Mal nötig.';
    $('name-sperre').hidden = !sperrText || !ohneName;
    $('name-sperre').textContent = sperrText;
    $('mein-name').textContent = anzeigeName(meinName);
    $('melde-dringend').hidden = m.dringend !== true;
    $('melde-fertig').hidden = m.fertig !== true;
    $('notiz-teil').hidden = m.notiz !== true || $('wahl').hidden || geschlossen();
    $('wahl').querySelectorAll('.melden').forEach(b => { b.disabled = geschlossen() || !ich; });
    if (meine) {
      const vor = liste.findIndex(([id]) => id === ich);
      $('pos-kicker').textContent = meine.art === 'fertig' ? 'Fertig gemeldet' : 'Deine Position';
      $('pos-gross').textContent = vor === 0 ? 'Du bist dran' : 'Nr. ' + (vor + 1) + ' von ' + liste.length;
      $('pos-text').textContent = vor === 0
        ? 'Die Leitung kommt als Nächstes zu dir.'
        : (vor === 1 ? 'Noch 1 Person vor dir. ' : 'Noch ' + vor + ' Personen vor dir. ')
          + (meine.art === 'fertig' ? 'Du kannst schon eine Zusatzaufgabe anfangen.' : 'Arbeite weiter, wo es geht.');
      $('zurueck-btn').textContent = meine.art === 'fertig' ? 'Abmelden' : 'Frage zurückziehen';
      $('dringend-btn').hidden = meine.art !== 'frage' || (m.dringend !== true && !meine.dringend);
      $('dringend-btn').textContent = meine.dringend ? 'Doch nicht dringend' : 'Als dringend markieren';
    }
  }

  strahlZeichnen(false);
  $('liste-linie').hidden = beamer;
  $('liste-titel').hidden = beamer;
  $('legende').hidden = !beamer || !liste.length;
  if (beamer) {
    qrEcke = m.qr !== false;
    if (liste.length) warSchonJemand = true;
    beitrittsBuehne(!warSchonJemand && qrEcke && !geschlossen(), { titel: m.titel || 'Warteschlange', link: teilnahmeLink(), code: m.code, beschreibung: 'zur Warteschlange' });
    zeigeQrEcke(qrEcke);
  }
}

function strahlZeichnen(still) {
  zeichneStrahl($('strahl-box'), meldungListe(daten, beamer ? schlangeId : null), {
    richtung: beamer ? 'quer' : 'hoch',
    zeit: false,
    ich: beamer ? null : ich,
    still,
    leer: beamer ? 'Wer eine Frage hat, scannt den QR-Code.' : 'Niemand wartet.'
  });
}

/* Beamer: oben gross, wer als Nächstes dran ist */
function zeichneBeamerKopf(liste) {
  $('beamer-kopf').hidden = false;
  const erste = liste[0];
  $('jetzt-kicker').textContent = erste ? 'Als Nächstes' : 'Warteschlange';
  $('jetzt-name').textContent = erste ? erste[1].name : 'Niemand wartet';
  const art = erste ? artVon(erste[1]) : null;

  $('jetzt-info').textContent = erste ? ART[art].name : '';
  $('jetzt-info').hidden = !erste;
}

/* ── Schutz: ein Gerät, ein Name ──────────────────────────── */
const geschuetzt = () => !!(daten.meta && daten.meta.schutz && daten.meta.namen);
const mitWort = () => geschuetzt() && daten.meta.wort === true;
/* Ohne Namensliste auf diesem Gerät bleibt nur die Nummer */
const anzeigeName = n => geschuetzt() && /^\d+$/.test(n) && !lokaleNamen(schlangeId)[n - 1] ? 'Nr. ' + n : aufloesen(schlangeId, n);

async function ladeBindung() {
  try {
    const b = await liesWurzel('schlange-bindung/' + schlangeId + '/' + ich);
    bindung = b && typeof b.n === 'string' ? b : null;
    /* War gebunden und wurde freigegeben (auch während die Seite zu war): Name neu wählen */
    if (!bindung && localStorage.getItem(NAME_KEY + '-gebunden')) { meinName = ''; localStorage.removeItem(NAME_KEY); nameWaehlen = false; }
    merkeBindung(bindung);
    if (bindung) wortNr = null;
    sperrText = '';
  } catch (e) { bindungStand = null; }
  zeichne();
}

function merkeBindung(b) {
  if (b) localStorage.setItem(NAME_KEY + '-gebunden', '1');
  else localStorage.removeItem(NAME_KEY + '-gebunden');
}

/* Die Leitung sieht, wer welchen Namen wollte */
async function merkeVersuch(nr) {
  const k = 'schlange-versuche-' + schlangeId + '-' + nr;
  const z = Math.min(999, Number(localStorage.getItem(k) || 0) + 1);
  localStorage.setItem(k, z);
  try { await schreibeWurzel({ ['schlange-versuche/' + schlangeId + '/' + ich + '/' + nr]: { t: SERVERZEIT, z } }); } catch (e) {}
}

function sperre(text) { sperrText = text; wortNr = null; zeichne(); }
function fremderName(nr) {
  nameWaehlen = true;
  merkeVersuch(nr);
  sperre('Dieses Gerät gehört zu ' + anzeigeName(bindung.n) + '. Nur die Leitung kann das ändern.');
}
function belegt(nr) {
  merkeVersuch(nr);
  meinName = ''; localStorage.removeItem(NAME_KEY);
  sperre(anzeigeName(nr) + ' ist schon auf einem anderen Gerät angemeldet. Bitte bei der Leitung melden.');
}

let prueft = false;
async function sendeWort() {
  const nr = wortNr !== null ? wortNr : $('wort-nr').value.trim();
  const wort = wortForm($('wort-text').value);
  if (!/^[1-9]\d{0,3}$/.test(nr)) { $('wort-nr').focus(); return; }
  if (!wort) { $('wort-text').focus(); return; }
  if (prueft || !ich) return;
  prueft = true;
  const erg = await beanspruche(schlangeId, ich, nr, wort);
  prueft = false;
  if (erg === 'belegt') return belegt(nr);
  if (erg === 'wort') {
    merkeVersuch(nr);
    sperrText = 'Das Wort stimmt nicht.';
    return zeichne();
  }
  if (erg !== 'ok') return toast('Das ging nicht. Bitte noch einmal versuchen.');
  bindung = { n: nr };
  merkeBindung(bindung);
  meinName = nr;
  localStorage.setItem(NAME_KEY, nr);
  $('wort-text').value = '';
  wortNr = null; sperrText = ''; nameWaehlen = false;
  zeichne();
}

function zeichneNamen(namen) {
  const box = $('namen');
  const schluessel = namen.join('\n');
  if (box.dataset.namen !== schluessel) {
    box.dataset.namen = schluessel;
    box.innerHTML = '';
    namen.forEach(n => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = aufloesen(schlangeId, n);
      b.addEventListener('click', () => waehleName(n));
      box.appendChild(b);
    });
  }
  box.hidden = !namen.length;
  $('name-form').hidden = namen.length > 0;
  if (!namen.length && !$('name-text').value) $('name-text').value = meinName;
}

async function waehleName(n) {
  n = String(n || '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  if (!n) { $('name-text').focus(); return; }
  sperrText = '';
  if (geschuetzt() && lokaleNamen(schlangeId).length) {
    if (bindung && bindung.n !== n) return fremderName(n);
    if (!bindung) {
      let wer = null;
      try { wer = await liesWurzel('schlange-namen/' + schlangeId + '/' + n); } catch (e) {}
      if (wer && wer !== ich) return belegt(n);
      if (mitWort()) { wortNr = n; $('wort-text').value = ''; zeichne(); $('wort-text').focus(); return; }
    }
  }
  meinName = n;
  localStorage.setItem(NAME_KEY, n);
  nameWaehlen = false;
  const k = meineMeldung();
  if (k && k.name !== n) verbindung.ergaenze('meldungen/' + ich, { name: n });
  zeichne();
}

/* ── Melden und zurückziehen ──────────────────────────────── */
async function melde(art, dringend) {
  if (!ich || !verbindung || !meinName || geschlossen()) return;
  if (navigator.vibrate) navigator.vibrate(15);
  /* Ohne Zufallswort bindet sich das Gerät erst mit der ersten Meldung */
  if (geschuetzt() && !bindung && /^\d+$/.test(meinName)) {
    const nr = meinName, erg = await beanspruche(schlangeId, ich, nr);
    if (erg === 'belegt') return belegt(nr);
    if (erg !== 'ok') return toast('Das ging nicht. Bitte noch einmal versuchen.');
    bindung = { n: nr };
    merkeBindung(bindung);
  }
  const notiz = daten.meta.notiz === true ? $('notiz').value.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
  const meldung = { name: meinName, art, dringend: !!dringend, t: SERVERZEIT };
  if (notiz) meldung.notiz = notiz;
  const ok = await verbindung.schreibe('meldungen/' + ich, meldung);
  if (ok) $('notiz').value = '';
  if (!ok) toast('Das ging nicht – vielleicht ist die Warteschlange geschlossen.');
}

function zurueckziehen() {
  if (!meineMeldung()) return;
  selbstZurueck = true;
  verbindung.schreibe('meldungen/' + ich, null);
}

/* ── Beamer ───────────────────────────────────────────────── */

/* Alles so gross wie möglich, ohne Scrollen */
function einpassen() {
  if (!daten.meta) return;
  const root = document.documentElement;
  const main = $('inhalt');
  const passt = () => (einzeilig($('titel')), true) && main.scrollHeight <= main.clientHeight + 1 && main.scrollWidth <= main.clientWidth + 1;
  let s = 1.6;
  root.style.setProperty('--s', s);
  markiereZeilenende($('strahl-box').querySelector('.strahl'));
  while (s > .4 && !passt()) {
    s = Math.round((s - .05) * 100) / 100;
    root.style.setProperty('--s', s);
    markiereZeilenende($('strahl-box').querySelector('.strahl'));
  }
}

/* ── QR-Code und Kurzcode ─────────────────────────────────── */
const teilnahmeLink = () => raumLink(new URL('schlange.html?s=' + schlangeId, location.href).href + namenFragment(schlangeId));

function qrBild(px) { return qrBildFuer(teilnahmeLink(), 'zur Warteschlange'); }

function zeigeQrEcke(an) {
  qrEcke = an;
  const e = $('qr-ecke');
  if (an && !e.firstChild) { const img = qrBild(480); img.addEventListener('load', () => zeigeQrEcke(qrEcke)); e.appendChild(img); }
  /* Kurzcode unter dem QR-Code, für den Beitritt am Laptop */
  const code = daten.meta && daten.meta.code;
  let el = e.querySelector('.eck-code');
  if (code && !el) { el = document.createElement('div'); el.className = 'eck-code'; e.appendChild(el); }
  if (el && !code) el.remove();
  if (code && el.dataset.code !== code) {
    el.dataset.code = code;
    el.innerHTML = '';
    el.append(kurzcodeAdresse(), codeFett(code));
  }
  e.hidden = !an;
  document.body.style.setProperty('--qr-platz', an ? (e.offsetWidth + 16) + 'px' : '0px');
  einpassen();
}

function zeigeGross() {
  $('overlay-titel').textContent = (daten.meta && daten.meta.titel) || 'Warteschlange';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(800));
  $('overlay-link').textContent = teilnahmeLink();
  const code = daten.meta && daten.meta.code;
  $('overlay').classList.toggle('mit-code', !!code);
  $('overlay-code').hidden = !code;
  $('overlay-code').innerHTML = '';
  if (code) $('overlay-code').append('Code auf ' + kurzcodeAdresse(), codeFett(code));
  $('overlay').classList.add('offen');
}

