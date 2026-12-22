/* Gemeinsame Hilfen der Oberflächen (Meldung, Code-Anzeige, QR-Bild)
   ─────────────────────────────────────────────────────────
   Wird vor dem Skript der Seite geladen: <script src="../gemeinsam.js"></script>
   Die Seite braucht dafür ein Element mit der Kennung «toast». */
'use strict';

/* Kurze Meldung unten am Bildschirm */
let toastTimer = null;
function toast(text, dauerMs = 2600) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), dauerMs);
}

/* Kurzcode fett, für die Anzeige neben dem QR-Code */
function codeFett(code) {
  const b = document.createElement('b');
  b.textContent = code;
  return b;
}

/* QR-Code als Bild; die Beschreibung nennt das Tool, z. B. «zum Bingo» */
function qrBildFuer(link, beschreibung) {
  const img = new Image();
  img.alt = 'QR-Code ' + beschreibung;
  img.src = qrDatenUrl(link);
  return img;
}

/* ── Beamer: ruhige Kopfleiste ────────────────────────────
   Auf dem Beamer blendet sich die Kopfleiste (.kopf) nach drei Sekunden ohne
   Maus oder Taste aus und kommt bei der nächsten Bewegung zurück. Bei
   unterbrochener Verbindung bleibt sie stehen. */
document.addEventListener('DOMContentLoaded', () => {
  if (!document.body.classList.contains('beamer') || !document.querySelector('.kopf')) return;
  const stil = document.createElement('style');
  stil.textContent = 'body.beamer .kopf{position:fixed;left:0;right:0;top:0;z-index:20;opacity:0;pointer-events:none;transition:opacity .4s}'
    + 'body.beamer.zeiger .kopf,body.beamer .kopf:has(.status.aus),body.beamer .kopf:focus-within{opacity:1;pointer-events:auto}'
    + 'body.beamer:not(.zeiger){cursor:none}';
  document.head.appendChild(stil);
  let ruhe = null;
  const wach = () => {
    document.body.classList.add('zeiger');
    clearTimeout(ruhe);
    ruhe = setTimeout(() => document.body.classList.remove('zeiger'), 3000);
  };
  ['mousemove', 'mousedown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, wach, { passive: true }));
});

/* ── Beamer: Beitritts-Bühne ──────────────────────────────
   Solange noch niemand mitgemacht hat, füllt der Beitritt die ganze Fläche:
   grosser QR-Code, grosser Code. Mit dem ersten Beitrag verschwindet die Bühne
   und das Tool zeigt wie gewohnt den QR-Code klein in der Ecke. */
function beitrittsBuehne(an, { titel, link, code, beschreibung }) {
  let b = document.getElementById('buehne');
  document.body.classList.toggle('buehne-an', an);
  if (!an) { if (b) b.hidden = true; return; }
  if (!b) {
    const stil = document.createElement('style');
    stil.textContent = '#buehne{position:fixed;inset:0;z-index:15;display:flex;align-items:center;justify-content:center;gap:5vw;padding:5vh 5vw;cursor:default}'
      + '#buehne[hidden]{display:none}'
      + '#buehne .bild{flex:none;background:#fff;padding:2.2vh;border-radius:2.4vh;border:.6vh solid #1c1c1c;line-height:0}'
      + '#buehne .bild img{width:min(68vh,42vw);height:auto;aspect-ratio:1;image-rendering:pixelated}'
      + '#buehne .text{display:flex;flex-direction:column;gap:2.5vh;min-width:0;font-weight:800}'
      + '#buehne h2{font-size:clamp(2rem,4.6vw,5rem);line-height:1.1;overflow-wrap:break-word;text-wrap:balance}'
      + '#buehne small{font-size:clamp(.9rem,1.6vw,1.7rem);text-transform:uppercase;letter-spacing:.16em;margin-top:3vh}'
      + '#buehne strong{font-size:clamp(3rem,9vw,10rem);line-height:1;letter-spacing:.12em;font-variant-numeric:tabular-nums}'
      + '#buehne span{font-size:clamp(1rem,2.2vw,2.3rem)}'
      + 'body.buehne-an #qr-ecke{display:none}';
    document.head.appendChild(stil);
    b = document.createElement('div');
    b.id = 'buehne';
    document.body.appendChild(b);
  }
  b.hidden = false;
  /* Grund und Schrift wie die Seite, auch nach einem Wechsel der Darstellung */
  const s = getComputedStyle(document.body);
  b.style.background = s.backgroundColor;
  b.style.color = s.color;
  const stand = [titel, link, code].join('|');
  if (b.dataset.stand === stand) return;
  b.dataset.stand = stand;
  b.innerHTML = '';
  const bild = document.createElement('div');
  bild.className = 'bild';
  bild.appendChild(qrBildFuer(link, beschreibung));
  const text = document.createElement('div');
  text.className = 'text';
  const h = document.createElement('h2');
  h.textContent = titel;
  const k = document.createElement('small');
  k.textContent = code ? 'Mitmachen: QR-Code scannen oder Code eingeben' : 'Mitmachen: QR-Code scannen';
  text.append(h, k);
  if (code) {
    const c = document.createElement('strong');
    c.textContent = code;
    const a = document.createElement('span');
    a.textContent = 'auf ' + kurzcodeAdresse();
    text.append(c, a);
  }
  b.append(bild, text);
}
