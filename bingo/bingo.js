'use strict';
const $ = id => document.getElementById(id);
const param = new URLSearchParams(location.search);
const bingoId = (param.get('b') || '').toLowerCase();
const beamer = param.get('beamer') === '1';
document.body.classList.toggle('beamer', beamer);

let ich = null, verbindung = null;
let daten = { meta: null, spieler: {} };
let beigetreten = false;        // Beitritt läuft oder ist geschehen
let hatteKarte = false;
let offenFeld = null;           // Aussage, die im Blatt geöffnet ist
let qrEcke = beamer;            // auf dem Beamer steuert die Kontrollseite (meta/qr), Standard: an

const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);

$('qr-btn').addEventListener('click', zeigeGross);
$('qr-ecke').addEventListener('click', zeigeGross);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('overlay').classList.remove('offen'); schliesseBlatt(); } });
$('blatt-hinten').addEventListener('click', schliesseBlatt);
$('blatt-zu').addEventListener('click', schliesseBlatt);
$('blatt-form').addEventListener('submit', e => { e.preventDefault(); bestaetige(); });
$('kz-feld').addEventListener('input', () => { $('kz-feld').value = kzNormal($('kz-feld').value).slice(0, 4); $('blatt-fehler').textContent = ''; });
$('blatt-zurueck').addEventListener('click', nimmZurueck);
addEventListener('resize', () => beamer && einpassen());

starte();

async function starte() {
  if (!BINGO_ID.test(bingoId)) return zeigeMeldung('Dieser Link ist unvollständig. Bitte den Link, QR-Code oder Code der Leitung verwenden.');
  try { ich = await meineKennung(); }
  catch (e) { ich = null; beiStatus('Anmeldung fehlgeschlagen', false); }
  verbindung = verbinde(bingoId, { beiAenderung, beiStatus });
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

const meine = () => ich && daten.spieler[ich] ? spielerListe(daten).find(s => s.uid === ich) || null : null;

function beiAenderung(baum) {
  raumMeta(baum.meta);
  daten = { meta: baum.meta || null, spieler: baum.spieler || {} };
  if (!daten.meta) return zeigeMeldung('Dieses Bingo gibt es nicht (mehr). Vielleicht wurde es gelöscht oder ist abgelaufen.');
  const m = daten.meta;
  $('meldung').hidden = true;
  $('inhalt').hidden = beamer;
  document.body.classList.toggle('dunkel', m.darstellung === 'dunkel');
  document.querySelector('meta[name=theme-color]').content = m.darstellung === 'dunkel' ? '#2b2d31' : '#d9c28f';
  document.title = (m.titel || 'Eisbrecher-Bingo') + ' · Eisbrecher-Bingo';

  if (!beamer) {
    /* Karte wurde von der Leitung entfernt (neue Runde): neue Karte holen */
    if (hatteKarte && !daten.spieler[ich] && beigetreten) { beigetreten = false; toast('Neue Runde: Du bekommst eine neue Karte.'); }
    if (!daten.spieler[ich] && !beigetreten && !m.gesperrt && ich && aussagenListe(m).length >= (m.groesse === 16 ? 16 : 9)) trittBei();
    hatteKarte = !!daten.spieler[ich];
  }
  if (beamer) qrEcke = m.qr !== false;
  zeichne();
}

/* ── Beitritt: Karte ziehen, Kennzeichen vergeben ─────────── */
async function trittBei() {
  beigetreten = true;
  const m = daten.meta, g = m.groesse === 16 ? 16 : 9;
  const vergeben = new Set(spielerListe(daten).map(s => s.kz));
  const kz = neuesKennzeichen(vergeben);
  if (!kz) { beigetreten = false; return toast('Gerade sind alle Kennzeichen vergeben.'); }
  const karte = ziehKarte(aussagenListe(m).map(([i]) => i), g);
  const ok = await verbindung.schreibe('spieler/' + ich, { kz, karte: karte.join(',') });
  if (!ok) { beigetreten = false; toast('Beitritt nicht möglich – vielleicht ist das Bingo geschlossen.'); }
}

function zeichne() {
  const m = daten.meta;
  $('titel').textContent = m.titel || 'Eisbrecher-Bingo';
  if (beamer) return zeichneBeamer();
  const s = meine();
  $('sperre').hidden = !(m.gesperrt && !s);
  $('spiel').hidden = !s;
  if (!s) return;
  const g = m.groesse === 16 ? 16 : 9, n = seite(g);
  const text = Object.fromEntries(aussagenListe(m).map(([i, t]) => [i, aussageSatz(t)]));
  const st = kartenStand(s, g);
  const reihenFelder = new Set();
  reihenVon(g).filter(r => r.every(i => s.treffer[s.karte[i]] !== undefined)).forEach(r => r.forEach(i => reihenFelder.add(i)));

  $('mein-kz').textContent = s.kz;
  $('fort-zahl').textContent = st.bestaetigt + ' von ' + g + ' bestätigt';
  $('fort-reihen').textContent = st.reihen ? mz(st.reihen, 'Reihe', 'Reihen') : '';
  $('fort-balken').style.width = Math.round(st.bestaetigt / g * 100) + '%';
  $('jubel').hidden = !st.reihen;
  $('jubel').textContent = st.voll ? 'Volle Karte! Alle Felder sind bestätigt.' : (st.reihen === 1 ? 'Bingo! Eine Reihe ist vollständig.' : 'Bingo! ' + st.reihen + ' Reihen sind vollständig.');

  const karte = $('karte');
  karte.className = 'n' + n;
  const schluessel = s.karte.join(',') + '|' + JSON.stringify(s.treffer) + '|' + [...reihenFelder].join(',');
  if (karte.dataset.stand !== schluessel) {
    karte.dataset.stand = schluessel;
    karte.innerHTML = '';
    s.karte.forEach((a, pos) => {
      const von = s.treffer[a];
      const b = document.createElement('button');
      b.className = 'feld' + (von ? ' ok' : '') + (reihenFelder.has(pos) ? ' reihe' : '');
      b.type = 'button';
      const t = document.createElement('span');
      t.className = 't';
      t.textContent = text[a] || '';
      b.appendChild(t);
      if (von) {
        const h = document.createElement('span');
        h.className = 'ic ic-haken haken';
        h.setAttribute('aria-hidden', 'true');
        const v = document.createElement('span');
        v.className = 'von';
        v.textContent = von;
        b.append(h, v);
        b.setAttribute('aria-label', (text[a] || '') + ', bestätigt von ' + von);
      } else b.setAttribute('aria-label', (text[a] || '') + ', noch nicht bestätigt');
      b.addEventListener('click', () => oeffneBlatt(a));
      karte.appendChild(b);
    });
  }
  /* Wie oft habe ich anderen schon bestätigt? */
  const geholfen = spielerListe(daten).reduce((z, p) => z + Object.values(p.treffer).filter(k => k === s.kz).length, 0);
  $('hinweis').textContent = (st.bestaetigt === 0
    ? 'Trifft etwas auf jemanden zu? Feld antippen.'
    : 'Tippe ein bestätigtes Feld an, um die Bestätigung zurückzunehmen.')
    + (geholfen ? ' Du hast schon ' + mz(geholfen, 'Mal', 'Mal') + ' bestätigt.' : '');
  if (offenFeld !== null) aktualisiereBlatt();
}

/* ── Bestätigen ───────────────────────────────────────────── */
function oeffneBlatt(a) {
  offenFeld = a;
  $('kz-feld').value = '';
  $('blatt-fehler').textContent = '';
  aktualisiereBlatt();
  $('blatt-hinten').classList.add('offen');
  $('blatt').classList.add('offen');
  if (!meine().treffer[a]) setTimeout(() => $('kz-feld').focus(), 50);
}
function aktualisiereBlatt() {
  const s = meine();
  if (!s || offenFeld === null) return schliesseBlatt();
  const text = Object.fromEntries(aussagenListe(daten.meta).map(([i, t]) => [i, aussageSatz(t)]));
  const von = s.treffer[offenFeld];
  $('blatt-aussage').textContent = text[offenFeld] || '';
  $('blatt-form').hidden = !!von;
  $('blatt-zurueck').hidden = !von;
  $('blatt-text').textContent = von
    ? 'Bestätigt von ' + von + '.'
    : 'Gib das Kennzeichen der Person ein.';
}
function schliesseBlatt() {
  offenFeld = null;
  $('blatt').classList.remove('offen');
  $('blatt-hinten').classList.remove('offen');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
async function bestaetige() {
  const s = meine();
  if (!s || offenFeld === null) return;
  const kz = kzNormal($('kz-feld').value);
  const fehler = t => { $('blatt-fehler').textContent = t; $('kz-feld').focus(); };
  if (!KZ_MUSTER.test(kz)) return fehler('Ein Kennzeichen hat 4 Buchstaben, z. B. TOBI.');
  if (kz === s.kz) return fehler('Das ist dein eigenes Kennzeichen. Frag eine andere Person.');
  if (!spielerListe(daten).some(p => p.kz === kz)) return fehler('Dieses Kennzeichen gibt es nicht. Prüfe es auf dem Gerät der anderen Person.');
  if (!daten.meta.mehrfach && Object.values(s.treffer).includes(kz)) return fehler('Diese Person hat dir schon ein Feld bestätigt. Such für jedes Feld eine andere Person.');
  const a = offenFeld;
  if (navigator.vibrate) navigator.vibrate(15);
  const ok = await verbindung.schreibe('spieler/' + ich + '/treffer/' + a, kz);
  if (!ok) return fehler('Das ging nicht. Bitte nochmals versuchen.');
  schliesseBlatt();
}
function nimmZurueck() {
  if (offenFeld === null) return;
  verbindung.schreibe('spieler/' + ich + '/treffer/' + offenFeld, null);
  schliesseBlatt();
}

/* ── Beamer ───────────────────────────────────────────────── */
const SEITE_ZEILEN = 8;
function zeichneBeamer() {
  const w = auswerten(daten);
  $('b-titel').textContent = daten.meta.titel || 'Eisbrecher-Bingo';
  const prozent = Math.round(w.anteil * 100);
  $('b-prozent').textContent = prozent;
  $('b-balken').style.width = prozent + '%';
  $('b-unter').textContent = w.personen
    ? w.summe + ' von ' + w.felder + ' Feldern bestätigt'
    : 'Noch niemand dabei. Scanne den QR-Code oder gib den Code ein.';
  $('b-personen').textContent = w.personen;
  $('b-personen-wort').textContent = w.personen === 1 ? 'Person' : 'Personen';
  $('b-reihen').textContent = w.mitReihe;
  $('b-voll').textContent = w.voll;

  beitrittsBuehne(!w.personen && qrEcke && !daten.meta.gesperrt, { titel: daten.meta.titel || 'Eisbrecher-Bingo', link: teilnahmeLink(), code: daten.meta.code, beschreibung: 'zum Bingo' });
  const u = w.ueberraschung;
  $('b-ueber').hidden = !u;
  if (u) {
    $('b-ueber-text').textContent = u.text;
    $('b-ueber-zahl').textContent = 'Nur ' + mz(u.zahl, 'Mal', 'Mal') + ' bestätigt, obwohl diese Aussage auf ' + mz(u.karten, 'Karte', 'Karten') + ' stand.';
  }

  /* Häufigkeiten: die am häufigsten bestätigten Aussagen */
  const oben = w.zeilen.filter(z => z.zahl > 0).sort((a, b) => b.zahl - a.zahl || a.i - b.i).slice(0, SEITE_ZEILEN);
  const max = oben.length ? oben[0].zahl : 1;
  const box = $('b-haeufig');
  box.innerHTML = '';
  if (!oben.length) {
    const p = document.createElement('p');
    p.className = 'leer-hinweis';
    p.textContent = 'Sobald die ersten Felder bestätigt sind, erscheinen hier die häufigsten Aussagen.';
    box.appendChild(p);
  }
  oben.forEach(z => {
    const r = document.createElement('div');
    r.className = 'zeile-h';
    const t = document.createElement('div');
    t.className = 'text';
    t.textContent = z.text;
    const bahn = document.createElement('div');
    bahn.className = 'bahn';
    const i = document.createElement('i');
    i.style.width = Math.max(3, Math.round(z.zahl / max * 100)) + '%';
    bahn.appendChild(i);
    const n = document.createElement('div');
    n.className = 'n';
    n.textContent = z.zahl;
    r.append(t, bahn, n);
    box.appendChild(r);
  });
  zeichneSchluss();
  zeigeQrEcke(qrEcke);
}

/* Schlussrunde: ein Treffer statt der Übersicht, das Kennzeichen erst nach dem Auflösen */
function zeichneSchluss() {
  const f = daten.meta.schlussrunde === true ? daten.meta.finale : null;
  $('beamer').classList.toggle('schluss', !!f);
  $('b-schluss').hidden = !f;
  if (!f) return;
  const text = (aussagenListe(daten.meta).find(([i]) => i === f.a) || [0, ''])[1];
  $('b-schluss-nr').textContent = 'Schlussrunde · ' + f.nr + ' von ' + f.von;
  $('b-schluss-text').textContent = '«' + aussageSatz(text) + '»';
  $('b-schluss-kz').textContent = f.auf ? f.wer : '?';
  $('b-schluss-kz').classList.toggle('zu', !f.auf);
  $('b-schluss-unter').textContent = f.auf ? 'gefunden von ' + f.finder : 'Wer ist es?';
}

/* Alles so gross wie möglich, ohne Scrollen */
function einpassen() {
  if (!daten.meta) return;
  const root = document.documentElement, b = $('beamer');
  const passt = () => b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1
    && Array.from(b.querySelectorAll('.spalte')).every(s => s.scrollWidth <= s.clientWidth + 1);
  let s = 1.5;
  root.style.setProperty('--s', s);
  while (s > .35 && !passt()) { s = Math.round((s - .05) * 100) / 100; root.style.setProperty('--s', s); }
}

/* ── QR-Code und Kurzcode ─────────────────────────────────── */
const teilnahmeLink = () => raumLink(new URL('bingo.html?b=' + bingoId, location.href).href);

function qrBild() { return qrBildFuer(teilnahmeLink(), 'zum Bingo'); }
function zeigeQrEcke(an) {
  qrEcke = an;
  const e = $('qr-ecke');
  if (an && !e.firstChild) { const img = qrBild(); img.addEventListener('load', () => zeigeQrEcke(qrEcke)); e.appendChild(img); }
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
  $('overlay-titel').textContent = (daten.meta && daten.meta.titel) || 'Eisbrecher-Bingo';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild());
  $('overlay-link').textContent = teilnahmeLink();
  const code = daten.meta && daten.meta.code;
  $('overlay').classList.toggle('mit-code', !!code);
  $('overlay-code').hidden = !code;
  $('overlay-code').innerHTML = '';
  if (code) $('overlay-code').append('Code auf ' + kurzcodeAdresse(), codeFett(code));
  $('overlay').classList.add('offen');
}

