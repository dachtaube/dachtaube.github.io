'use strict';
const W = ZETTEL_B, H = ZETTEL_H;      // Zettelgrösse in Board-Einheiten
const $ = id => document.getElementById(id);

const param = new URLSearchParams(location.search);
const boardId = (param.get('b') || '').toLowerCase();
const beamer = param.get('beamer') === '1';
document.body.classList.toggle('beamer', beamer);

const flaeche = $('flaeche'), welt = $('welt');
let ich = null;
let ansicht = { x: 0, y: 0, z: 1 };   // Bildschirm = Welt * z + (x, y)
let daten = { meta: null, notes: {} };
let erstesBild = true;
let automatisch = true;               // Ansicht passt sich der Boardfläche an, bis man selbst zoomt oder verschiebt
let maxAnzahl = 0, brettSig = '';     // Fläche schrumpft während der Sitzung nicht
const elemente = new Map();           // Zettel-Id → Element
let gewaehlt = null;                  // Id des gewählten Zettels
let bearbeitet = null;                // Id des Zettels im Schreibmodus
let gezogen = null;                   // Id des Zettels, der gerade verschoben wird
let verbindung = null, metaSig = '';

/* Rollen und Zustand */
let leitung = null;                   // wird beim ersten Laden geprüft
const kursleitung = () => !beamer && !!daten.meta && (leitung === null ? daten.meta.owner === ich : leitung);
const gesperrt = () => !!(daten.meta && daten.meta.gesperrt) && !kursleitung();
const spalten = () => !!(daten.meta && daten.meta.layout === 'spalten');
const darfAendern = n => n && !beamer && (kursleitung() || (n.von === ich && !gesperrt()));
/* Schreibphase: fremde Zettel sind verdeckt */
const verdeckt = n => !!(daten.meta && daten.meta.verdeckt && n && n.von !== ich);
const verschiebeModus = () => (daten.meta && daten.meta.verschieben) || 'alle';
const darfVerschieben = n => !beamer && !gesperrt() && (kursleitung() || (verschiebeModus() === 'alle') || (verschiebeModus() === 'eigene' && !!n && n.von === ich));
const brett = () => { maxAnzahl = Math.max(maxAnzahl, Object.keys(daten.notes).length); return brettMass(daten.meta, daten.notes, maxAnzahl); };
const klemme = (x, y) => klemmeAufBrett(brett(), x, y);
const sichtbar = n => !n.aus || kursleitung();
const stimmen = n => n.stimmen ? Object.keys(n.stimmen).length : 0;

starte();

async function starte() {
  if (!BOARD_ID.test(boardId)) {
    melde('Dieser Link ist unvollständig. Bitte den Link oder QR-Code der Leitung verwenden.');
    return;
  }
  try { ich = await meineKennung(); }
  catch (e) { ich = null; beiStatus('Anmeldung fehlgeschlagen', false); }
  verbindung = verbinde(boardId, {
    beiAenderung, beiStatus,
    beiFehler: () => toast('Das ging nicht – vielleicht ist das Board eingefroren.')
  });
}

/* ── Daten ────────────────────────────────────────────────── */
function beiStatus(text, ok) {
  $('status').firstElementChild.textContent = text;
  $('status').classList.toggle('aus', !ok);
}

/* Beamer: die gewählten Zettel gross, solange die Leitung das will */
function zeichneMit() {
  const m = daten.meta;
  const wahl = m.mitZeigen ? String(m.mit || '').split(',').map(id => daten.notes[id]).filter(n => n && !n.aus) : [];
  let box = document.getElementById('mit');
  if (!wahl.length) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'mit'; document.body.appendChild(box); }
  const titel = document.createElement('h2'), reihe = document.createElement('div');
  titel.textContent = 'Das nehmen wir mit';
  reihe.className = 'mit-reihe';
  wahl.forEach(n => {
    const z = document.createElement('div'), t = document.createElement('span');
    z.style.background = farbe(n.farbe);
    t.textContent = n.text || '';
    if (t.textContent.length > 90) z.classList.add('lang');
    z.appendChild(t);
    const p = Object.keys(n.stimmen || {}).length;
    if (p) z.appendChild(Object.assign(document.createElement('small'), { textContent: '● ' + p }));
    reihe.appendChild(z);
  });
  box.replaceChildren(titel, reihe);
}

function beiAenderung(baum) {
  raumMeta(baum.meta);
  daten = { meta: baum.meta || null, notes: baum.notes || {} };
  if (!daten.meta) {
    melde('Dieses Board gibt es nicht (mehr). Vielleicht wurde es gelöscht oder ist abgelaufen.');
    return;
  }
  $('meldung').hidden = true;
  if (leitung === null && !beamer) {
    leitung = daten.meta.owner === ich;
    binLeitung(boardId, daten.meta, ich).then(v => {
      if (v === leitung) return;
      leitung = v; metaSig = ''; elemente.forEach(el => el.remove()); elemente.clear();
      beiAenderung({ meta: daten.meta, notes: daten.notes }, '/');
    });
  }
  if (beamer) zeichneMit();
  const sig = JSON.stringify(daten.meta) + kursleitung();
  if (sig !== metaSig) { metaSig = sig; zeichneMeta(); }
  zeichneZettel();
  zeigeBuehne();
  const b = brett();
  const bs = b.w + 'x' + b.h;
  const neuesBrett = bs !== brettSig;
  brettSig = bs;
  zeichneBrett(b);
  if (erstesBild || (automatisch && neuesBrett && !gezogen)) { erstesBild = false; einpassen(true); }
}

function zeichneBrett(b) {
  $('brett').style.width = b.w + 'px';
  $('brett').style.height = b.h + 'px';
}

function zeichneMeta() {
  const m = daten.meta;
  $('titel').textContent = m.titel || 'Feedbackboard';
  if (m.gesperrt) $('titel').insertAdjacentHTML('afterbegin', '<span class="ic ic-schloss" aria-hidden="true"></span> ');
  passeTitelAn();
  document.title = (m.titel || 'Feedbackboard') + ' · Feedbackboard';
  document.body.classList.toggle('gesperrt', gesperrt());
  document.body.classList.toggle('dunkel', m.darstellung === 'dunkel');
  $('qr-btn').hidden = !kursleitung() || beamer;
  const p = $('palette');
  p.innerHTML = '';
  if (gesperrt()) {
    const s = document.createElement('div');
    s.className = 'sperre';
    s.innerHTML = '<span class="ic ic-schloss" aria-hidden="true"></span> Das Board ist eingefroren. Du kannst es ansehen, aber nichts mehr ändern.';
    p.appendChild(s);
  }
  blockListe(m).forEach((b, i) => {
    const st = document.createElement('div');
    st.className = 'stapel';
    const t = document.createElement('div');
    t.className = 'stapel-titel';
    t.textContent = b.text || ' ';
    const bl = document.createElement('div');
    bl.className = 'block';
    bl.tabIndex = 0;
    bl.setAttribute('role', 'button');
    bl.setAttribute('aria-label', 'Zettel abziehen: ' + (b.text || FARBEN.find(f => f.id === b.farbe)?.name));
    bl.style.setProperty('--bg', farbe(b.farbe));
    bl.style.setProperty('--dunkel', 'color-mix(in srgb,' + farbe(b.farbe) + ' 78%, #000)');
    bl.style.background = farbe(b.farbe);
    bl.addEventListener('pointerdown', e => vomBlock(e, b, i));
    bl.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tippeBlock(b, i, bl); }
    });
    st.append(t, bl);
    p.appendChild(st);
  });
  const h = document.createElement('p');
  h.className = 'hinweis';
  if (m.verdeckt) {
    const s = document.createElement('p');
    s.className = 'hinweis schreibphase';
    s.textContent = 'Schreibphase: Die Zettel der anderen sind noch verdeckt.';
    p.appendChild(s);
  }
  h.textContent = matchMedia('(pointer: coarse)').matches
    ? 'Block antippen oder ziehen. Zweimal tippen zum Ändern.'
    : 'Block anklicken oder ziehen. Doppelklick zum Ändern.';
  p.appendChild(h);
  if (beamer) zeigeQrEcke(m.qr !== false);
}

/* Titel so gross wie möglich in einer Zeile; reicht der Platz nicht, zwei Zeilen */
/* Titelbreite ändert sich auch, wenn Knöpfe erscheinen (QR, Punkte) – dann neu einpassen */
let titelBreite = 0;
new ResizeObserver(e => {
  const w = Math.round(e[0].contentRect.width);
  if (w !== titelBreite) { titelBreite = w; if (daten.meta) passeTitelAn(); }
}).observe($('titel'));

function passeTitelAn() {
  const h = $('titel');
  const max = beamer ? Math.min(40, Math.max(20, innerWidth / 32)) : 20, min = 13;
  h.classList.remove('zweizeilig');
  let fs = max;
  h.style.fontSize = fs + 'px';
  while (fs > min && h.scrollWidth > h.clientWidth) { fs--; h.style.fontSize = fs + 'px'; }
  if (beamer && h.scrollWidth > h.clientWidth) {
    h.classList.add('zweizeilig');
    fs = Math.min(max, 20);
    h.style.fontSize = fs + 'px';
    while (fs > 11 && h.scrollHeight > h.clientHeight + 1) { fs--; h.style.fontSize = fs + 'px'; }
  }
}

/* Spaltentitel auf eine Zeile verkleinern; sehr lange Titel zweizeilig und klein,
   damit der Abstand zum ersten Zettel immer gleich bleibt */
function passeSpaltentitelAn(h) {
  let fs = 26;
  h.style.fontSize = fs + 'px';
  while (fs > 17 && h.scrollWidth > h.clientWidth) { fs--; h.style.fontSize = fs + 'px'; }
  if (h.scrollWidth > h.clientWidth) { h.classList.add('zwei'); h.style.fontSize = '14px'; }
}

function zeichneSpalten() {
  welt.querySelectorAll('.spalte').forEach(e => e.remove());
  if (!spalten()) return;
  const liste = blockListe(daten.meta);
  const anzahl = spaltenAnzahl(daten.meta, daten.notes);
  for (let i = 0; i < anzahl; i++) {
    const b = liste[i];
    const fb = b ? farbe(b.farbe) : '#dddddd';
    const sp = document.createElement('div');
    sp.className = 'spalte';
    sp.style.left = i * SP_B + 'px';
    sp.style.width = SP_B + 'px';
    sp.style.height = brett().h + 'px';   /* Spalten enden mit der Boardfläche */
    sp.style.background = 'color-mix(in srgb,' + fb + ' var(--mix), var(--grund))';
    if (i === anzahl - 1) sp.style.borderRight = '0';
    const h = document.createElement('h2');
    h.textContent = b ? (b.text || ' ') : 'Weitere Zettel';
    sp.appendChild(h);
    welt.insertBefore(sp, welt.firstChild);
    passeSpaltentitelAn(h);
  }
}

function zeichneZettel() {
  const notes = daten.notes;
  for (const [id, el] of elemente) {
    if (!notes[id] || !sichtbar(notes[id])) {
      el.remove(); elemente.delete(id);
      if (gewaehlt === id) waehle(null);
      if (bearbeitet === id) bearbeitet = null;
    }
  }
  zeichneSpalten();
  const punkteAn = !!(daten.meta.punkte > 0);
  const meine = meinePunkte();
  const sortiert = Object.entries(notes).filter(([, n]) => sichtbar(n)).sort((a, b) => (a[1].z || 0) - (b[1].z || 0));
  sortiert.forEach(([id, n], i) => {
    let el = elemente.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'zettel';
      el.innerHTML = '<div class="text"></div>';
      el.addEventListener('pointerdown', e => zettelDruck(e, id));
      el.addEventListener('dblclick', e => { e.stopPropagation(); schreibe(id); });
      /* Tastatur: Tab wählt Zettel, Enter schreibt, Entf löscht */
      el.tabIndex = beamer ? -1 : 0;
      el.addEventListener('focus', () => { if (gewaehlt !== id && !gezogen) waehle(id); });
      const pk = document.createElement('button');
      pk.className = 'punkt';
      pk.addEventListener('pointerdown', e => e.stopPropagation());
      pk.addEventListener('dblclick', e => e.stopPropagation());
      pk.addEventListener('click', e => { e.stopPropagation(); stimme(id); });
      el.appendChild(pk);
      welt.appendChild(el);
      elemente.set(id, el);
    }
    if (gezogen !== id) el.style.zIndex = i + 1;
    el.style.background = farbe(n.farbe);
    el.classList.toggle('aus', !!n.aus);
    el.title = n.aus ? 'Ausgeblendet: nur du siehst diesen Zettel' : '';
    if (gezogen !== id) { const k = klemme(n.x, n.y); el.style.left = k.x + 'px'; el.style.top = k.y + 'px'; }
    const zu = verdeckt(n);
    el.classList.toggle('verdeckt', zu);
    if (bearbeitet !== id) {
      const tx = el.querySelector('.text');
      const text = zu ? '' : (n.text || '');
      if (tx && tx.textContent !== text) { tx.textContent = text; passeSchriftAn(el); }
      else if (tx && !el.dataset.fs) passeSchriftAn(el);
    }
    const pk = el.querySelector('.punkt');
    const anz = stimmen(n);
    const meins = !!(n.stimmen && ich && n.stimmen[ich]);
    pk.hidden = zu || bearbeitet === id || !(punkteAn || anz) || (!anz && (beamer || gesperrt()));
    pk.disabled = !punkteAn || beamer || gesperrt();
    pk.classList.toggle('meins', meins);
    pk.textContent = '● ' + anz;
    if (el.classList.contains('mit-punkt') !== !pk.hidden) {
      el.classList.toggle('mit-punkt', !pk.hidden);
      if (bearbeitet !== id) passeSchriftAn(el);
    }
    pk.setAttribute('aria-label', anz + ' Punkte' + (pk.disabled ? '' : meins ? ', deinen Punkt entfernen' : ', Punkt geben'));
  });
  $('meine-punkte').hidden = !punkteAn || beamer || gesperrt();
  $('meine-punkte').textContent = '● ' + Math.max(0, daten.meta.punkte - meine) + ' von ' + daten.meta.punkte + ' übrig';
  zeichneGruppen();
  positioniereWerkzeug();
}

/* ── Gruppen ──────────────────────────────────────────────
   Die Leitung zieht einen Zettel auf einen anderen; Titel, Verschieben und Auflösen am Rahmen. */
const rahmen = new Map();             // Gruppen-Id → Element
let titelOffen = null;
function zeichneGruppen() {
  const liste = gruppenRahmen(daten.meta, Object.entries(daten.notes).filter(([, n]) => sichtbar(n)));
  for (const [g, el] of rahmen) if (!liste.some(r => r.g === g)) { rahmen.delete(g); el.remove(); }
  liste.forEach(r => {
    let el = rahmen.get(r.g);
    if (!el) {
      el = document.createElement('div');
      el.className = 'gruppe';
      el.innerHTML = '<div class="gruppe-kopf"></div>';
      welt.appendChild(el);
      rahmen.set(r.g, el);
    }
    el.style.left = r.x + 'px'; el.style.top = r.y + 'px';
    el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
    const darf = kursleitung();
    const stand = [darf, r.titel, titelOffen === r.g].join('|');
    if (el.dataset.stand === stand) return;
    /* Beim Tippen nicht dazwischenfunken */
    if (titelOffen === r.g && el.querySelector('input')) return;
    el.dataset.stand = stand;
    const kopf = el.querySelector('.gruppe-kopf');
    kopf.textContent = '';
    kopf.hidden = !darf && !r.titel;
    if (darf && titelOffen === r.g) {
      const i = document.createElement('input');
      i.maxLength = 40;
      i.value = r.titel;
      i.placeholder = 'Titel';
      i.setAttribute('aria-label', 'Titel der Gruppe');
      i.addEventListener('pointerdown', e => e.stopPropagation());
      i.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Enter') i.blur();
        if (e.key === 'Escape') { i.value = r.titel; i.blur(); }
      });
      i.addEventListener('blur', () => {
        titelOffen = null;
        const t = i.value.replace(/\s+/g, ' ').trim();
        if (t !== r.titel) verbindung.schreibe('meta/gruppen/' + r.g, t || null);
        el.dataset.stand = '';
        zeichneGruppen();
      });
      kopf.appendChild(i);
      setTimeout(() => i.focus({ preventScroll: true }));
      return;
    }
    const name = document.createElement(darf ? 'button' : 'span');
    name.className = 'gruppe-name';
    name.textContent = r.titel || 'Gruppe';
    kopf.appendChild(name);
    if (!darf) return;
    name.type = 'button';
    name.title = 'Antippen: Titel ändern. Ziehen: Gruppe verschieben.';
    name.addEventListener('pointerdown', e => gruppeDruck(e, r.g));
    name.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); oeffneTitel(r.g); } });
    const weg = document.createElement('button');
    weg.type = 'button';
    weg.className = 'gruppe-weg';
    weg.textContent = '✕';
    weg.title = 'Gruppe auflösen';
    weg.setAttribute('aria-label', 'Gruppe auflösen');
    weg.addEventListener('pointerdown', e => e.stopPropagation());
    weg.addEventListener('click', () => loeseGruppe(r.g));
    kopf.appendChild(weg);
  });
}
function oeffneTitel(g) { titelOffen = g; zeichneGruppen(); }
const mitglieder = (g, ohne) => Object.entries(daten.notes).filter(([id, n]) => n.g === g && id !== ohne);
function loeseGruppe(g) {
  mitglieder(g).forEach(([id]) => verbindung.ergaenze('notes/' + id, { g: null }));
  if ((daten.meta.gruppen || {})[g]) verbindung.schreibe('meta/gruppen/' + g, null);
}

/* Ganze Gruppe am Titel verschieben */
function gruppeDruck(e, g) {
  if (e.button > 0) return;
  e.preventDefault();
  e.stopPropagation();
  if (bearbeitet) beendeSchreiben();
  const start = zuWelt(e.clientX, e.clientY);
  const alle = mitglieder(g).map(([id, n]) => [id, n.x, n.y]);
  let ziele = null;
  const bewege = ev => {
    const w = zuWelt(ev.clientX, ev.clientY);
    if (!ziele && Math.hypot(w.x - start.x, w.y - start.y) * ansicht.z < 4) return;
    const b = brett();
    /* Alle um gleich viel, am Rand der Fläche bleibt die Gruppe als Ganzes hängen */
    const dx = Math.max(-Math.min(...alle.map(a => a[1])), Math.min(b.w - W - Math.max(...alle.map(a => a[1])), w.x - start.x));
    const dy = spalten() ? w.y - start.y : Math.max(-Math.min(...alle.map(a => a[2])), Math.min(b.h - H - Math.max(...alle.map(a => a[2])), w.y - start.y));
    ziele = alle.map(([id, x, y]) => [id, Math.round(spalten() ? x : x + dx), Math.round(spalten() ? Math.max(SP_KOPF, y + Math.max(dy, SP_KOPF - Math.min(...alle.map(a => a[2])))) : y + dy)]);
    ziele.forEach(([id, x, y]) => { const el = elemente.get(id); if (el) { el.style.left = x + 'px'; el.style.top = y + 'px'; } });
    const el = rahmen.get(g);
    if (el) { el.style.left = Math.min(...ziele.map(z => z[1])) - RAHMEN + 'px'; el.style.top = Math.min(...ziele.map(z => z[2])) - RAHMEN + 'px'; }
  };
  const los = () => {
    window.removeEventListener('pointermove', bewege);
    window.removeEventListener('pointerup', los);
    window.removeEventListener('pointercancel', los);
    if (!ziele) return oeffneTitel(g);
    ziele.forEach(([id, x, y]) => daten.notes[id] && verbindung.ergaenze('notes/' + id, { x, y }));
  };
  window.addEventListener('pointermove', bewege);
  window.addEventListener('pointerup', los);
  window.addEventListener('pointercancel', los);
}

/* Auf welchem Zettel liegt die Mitte des gezogenen? */
function zielZettel(id, pos) {
  return Object.entries(daten.notes).filter(([k, n]) => k !== id && sichtbar(n) && Math.abs(n.x - pos.x) < W / 2 && Math.abs(n.y - pos.y) < H / 2)
    .sort((a, b) => (b[1].z || 0) - (a[1].z || 0))[0];
}
/* Nächster freier Platz im Raster der Gruppe (in Spalten untereinander) */
function platzInGruppe(andere, spalte) {
  const x0 = Math.min(...andere.map(([, n]) => n.x)), y0 = Math.min(...andere.map(([, n]) => n.y));
  const breit = spalten() ? 1 : 2;
  for (let i = 0; i < 80; i++) {
    let p = { x: x0 + (i % breit) * (W + 14), y: y0 + Math.floor(i / breit) * (H + 14) };
    if (spalte >= 0) p = inSpalte(spalte, p.x, p.y);
    p = klemme(p.x, p.y);
    if (!andere.some(([, n]) => Math.abs(n.x - p.x) < W * .9 && Math.abs(n.y - p.y) < H * .9)) return p;
  }
  return { x: x0, y: y0 };
}
/* Nach dem Loslassen: zu einer Gruppe dazu oder aus ihr heraus. Liefert die endgültige Lage. */
function gruppiere(id, pos) {
  const n = daten.notes[id];
  const ziel = zielZettel(id, pos);
  const spalte = spalten() && ziel ? spalteVon(daten.meta, ziel[1]) : -1;
  const verlasse = g => {
    const rest = mitglieder(g, id);
    if (rest.length > 1) return;
    rest.forEach(([k]) => verbindung.ergaenze('notes/' + k, { g: null }));
    if ((daten.meta.gruppen || {})[g]) verbindung.schreibe('meta/gruppen/' + g, null);
  };
  /* In Spalten nur innerhalb derselben Spalte gruppieren */
  if (ziel && (spalte < 0 || spalte === spalteVon(daten.meta, n))) {
    const g = ziel[1].g || neueId(10);
    let andere = mitglieder(g, id);
    if (!andere.length) andere = [ziel];
    const p = platzInGruppe(andere, spalte);
    const alt = n.g, neu = !ziel[1].g;
    if (neu) titelOffen = g;   // neue Gruppe: gleich nach dem Titel fragen
    if (alt && alt !== g) verlasse(alt);
    if (neu) verbindung.ergaenze('notes/' + ziel[0], { g });
    if (alt !== g) verbindung.ergaenze('notes/' + id, { g });
    return p;
  }
  if (n.g) {
    const rest = mitglieder(n.g, id);
    const nah = rest.some(([, m]) => Math.abs(m.x - pos.x) < W * 1.3 && Math.abs(m.y - pos.y) < H * 1.3);
    if (!nah) { verlasse(n.g); verbindung.ergaenze('notes/' + id, { g: null }); }
  }
  return pos;
}

function meinePunkte() {
  return Object.values(daten.notes).filter(n => n.stimmen && ich && n.stimmen[ich]).length;
}

function stimme(id) {
  const n = daten.notes[id];
  if (!n || !(daten.meta.punkte > 0) || beamer || gesperrt() || verdeckt(n)) return;
  const meins = !!(n.stimmen && n.stimmen[ich]);
  if (!meins && meinePunkte() >= daten.meta.punkte) return toast('Du hast alle Punkte verteilt. Nimm einen Punkt weg, um ihn neu zu setzen.');
  verbindung.schreibe('notes/' + id + '/stimmen/' + ich, meins ? null : true);
}

/* Schrift so gross wie möglich, ohne dass der Text überläuft */
function passeSchriftAn(el) {
  const tx = el.querySelector('.text') || el.querySelector('textarea');
  /* Erst ohne Umbruch mitten im Wort verkleinern; reicht das nicht, darf umgebrochen werden. */
  el.classList.remove('eng');
  let fs = 30;
  el.style.fontSize = fs + 'px';
  const frei = H - 24 - (el.classList.contains('mit-punkt') ? 26 : 0);
  const zuGross = () => tx.scrollHeight > frei || tx.scrollWidth > W - 24;
  while (fs > 12 && zuGross()) { fs -= 1; el.style.fontSize = fs + 'px'; }
  if (zuGross()) {
    el.classList.add('eng');
    while (fs > 9 && zuGross()) { fs -= 1; el.style.fontSize = fs + 'px'; }
  }
  el.dataset.fs = fs;
}

/* ── Zettel anlegen ───────────────────────────────────────── */
/* Zielort (linke obere Ecke in Board-Einheiten); pos = Mitte, wo losgelassen wurde */
function zielVon(i, pos) {
  if (spalten()) { const p = pos ? inSpalte(i, pos.x - W / 2, pos.y - H / 2) : freierPlatz(i, daten.notes); return klemme(p.x, p.y); }
  if (pos) return klemme(pos.x - W / 2, pos.y - H / 2);
  return freieStelle(mitteDerAnsicht(false));
}

function legeZettel(block, i, p) {
  if (beamer || gesperrt() || !ich) return;
  const id = Date.now().toString(36) + neueId(6);
  const n = { x: p.x, y: p.y, text: '', farbe: block.farbe, block: block.id || i, von: ich, z: Date.now() };
  verbindung.schreibe('notes/' + id, n);
  const el = elemente.get(id);
  if (el) { el.classList.add('landen'); el.addEventListener('animationend', () => el.classList.remove('landen'), { once: true }); }
  waehle(id);
  schreibe(id);
}

/* Angetippter Block: Zettel fliegt an einen freien Platz */
function tippeBlock(block, i, blockEl) {
  if (beamer || gesperrt() || !ich) return;
  const p = zielVon(i, null);
  zeigeBereich(p);
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!blockEl || ruhig) return legeZettel(block, i, p);
  const geist = neuerGeist(block, blockEl);
  nachwachsen(blockEl);
  const r = flaeche.getBoundingClientRect();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    geist.classList.add('fliegen', 'flach');
    setzeGeist(geist, r.left + p.x * ansicht.z + ansicht.x, r.top + p.y * ansicht.z + ansicht.y, W * ansicht.z, H * ansicht.z, -1.5);
  }));
  setTimeout(() => { geist.remove(); legeZettel(block, i, p); }, 400);
}

function neuerGeist(block, blockEl) {
  const b = blockEl.getBoundingClientRect();
  const g = document.createElement('div');
  g.id = 'geist';
  g.style.background = farbe(block.farbe);
  document.body.appendChild(g);
  setzeGeist(g, b.left, b.top, b.width, b.height, 0);
  return g;
}

function setzeGeist(g, x, y, w, h, drehung, biegung) {
  g.style.width = w + 'px';
  g.style.height = h + 'px';
  g.style.transform = 'translate(' + x + 'px,' + y + 'px)' + (biegung ? ' perspective(700px) rotateX(' + 9 * biegung + 'deg) rotateY(' + -16 * biegung + 'deg)' : '') + ' rotate(' + drehung + 'deg)';
}

/* Neues oberstes Blatt auf dem Block */
function nachwachsen(blockEl) {
  blockEl.classList.remove('nachwachsen', 'greifen');
  void blockEl.offsetWidth;
  blockEl.classList.add('nachwachsen');
  blockEl.addEventListener('animationend', () => blockEl.classList.remove('nachwachsen'), { once: true });
}

/* Freie Stelle nahe der Bildmitte, damit angetippte Zettel nicht aufeinander liegen */
function freieStelle(m) {
  const belegt = Object.values(daten.notes).filter(sichtbar);
  const frei = (x, y) => !belegt.some(n => Math.abs(n.x - x) < W * .8 && Math.abs(n.y - y) < H * .8);
  for (let ring = 0; ring < 40; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const x = Math.round(m.x - W / 2 + dx * (W + 20)), y = Math.round(m.y - H / 2 + dy * (H + 20));
        const k = klemme(x, y);
        if (k.x === x && k.y === y && frei(x, y)) return { x, y };   // nur Stellen auf der Fläche
      }
    }
  }
  return klemme(m.x - W / 2, m.y - H / 2);
}

/* Sorgt dafür, dass ein Punkt der Welt sichtbar ist */
function zeigeBereich(p) {
  const sx = (p.x + W / 2) * ansicht.z + ansicht.x, sy = (p.y + H / 2) * ansicht.z + ansicht.y;
  if (sx > 0 && sx < flaeche.clientWidth && sy > 0 && sy < flaeche.clientHeight) return;
  ansicht.x = flaeche.clientWidth / 2 - (p.x + W / 2) * ansicht.z;
  ansicht.y = flaeche.clientHeight / 2 - (p.y + H / 2) * ansicht.z;
  wendeAn();
}

/* Zettel vom Block abziehen: Das oberste Blatt löst sich gebogen vom Block,
   wird beim Wegziehen flach und so gross wie auf dem Board. */
function vomBlock(e, block, i) {
  if (e.button > 0) return;
  e.preventDefault();
  if (gesperrt()) return toast('Das Board ist eingefroren.');
  const blockEl = e.currentTarget;
  const b = blockEl.getBoundingClientRect();
  const start = { x: e.clientX, y: e.clientY };
  const anteil = { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height };   // wo das Blatt gepackt wurde
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  blockEl.classList.add('greifen');
  let geist = null, flach = false, w = b.width, h = b.height;
  const bewege = ev => {
    const weg = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
    if (!geist && weg < 5) return;
    if (!geist) {
      geist = neuerGeist(block, blockEl);
      if (!ruhig) geist.classList.add('biegen');
      nachwachsen(blockEl);
    }
    if (!flach && (weg > 45 || ruhig)) {
      flach = true;
      w = W * ansicht.z; h = H * ansicht.z;
      geist.classList.remove('biegen');
      geist.classList.add('flach');
    }
    const biegung = flach ? 0 : Math.min(1, weg / 45);
    setzeGeist(geist, ev.clientX - anteil.x * w, ev.clientY - anteil.y * h, w, h, flach ? -2 : -4 * biegung, biegung);
  };
  const los = ev => {
    window.removeEventListener('pointermove', bewege);
    window.removeEventListener('pointerup', los);
    window.removeEventListener('pointercancel', los);
    blockEl.classList.remove('greifen');
    if (!geist) { if (ev.type === 'pointerup') tippeBlock(block, i, blockEl); return; }
    geist.remove();
    const r = flaeche.getBoundingClientRect();
    if (ev.type === 'pointerup' && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
      /* Dort ablegen, wo der Zettel unter dem Finger liegt */
      const mitte = zuWelt(ev.clientX + (.5 - anteil.x) * W * ansicht.z, ev.clientY + (.5 - anteil.y) * H * ansicht.z);
      legeZettel(block, i, zielVon(i, mitte));
    }
  };
  window.addEventListener('pointermove', bewege);
  window.addEventListener('pointerup', los);
  window.addEventListener('pointercancel', los);
}

/* ── Zettel verschieben, wählen, beschriften ─────────────── */
function zettelDruck(e, id) {
  if (bearbeitet === id || e.button > 0) return;
  if (beamer) return;                   // Beamer: Board verschieben statt Zettel
  e.stopPropagation();
  e.preventDefault();
  if (bearbeitet) beendeSchreiben();
  const n = daten.notes[id];
  if (!n) return;
  const el = elemente.get(id);
  const start = zuWelt(e.clientX, e.clientY);
  const ab = { x: start.x - n.x, y: start.y - n.y };
  const spalte = spalten() ? spalteVon(daten.meta, n) : -1;
  let bewegt = false, gemeldet = false, letzt = 0, pos = { x: n.x, y: n.y };
  /* Wurde der Zettel inzwischen gelöscht, nichts mehr senden (sonst entstünde ein halber Zettel) */
  const sende = () => daten.notes[id] && verbindung.ergaenze('notes/' + id, { x: pos.x, y: pos.y });
  const bewege = ev => {
    if (!darfVerschieben(n)) {
      if (!gemeldet && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 6) { gemeldet = true; toast(gesperrt() ? 'Das Board ist eingefroren.' : 'Verschieben ist gesperrt.'); }
      return;
    }
    const w = zuWelt(ev.clientX, ev.clientY);
    if (!bewegt && Math.hypot(w.x - start.x, w.y - start.y) * ansicht.z < 4) return;
    if (!bewegt) {
      bewegt = true; gezogen = id;
      el.classList.add('gezogen');
      el.style.zIndex = 100000;
      werkzeugAus();
    }
    pos = { x: Math.round(w.x - ab.x), y: Math.round(w.y - ab.y) };
    if (spalte >= 0) pos = inSpalte(spalte, pos.x, pos.y);
    pos = klemme(pos.x, pos.y);           // am Rand der Fläche bleibt der Zettel hängen
    el.style.left = pos.x + 'px';
    el.style.top = pos.y + 'px';
    if (kursleitung()) {
      const ziel = zielZettel(id, pos);
      elemente.forEach((e, k) => e.classList.toggle('ziel', !!ziel && k === ziel[0]));
    }
    const jetzt = performance.now();
    if (jetzt - letzt > 90) { letzt = jetzt; sende(); }
  };
  const los = () => {
    window.removeEventListener('pointermove', bewege);
    window.removeEventListener('pointerup', los);
    window.removeEventListener('pointercancel', los);
    el.classList.remove('gezogen');
    elemente.forEach(e => e.classList.remove('ziel'));
    if (bewegt) {
      gezogen = null;
      if (daten.notes[id] && kursleitung()) pos = gruppiere(id, pos);
      if (daten.notes[id]) verbindung.ergaenze('notes/' + id, { x: pos.x, y: pos.y, z: Date.now() });
      waehle(id);
      zeichneZettel();
    } else if (gewaehlt === id && darfAendern(n) && e.pointerType !== 'mouse') {
      schreibe(id);                       // zweites Antippen: schreiben
    } else {
      waehle(id);
    }
  };
  window.addEventListener('pointermove', bewege);
  window.addEventListener('pointerup', los);
  window.addEventListener('pointercancel', los);
}

function waehle(id) {
  if (gewaehlt && elemente.get(gewaehlt)) elemente.get(gewaehlt).classList.remove('gewaehlt');
  gewaehlt = id;
  if (id && elemente.get(id)) elemente.get(id).classList.add('gewaehlt');
  positioniereWerkzeug();
}

function werkzeugAus() { $('werkzeug').hidden = true; }

function positioniereWerkzeug() {
  const n = gewaehlt && daten.notes[gewaehlt];
  if (!n || !darfAendern(n) || gezogen) return werkzeugAus();
  $('werkzeug').hidden = false;
  $('w-bearbeiten').hidden = bearbeitet === gewaehlt || verdeckt(n);
  $('w-ausblenden').hidden = !kursleitung();
  $('w-ausblenden').innerHTML = n.aus ? '<span class="ic ic-auge" aria-hidden="true"></span> Einblenden' : '<span class="ic ic-auge-zu" aria-hidden="true"></span> Ausblenden';
  const x = (n.x + W / 2) * ansicht.z + ansicht.x;
  const y = n.y * ansicht.z + ansicht.y - 10;
  $('werkzeug').style.left = Math.max(110, Math.min(flaeche.clientWidth - 110, x)) + 'px';
  $('werkzeug').style.top = Math.max(50, y) + 'px';
}

$('w-bearbeiten').addEventListener('click', () => gewaehlt && schreibe(gewaehlt));
$('w-loeschen').addEventListener('click', () => gewaehlt && loesche(gewaehlt));
$('w-ausblenden').addEventListener('click', () => {
  const n = gewaehlt && daten.notes[gewaehlt];
  if (n && kursleitung()) verbindung.ergaenze('notes/' + gewaehlt, { aus: !n.aus });
});
$('werkzeug').addEventListener('pointerdown', e => e.stopPropagation());

function schreibe(id) {
  const n = daten.notes[id];
  const el = elemente.get(id);
  if (!n || !el || beamer) return;
  if (!darfAendern(n)) {
    return toast(gesperrt() ? 'Das Board ist eingefroren.' : 'Diesen Zettel kann nur die Person ändern, die ihn geschrieben hat.');
  }
  if (verdeckt(n)) return toast('Noch verdeckt.');
  if (bearbeitet === id) return;
  if (bearbeitet) beendeSchreiben();
  bearbeitet = id;
  waehle(id);
  const ta = document.createElement('textarea');
  ta.maxLength = MAX_TEXT;
  ta.value = n.text || '';
  ta.setAttribute('aria-label', 'Text des Zettels');
  el.querySelector('.text').replaceWith(ta);
  el.querySelector('.punkt').hidden = true;
  let timer = null;
  const passeAn = () => {
    ta.style.height = 'auto';
    el.classList.remove('eng');
    let fs = 30;
    el.style.fontSize = fs + 'px';
    const zuGross = () => ta.scrollHeight > H - 24 || ta.scrollWidth > ta.clientWidth;
    while (fs > 12 && zuGross()) { fs--; el.style.fontSize = fs + 'px'; }
    if (zuGross()) { el.classList.add('eng'); while (fs > 9 && zuGross()) { fs--; el.style.fontSize = fs + 'px'; } }
    ta.style.height = Math.min(H - 24, ta.scrollHeight) + 'px';
  };
  ta.addEventListener('input', () => {
    passeAn();
    clearTimeout(timer);
    timer = setTimeout(() => { if (daten.notes[id]) verbindung.ergaenze('notes/' + id, { text: ta.value }); }, 400);
  });
  ta.addEventListener('keydown', e => {
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); ta.blur(); }
  });
  ta.addEventListener('blur', () => { clearTimeout(timer); beendeSchreiben(); });
  ta.addEventListener('pointerdown', e => e.stopPropagation());
  passeAn();
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(ta.value.length, ta.value.length);
  positioniereWerkzeug();
}

function beendeSchreiben() {
  const id = bearbeitet;
  if (!id) return;
  bearbeitet = null;
  const el = elemente.get(id);
  const ta = el && el.querySelector('textarea');
  const text = ta ? ta.value.trim().slice(0, MAX_TEXT) : '';
  if (ta) {
    const tx = document.createElement('div');
    tx.className = 'text';
    tx.textContent = text;
    ta.replaceWith(tx);
    passeSchriftAn(el);
  }
  if (!daten.notes[id]) return;
  if (!text) { verbindung.schreibe('notes/' + id, null); waehle(null); return; }   // leere Zettel verschwinden
  verbindung.ergaenze('notes/' + id, { text });
  zeichneZettel();
}

function loesche(id) {
  const n = daten.notes[id];
  if (!darfAendern(n)) return;
  if (bearbeitet === id) bearbeitet = null;
  verbindung.schreibe('notes/' + id, null);
  waehle(null);
}

document.addEventListener('keydown', e => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && gewaehlt) { e.preventDefault(); loesche(gewaehlt); }
  if (e.key === 'Enter' && gewaehlt && !e.target.closest('button,a')) { e.preventDefault(); schreibe(gewaehlt); }
  if (e.key === 'Escape') { waehle(null); $('overlay').classList.remove('offen'); }
  if (e.key === '+') zoomUm(1.2);
  if (e.key === '-') zoomUm(1 / 1.2);
});

/* ── Ansicht: verschieben und zoomen ─────────────────────── */
function zuWelt(cx, cy) {
  const r = flaeche.getBoundingClientRect();
  return { x: (cx - r.left - ansicht.x) / ansicht.z, y: (cy - r.top - ansicht.y) / ansicht.z };
}
function mitteDerAnsicht(versetzt) {
  const r = flaeche.getBoundingClientRect();
  const m = zuWelt(r.left + r.width / 2, r.top + r.height / 2);
  if (versetzt) { m.x += (Math.random() - .5) * 120; m.y += (Math.random() - .5) * 80; }
  return m;
}
function wendeAn() {
  welt.style.transform = 'translate(' + ansicht.x + 'px,' + ansicht.y + 'px) scale(' + ansicht.z + ')';
  const g = 40 * ansicht.z;
  flaeche.style.backgroundSize = g + 'px ' + g + 'px';
  flaeche.style.backgroundPosition = ansicht.x + 'px ' + ansicht.y + 'px';
  $('zoom-wert').textContent = Math.round(ansicht.z * 100) + ' %';
  positioniereWerkzeug();
  meldeGroesse();
}
function zoomBei(faktor, sx, sy) {
  const z = Math.min(3, Math.max(0.1, ansicht.z * faktor));
  const k = z / ansicht.z;
  ansicht.x = sx - (sx - ansicht.x) * k;
  ansicht.y = sy - (sy - ansicht.y) * k;
  ansicht.z = z;
  wendeAn();
}
function zoomUm(f) { automatisch = false; zoomBei(f, flaeche.clientWidth / 2, flaeche.clientHeight / 2); }

function einpassen(start) {
  const f = brett();
  const b = { x1: 0, y1: 0, x2: f.w, y2: f.h };
  const rand = 40;
  const fw = flaeche.clientWidth, fh = flaeche.clientHeight;
  let z = Math.min((fw - 2 * rand) / (b.x2 - b.x1), (fh - 2 * rand) / (b.y2 - b.y1), 1.6);
  z = Math.max(z, start && fw < 700 && !beamer ? 0.45 : 0.1);
  ansicht = { z, x: fw / 2 - (b.x1 + b.x2) / 2 * z, y: fh / 2 - (b.y1 + b.y2) / 2 * z };
  /* Spalten auf dem Handy: oben links beginnen statt alles winzig zeigen */
  if (spalten() && start && !beamer) {
    if ((b.x2 - b.x1) * z > fw - 2 * rand - 1) ansicht.x = rand - b.x1 * z;
    if ((b.y2 - b.y1) * z > fh - 2 * rand - 1) ansicht.y = rand - b.y1 * z;
  }
  wendeAn();
}

const zeiger = new Map();
flaeche.addEventListener('pointerdown', e => {
  if (e.target.closest('#werkzeug,#qr-ecke,.punkt,.gruppe-kopf')) return;
  if (!beamer && e.target.closest('.zettel')) return;
  if (bearbeitet) beendeSchreiben();
  waehle(null);
  zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
  flaeche.setPointerCapture(e.pointerId);
  flaeche.classList.add('ziehen');
});
flaeche.addEventListener('pointermove', e => {
  if (!zeiger.has(e.pointerId)) return;
  automatisch = false;
  const vorher = zeiger.get(e.pointerId);
  const r = flaeche.getBoundingClientRect();
  if (zeiger.size === 1) {
    ansicht.x += e.clientX - vorher.x;
    ansicht.y += e.clientY - vorher.y;
    zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    wendeAn();
  } else if (zeiger.size === 2) {
    const [a, b] = [...zeiger.values()];
    const d0 = Math.hypot(a.x - b.x, a.y - b.y);
    const m0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [c, d] = [...zeiger.values()];
    const d1 = Math.hypot(c.x - d.x, c.y - d.y);
    const m1 = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 };
    ansicht.x += m1.x - m0.x;
    ansicht.y += m1.y - m0.y;
    if (d0 > 0) zoomBei(d1 / d0, m1.x - r.left, m1.y - r.top); else wendeAn();
  }
});
const zeigerWeg = e => {
  zeiger.delete(e.pointerId);
  if (!zeiger.size) flaeche.classList.remove('ziehen');
};
flaeche.addEventListener('pointerup', zeigerWeg);
flaeche.addEventListener('pointercancel', zeigerWeg);
flaeche.addEventListener('wheel', e => {
  e.preventDefault();
  automatisch = false;
  const r = flaeche.getBoundingClientRect();
  if (e.ctrlKey || e.metaKey) zoomBei(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
  else { ansicht.x -= e.deltaX; ansicht.y -= e.deltaY; wendeAn(); }
}, { passive: false });
/* Safari: Trackpad-Zoom */
flaeche.addEventListener('gesturestart', e => e.preventDefault());

$('zoom-ein').addEventListener('click', () => zoomUm(1.25));
$('zoom-aus').addEventListener('click', () => zoomUm(1 / 1.25));
$('zoom-wert').addEventListener('click', () => { automatisch = true; einpassen(false); });
window.addEventListener('resize', () => {
  if (daten.meta) passeTitelAn();
  /* Handy: Bildschirmtastatur verkleinert die Fläche – Zettel beim Schreiben sichtbar halten */
  if (bearbeitet && daten.notes[bearbeitet]) setTimeout(() => bearbeitet && daten.notes[bearbeitet] && zeigeBereich(daten.notes[bearbeitet]), 50);
  if (automatisch && daten.meta) einpassen(false); else wendeAn();
});

/* Beamer: keine Zoom-Schalter im Fenster. Die Vorbereitungsseite erfährt die
   Grösse und schickt ihre Befehle über einen Kanal je Board. */
const kanal = beamer && window.BroadcastChannel ? new BroadcastChannel('feedbackboard-groesse-' + boardId) : null;
function meldeGroesse() { if (kanal) kanal.postMessage({ groesse: Math.round(ansicht.z * 100) }); }
if (kanal) {
  setInterval(meldeGroesse, 1000);
  kanal.onmessage = e => {
    const was = e.data && e.data.befehl;
    if (was === 'kleiner') zoomUm(1 / 1.25);
    else if (was === 'groesser') zoomUm(1.25);
    else if (was === 'einpassen') { automatisch = true; einpassen(false); }
  };
}

/* ── QR-Code ──────────────────────────────────────────────── */
const teilnahmeLink = () => raumLink(new URL('board.html?b=' + boardId, location.href).href);
function qrBild(px) { return qrBildFuer(teilnahmeLink(), 'zum Board'); }
function zeigeQrGross() {
  $('overlay-titel').textContent = (daten.meta && daten.meta.titel) || 'Feedbackboard';
  $('overlay-link').textContent = teilnahmeLink();
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(800));
  const code = daten.meta && daten.meta.code;
  $('overlay').classList.toggle('mit-code', !!code);
  $('overlay-code').hidden = !code;
  $('overlay-code').innerHTML = '';
  if (code) $('overlay-code').append('Code auf ' + kurzcodeAdresse(), codeFett(code));
  $('overlay').classList.add('offen');
}
function zeigeQrEcke(an) {
  $('qr-ecke').hidden = !an;
  if (an && !$('qr-ecke').firstChild) $('qr-ecke').appendChild(qrBild(400));
  /* Kurzcode unter dem QR-Code, für den Beitritt am Laptop */
  const code = daten.meta && daten.meta.code;
  let el = $('qr-ecke').querySelector('.eck-code');
  if (code && !el) { el = document.createElement('div'); el.className = 'eck-code'; $('qr-ecke').appendChild(el); }
  if (el && !code) el.remove();
  if (code && el.dataset.code !== code) {
    el.dataset.code = code;
    el.innerHTML = '';
    el.append(kurzcodeAdresse(), codeFett(code));
  }
}
$('qr-btn').addEventListener('click', zeigeQrGross);
$('qr-ecke').addEventListener('click', zeigeQrGross);
/* Beamer: grosser QR-Code, bis der erste Zettel da ist */
function zeigeBuehne() {
  const m = daten.meta;
  if (!beamer || !m) return;
  beitrittsBuehne(!Object.keys(daten.notes).length && m.qr !== false && !gesperrt(), { titel: m.titel || 'Feedbackboard', link: teilnahmeLink(), code: m.code, beschreibung: 'zum Board' });
}
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));

function melde(text) {
  $('meldung').innerHTML = '';
  const p = document.createElement('p');
  p.textContent = text;
  $('meldung').appendChild(p);
  $('meldung').hidden = false;
}
wendeAn();
