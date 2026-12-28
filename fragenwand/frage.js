/* Fragenwand – eine Frage als Karte zeichnen (gemeinsam für alle Ansichten)
   karteFrage(fid, f, opt) liefert ein <li class="frage">.
   opt: ich (eigene Kennung), stimmen (bool: Pfeile zeigen), minus (bool: auch abwerten),
        beiStimme(fid, wert), gesperrt (bool), namen (bool: Namen zeigen),
        wartet (bool: noch nicht freigegeben), fokus (bool: gerade auf dem Beamer),
        knoepfe: [{text, ic, gedrueckt, voll, leise, titel, klick}], unten (Element),
        auch (bool: zusammengelegte Fragen nennen), trennen (fn),
        waehlen (fn: Karte zum Zusammenlegen antippen), gewaehlt (bool),
        thema (bool: Thema anzeigen) */
'use strict';

function ic(name) {
  const s = document.createElement('span');
  s.className = 'ic ic-' + name;
  s.setAttribute('aria-hidden', 'true');
  return s;
}

function karteFrage(fid, f, opt) {
  opt = opt || {};
  const li = document.createElement('li');
  li.className = 'frage';
  li.dataset.fid = fid;
  if (f.stern) li.classList.add('stern');
  if (f.beantwortet) li.classList.add('beantwortet');
  if (opt.fokus) li.classList.add('fokus');
  if (opt.wartet) li.classList.add('wartet');

  /* Wertung: Pfeile oder nur die Zahl */
  const p = punkte(f);
  const w = document.createElement('div');
  w.className = 'f-wertung';
  const zahl = document.createElement('span');
  zahl.className = 'f-punkte';
  zahl.textContent = p > 0 ? '+' + p : String(p);
  const meine = opt.ich && f.stimmen ? f.stimmen[opt.ich] : undefined;
  if (opt.stimmen && !opt.wartet) {
    const pfeil = (wert, name, text) => {
      const b = document.createElement('button');
      b.className = 'f-pfeil';
      b.title = text;
      b.setAttribute('aria-label', text);
      b.setAttribute('aria-pressed', meine === wert);
      b.disabled = !!opt.gesperrt || !opt.ich || f.von === opt.ich;
      if (f.von === opt.ich) b.title = 'Eigene Frage';
      b.appendChild(ic(name));
      b.addEventListener('click', () => opt.beiStimme && opt.beiStimme(fid, meine === wert ? null : wert));
      return b;
    };
    w.append(pfeil(1, 'hoch', 'Will ich auch wissen'), zahl);
    if (opt.minus) w.append(pfeil(-1, 'runter', 'Abwerten'));
    zahl.setAttribute('aria-label', p + ' Punkte');
  } else {
    w.classList.add('nur-zahl');
    const k = document.createElement('small');
    k.textContent = Math.abs(p) === 1 ? 'Punkt' : 'Punkte';
    w.append(zahl, k);
  }

  const inhalt = document.createElement('div');
  inhalt.className = 'f-inhalt';
  const text = document.createElement(opt.waehlen ? 'button' : 'div');
  text.className = 'f-text';
  text.textContent = f.text;
  inhalt.appendChild(text);
  if (opt.waehlen) {
    text.type = 'button';
    text.setAttribute('aria-pressed', !!opt.gewaehlt);
    li.classList.add('waehlbar');
    li.classList.toggle('gewaehlt', !!opt.gewaehlt);
    li.addEventListener('click', e => { if (e.target.closest('.f-text') || !e.target.closest('button,input,textarea,.f-antwort-form,.f-themen')) opt.waehlen(fid); });
  }
  if (opt.auch && f.auch) {
    const a = document.createElement('div');
    a.className = 'f-auch';
    a.append('Auch gefragt: ' + f.auch.map(t => '«' + t.replace(/\n+/g, ' ') + '»').join(', '));
    if (opt.trennen) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'f-trennen';
      b.textContent = 'Trennen';
      b.addEventListener('click', () => opt.trennen(fid));
      a.append(' · ', b);
    }
    inhalt.appendChild(a);
  }

  const info = document.createElement('div');
  info.className = 'f-info';
  if (opt.wartet) {
    const m = document.createElement('span');
    m.className = 'f-marke';
    m.append(ic('uhr'), 'Wartet auf Freigabe');
    info.appendChild(m);
  }
  if (f.beantwortet) {
    const m = document.createElement('span');
    m.className = 'f-marke gruen';
    m.append(ic('haken'), 'Beantwortet');
    info.appendChild(m);
  }
  if (f.stern) {
    const m = document.createElement('span');
    m.className = 'f-marke';
    m.append(ic('stern'), 'Wichtig');
    info.appendChild(m);
  }
  if (opt.ich && f.von === opt.ich) {
    const m = document.createElement('b');
    m.textContent = 'Deine Frage';
    info.appendChild(m);
  } else if (opt.namen !== false && f.name) {
    const m = document.createElement('b');
    m.textContent = f.name;
    info.appendChild(m);
  }
  if (opt.thema && f.thema) {
    const m = document.createElement('span');
    m.className = 'f-thema';
    m.textContent = f.thema;
    info.prepend(m);
  }
  const zeit = document.createElement('span');
  zeit.textContent = vorZeit(f.t);
  info.appendChild(zeit);
  inhalt.appendChild(info);

  if (f.antwort) {
    const a = document.createElement('div');
    a.className = 'f-antwort';
    const k = document.createElement('span');
    k.textContent = 'Antwort';
    a.append(k, f.antwort);
    inhalt.appendChild(a);
  }

  if (opt.knoepfe && opt.knoepfe.length) {
    const reihe = document.createElement('div');
    reihe.className = 'f-aktionen';
    opt.knoepfe.forEach(k => {
      const b = document.createElement('button');
      b.className = 'f-knopf' + (k.voll ? ' voll' : '') + (k.leise ? ' leise' : '');
      if (k.gedrueckt !== undefined) b.setAttribute('aria-pressed', !!k.gedrueckt);
      if (k.titel) b.title = k.titel;
      if (k.ic) b.appendChild(ic(k.ic));
      b.append(k.text);
      b.addEventListener('click', k.klick);
      reihe.appendChild(b);
    });
    inhalt.appendChild(reihe);
  }
  if (opt.unten) inhalt.appendChild(opt.unten);

  li.append(w, inhalt);
  return li;
}

/* Alle Fragen mit Punkten und Antworten als Textdatei sichern (Kontrollzentrum und Handy) */
function sichereFragen(meta, fragen, nurAntworten) {
  const m = meta || {};
  const l = fragenListe(fragen, 'beliebt').filter(([, f]) => !nurAntworten || f.antwort);
  const zeilen = [(m.titel || 'Fragenwand') + (nurAntworten ? ' – Antworten vom ' : ' – Fragen vom ') + new Date().toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }), ''];
  l.forEach(([, f], i) => {
    const p = punkte(f);
    zeilen.push((i + 1) + '. ' + f.text.replace(/\n+/g, ' '));
    zeilen.push('   ' + (p > 0 ? '+' + p : p) + (Math.abs(p) === 1 ? ' Punkt' : ' Punkte') + (f.beantwortet ? ' · beantwortet' : '') + (f.stern ? ' · wichtig' : '') + (f.name ? ' · ' + f.name : '') + (f.thema ? ' · Thema: ' + f.thema : ''));
    if (f.antwort) zeilen.push('   Antwort: ' + f.antwort.replace(/\n+/g, ' '));
    zeilen.push('');
  });
  const blob = new Blob([zeilen.join('\r\n')], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (nurAntworten ? 'antworten-' : 'fragen-') + (String(m.titel || 'fragenwand').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fragenwand') + '.txt';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
