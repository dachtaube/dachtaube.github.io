'use strict';
const $ = id => document.getElementById(id);
const duellId = (new URLSearchParams(location.search).get('d') || '').toLowerCase();
const mz = (n, eins, mehr) => n + ' ' + (n === 1 ? eins : mehr);
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

let karten = [];             // [[nr, {f, a}]]
let modus = STANDARD_MODUS, fuellen = false;
let folge = [], pos = 0, richtig = 0, falsch = [], beantwortet = false;

starte();

async function starte() {
  if (!DUELL_ID.test(duellId)) return melde('Dieser Link ist unvollständig. Bitte den Übungslink der Leitung verwenden.');
  let meta = null;
  try {
    if (!DB_URL) { const b = JSON.parse(localStorage.getItem('duell-test-' + duellId)); meta = b && b.meta; }
    else {
      /* Nur lesen, ohne Anmeldung: Es wird nichts gespeichert */
      const r = await fetch(wurzelUrl('duelle/' + duellId + '/meta'));
      if (r.ok) meta = await r.json();
    }
  } catch (e) {}
  const liste = kartenListe(meta);
  if (!meta || !liste.length) return melde('Dieses Duell gibt es nicht (mehr). Vielleicht wurde es gelöscht oder ist abgelaufen.');
  karten = liste;
  if (MODI[meta.modus]) modus = meta.modus;
  fuellen = !!meta.fuellen;
  $('meldung').hidden = true;
  $('inhalt').hidden = false;
  document.title = (meta.titel || 'Lernkarten') + ' · üben';
  $('titel').textContent = meta.titel || 'Lernkarten';
  $('start-info').textContent = mz(karten.length, 'Karte', 'Karten') + '.';
  Object.entries(MODI).forEach(([id, m]) => {
    const b = el('button', 'modus');
    b.type = 'button';
    b.dataset.id = id;
    b.append(el('b', null, m.name), el('small', null, m.info));
    b.addEventListener('click', () => { modus = id; zeichneModi(); });
    $('modi').appendChild(b);
  });
  zeichneModi();
  $('los-btn').addEventListener('click', () => beginne(karten));
}
function zeichneModi() { $('modi').querySelectorAll('.modus').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === modus)); }
function melde(text) { $('meldung').firstElementChild.textContent = text; }

function beginne(liste) {
  folge = mischen(liste);
  pos = 0; richtig = 0; falsch = [];
  $('start').hidden = true;
  $('spiel').hidden = false;
  zeigeFrage();
}

function zeigeFrage() {
  const box = $('spiel');
  box.innerHTML = '';
  beantwortet = false;
  if (pos >= folge.length) return zeigeEnde();
  const [kNr, karte] = folge[pos];
  const fort = el('div', 'fortschritt');
  const fi = el('i');
  fi.style.width = Math.round(pos / folge.length * 100) + '%';
  fort.appendChild(fi);
  const fk = el('div', 'frage-karte');
  fk.append(el('div', 'nr', 'Karte ' + (pos + 1) + ' von ' + folge.length));
  if (karte.b) fk.append(bildElement(duellId, karte.b, 'karten-bild'));
  fk.append(el('div', 'text', karte.f));
  box.append(fort, fk);
  const lieferung = ok => { beantwortet = true; if (ok) richtig++; else falsch.push([kNr, karte]); };
  const weiter = () => {
    const b = el('button', 'btn voll', pos + 1 < folge.length ? 'Weiter' : 'Zum Ergebnis');
    b.type = 'button';
    b.addEventListener('click', () => { pos++; zeigeFrage(); });
    box.appendChild(b);
    b.focus();
  };
  const urteil = (ok, text) => box.appendChild(el('div', 'urteil' + (ok ? ' ok' : ''), text));
  const loesung = () => { const lo = el('div', 'loesung'); lo.append(el('div', 'kicker', 'Richtige Antwort'), el('b', null, loesungAnzeige(karte.a))); box.appendChild(lo); };

  const opt = modus === 'wahl' ? ziehOptionen(karten, kNr, 4, fuellen) : [];
  const art = modus === 'wahl' && opt.length < 2 ? 'eingabe' : modus;   // ohne Falschantworten: freie Eingabe
  if (art === 'wahl') {
    const op = el('div', 'optionen');
    box.appendChild(op);
    opt.forEach((o, i) => {
      const b = el('button', 'option');
      b.type = 'button';
      b.append(el('b', null, OPTIONSBUCHSTABEN[i] || i + 1), optionText(new Map(karten), o));
      b.addEventListener('click', () => {
        if (beantwortet) return;
        const ok = o === kNr;
        lieferung(ok);
        op.querySelectorAll('.option').forEach((x, j) => { x.disabled = true; x.classList.add(opt[j] === kNr ? 'richtig' : 'falsch'); if (j === i) x.classList.add('gewaehlt'); });
        urteil(ok, ok ? 'Richtig' : 'Leider nicht richtig');
        weiter();
      });
      op.appendChild(b);
    });
  } else if (art === 'eingabe') {
    const f = el('form', 'eingabe-zeile');
    const inp = el('input');
    inp.type = 'text'; inp.maxLength = MAX_ANTWORT; inp.placeholder = 'Deine Antwort'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Deine Antwort');
    inp.setAttribute('autocapitalize', 'off');
    const b = el('button', 'btn voll', 'Prüfen');
    b.type = 'submit';
    f.append(inp, b);
    f.addEventListener('submit', e => {
      e.preventDefault();
      if (beantwortet || !bereinigeText(inp.value)) return;
      const ok = antwortRichtig(inp.value, karte.a);
      lieferung(ok);
      inp.disabled = b.disabled = true;
      urteil(ok, ok ? 'Richtig' : 'Leider nicht richtig');
      if (!ok) loesung();
      weiter();
    });
    box.appendChild(f);
    inp.focus();
  } else {
    const z = el('button', 'btn voll', 'Antwort zeigen');
    z.type = 'button';
    z.addEventListener('click', () => {
      z.remove();
      loesung();
      const s = el('div', 'selbst');
      const ja = el('button', 'btn voll', 'Gewusst');
      const nein = el('button', 'btn', 'Nicht gewusst');
      ja.type = nein.type = 'button';
      const wahl = ok => { lieferung(ok); s.remove(); weiter(); };
      ja.addEventListener('click', () => wahl(true));
      nein.addEventListener('click', () => wahl(false));
      s.append(ja, nein);
      box.appendChild(s);
    });
    box.appendChild(z);
    z.focus();
  }
}

function zeigeEnde() {
  const box = $('spiel');
  box.innerHTML = '';
  box.append(el('div', 'kicker', 'Geschafft'), el('div', 'gross-zahl', richtig + ' / ' + folge.length),
    el('p', 'hinweis', falsch.length ? mz(falsch.length, 'Karte', 'Karten') + ' falsch beantwortet. Übe sie gleich noch einmal.' : 'Alle Karten richtig beantwortet.'));
  if (falsch.length) {
    const l = el('div', 'nochmal');
    falsch.forEach(([, c]) => { const z = el('div', 'z'); z.append(el('b', null, c.f), el('span', null, loesungAnzeige(c.a))); l.appendChild(z); });
    box.appendChild(l);
  }
  const z = el('div', 'zeile');
  if (falsch.length) { const b = el('button', 'btn voll', 'Nur die schwierigen üben'); b.type = 'button'; b.addEventListener('click', () => beginne(falsch.slice())); z.appendChild(b); }
  const alle = el('button', 'btn', 'Alle noch einmal'); alle.type = 'button'; alle.addEventListener('click', () => beginne(karten));
  const andere = el('button', 'btn', 'Andere Antwortart'); andere.type = 'button'; andere.addEventListener('click', () => { $('spiel').hidden = true; $('start').hidden = false; });
  z.append(alle, andere);
  box.appendChild(z);
}
