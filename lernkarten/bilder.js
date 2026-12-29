/* Bilder zu den Fragen: verkleinern, zuordnen, laden.
   Ein Duell hat höchstens 20 Bilder unter «duell-bilder/<id>/<Platz 0–19>», die Karte merkt sich
   «b: <Platz>.<Version>». So lädt jedes Gerät nur die Bilder, die es zeigt. */
'use strict';

const MAX_BILDER = 20, MAX_BILD_LAENGE = 82000;   // rund 60 KB
const BILD_ID = /^(1?[0-9])\.[a-z0-9]{6}$/;
const BILD_TYPEN = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif';
const gueltigesBild = d => typeof d === 'string' && d.length <= MAX_BILD_LAENGE && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(d);
const bildPlatz = b => b.split('.')[0];
const bildPfad = (duell, b) => 'duell-bilder/' + duell + '/' + bildPlatz(b);

const bildSpeicher = new Map();
function ladeBild(duell, b) {
  const k = duell + '/' + b;
  if (!bildSpeicher.has(k)) {
    const laden = (async () => {
      let d = null;
      if (!DB_URL) d = ((JSON.parse(localStorage.getItem('duell-test-duell-bilder')) || {})[duell] || {})[bildPlatz(b)];
      else {
        const r = await fetch(wurzelUrl(bildPfad(duell, b)));
        if (!r.ok) throw new Error(r.status);
        d = await r.json();
      }
      return gueltigesBild(d) ? d : null;
    })().catch(() => { bildSpeicher.delete(k); return null; });
    bildSpeicher.set(k, laden);
  }
  return bildSpeicher.get(k);
}
function bildElement(duell, b, klasse) {
  const img = document.createElement('img');
  img.className = klasse;
  img.alt = 'Bild zur Frage';
  ladeBild(duell, b).then(d => { if (d) img.src = d; });
  return img;
}

/* Datei im Browser auf höchstens 800 Pixel und 60 KB verkleinern (JPEG, weisser Grund) */
async function verkleinereBild(datei) {
  const bild = await createImageBitmap(datei);
  const c = document.createElement('canvas'), x = c.getContext('2d');
  for (let kante = 800; kante >= 200; kante = Math.round(kante * .8)) {
    const f = Math.min(1, kante / Math.max(bild.width, bild.height));
    c.width = Math.max(1, Math.round(bild.width * f));
    c.height = Math.max(1, Math.round(bild.height * f));
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bild, 0, 0, c.width, c.height);
    for (const q of [.82, .7, .58, .46]) {
      const d = c.toDataURL('image/jpeg', q);
      if (d.length <= MAX_BILD_LAENGE) return d;
    }
  }
  throw new Error('zu gross');
}

/* Bilder den Kartenzeilen zuordnen. bekannt = {n, liste: [{f, i, b, aktiv}]}.
   Zuerst zählt der Fragetext; wurde nur der Text geändert, bleibt das Bild bei der Zeile. */
function ordneBilder(karten, bekannt) {
  const alt = (bekannt && bekannt.liste) || [];
  const benutzt = new Set(), werte = karten.map(() => undefined);
  karten.forEach((c, i) => {
    const e = alt.find(x => !benutzt.has(x) && x.f === c.f && x.i === i) || alt.find(x => !benutzt.has(x) && x.f === c.f);
    if (e) { benutzt.add(e); werte[i] = e.b; }
  });
  if (bekannt && karten.length === bekannt.n) karten.forEach((c, i) => {
    if (werte[i]) return;
    const e = alt.find(x => !benutzt.has(x) && x.aktiv && x.i === i && !karten.some(k => k.f === x.f));
    if (e) { benutzt.add(e); werte[i] = e.b; }
  });
  const liste = karten.map((c, i) => werte[i] ? { f: c.f, i, b: werte[i], aktiv: true } : null).filter(Boolean)
    .concat(alt.filter(x => !benutzt.has(x) && !werte.includes(x.b)).map(x => ({ f: x.f, i: x.i, b: x.b, aktiv: false })));
  return { werte, bekannt: { n: karten.length, liste: liste.slice(0, 40) } };
}
