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

/* Kontrollseite: Schalter «QR-Code auf Beamer» (Stand in meta.qr) */
function zeichneQrSchalter(an) {
  const k = document.getElementById('qr-beamer-btn');
  k.setAttribute('aria-pressed', an);
  document.getElementById('qr-beamer-text').textContent = an ? 'QR-Code auf Beamer ausblenden' : 'QR-Code auf Beamer einblenden';
  k.querySelector('.ic').className = 'ic ' + (an ? 'ic-auge-zu' : 'ic-auge');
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

/* ── Beamer: Frage auf einer Zeile ────────────────────────
   Verkleinert die Schrift, bis der Titel auf eine Zeile passt. Erst wenn sie
   dafür unter den Anteil «min» fallen müsste, wird umgebrochen. */
function einzeilig(h, min = .55) {
  Object.assign(h.style, { whiteSpace: 'nowrap', overflow: 'hidden', overflowWrap: 'normal', hyphens: 'manual', fontSize: '', lineHeight: '1.25', flex: 'none' });
  const basis = parseFloat(getComputedStyle(h).fontSize);
  const platz = h.clientWidth, breite = h.scrollWidth;
  if (breite <= platz) return;
  const anteil = platz / breite;
  h.style.fontSize = basis * Math.max(min, anteil * .98) + 'px';
  if (anteil * .98 < min) Object.assign(h.style, { whiteSpace: '', overflowWrap: 'break-word', textWrap: 'balance' });
}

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
    stil.textContent = '#buehne{position:fixed;inset:0;z-index:15;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6vh;padding:5vh 5vw;cursor:default}'
      + '#buehne .buehne-reihe{display:flex;align-items:center;justify-content:center;gap:5vw}'
      + '#buehne[hidden]{display:none}'
      + '#buehne .bild{flex:none;background:#fff;padding:2.2vh;border-radius:2.4vh;border:.6vh solid #1c1c1c;line-height:0}'
      + '#buehne .bild img{width:min(62vh,42vw);height:auto;aspect-ratio:1;image-rendering:pixelated}'
      + '#buehne .text{display:flex;flex-direction:column;gap:2.5vh;min-width:0;font-weight:800}'
      + '#buehne h2{align-self:stretch;text-align:center;font-weight:800;font-size:clamp(2rem,5vw,5.4rem)}'
      + '#buehne small{font-size:clamp(.9rem,1.6vw,1.7rem);text-transform:uppercase;letter-spacing:.16em;max-width:22em;line-height:1.4}'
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
  if (b.dataset.stand === stand) return einzeilig(b.querySelector('h2'), .4);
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
  k.textContent = code ? 'Mitmachen: QR-Code mit der Kamera scannen oder Code eingeben' : 'Mitmachen: QR-Code mit der Kamera scannen';
  text.append(k);
  if (code) {
    const c = document.createElement('strong');
    c.textContent = code;
    const a = document.createElement('span');
    a.textContent = 'auf ' + kurzcodeAdresse();
    text.append(c, a);
  }
  const reihe = document.createElement('div');
  reihe.className = 'buehne-reihe';
  reihe.append(bild, text);
  b.append(h, reihe);
  einzeilig(h, .4);
}

/* Sobald die Schrift geladen ist, Beamer-Ansichten neu einpassen (sie messen Textbreiten) */
if (document.fonts) document.fonts.addEventListener('loadingdone', () => dispatchEvent(new Event('resize')));
