'use strict';
const ENTWURF = 'ticket-entwurf';
const $ = id => document.getElementById(id);

let ticketId = null;         // null: Entwurf, noch nicht erstellt
let entwurf = null;          // {frage, fragen:[{typ,text}], ergebnisse, mindest, texte}
let live = null;             // Verbindung zum geladenen Exit-Ticket
let stand = { meta: null, antworten: {} };
let speicherTimer = null, textTimer = {};
let fragenSignatur = '';

$('testmodus').hidden = !!DB_URL;
$('titel').addEventListener('input', titelGeaendert);
$('frage-add').addEventListener('click', frageDazu);
$('qr-beamer-btn').addEventListener('click', () => setze({ qr: !(stand.meta && stand.meta.qr !== false) }));
$('ergebnis-live').addEventListener('click', () => setze({ ergebnisse: 'live' }));
$('ergebnis-verborgen').addEventListener('click', () => setze({ ergebnisse: 'verborgen' }));
$('texte-zeigen').addEventListener('click', () => setze({ texte: 'zeigen' }));
$('texte-stichwoerter').addEventListener('click', () => setze({ texte: 'stichwoerter' }));
$('texte-aus').addEventListener('click', () => setze({ texte: 'aus' }));
MINDEST_ANTWORTEN.forEach(n => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.n = n;
  b.textContent = n;
  b.addEventListener('click', () => setze({ mindest: n }));
  $('mindest').appendChild(b);
});
Object.entries(VORLAGEN).forEach(([id, v]) => {
  const b = document.createElement('button');
  b.className = 'vorlage';
  b.dataset.id = id;
  b.innerHTML = '<b></b><span></span>';
  b.firstChild.textContent = v.name;
  b.lastChild.textContent = v.info;
  b.addEventListener('click', () => waehleVorlage(id));
  $('vorlagen').appendChild(b);
});
$('erstellen-btn').addEventListener('click', erstelle);
$('kopieren-btn').addEventListener('click', kopiere);
$('gross-btn').addEventListener('click', zeigeGross);
$('neue-btn').addEventListener('click', () => { location.hash = ''; });
$('beamer-btn').addEventListener('click', oeffneBeamer);
$('offen-btn').addEventListener('click', () => setze({ gesperrt: false }));
$('beendet-btn').addEventListener('click', () => setze({ gesperrt: true }));
$('lila-btn').addEventListener('click', () => setze({ darstellung: 'lila' }));
$('weiss-btn').addEventListener('click', () => setze({ darstellung: 'weiss' }));
$('dunkel-btn').addEventListener('click', () => setze({ darstellung: 'dunkel' }));
$('alle-weg').addEventListener('click', () => {
  const ids = Object.keys(stand.antworten);
  if (!ids.length) return toast('Es gibt keine Antworten.');
  if (!confirm('Alle ' + ids.length + ' Antworten endgültig löschen?')) return;
  /* Einzeln auf null setzen: Die Regeln erlauben das Löschen pro Antwort, nicht das des ganzen Zweigs. */
  live.ergaenze('antworten', Object.fromEntries(ids.map(i => [i, null])));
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
  const m = location.hash.match(/t=([a-z0-9]{12})/);
  const k = location.hash.match(/k=([a-z0-9]{16,40})/);
  if (m && k) {
    /* Steuerungs-Link: Rechte für diesen Browser holen, Schlüssel aus der Adresse entfernen */
    history.replaceState(null, '', '#t=' + m[1]);
    try {
      if (await werdeLeitung(m[1], k[1])) {
        merkeTicket(m[1], (meineTickets().find(u => u.id === m[1]) || {}).frage || '', k[1]);
        toast('Du leitest jetzt dieses Exit-Ticket.');
      } else toast('Dieser Steuerungs-Link ist ungültig oder das Exit-Ticket gibt es nicht mehr.');
    } catch (e) { toast('Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  if (m) ladeTicket(m[1]); else ladeEntwurf();
  zeichneListe();
}

/* ── Entwurf (vor dem Erstellen, nur in diesem Browser) ───── */
const kopieVorlage = id => ({ frage: VORLAGEN[id].titel, vorlage: id, fragen: VORLAGEN[id].fragen.map(q => Object.assign({}, q)) });

function ladeEntwurf() {
  trenneLive();
  $('erstellen-btn').disabled = false;
  ticketId = null;
  try { entwurf = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) {}
  if (!entwurf || typeof entwurf !== 'object' || !Array.isArray(entwurf.fragen)) {
    entwurf = Object.assign(kopieVorlage('ampel'), { ergebnisse: 'live', mindest: STANDARD_MINDEST, texte: 'zeigen' });
  }
  $('titel').value = entwurf.frage || '';
  zeigeTeilen();
  zeichneEinstellungen();
  zeichneFragen();
  zeichneAuswertung();
}
const speichereEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

function trenneLive() {
  if (live) live.trenne();
  live = null;
  stand = { meta: null, antworten: {} };
}

/* ── Exit-Ticket laden und live verfolgen (Kontrollzentrum) ─ */
function ladeTicket(id) {
  trenneLive();
  ticketId = id;
  let erstes = true;
  zeigeTeilen();
  zeichneAuswertung();
  live = verbinde(id, {
    beiAenderung: baum => {
      if (ticketId !== id) return;
      stand = { meta: baum.meta || null, antworten: baum.antworten || {} };
      if (!stand.meta) {
        if (erstes) { toast('Dieses Exit-Ticket gibt es nicht mehr.'); vergissTicket(id); location.hash = ''; }
        return;
      }
      if (erstes) {
        erstes = false;
        meineKennung().then(ich => binLeitung(id, stand.meta, ich)).then(ok => {
          if (ticketId !== id) return;
          $('keine-leitung').hidden = ok;
          if (ok && !meineTickets().some(u => u.id === id && u.frage)) { merkeTicket(id, stand.meta.frage); zeichneListe(); }
          if (ok && stand.meta && !stand.meta.code) {
            vergebeKurzcode('ticket', id, 'tickets/' + id, schreibeWurzel).catch(() => {});
          }
        }).catch(() => {});
      }
      if (document.activeElement !== $('titel')) $('titel').value = stand.meta.frage || '';
      zeigeCode();
      zeichneEinstellungen();
      zeichneFragen();
      planeAuswertung();
    },
    beiStatus: (text, ok) => { if (!ok) { $('gespeichert').innerHTML = '<span class="ic ic-warnung" aria-hidden="true"></span> '; $('gespeichert').append(text); } }
  });
}

/* Aktuelle Einstellungen, egal ob Entwurf oder live */
const einst = () => ticketId ? (stand.meta || {}) : entwurf;

async function setze(werte) {
  if (!ticketId) { Object.assign(entwurf, werte); speichereEntwurf(); zeichneEinstellungen(); return; }
  if (!live || !stand.meta) return;
  const ok = await live.ergaenze('meta', werte);
  $('gespeichert').innerHTML = ok ? '<span class="ic ic-haken" aria-hidden="true"></span> Gespeichert' : '<span class="ic ic-warnung" aria-hidden="true"></span> Nicht gespeichert';
}

function titelGeaendert() {
  const titel = bereinigeText($('titel').value).slice(0, MAX_TITEL).trim();
  if (!ticketId) { entwurf.frage = $('titel').value; speichereEntwurf(); return; }
  $('gespeichert').textContent = '…';
  clearTimeout(speicherTimer);
  const id = ticketId;
  speicherTimer = setTimeout(async () => {
    if (!live || ticketId !== id) return;
    await setze({ frage: titel || 'Exit-Ticket', t: Date.now() });
    merkeTicket(id, titel);
    zeichneListe();
  }, 500);
}

function zeichneEinstellungen() {
  const m = einst();
  const qrAn = m.qr !== false;
  $('qr-beamer-btn').setAttribute('aria-pressed', qrAn);
  $('qr-beamer-text').textContent = qrAn ? 'QR-Code auf Beamer ausblenden' : 'QR-Code auf Beamer einblenden';
  $('qr-beamer-btn').querySelector('.ic').className = 'ic ' + (qrAn ? 'ic-auge-zu' : 'ic-auge');
  $('ergebnis-live').setAttribute('aria-pressed', m.ergebnisse !== 'verborgen');
  $('ergebnis-verborgen').setAttribute('aria-pressed', m.ergebnisse === 'verborgen');
  $('mindest').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.n) === (MINDEST_ANTWORTEN.includes(m.mindest) ? m.mindest : STANDARD_MINDEST)));
  const t = m.texte === 'stichwoerter' || m.texte === 'aus' ? m.texte : 'zeigen';
  $('texte-zeigen').setAttribute('aria-pressed', t === 'zeigen');
  $('texte-stichwoerter').setAttribute('aria-pressed', t === 'stichwoerter');
  $('texte-aus').setAttribute('aria-pressed', t === 'aus');
  $('vorlagen').querySelectorAll('.vorlage').forEach(b => b.setAttribute('aria-pressed', !ticketId && b.dataset.id === m.vorlage));
  if (!ticketId) return;
  $('offen-btn').setAttribute('aria-pressed', !m.gesperrt);
  $('beendet-btn').setAttribute('aria-pressed', !!m.gesperrt);
  $('lila-btn').setAttribute('aria-pressed', m.darstellung !== 'dunkel' && m.darstellung !== 'weiss');
  $('dunkel-btn').setAttribute('aria-pressed', m.darstellung === 'dunkel');
  $('weiss-btn').setAttribute('aria-pressed', m.darstellung === 'weiss');
  $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === (m.frist || 'nie')));
  $('frist-info').textContent = m.ablauf
    ? 'Wird am ' + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ' gelöscht. Vorher exportieren, falls nötig.'
    : 'Bleibt, bis du es löschst.';
}

/* ── Fragen bearbeiten ────────────────────────────────────── */
/* Zeilen: {key, typ, text}; im Entwurf ist key die Nummer, live der Schlüssel f1–f4 */
function fragenZeilen() {
  if (!ticketId) return entwurf.fragen.map((q, i) => ({ key: i, typ: q.typ, text: q.text }));
  const f = (stand.meta && stand.meta.fragen) || {};
  return FRAGE_KEYS.filter(k => f[k] && FRAGETYPEN[f[k].typ]).map(k => ({ key: k, typ: f[k].typ, text: typeof f[k].text === 'string' ? f[k].text : '' }));
}

function zeichneFragen() {
  const zeilen = fragenZeilen();
  const box = $('fragen-liste');
  const sig = zeilen.map(z => z.key + z.typ).join('|');
  $('frage-add').disabled = zeilen.length >= MAX_FRAGEN;
  if (sig === fragenSignatur) {
    /* Gleiche Zeilen: nur Texte nachführen, ausser im Feld, in dem gerade getippt wird */
    box.querySelectorAll('input').forEach((inp, i) => { if (document.activeElement !== inp && zeilen[i]) inp.value = zeilen[i].text; });
    return;
  }
  fragenSignatur = sig;
  box.innerHTML = '';
  zeilen.forEach((z, i) => {
    const el = document.createElement('div');
    el.className = 'frage-zeile';
    const kopf = document.createElement('div');
    kopf.className = 'kopfzeile2';
    const nr = document.createElement('span');
    nr.className = 'nr';
    nr.textContent = i + 1;
    const typen = document.createElement('div');
    typen.className = 'typen';
    Object.entries(FRAGETYPEN).forEach(([id, t]) => {
      const b = document.createElement('button');
      b.className = 'typ';
      b.textContent = t.name;
      b.setAttribute('aria-pressed', z.typ === id);
      b.addEventListener('click', () => frageTyp(z.key, id));
      typen.appendChild(b);
    });
    const weg = knopf('<span class="ic ic-eimer" aria-hidden="true"></span>', 'Frage entfernen', () => frageWeg(z.key));
    weg.className = 'btn btn-sec btn-klein';
    weg.disabled = zeilen.length <= 1;
    kopf.append(nr, typen, weg);
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.maxLength = MAX_FRAGE;
    inp.value = z.text;
    inp.placeholder = 'Deine Frage';
    inp.setAttribute('aria-label', 'Frage ' + (i + 1));
    inp.addEventListener('input', () => frageText(z.key, inp.value));
    el.append(kopf, inp);
    box.appendChild(el);
  });
}

function knopf(inhalt, titel, aktion) {
  const b = document.createElement('button');
  b.innerHTML = inhalt;
  b.title = titel;
  b.setAttribute('aria-label', titel);
  b.addEventListener('click', aktion);
  return b;
}

function frageTyp(key, typ) {
  if (!ticketId) { entwurf.fragen[key].typ = typ; speichereEntwurf(); return zeichneFragen(); }
  if (live && stand.meta) live.ergaenze('meta/fragen/' + key, { typ });
}

function frageText(key, wert) {
  const text = bereinigeText(wert).slice(0, MAX_FRAGE);
  if (!ticketId) { entwurf.fragen[key].text = wert.slice(0, MAX_FRAGE); speichereEntwurf(); return; }
  clearTimeout(textTimer[key]);
  const id = ticketId;
  textTimer[key] = setTimeout(() => { if (live && ticketId === id) live.ergaenze('meta/fragen/' + key, { text }); }, 500);
}

function frageDazu() {
  if (!ticketId) {
    if (entwurf.fragen.length >= MAX_FRAGEN) return;
    entwurf.fragen.push({ typ: 'text', text: '' });
    speichereEntwurf();
    return zeichneFragen();
  }
  const frei = FRAGE_KEYS.find(k => !((stand.meta.fragen || {})[k]));
  if (frei && live) live.schreibe('meta/fragen/' + frei, { typ: 'text', text: '' });
}

function frageWeg(key) {
  const hat = ticketId && Object.values(stand.antworten).some(o => o && o[key] !== undefined);
  if (hat && !confirm('Zu dieser Frage gibt es schon Antworten. Frage trotzdem entfernen?')) return;
  if (!ticketId) { entwurf.fragen.splice(key, 1); speichereEntwurf(); return zeichneFragen(); }
  if (live) live.schreibe('meta/fragen/' + key, null);
}

function waehleVorlage(id) {
  const v = VORLAGEN[id];
  if (!ticketId) {
    const alt = entwurf.vorlage && VORLAGEN[entwurf.vorlage] ? VORLAGEN[entwurf.vorlage].titel : '';
    const titelFrei = !bereinigeText(entwurf.frage) || entwurf.frage === alt;
    entwurf.vorlage = id;
    entwurf.fragen = v.fragen.map(q => Object.assign({}, q));
    if (titelFrei) { entwurf.frage = v.titel; $('titel').value = v.titel; }
    speichereEntwurf();
    zeichneFragen();
    zeichneEinstellungen();
    return;
  }
  if (Object.keys(stand.antworten).length && !confirm('Es gibt schon Antworten. Sie passen nicht mehr zu den neuen Fragen. Vorlage trotzdem laden?')) return;
  const patch = {};
  FRAGE_KEYS.forEach((k, i) => { patch[k] = v.fragen[i] ? Object.assign({}, v.fragen[i]) : null; });
  live.ergaenze('meta/fragen', patch);
}

/* ── Auswertung (Moderation) ──────────────────────────────── */
const mzahl = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);
let auswertungTimer = null;
function planeAuswertung() {
  if (auswertungTimer) return;
  auswertungTimer = setTimeout(() => { auswertungTimer = null; zeichneAuswertung(); }, 120);
}

function bauEl(tag, klasse, text) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }

function balkenZeile(name, n, nmax, farbe) {
  const z = bauEl('div', 'balken-zeile');
  const punkt = bauEl('i');
  if (farbe) punkt.style.setProperty('--c', farbe); else punkt.style.visibility = 'hidden';
  const bar = bauEl('div', 'bar');
  const f = bauEl('span');
  f.style.width = n ? Math.max(3, Math.round(n / nmax * 100)) + '%' : '0';
  bar.appendChild(f);
  z.append(punkt, bauEl('span', null, name), bauEl('b', null, n));
  /* Name steht über dem Balken: zweite Zeile */
  z.style.gridTemplateColumns = 'auto minmax(0,1fr) 2.2rem';
  const rest = bauEl('div');
  rest.style.cssText = 'grid-column:2 / 4';
  rest.appendChild(bar);
  z.appendChild(rest);
  return z;
}

function zeichneAuswertung() {
  zeichneAntwort();
  $('auswertung-box').hidden = !ticketId;
  const box = $('auswertung');
  box.innerHTML = '';
  if (!ticketId || !stand.meta) return;
  const liste = antwortListe(stand);
  const fragen = fragenListe(stand.meta);
  $('auswertung-zahl').textContent = liste.length ? '· ' + liste.length : '';
  $('auswertung-leer').hidden = liste.length > 0;
  $('alle-weg').hidden = liste.length === 0;
  $('summe').textContent = mzahl(liste.length, 'Antwort', 'Antworten');
  if (!liste.length) return;
  fragen.forEach(([key, q], i) => {
    const bl = bauEl('div', 'auswert-frage');
    const titel = bauEl('div', 'auswert-titel');
    titel.append(bauEl('span', 'nr', i + 1), ' ', q.text);
    titel.firstChild.style.cssText = 'display:inline-block;background:var(--fg);color:var(--bg);border-radius:.35em;padding:.1em .5em;font-size:var(--fs-klein);margin-right:.4em';
    bl.appendChild(titel);
    if (q.typ === 'ampel') {
      const v = verteilung(liste, key, 'ampel');
      bl.appendChild(bauEl('div', 'auswert-info', mzahl(v.anzahl, 'Antwort', 'Antworten')));
      const nmax = Math.max(1, ...v.n);
      AMPEL_STUFEN.slice().reverse().forEach(s => bl.appendChild(balkenZeile(s.name, v.n[s.n - 1], nmax, s.farbe)));
    } else if (q.typ === 'skala') {
      const v = verteilung(liste, key, 'skala');
      bl.appendChild(bauEl('div', 'auswert-info', 'Ø ' + (v.anzahl ? v.mittel.toFixed(1).replace('.', ',') : '–') + ' · ' + mzahl(v.anzahl, 'Antwort', 'Antworten')));
      const nmax = Math.max(1, ...v.n);
      const reihe = bauEl('div', 'skala-reihe');
      v.n.forEach((n, j) => {
        const d = bauEl('div');
        const s = bauEl('span');
        s.style.height = n ? Math.max(4, Math.round(n / nmax * 62)) + 'px' : '2px';
        d.append(bauEl('em', null, n), s, bauEl('em', null, j + 1));
        d.children[0].style.fontStyle = d.children[2].style.fontStyle = 'normal';
        reihe.appendChild(d);
      });
      bl.appendChild(reihe);
    } else {
      const alle = freitexte(liste, key, true);
      bl.appendChild(bauEl('div', 'auswert-info', mzahl(alle.length, 'Antwort', 'Antworten')));
      if (!alle.length) { bl.appendChild(bauEl('div', 'fehlt', 'Noch keine Antworten.')); box.appendChild(bl); return; }
      const g = gruppiere(alle.filter(e => !e.aus));
      const zettel = (e, ausserhalb) => {
        const z = bauEl('div', 'zettel' + (e.aus ? ' aus' : ''));
        z.appendChild(bauEl('span', 'txt', e.text));
        const ak = bauEl('div', 'aktionen');
        ak.append(
          knopf('<span class="ic ' + (e.aus ? 'ic-auge' : 'ic-auge-zu') + '" aria-hidden="true"></span>', e.aus ? 'Einblenden' : 'Ausblenden', () => live.ergaenze('antworten/' + e.id, { ['aus' + key.slice(1)]: !e.aus })),
          knopf('<span class="ic ic-eimer" aria-hidden="true"></span>', 'Antwort löschen', () => live.schreibe('antworten/' + e.id + '/' + key, null))
        );
        z.appendChild(ak);
        return z;
      };
      const gruppe = (name, es) => {
        if (name) { const k = bauEl('div', 'gruppe-kopf'); k.append(bauEl('span', null, name), bauEl('b', null, es.length)); bl.appendChild(k); }
        es.forEach(e => bl.appendChild(zettel(e)));
      };
      g.gruppen.forEach(x => gruppe(x.stichwort, x.eintraege));
      if (g.weitere.length) gruppe(g.gruppen.length ? 'Weitere' : '', g.weitere);
      const aus = alle.filter(e => e.aus);
      if (aus.length) gruppe('Ausgeblendet', aus);
    }
    box.appendChild(bl);
  });
}

/* ── Erstellen und Teilen ─────────────────────────────────── */
async function erstelle() {
  const titel = bereinigeText($('titel').value).slice(0, MAX_TITEL).trim();
  if (!titel) { $('titel').focus(); return toast('Bitte zuerst ein Thema eingeben.'); }
  const fragen = entwurf.fragen.map(q => ({ typ: q.typ, text: bereinigeText(q.text) })).filter(q => q.text);
  if (!fragen.length) return toast('Bitte mindestens eine Frage eingeben.');
  if ($('erstellen-btn').disabled) return;   // Doppelklick: nur ein Exit-Ticket anlegen
  $('erstellen-btn').disabled = true;
  let ich;
  try { ich = await meineKennung(); } catch (e) { $('erstellen-btn').disabled = false; return toast(e.message); }
  const id = neueId(12);
  const frist = FRISTEN.find(f => f.id === STANDARD_FRIST);
  const jetzt = Date.now();
  const m = {
    frage: titel, owner: ich, t: jetzt, gesperrt: false, fragen: fragenObjekt(fragen),
    ergebnisse: entwurf.ergebnisse === 'verborgen' ? 'verborgen' : 'live',
    mindest: MINDEST_ANTWORTEN.includes(entwurf.mindest) ? entwurf.mindest : STANDARD_MINDEST,
    texte: entwurf.texte === 'stichwoerter' || entwurf.texte === 'aus' ? entwurf.texte : 'zeigen',
    darstellung: 'lila', frist: frist.id, ablauf: jetzt + frist.ms
  };
  const k = neueId(24);
  const aenderungen = { ['tickets/' + id + '/meta']: m, ['ticket-ablauf/' + id]: m.ablauf, ['ticket-geheim/' + id]: k };
  try {
    /* Mit Kurzcode; ist der Code schon vergeben, lehnt die Datenbank ab und es gibt einen neuen */
    for (let versuch = 0; ; versuch++) {
      delete aenderungen['kurzcodes/' + m.code];
      m.code = neuerKurzcode();
      aenderungen['kurzcodes/' + m.code] = { typ: 'ticket', id };
      try { await schreibeWurzel(aenderungen); break; }
      catch (e) { if (versuch >= 4) throw e; }
    }
    merkeTicket(id, titel, k);
    merkeTicketCode(id, m.code);
    localStorage.removeItem(ENTWURF);
    location.hash = 't=' + id;
  } catch (e) {
    toast('Exit-Ticket konnte nicht erstellt werden (' + e.message + ').');
    $('erstellen-btn').disabled = false;
  }
  /* Bei Erfolg bleibt der Knopf gesperrt, bis wieder ein Entwurf geladen wird */
}

const ticketLink = id => new URL('ticket.html?t=' + id, location.href).href;

function zeigeTeilen() {
  $('vor-erstellen').hidden = !!ticketId;
  $('nach-erstellen').hidden = !ticketId;
  $('steuerung').hidden = !ticketId;
  $('gespeichert').textContent = '';
  $('keine-leitung').hidden = true;
  fragenSignatur = '';
  if (!ticketId) return;
  const link = ticketLink(ticketId);
  $('link-feld').textContent = link;
  $('oeffnen-btn').href = link;
  $('qr-bild').innerHTML = '';
  $('qr-bild').appendChild(qrBild(link));
  zeigeCode();
}

/* Kurzcode für den Beitritt ohne QR-Code (z. B. am Laptop) */
function zeigeCode() {
  const code = ticketId && stand.meta && stand.meta.code;
  $('code-feld').hidden = !code;
  if (!code) return;
  $('code-wert').textContent = code;
  $('code-adresse').textContent = kurzcodeAdresse();
  merkeTicketCode(ticketId, code);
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

function qrBild(link) { return qrBildFuer(link, 'zum Exit-Ticket'); }

function zeigeGross() {
  $('overlay-titel').textContent = $('titel').value.trim() || 'Exit-Ticket';
  $('overlay-bild').innerHTML = '';
  $('overlay-bild').appendChild(qrBild(ticketLink(ticketId)));
  zeigeOverlayCode((stand.meta && stand.meta.code) || null);
  $('overlay').classList.add('offen');
}

async function kopiere() {
  try { await navigator.clipboard.writeText(ticketLink(ticketId)); toast('Link kopiert.'); }
  catch (e) { toast('Kopieren nicht möglich – Link bitte markieren und kopieren.'); }
}

function oeffneBeamer() {
  const w = window.open(ticketLink(ticketId) + '&beamer=1', 'ticket-beamer-' + ticketId, 'popup,width=1280,height=800');
  if (!w) toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  else w.focus();
}

async function setzeFrist(f) {
  if (!ticketId) return;
  const ablauf = f.ms ? Date.now() + f.ms : null;
  try {
    await schreibeWurzel({ ['tickets/' + ticketId + '/meta/frist']: f.id, ['tickets/' + ticketId + '/meta/ablauf']: ablauf, ['ticket-ablauf/' + ticketId]: ablauf });
  } catch (e) { toast('Nicht gespeichert (' + e.message + ').'); }
}

async function kopiereLeitungsLink() {
  let k = schluesselVon(ticketId);
  if (!k) {
    k = neueId(24);
    try { await schreibeWurzel({ ['ticket-geheim/' + ticketId]: k }); }
    catch (e) { return toast('Für dieses Exit-Ticket lässt sich hier kein Steuerungs-Link erstellen.'); }
    merkeTicket(ticketId, stand.meta && stand.meta.frage, k);
  }
  const link = new URL('./#t=' + ticketId + '&k=' + k, location.href).href;
  try { await navigator.clipboard.writeText(link); toast('Steuerungs-Link kopiert. Gut aufbewahren!'); }
  catch (e) { prompt('Steuerungs-Link (gut aufbewahren):', link); }
}

/* ── Export ────────────────────────────────────────────────── */
const dateiname = endung => ((stand.meta && stand.meta.frage) || 'Exit-Ticket').slice(0, 60).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '.' + endung;

function exportiereCsv() {
  if (!stand.meta) return;
  const liste = antwortListe(stand);
  const fragen = fragenListe(stand.meta);
  if (!liste.length) return toast('Es gibt noch keine Antworten.');
  /* Antworten sind fremde Eingaben: Beginnt ein Feld mit = + - @ (oder Tab/Zeilenumbruch), würde Excel es als Formel auslesen. Ein vorangestelltes ' verhindert das. */
  const feld = t => { let s = String(t); if (/^[=+\-@\t\r\n]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const kopf = [feld('Nr')].concat(fragen.map(([, q]) => feld(q.text)));
  const wert = (o, key, typ) => {
    if (typ === 'text') return o['aus' + key.slice(1)] === true || typeof o[key] !== 'string' ? '' : bereinigeText(o[key]);
    const w = o[key];
    if (!Number.isInteger(w)) return '';
    return typ === 'ampel' ? (AMPEL_STUFEN.find(s => s.n === w) || {}).name || '' : w;
  };
  const zeilen = liste.map(([, o], i) => [i + 1].concat(fragen.map(([key, q]) => feld(wert(o, key, q.typ)))).join(';'));
  const blob = new Blob(['﻿' + feld(stand.meta.frage) + '\r\n' + kopf.join(';') + '\r\n' + zeilen.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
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
  const liste = antwortListe(stand);
  const fragen = fragenListe(stand.meta);
  if (!liste.length) return toast('Es gibt noch keine Antworten.');
  const esc = t => String(t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
  let html = '';
  fragen.forEach(([key, q], i) => {
    html += '<section><h2>' + (i + 1) + '. ' + esc(q.text) + '</h2>';
    if (q.typ === 'text') {
      const g = gruppiere(freitexte(liste, key, false));
      const gr = (name, es) => (name ? '<h3>' + esc(name) + ' <small>' + es.length + '</small></h3>' : '') + '<ul>' + es.map(e => '<li>' + esc(e.text) + '</li>').join('') + '</ul>';
      html += g.gruppen.map(x => gr(x.stichwort, x.eintraege)).join('') + (g.weitere.length ? gr(g.gruppen.length ? 'Weitere' : '', g.weitere) : '');
    } else {
      const v = verteilung(liste, key, q.typ);
      const nmax = Math.max(1, ...v.n);
      const namen = q.typ === 'ampel' ? AMPEL_STUFEN.map(s => s.name) : v.n.map((_, j) => String(j + 1));
      html += '<p>' + v.anzahl + ' Antworten' + (q.typ === 'skala' && v.anzahl ? ' · Ø ' + v.mittel.toFixed(1).replace('.', ',') : '') + '</p><table>'
        + v.n.map((n, j) => '<tr><td class="n">' + esc(namen[j]) + '</td><td class="bar"><span style="width:' + (n / nmax * 100) + '%"></span></td><td class="z">' + n + '</td></tr>').reverse().join('') + '</table>';
    }
    html += '</section>';
  });
  const w = window.open('', '_blank');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  const titel = esc(stand.meta.frage || 'Exit-Ticket');
  w.document.write('<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>' + titel + '</title><link rel="stylesheet" href="' + new URL('../schriften/schrift.css', location.href).href + '"><style>'
    + "body{font-family:'IBM Plex Sans','DejaVu Sans',Verdana,sans-serif;color:#1c1c1c;margin:0;font-size:10pt}"
    + 'h1{font-size:13pt;margin:0 0 .15cm;line-height:1.3}h2{font-size:11pt;margin:.6cm 0 .2cm}h3{font-size:10pt;margin:.3cm 0 .1cm;border-bottom:1px solid #999}h3 small{font-weight:400}'
    + 'p{margin:0 0 .3cm;opacity:.7;font-size:9pt}ul{margin:0;padding-left:.6cm}li{margin:.08cm 0}section{break-inside:avoid-page}'
    + 'table{width:100%;border-collapse:collapse}td{padding:.1cm .15cm;border-bottom:1px solid #ddd;vertical-align:middle}'
    + 'td.n{width:4cm}td.z{text-align:right;width:1.2cm}td.bar span{display:block;height:.35cm;min-width:1px;background:#6b57d6;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + '@page{size:A4;margin:1.5cm 1.8cm}@media screen{body{max-width:19cm;margin:1.5cm auto;padding:0 1cm}}'
    + '</style></head><body><h1>' + titel + '</h1><p>' + esc(new Date().toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' }))
    + ' · ' + mzahl(liste.length, 'Antwort', 'Antworten') + '</p>' + html + '</body></html>');
  w.document.close();
  setTimeout(() => w.document.fonts.ready.then(() => { try { w.focus(); w.print(); } catch (e) {} }), 500);
}

/* ── Meine Exit-Tickets ───────────────────────────────────── */
function zeichneListe() {
  const liste = meineTickets();
  $('liste').innerHTML = '';
  $('liste-leer').hidden = liste.length > 0;
  liste.forEach(u => {
    const el = document.createElement('div');
    el.className = 'eintrag' + (u.id === ticketId ? ' aktiv' : '');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = u.frage || 'Exit-Ticket';
    const datum = document.createElement('span');
    datum.className = 'datum';
    datum.textContent = new Date(u.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' });
    name.appendChild(datum);
    const bearb = document.createElement('button');
    bearb.className = 'btn btn-sec btn-klein';
    bearb.textContent = 'Bearbeiten';
    bearb.onclick = () => { location.hash = 't=' + u.id; window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const oeff = document.createElement('a');
    oeff.className = 'btn btn-sec btn-klein';
    oeff.textContent = 'Öffnen';
    oeff.href = ticketLink(u.id);
    oeff.target = '_blank';
    const weg = document.createElement('button');
    weg.className = 'btn btn-sec btn-klein';
    weg.textContent = 'Löschen';
    weg.onclick = async () => {
      if (!confirm('Exit-Ticket «' + (u.frage || 'Exit-Ticket') + '» mit allen Antworten endgültig löschen?')) return;
      try {
        await loescheTicket(u.id);
        vergissTicket(u.id);
        if (u.id === ticketId) location.hash = ''; else zeichneListe();
        toast('Exit-Ticket gelöscht.');
      } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
    };
    el.append(name, bearb, oeff, weg);
    $('liste').appendChild(el);
  });
}

start();
raeumeAuf().then(ids => { ids.forEach(vergissTicket); if (ids.length) zeichneListe(); }).catch(() => {});

/* ── Auf Papier ───────────────────────────────────────────── */
$('druck-btn').addEventListener('click', () => {
  const fragen = (ticketId ? fragenListe(stand.meta).map(([, q]) => q) : entwurf.fragen.map(q => ({ typ: q.typ, text: bereinigeText(q.text) }))).filter(q => q.text);
  if (!fragen.length) return toast('Bitte zuerst eine Frage eingeben.');
  druckVorlage('exitticket', { titel: bereinigeText($('titel').value), fragen });
});

/* ── Vorlage weitergeben ──────────────────────────────────── */
vorlageKnopf({
  tool: 'exitticket', zeile: $('frage-add').parentElement, nicht: 'Antworten, Steuerung',
  holen: () => {
    const m = einst();
    const fragen = (ticketId ? fragenListe(stand.meta).map(([, q]) => q) : entwurf.fragen).map(q => ({ typ: q.typ, text: bereinigeText(q.text) })).filter(q => q.text);
    return fragen.length ? { frage: bereinigeText($('titel').value), fragen, ergebnisse: m.ergebnisse, mindest: m.mindest, texte: m.texte } : null;
  },
  dabei: d => 'Thema, ' + mzahl(d.fragen.length, 'Frage', 'Fragen') + ', Einstellungen'
});
vorlageEmpfang('exitticket', d => {
  const fragen = (Array.isArray(d.fragen) ? d.fragen : []).filter(q => q && Object.prototype.hasOwnProperty.call(FRAGETYPEN, q.typ))
    .slice(0, MAX_FRAGEN).map(q => ({ typ: q.typ, text: bereinigeText(q.text).slice(0, MAX_FRAGE) })).filter(q => q.text);
  if (!fragen.length) return null;
  const inhalt = {
    frage: bereinigeText(d.frage).slice(0, MAX_TITEL), fragen,
    ergebnisse: d.ergebnisse === 'verborgen' ? 'verborgen' : 'live',
    mindest: MINDEST_ANTWORTEN.includes(d.mindest) ? d.mindest : STANDARD_MINDEST,
    texte: d.texte === 'stichwoerter' || d.texte === 'aus' ? d.texte : 'zeigen'
  };
  return { inhalt, titel: inhalt.frage || 'Exit-Ticket', info: mzahl(fragen.length, 'Frage', 'Fragen') };
}, inhalt => {
  if (localStorage.getItem(ENTWURF) && !confirm('Den aktuellen Entwurf durch die Vorlage ersetzen?')) return false;
  localStorage.setItem(ENTWURF, JSON.stringify(inhalt));
  if (ticketId) location.hash = ''; else ladeEntwurf();
});
