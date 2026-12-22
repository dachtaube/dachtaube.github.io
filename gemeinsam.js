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
