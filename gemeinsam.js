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
