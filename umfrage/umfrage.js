'use strict';
const $ = id => document.getElementById(id);
const param = new URLSearchParams(location.search);
const umfrageId = (param.get('u') || '').toLowerCase();
const beamer = param.get('beamer') === '1';
document.body.classList.toggle('beamer', beamer);

let ich = null, verbindung = null;
let daten = { meta: null, antworten: {} };
let fidZuletzt = 'a';
const elemente = new Map();   // Antwort-Id → Knopf
let qrEcke = beamer;            // auf dem Beamer steuert die Kontrollseite (meta/qr), Standard: an

const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);

$('qr-btn').addEventListener('click', zeigeGross);
$('qr-ecke').addEventListener('click', zeigeGross);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
$('vorschlag').addEventListener('submit', schlageVor);
$('schaetz').addEventListener('submit', schaetze);
addEventListener('resize', () => beamer && einpassen());

starte();

async function starte() {
  if (!UMFRAGE_ID.test(umfrageId)) return melde('Dieser Link ist unvollständig. Bitte den Link oder QR-Code der Leitung verwenden.');
  try { ich = await meineKennung(); }
  catch (e) { ich = null; beiStatus('Anmeldung fehlgeschlagen', false); }
  verbindung = verbinde(umfrageId, { beiAenderung, beiStatus });
}

function beiStatus(text, ok) {
  $('status').firstElementChild.textContent = text;
  $('status').classList.toggle('aus', !ok);
}

function melde(text) {
  $('meldung').hidden = false;
  $('inhalt').hidden = true;
  $('meldung').firstElementChild.textContent = text;
}

/* ── Darstellung ──────────────────────────────────────────── */
const verborgen = () => daten.meta.ergebnisse === 'verborgen';
const beendet = () => !!daten.meta.gesperrt;
const max = () => Math.max(1, Math.min(10, daten.meta.punkte || 1));

function meineStimmen() {
  return antwortListe(daten, false).filter(([, o]) => o.stimmen && o.stimmen[ich]).map(([id]) => id);
}

function beiAenderung(baum) {
  daten = { meta: baum.meta || null, antworten: baum.antworten || {} };
  raumMeta(daten.meta);
  if (!daten.meta) return melde('Diese Umfrage gibt es nicht (mehr). Vielleicht wurde sie gelöscht oder ist abgelaufen.');
  $('meldung').hidden = true;
  $('inhalt').hidden = false;
  const m = daten.meta;
  document.body.classList.toggle('dunkel', m.darstellung === 'dunkel');
  document.body.classList.toggle('verborgen', verborgen());
  document.querySelector('meta[name=theme-color]').content = m.darstellung === 'dunkel' ? '#36383d' : '#63b85c';
  document.title = (m.frage || 'Umfrage') + ' · Umfrage';
  $('frage').textContent = m.frage || 'Umfrage';
  const fragen = fragenListe(m);
  $('frage-nr').hidden = fragen.length < 2;
  $('frage-nr').textContent = 'Frage ' + (fragen.findIndex(([fid]) => fid === fidVon(m)) + 1) + ' von ' + fragen.length;
  if (fidVon(m) !== fidZuletzt) { fidZuletzt = fidVon(m); $('schaetz-zahl').value = ''; $('vorschlag-text').value = ''; }
  $('sperre').hidden = !beendet() || (beamer && typeof m.loesung === 'number');   // nach dem Auflösen stört der Balken
  countdownZeige(beendet() ? null : m.ende);
  const art = artVon(m);
  $('vorschlag').hidden = art !== 'auswahl' || beamer || beendet() || m.vorschlaege !== true;
  $('vorschlag-btn').disabled = antwortListe(daten, true).length >= MAX_ANTWORTEN;
  $('antworten').hidden = art !== 'auswahl';
  $('skala').hidden = art !== 'skala' || beamer;
  $('schaetz').hidden = art !== 'schaetz' || beamer || beendet();
  $('ergebnis-grafik').hidden = art === 'auswahl';
  if (art === 'auswahl') zeichneAntworten(); else zeichneArt(art);
  if (beamer) {
    qrEcke = m.qr !== false;
    /* Der grosse Beitritts-Code nur, solange noch bei keiner Frage jemand mitgemacht hat */
    const niemand = !Object.values(daten.antworten).some(o => o && (o.stimmen || o.von !== m.owner));
    beitrittsBuehne(niemand && qrEcke && !beendet(), { titel: m.frage || 'Umfrage', link: teilnahmeLink(), code: m.code, beschreibung: 'zur Umfrage' });
    zeigeQrEcke(qrEcke);
    einpassen();
  }
}

/* ── Skala und Schätzfrage ────────────────────────────────── */
const meineSchaetzung = () => antwortListe(daten, true).find(([, o]) => o.von === ich);

function zeichneArt(art) {
  const m = daten.meta, liste = antwortListe(daten, false), grafik = $('ergebnis-grafik');
  grafik.innerHTML = '';
  let info = '', fuss = '';
  if (art === 'skala') {
    const meine = meineStimmen(), box = $('skala');
    const reihe = document.createElement('div');
    reihe.className = 'stufen';
    liste.forEach(([id, o]) => {
      const k = document.createElement('button');
      k.type = 'button';
      k.textContent = o.text;
      k.setAttribute('aria-pressed', meine.includes(id));
      k.disabled = beendet() || !ich;
      k.addEventListener('click', () => stimme(id));
      reihe.appendChild(k);
    });
    const enden = document.createElement('div');
    enden.className = 'enden';
    for (const t of [m.links, m.rechts]) { const d = document.createElement('div'); d.textContent = t || ''; enden.appendChild(d); }
    box.replaceChildren(reihe, enden);
    const n = teilnehmende(liste);
    if (!verborgen()) {
      zeichneSaeulen(grafik, liste, beamer ? m : {});
      const d = durchschnitt(liste);
      fuss = mz(n, 'Stimme', 'Stimmen') + (d ? ' · Durchschnitt ' + d : '');
    } else fuss = mz(n, 'Person hat', 'Personen haben') + ' abgestimmt';
    if (beamer) info = verborgen() ? 'Das Ergebnis wird später aufgedeckt.' : '';
    else info = beendet() ? (meine.length ? 'Danke fürs Abstimmen!' : '') : meine.length ? 'Du kannst deine Wahl jederzeit ändern.' : 'Tippe auf eine Zahl.';
  } else {
    const werte = schaetzungen(liste), loesung = typeof m.loesung === 'number' ? m.loesung : null;
    const offen = !verborgen() || loesung !== null;
    if (offen && (werte.length || loesung !== null)) zeichnePunkte(grafik, werte, loesung);
    fuss = mz(werte.length, 'Schätzung', 'Schätzungen') + (offen && werte.length ? ' · Mitte ' + zahlText(mitteVon(werte)) : '');
    if (loesung !== null && werte.length) {
      const nah = werte.reduce((a, b) => (Math.abs(b - loesung) < Math.abs(a - loesung) ? b : a));
      fuss += ' · Am nächsten: ' + zahlText(nah);
    }
    const meine = meineSchaetzung();
    if (beamer) info = offen ? '' : 'Das Ergebnis wird später aufgedeckt.';
    else {
      info = meine ? 'Deine Schätzung: ' + zahlText(zahlAus(meine[1].text) ?? 0) + (beendet() ? '' : '. Du kannst noch ändern.') : beendet() ? '' : 'Gib eine Zahl ein.';
      $('schaetz-btn').disabled = !ich;
    }
  }
  $('info').textContent = info;
  $('info').hidden = !info;
  $('fuss').textContent = fuss;
}

async function schaetze(e) {
  e.preventDefault();
  if (beamer || beendet() || !ich || !verbindung) return;
  const n = zahlAus($('schaetz-zahl').value);
  if (n === null) return toast('Bitte eine Zahl eingeben.');
  const meine = meineSchaetzung();
  const ok = meine ? await verbindung.ergaenze('antworten/' + meine[0], { text: String(n) })
    : await verbindung.schreibe('antworten/' + neueId(10), zurFrage(daten.meta, { text: String(n), von: ich, t: Date.now(), aus: false }));
  if (!ok) return toast('Nicht gespeichert. Bitte nochmals versuchen.');
  $('schaetz-zahl').value = '';
  $('schaetz-zahl').blur();
}

function zeichneAntworten() {
  const liste = antwortListe(daten, false);
  const summe = liste.reduce((s, [, o]) => s + stimmenVon(o), 0);
  const personen = teilnehmende(liste);
  const zeigen = !verborgen();
  const meine = meineStimmen();
  const rest = max() - meine.length;

  /* Mit sichtbarem Ergebnis nach Stimmen geordnet, sonst in fester Reihenfolge */
  const ordnung = zeigen ? liste.slice().sort((a, b) => stimmenVon(b[1]) - stimmenVon(a[1])) : liste;

  /* FLIP: alte Positionen merken, damit Antworten beim Umsortieren gleiten */
  const vorher = new Map();
  elemente.forEach((el, id) => vorher.set(id, el.getBoundingClientRect().top));

  for (const [id, el] of elemente) if (!liste.some(([i]) => i === id)) { el.remove(); elemente.delete(id); }
  const box = $('antworten');
  ordnung.forEach(([id, o]) => {
    let el = elemente.get(id);
    if (!el) {
      el = document.createElement('button');
      el.className = 'wahl';
      el.innerHTML = '<span class="fuell"></span><span class="haken" aria-hidden="true"></span><span class="text"></span><span class="zahl"></span>';
      el.addEventListener('click', () => stimme(id));
      elemente.set(id, el);
    }
    box.appendChild(el);
    const st = stimmenVon(o);
    const mein = meine.includes(id);
    el.classList.toggle('meins', mein);
    el.classList.toggle('mehrfach', max() > 1);
    el.disabled = beamer || beendet() || !ich;
    el.setAttribute('aria-pressed', mein);
    el.querySelector('.haken').textContent = mein ? '✓' : '';
    el.querySelector('.text').textContent = o.text;
    el.querySelector('.fuell').style.width = zeigen && summe ? (st / summe * 100) + '%' : '0';
    const z = el.querySelector('.zahl');
    z.innerHTML = '';
    if (zeigen) {
      z.append(Math.round(summe ? st / summe * 100 : 0) + ' %');
      const k = document.createElement('small');
      k.textContent = mz(st, 'Stimme', 'Stimmen');
      z.appendChild(k);
    }
    /* Eigener Vorschlag ohne fremde Stimmen: wieder zurückziehen */
    let weg = el.querySelector('.weg');
    const darfWeg = !beamer && !beendet() && o.von === ich && o.von !== daten.meta.owner && Object.keys(o.stimmen || {}).every(u => u === ich);
    if (darfWeg && !weg) {
      weg = document.createElement('span');
      weg.className = 'weg';
      weg.setAttribute('role', 'button');
      weg.title = 'Vorschlag zurückziehen';
      weg.textContent = '✕';
      weg.addEventListener('click', e => { e.stopPropagation(); if (confirm('Deinen Vorschlag zurückziehen?')) verbindung.schreibe('antworten/' + id, null); });
      el.appendChild(weg);
    } else if (!darfWeg && weg) weg.remove();
  });

  /* FLIP: neue Positionen animieren */
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    elemente.forEach((el, id) => {
      const alt = vorher.get(id);
      if (alt === undefined) return;
      const dy = alt - el.getBoundingClientRect().top;
      if (!dy) return;
      el.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.3,.7,.3,1)' });
    });
  }

  let leer = box.querySelector('.leer');
  if (!liste.length) {
    if (!leer) { leer = document.createElement('p'); leer.className = 'leer'; box.appendChild(leer); }
    leer.textContent = daten.meta.vorschlaege
      ? (beamer ? 'Noch keine Antworten. Scannt den QR-Code und schlagt etwas vor!' : 'Noch keine Antworten. Schlag die erste vor!')
      : 'Noch keine Antworten.';
  } else if (leer) leer.remove();

  /* Hinweis und Zusammenfassung */
  let info = '';
  if (beamer) info = verborgen() ? 'Das Ergebnis wird später aufgedeckt.' : '';
  else if (beendet()) info = meine.length ? 'Danke fürs Abstimmen!' : '';
  else if (!liste.length) info = '';
  else if (max() === 1) info = meine.length ? 'Du kannst deine Wahl jederzeit ändern.' : 'Tippe auf eine Antwort.';
  else info = rest > 0 ? 'Du kannst ' + mz(max(), 'Stimme', 'Stimmen') + ' verteilen, höchstens eine pro Antwort. Noch ' + rest + ' übrig.'
    : 'Alle Stimmen verteilt. Antippen nimmt zurück.';
  if (!beamer && !beendet() && verborgen() && liste.length) info += (info ? ' ' : '') + 'Das Ergebnis zeigt die Leitung später.';
  $('info').textContent = info;
  $('info').hidden = !info;
  $('fuss').textContent = (zeigen ? mz(summe, 'Stimme', 'Stimmen') + ' · ' : '') + mz(personen, 'Person hat', 'Personen haben') + ' abgestimmt';
}

/* ── Abstimmen und vorschlagen ────────────────────────────── */
function stimme(id) {
  if (beamer || beendet() || !ich || !verbindung) return;
  const meine = meineStimmen();
  const pfad = aid => 'antworten/' + aid + '/stimmen/' + ich;
  if (meine.includes(id)) return verbindung.schreibe(pfad(id), null);
  if (max() === 1) meine.forEach(aid => verbindung.schreibe(pfad(aid), null));
  else if (meine.length >= max()) return toast('Du hast alle ' + max() + ' Stimmen verteilt. Nimm zuerst eine zurück.');
  if (navigator.vibrate) navigator.vibrate(15);
  verbindung.schreibe(pfad(id), true);
}

async function schlageVor(e) {
  e.preventDefault();
  const text = $('vorschlag-text').value.replace(/\s+/g, ' ').trim().slice(0, MAX_ANTWORT);
  if (!text || !ich || !verbindung) return;
  const doppelt = antwortListe(daten, true).find(([, o]) => o.text.toLowerCase() === text.toLowerCase());
  if (doppelt) {
    $('vorschlag-text').value = '';
    if (doppelt[1].aus) return toast('Diese Antwort gibt es schon.');
    toast('Diese Antwort gibt es schon – stimm einfach dafür.');
    const el = elemente.get(doppelt[0]);
    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); }
    return;
  }
  $('vorschlag-text').value = '';
  const ok = await verbindung.schreibe('antworten/' + neueId(10), zurFrage(daten.meta, { text, von: ich, t: Date.now(), aus: false }));
  if (!ok) toast('Das ging nicht – vielleicht ist die Abstimmung beendet.');
}

/* ── Beamer: alles so gross wie möglich, ohne Scrollen ───── */
function einpassen() {
  const root = document.documentElement;
  const main = $('inhalt');
  let s = 1.6;
  root.style.setProperty('--s', s);
  const zuGross = () => (einzeilig($('frage')), main.scrollHeight > main.clientHeight + 1 || main.scrollWidth > main.clientWidth + 1);
  while (s > .45 && zuGross()) {
    s -= .05;
    root.style.setProperty('--s', s.toFixed(2));
  }
  einzeilig($('frage'));
}

/* ── QR-Code ──────────────────────────────────────────────── */
const teilnahmeLink = () => raumLink(new URL('umfrage.html?u=' + umfrageId, location.href).href);

function qrBild(px) { return qrBildFuer(teilnahmeLink(), 'zur Umfrage'); }

function zeigeQrEcke(an) {
  qrEcke = an;
  const e = $('qr-ecke');
  if (an && !e.firstChild) e.appendChild(qrBild(480));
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
  $('overlay-titel').textContent = (daten.meta && daten.meta.frage) || 'Umfrage';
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

