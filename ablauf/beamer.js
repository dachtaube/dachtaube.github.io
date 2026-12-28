/* Ablauf auf dem Beamer: folgt der Leitung, ohne eigene Schalter */
'use strict';
const $ = id => document.getElementById(id);
const raumId = new URLSearchParams(location.search).get('r') || '';
const mitLink = () => new URL('mit.html?r=' + raumId, location.href).href;
let daten = null;

function melde(text) { $('meldung').hidden = false; $('meldung').textContent = text; }

function starte() {
  if (!RAUM_ID.test(raumId)) return melde('Dieser Link ist unvollständig.');
  raumVerbinde(raumId, { beiAenderung: baum => { daten = baum; zeichne(); } });
}

function zeichne() {
  const meta = daten.meta;
  if (!meta) return melde('Diesen Ablauf gibt es nicht (mehr).');
  $('meldung').hidden = true;
  const schritte = schrittListe(daten), n = schritte.length, s = schritte[meta.pos];
  const laeuft = !!s && !meta.pause;
  const qr = meta.qr !== false;
  document.title = meta.name + ' · Ablauf';

  /* Farben zuerst: die Beitritts-Bühne übernimmt sie */
  document.body.style.setProperty('--grund', laeuft ? ARTEN[s.typ].farbe : '#26282b');
  document.body.style.color = laeuft && ARTEN[s.typ].schrift ? ARTEN[s.typ].schrift : '';
  document.body.classList.toggle('ruht', !laeuft);
  const auftrag = laeuft && s.typ === 'auftrag', pause = auftrag && s.art === 'pause';
  document.body.classList.toggle('auftrag', auftrag);

  /* Nichts läuft: grosser Beitritt */
  const da = Object.keys(daten.da || {}).length;
  const titel = meta.pause && s ? 'Pause' : meta.pos >= n ? 'Danke!' : meta.name;
  beitrittsBuehne(!laeuft && qr && meta.pos < n, { titel: titel + (da ? ' · ' + da + ' dabei' : ''), link: mitLink(), code: meta.code, beschreibung: 'zum Ablauf' });

  const f = $('fortschritt');
  f.hidden = !laeuft;
  f.replaceChildren(...schritte.map((_, i) => Object.assign(document.createElement('i'), { className: i <= meta.pos ? 'an' : '' })),
    Object.assign(document.createElement('span'), { textContent: laeuft ? (meta.pos + 1) + ' / ' + n + ' · ' + schrittName(s) : '' }));
  zeichneUhr();

  const frage = $('frage');
  frage.hidden = !((laeuft && (s.typ === 'checkin' || auftrag)) || (!laeuft && (!qr || meta.pos >= n)));
  frage.textContent = !laeuft ? titel : pause ? 'Pause' : s.frage;
  frage.classList.toggle('lang', auftrag && !pause && s.frage.length > 90);
  if (pause) {   // Uhrzeit, damit man auch draussen weiss, wann es weitergeht
    const um = meta.uhr > 0 ? 'Weiter um ' + new Date(meta.uhr).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '';
    const zusatz = [um, s.frage].filter(Boolean).join('\n');
    if (zusatz) frage.append(Object.assign(document.createElement('small'), { textContent: zusatz }));
  }

  /* Was nebenbei läuft, kann anstelle der Aktivität gezeigt werden */
  const extra = NEBEN.find(x => meta[x.id] && meta[x.zeigen]);
  if (extra) { frage.hidden = true; beitrittsBuehne(false, {}); f.hidden = true; }
  const rahmen = $('aktivitaet');
  const seite = !!extra || (laeuft && !!s.id);
  rahmen.hidden = !seite;
  if (seite) {
    const art = ARTEN[extra ? extra.typ : s.typ];
    const ziel = art.seite + art.teil + (extra ? meta[extra.id] : s.id) + '&beamer=1&raum=' + raumId + '&rc=' + (meta.code || '') + '&qr=' + (qr ? 1 : 0);
    if (rahmen.dataset.ziel !== ziel) { rahmen.dataset.ziel = ziel; rahmen.src = ziel; }
  } else if (rahmen.dataset.ziel) { rahmen.dataset.ziel = ''; rahmen.src = 'about:blank'; }

  /* Die Tools zeigen ihren QR-Code selbst; beim Check-in zeigt ihn diese Seite */
  const ecke = $('qr-ecke');
  ecke.hidden = !(laeuft && !s.id && qr && !extra);
  if (!ecke.hidden && ecke.dataset.code !== (meta.code || '-')) {
    ecke.dataset.code = meta.code || '-';
    const bild = qrBildFuer(mitLink(), 'zum Ablauf');
    ecke.replaceChildren(bild);
    if (meta.code) { const c = document.createElement('div'); c.append(kurzcodeAdresse(), codeFett(meta.code)); ecke.appendChild(c); }
  }
}

function zeichneUhr() {
  const meta = daten && daten.meta, u = $('uhr');
  const an = !!meta && !!meta.uhr && !meta.pause && meta.pos >= 0 && meta.pos < schrittListe(daten).length;
  u.hidden = !an;
  if (!an) return;
  u.textContent = uhrText(meta.uhr);
  u.classList.toggle('um', meta.uhr <= Date.now());
}
setInterval(zeichneUhr, 250);

starte();
