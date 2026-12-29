'use strict';
/* Rückblick beim Abholen: «Geschafft, teilweise, nicht», anonym gezählt */
const RUECK_AB = 3;   // Zahlen erst ab so vielen Antworten, damit niemand erkennbar ist
const RUECK = [['g', 'Ja', 'Geschafft'], ['t', 'Teilweise', 'Teilweise'], ['n', 'Nein', 'Nicht']];

function rueckblickZahlen(baum) {
  const werte = Object.values((baum && baum.rueckblick) || {});
  const z = RUECK.map(([k]) => werte.filter(w => w === k).length);
  return { z, n: z[0] + z[1] + z[2] };
}
const rueckblickTitel = n => 'Rückblick · ' + n + (n === 1 ? ' Antwort' : ' Antworten');

function rueckblickBalken({ z, n }) {
  const box = document.createElement('div');
  box.className = 'rueck';
  const el = (klasse, text) => Object.assign(document.createElement('div'), { className: klasse, textContent: text || '' });
  if (n < RUECK_AB) {
    box.append(el('rueck-leer', 'Zahlen ab ' + RUECK_AB + ' Antworten.'));
  } else {
    const max = Math.max(...z);
    RUECK.forEach(([, , name], i) => {
      const zeile = el('rueck-zeile'), kopf = el('rueck-kopf'), balken = el('rueck-balken');
      kopf.append(el('', name), el('', String(z[i])));
      balken.style.width = z[i] / max * 100 + '%';
      zeile.append(kopf, balken);
      box.append(zeile);
    });
  }
  return box;
}

/* Kennung eines Briefs im Rückblick: aus dem Ablageort abgeleitet, aber nicht zurückrechenbar */
async function rueckblickKennung(ablage) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rueckblick:' + ablage));
  return [...new Uint8Array(h)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
