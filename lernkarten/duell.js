'use strict';
const $ = id => document.getElementById(id);
const param = new URLSearchParams(location.search);
const duellId = (param.get('d') || '').toLowerCase();
const beamer = param.get('beamer') === '1';
document.body.classList.toggle('beamer', beamer);

let ich = null, verbindung = null;
let daten = { meta: null, spieler: {}, lauf: null, antw: {} };
let qrEcke = beamer;         // auf dem Beamer steuert die Kontrollseite (meta/qr), Standard: an
const anker = new Map();     // Frage → Zeitpunkt, zu dem diese Seite sie zuerst sah
let zeichneSig = '';
let wechselt = false;      // Team wird gerade gewechselt
const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

$('qr-btn').addEventListener('click', zeigeGross);
$('qr-ecke').addEventListener('click', zeigeGross);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
addEventListener('resize', () => beamer && planeZeichnen());

/* Beamer: Schrift so gross wie möglich, aber so klein wie nötig, damit nichts abgeschnitten wird */
function einpassen() {
  const root = document.documentElement, beamerBox = $('beamer');
  /* Unterkante der Fläche: Rand der Beamer-Ansicht ohne Innenabstand */
  const grenze = () => beamerBox.getBoundingClientRect().bottom - parseFloat(getComputedStyle(beamerBox).paddingBottom);
  const passt = () => {
    const g = grenze() + 1;
    for (const e of $('b-inhalt').querySelectorAll('*')) if (e.getBoundingClientRect().bottom > g) return false;
    return beamerBox.scrollWidth <= beamerBox.clientWidth + 1;
  };
  let s = 1;
  root.style.setProperty('--s', s);
  while (s > .45 && !passt()) { s = Math.round((s - .05) * 100) / 100; root.style.setProperty('--s', s); }
}

starte();

async function starte() {
  if (!DUELL_ID.test(duellId)) return melde('Dieser Link ist unvollständig. Bitte den Link oder QR-Code der Leitung verwenden.');
  try { ich = await meineKennung(); }
  catch (e) { ich = null; beiStatus('Anmeldung fehlgeschlagen', false); }
  verbindung = verbinde(duellId, { beiAenderung, beiStatus });
  setInterval(tick, 250);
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

const meta = () => daten.meta;
const anzahlTeams = () => Math.min(6, Math.max(2, Number(daten.meta && daten.meta.teams) || STANDARD_TEAMS));
const meinTeam = () => { const s = daten.spieler && daten.spieler[ich]; return s && Number.isInteger(s.team) && s.team >= 1 && s.team <= anzahlTeams() ? s.team : null; };
const kartenMapNeu = () => new Map(kartenListe(daten.meta));
const karteVon = k => new Map(kartenListe(daten.meta)).get(k) || null;

function beiAenderung(baum) {
  raumMeta(baum.meta);
  daten = { meta: baum.meta || null, spieler: baum.spieler || {}, lauf: baum.lauf || null, antw: baum.antw || {} };
  if (!daten.meta) return melde('Dieses Duell gibt es nicht (mehr). Vielleicht wurde es gelöscht oder ist abgelaufen.');
  $('meldung').hidden = true;
  $('inhalt').hidden = false;
  const m = daten.meta;
  document.body.classList.toggle('dunkel', m.darstellung === 'dunkel');
  document.querySelector('meta[name=theme-color]').content = m.darstellung === 'dunkel' ? '#2b2d31' : '#8fc1ef';
  document.title = (m.titel || 'Lernkarten-Duell') + ' · Lernkarten-Duell';
  $('titel').textContent = m.titel || 'Lernkarten-Duell';
  $('sperre').hidden = !m.gesperrt || !!meinTeam();
  if (beamer) {
    qrEcke = !(daten.meta && daten.meta.qr === false);
    const m = daten.meta;
    beitrittsBuehne(!!m && laufStand(daten).phase === 'bereit' && !auswerten(daten).personen && qrEcke && !m.gesperrt, m ? { titel: m.titel || 'Lernkarten-Duell', link: teilnahmeLink(), code: m.code, beschreibung: 'zum Lernkarten-Duell' } : {});
    zeigeQrEcke(qrEcke);
  }
  planeZeichnen();
}

/* Viele Antworten in kurzer Zeit: nur einmal pro Moment neu zeichnen (Eingaben bleiben erhalten) */
let zeichnenTimer = null;
function planeZeichnen() {
  if (zeichnenTimer) return;
  zeichnenTimer = setTimeout(() => { zeichnenTimer = null; if (daten.meta) (beamer ? zeichneBeamer() : zeichneHandy()); }, 80);
}

/* Zeit der laufenden Frage */
function rest(l) {
  if (l.phase !== 'frage' || l.m === 'selbst' || !l.dauer) return null;
  const k = l.runde + ':' + l.q;
  if (!anker.has(k)) anker.set(k, Date.now());
  return Math.max(0, l.dauer - (Date.now() - anker.get(k)) / 1000);
}
function tick() {
  if (!daten.meta) return;
  const l = laufStand(daten);
  const r = rest(l);
  const anteil = r === null ? null : r / l.dauer;
  const balken = beamer ? $('b-zeit').firstElementChild : document.querySelector('.zeitbalken i');
  if (balken && anteil !== null) balken.style.transform = 'scaleX(' + anteil.toFixed(3) + ')';
  const t = document.querySelector('.zeit-rest');
  if (t && r !== null) t.textContent = Math.ceil(r) + ' s';
  if (beamer && r !== null) { const s = $('b-stand'); if (s.dataset.basis !== undefined) s.textContent = s.dataset.basis + ' · noch ' + Math.ceil(r) + ' s'; }
  /* Ist die Zeit um, sind die Eingaben gesperrt (die Datenbank lehnt spätere Antworten ohnehin ab) */
  if (!beamer && r !== null && r <= 0) document.querySelectorAll('#spiel .option, #spiel .eingabe-zeile input, #spiel .eingabe-zeile button').forEach(e => { e.disabled = true; });
}

/* ── Handy ─────────────────────────────────────────────────── */
function zeichneHandy() {
  const m = daten.meta;
  const l = laufStand(daten);
  const team = meinTeam();
  const w = auswerten(daten);
  /* Teamwahl */
  const wahl = !team || wechselt;
  $('wahl').hidden = !wahl || (m.gesperrt && !team);
  $('mein-team').hidden = !team;
  $('spiel').hidden = !team;
  if (wahl && (!m.gesperrt || team)) zeichneTeamwahl(w);
  if (team) zeichneMeinTeam(team, l, w);
  if (!team) return;
  const sig = ((karteVon(l.k) || {}).b || '') + ':' + l.runde + ':' + l.phase + ':' + l.q + ':' + (l.opt.join(',')) + ':' + l.m + ':' + (daten.antw && daten.antw[l.q] && daten.antw[l.q][ich] || '') + ':' + w.fertig + ':' + w.teams.map(t => t.punkte + '/' + t.personen).join(',');
  if (sig === zeichneSig) return;
  zeichneSig = sig;
  const box = $('spiel');
  const fokus = document.activeElement && document.activeElement.tagName === 'INPUT' ? document.activeElement.value : null;
  box.innerHTML = '';
  if (l.phase === 'bereit') {
    box.append(el('p', 'hinweis', 'Du bist dabei. Sobald die Leitung die Runde startet, erscheint hier die erste Frage.'));
    return;
  }
  if (l.phase === 'ende') {
    box.append(el('div', 'kicker', 'Runde beendet'));
    box.appendChild(rangliste(w, team, false));
    const p = meinePunkte(daten, ich);
    box.append(el('div', 'punkte-zeile', 'Du hast ' + mz(p, 'Punkt', 'Punkte') + ' geholt.'));
    box.append(el('p', 'hinweis', 'Danke fürs Mitspielen! Gleich geht es vielleicht noch einmal los.'));
    return;
  }
  const karte = karteVon(l.k);
  if (!karte) { box.append(el('p', 'hinweis', 'Die Frage wird geladen …')); return; }
  const meine = (daten.antw && daten.antw[l.q] && daten.antw[l.q][ich]) || null;
  const mein = typeof meine === 'string' && /^(w\d{1,3}|s[01]|e.{1,100})$/.test(meine) ? meine : null;
  const fk = el('div', 'frage-karte');
  fk.append(el('div', 'nr', 'Frage ' + (l.nr + 1) + ' von ' + l.n));
  if (karte.b) fk.append(bildElement(duellId, karte.b, 'karten-bild'));
  fk.append(el('div', 'text', karte.f));
  box.appendChild(fk);
  if (l.phase === 'frage') {
    if (l.m !== 'selbst' && l.dauer) {
      const z = el('div', 'zeit-text');
      z.append(el('span', null, mein ? 'Antwort gesendet' : 'Zeit'), el('span', 'zeit-rest', ''));
      const zb = el('div', 'zeitbalken');
      zb.appendChild(document.createElement('i'));
      box.append(z, zb);
    }
    if (l.m === 'wahl') {
      const op = el('div', 'optionen');
      l.opt.forEach((kNr, i) => {
        const txt = optionText(kartenMapNeu(), kNr);
        if (!txt) return;
        const b = el('button', 'option' + (mein === 'w' + kNr ? ' gewaehlt' : ''));
        b.type = 'button';
        b.disabled = !!mein;
        b.append(el('b', null, OPTIONSBUCHSTABEN[i] || i + 1), txt);
        b.addEventListener('click', () => antworte('w' + kNr));
        op.appendChild(b);
      });
      box.appendChild(op);
    } else if (l.m === 'eingabe') {
      if (mein) {
        const lo = el('div', 'loesung');
        lo.append(el('div', 'kicker', 'Deine Antwort'), el('b', null, mein.slice(1)));
        box.appendChild(lo);
      } else {
        const f = el('form', 'eingabe-zeile');
        const inp = el('input');
        inp.type = 'text'; inp.maxLength = MAX_ANTWORT; inp.placeholder = 'Deine Antwort'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Deine Antwort');
        inp.setAttribute('autocapitalize', 'off');
        const b = el('button', 'btn voll', 'Senden');
        b.type = 'submit';
        f.append(inp, b);
        f.addEventListener('submit', e => { e.preventDefault(); const t = bereinigeText(inp.value).slice(0, MAX_ANTWORT); if (t) antworte('e' + t); });
        box.appendChild(f);
        if (fokus !== null) { inp.value = fokus; inp.focus(); }
      }
    } else box.append(el('p', 'hinweis', 'Überlege dir die Antwort. Gleich zeigt die Leitung die Lösung, dann sagst du, ob du es gewusst hast.'));
    if (mein && l.m !== 'selbst') box.append(el('p', 'hinweis', 'Warte, bis alle geantwortet haben oder die Zeit abgelaufen ist.'));
    return;
  }
  /* Auflösung */
  if (l.m === 'wahl') {
    const op = el('div', 'optionen');
    l.opt.forEach((kNr, i) => {
      const txt = optionText(kartenMapNeu(), kNr);
      if (!txt) return;
      const b = el('button', 'option' + (kNr === l.k ? ' richtig' : ' falsch') + (mein === 'w' + kNr ? ' gewaehlt' : ''));
      b.type = 'button'; b.disabled = true;
      b.append(el('b', null, OPTIONSBUCHSTABEN[i] || i + 1), txt);
      op.appendChild(b);
    });
    box.appendChild(op);
  } else {
    const lo = el('div', 'loesung');
    lo.append(el('div', 'kicker', 'Richtige Antwort'), el('b', null, loesungAnzeige(karte.a)));
    box.appendChild(lo);
  }
  if (l.m === 'selbst') {
    if (mein) box.append(el('div', 'urteil' + (mein === 's1' ? ' ok' : ''), mein === 's1' ? 'Gewusst: ein Punkt für dein Team' : 'Nicht gewusst: dafür merkst du es dir jetzt'));
    else {
      const z = el('div', 'selbst');
      const ja = el('button', 'btn voll', 'Gewusst');
      const nein = el('button', 'btn', 'Nicht gewusst');
      ja.type = nein.type = 'button';
      ja.addEventListener('click', () => antworte('s1'));
      nein.addEventListener('click', () => antworte('s0'));
      z.append(ja, nein);
      box.appendChild(z);
    }
  } else {
    const ok = mein && istRichtig(mein, karte, l.k);
    box.append(el('div', 'urteil' + (ok ? ' ok' : ''), !mein ? 'Keine Antwort abgegeben' : ok ? 'Richtig: ein Punkt für dein Team' : 'Leider nicht richtig'));
  }
  box.append(el('div', 'punkte-zeile', 'Deine Punkte: ' + meinePunkte(daten, ich) + ' · ' + teamName(team) + ': ' + w.teams[team - 1].punkte));
}

function zeichneTeamwahl(w) {
  const box = $('team-wahl');
  const sig = w.teams.map(t => t.personen).join(',') + ':' + anzahlTeams();
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.innerHTML = '';
  w.teams.forEach(t => {
    const b = el('button', 'team-knopf');
    b.type = 'button';
    const punkt = el('i');
    punkt.style.setProperty('--c', t.farbe);
    b.append(punkt, teamName(t.n), el('small', null, mz(t.personen, 'Person', 'Personen')));
    b.addEventListener('click', () => waehleTeam(t.n));
    box.appendChild(b);
  });
}

function zeichneMeinTeam(team, l, w) {
  const box = $('mein-team');
  const t = TEAMS[team - 1];
  const kannWechseln = l.phase === 'bereit' || l.phase === 'ende';
  const sig = team + ':' + kannWechseln + ':' + w.teams[team - 1].personen;
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.innerHTML = '';
  const c = el('div', 'mein-team');
  const punkt = el('i');
  punkt.style.setProperty('--c', t.farbe);
  const s = el('span', null, 'Du bist in ' + teamName(team));
  s.append(el('small', null, mz(w.teams[team - 1].personen, 'Person', 'Personen') + ' im Team'));
  c.append(punkt, s);
  if (kannWechseln) {
    const b = el('button', 'btn', 'Wechseln');
    b.type = 'button';
    b.addEventListener('click', () => { wechselt = true; zeichneHandy(); $('wahl').scrollIntoView({ block: 'nearest' }); });
    c.appendChild(b);
  }
  box.appendChild(c);
}

async function waehleTeam(n) {
  if (!ich || !verbindung) return;
  const ok = await verbindung.schreibe('spieler/' + ich, { team: n });
  wechselt = false;
  zeichneSig = '';
  $('mein-team').dataset.sig = '';
  planeZeichnen();
  if (!ok) toast('Das ging nicht – vielleicht ist der Beitritt geschlossen oder die Runde läuft schon.');
}

async function antworte(wert) {
  const l = laufStand(daten);
  if (!ich || !verbindung || !meinTeam() || (l.phase !== 'frage' && !(l.phase === 'aufloesung' && l.m === 'selbst'))) return;
  const ok = await verbindung.schreibe('antw/' + l.q + '/' + ich, wert);
  if (!ok) toast('Das ging nicht – die Zeit ist vielleicht abgelaufen.');
}

function rangliste(w, meins, klein) {
  const box = el('div', 'rang-liste');
  const maxS = Math.max(1, ...w.rang.map(t => t.schnitt));
  w.rang.forEach(t => {
    const r = el('div', 'rang' + (t.n === meins ? ' meins' : ''));
    const name = el('span', 'name');
    const punkt = el('i');
    punkt.style.setProperty('--c', t.farbe);
    name.append(punkt, teamName(t.n));
    const bahn = el('div', 'bahn');
    const f = el('i');
    f.style.width = Math.max(t.schnitt ? 3 : 0, Math.round(t.schnitt / maxS * 100)) + '%';
    bahn.appendChild(f);
    r.append(el('span', 'platz', t.rang), name, el('span', 'wert', 'Ø ' + zahlText(t.schnitt)), bahn, el('span', 'klein', mz(t.punkte, 'Punkt', 'Punkte') + ' · ' + mz(t.personen, 'Person', 'Personen')));
    box.appendChild(r);
  });
  return box;
}

/* ── Beamer ───────────────────────────────────────────────── */
function zeichneBeamer() {
  const m = daten.meta;
  const l = laufStand(daten);
  const w = auswerten(daten);
  const fs = frageStand(daten);
  $('b-titel').textContent = m.titel || 'Lernkarten-Duell';
  const box = $('b-inhalt');
  box.innerHTML = '';
  const kein = el('div'); kein.hidden = true;
  const stand = $('b-stand');
  const zeit = $('b-zeit');
  zeit.hidden = !(l.phase === 'frage' && l.m !== 'selbst' && l.dauer);
  let basis = '';
  if (l.phase === 'bereit') {
    basis = mz(w.personen, 'Person', 'Personen') + ' dabei';
    box.append(el('div', 'b-frage mittig', qrEcke ? 'Scanne den QR-Code oder gib den Code ein und wähle dein Team.' : 'Öffne das Duell auf deinem Gerät und wähle dein Team.'));
    const t = el('div', 'b-teams');
    w.teams.forEach(x => {
      const c = el('div', 'b-team');
      const p = el('i');
      p.style.setProperty('--c', x.farbe);
      c.append(p, el('b', null, teamName(x.n)), el('span', null, mz(x.personen, 'Person', 'Personen')));
      t.appendChild(c);
    });
    box.appendChild(t);
  } else if (l.phase === 'ende') {
    basis = 'Runde beendet · ' + mz(w.fertig, 'Frage', 'Fragen');
    const z = el('div', 'b-zwei');
    const a = el('div'), b = el('div');
    a.append(el('div', 'kicker', 'Teamwertung · Punkte je Person'));
    const r = rangliste(w, null, false);
    r.className = 'b-rang gross';
    a.appendChild(r);
    b.append(el('div', 'kicker', 'Diese Karten üben wir noch'));
    const s = el('div', 'b-schwer');
    if (!w.schwer.length) s.append(el('div', 'b-hinweis', 'Zu wenige Antworten für eine Auswertung.'));
    w.schwer.slice(0, 6).forEach(c => {
      const zz = el('div', 'z');
      zz.append(el('b', null, c.f), el('small', null, loesungAnzeige(c.a)), el('span', 'n', c.richtig + ' von ' + c.antworten + ' richtig'));
      s.appendChild(zz);
    });
    b.appendChild(s);
    z.append(a, b);
    box.appendChild(z);
  } else {
    const karte = karteVon(l.k);
    basis = 'Frage ' + (l.nr + 1) + ' von ' + l.n + (l.phase === 'frage' && l.m !== 'selbst' ? ' · ' + fs.geantwortet + ' von ' + fs.personen + ' geantwortet' : '');
    if (!karte) { box.append(el('div', 'b-hinweis', 'Die Frage wird geladen …')); }
    else {
      box.append(el('div', 'b-frage', karte.f));
      if (karte.b) box.append(bildElement(duellId, karte.b, 'b-bild'));
      if (l.m === 'wahl') {
        const op = el('div', 'b-optionen');
        const gesamt = Math.max(1, fs.geantwortet);
        l.opt.forEach((kNr, i) => {
          const txt = optionText(kartenMapNeu(), kNr);
          if (!txt) return;
          const aufl = l.phase === 'aufloesung';
          const o = el('div', 'b-option' + (aufl ? (kNr === l.k ? ' richtig' : ' falsch') : ''));
          if (aufl) {
            const n = fs.verteilung[kNr] || 0;
            const bar = el('em');
            bar.style.width = Math.round(n / gesamt * 100) + '%';
            o.appendChild(bar);
            o.append(el('b', null, OPTIONSBUCHSTABEN[i] || i + 1), el('span', null, txt), el('span', 'n', n));
          } else o.append(el('b', null, OPTIONSBUCHSTABEN[i] || i + 1), el('span', null, txt));
          op.appendChild(o);
        });
        box.appendChild(op);
      } else if (l.phase === 'frage') {
        box.append(el('div', 'b-hinweis', l.m === 'eingabe' ? 'Tippt die Antwort auf eurem Gerät ein.' : 'Überlegt euch die Antwort. Gleich kommt die Lösung.'));
      }
      if (l.phase === 'aufloesung') {
        if (l.m !== 'wahl') {
          const lo = el('div', 'b-loesung');
          lo.append(el('div', 'kicker', 'Richtige Antwort'), el('b', null, loesungAnzeige(karte.a)));
          box.appendChild(lo);
        }
        const wert = l.m === 'selbst' ? fs.gewusst : fs.richtig;
        box.append(el('div', 'b-hinweis', mz(wert, 'Person', 'Personen') + ' von ' + fs.personen + (l.m === 'selbst' ? (wert === 1 ? ' hat es gewusst.' : ' haben es gewusst.') : (wert === 1 ? ' lag richtig.' : ' lagen richtig.'))));
        const r = rangliste(w, null, true);
        r.className = 'b-rang';
        box.appendChild(r);
      }
    }
  }
  stand.dataset.basis = basis;
  stand.textContent = basis;
  tick();
  einpassen();
}

/* ── QR-Code ──────────────────────────────────────────────── */
const teilnahmeLink = () => raumLink(new URL('duell.html?d=' + duellId, location.href).href);

function qrBild() { return qrBildFuer(teilnahmeLink(), 'zum Lernkarten-Duell'); }

function zeigeQrEcke(an) {
  qrEcke = an;
  const e = $('qr-ecke');
  if (an && !e.firstChild) e.appendChild(qrBild());
  /* Kurzcode unter dem QR-Code, für den Beitritt am Laptop */
  const code = daten.meta && daten.meta.code;
  let c = e.querySelector('.eck-code');
  if (code && !c) { c = document.createElement('div'); c.className = 'eck-code'; e.appendChild(c); }
  if (c && !code) c.remove();
  if (code && c.dataset.code !== code) {
    c.dataset.code = code;
    c.innerHTML = '';
    c.append(kurzcodeAdresse(), codeFett(code));
  }
  e.hidden = !an;
  document.body.style.setProperty('--qr-platz', an ? (e.offsetWidth + 16) + 'px' : '0px');
}

function zeigeGross() {
  $('overlay-titel').textContent = (daten.meta && daten.meta.titel) || 'Lernkarten-Duell';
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

