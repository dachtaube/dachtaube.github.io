'use strict';
/* Anordnung und Farben der Wolke: für Beamer/Teilnahme (wolke.js) und den Bild-Export (index.js). */
const FARBEN_WEISS = ['#b3205f', '#8c1f6e', '#6a2a8f', '#a31d63', '#5b2a86', '#c2185b'];
const FARBEN_ROSA = ['#1c1c1c', '#ffffff', '#4a0f35', '#fff0f6'];
const FARBEN_DUNKEL = ['#ff9ec7', '#f06fae', '#c995f0', '#ffffff', '#ffc2dc'];

/* Wolke: Schriftgrösse nach Häufigkeit, Platzierung auf einer Spirale ohne Überlappung */
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const canvas = document.createElement('canvas').getContext('2d');
const MAX_WOERTER = 60;   // mehr Wörter lassen sich nicht lesbar zeigen; es erscheinen die häufigsten
function berechneWolke(ws, B, H) {
  const familie = getComputedStyle(document.body).fontFamily;
  const nmax = ws[0].n, nmin = ws[ws.length - 1].n;
  for (let s = 1; s > .12; s -= .06) {
    const letzter = s - .06 <= .12;   // kleinste Stufe: Wörter, die nicht mehr passen, weglassen
    const maxFs = Math.max(14, Math.min(H * .24, B * .12) * s);
    const minFs = Math.max(16, maxFs * .3);
    const platziert = [];
    let ok = true;
    for (let i = 0; i < ws.length && (ok || letzter); i++) {
      const w = ws[i];
      const fs = nmax === nmin ? maxFs * .55 : minFs + (maxFs - minFs) * Math.sqrt((w.n - nmin) / (nmax - nmin));
      canvas.font = '700 ' + fs + 'px ' + familie;
      const tw = canvas.measureText(w.text).width, th = fs * 1.12;
      const dreh = i > 0 && hash(w.schluessel) % 3 === 0 && ws.length > 2;
      const bw = (dreh ? th : tw) + fs * .25, bh = (dreh ? tw : th) + fs * .12;
      let gefunden = false;
      const verh = B / H;
      for (let t = 0; t < 120; t += .08) {
        const r = 2.2 * t;
        const x = B / 2 + r * Math.cos(t) * verh, y = H / 2 + r * Math.sin(t);
        if (x - bw / 2 < 0 || x + bw / 2 > B || y - bh / 2 < 0 || y + bh / 2 > H) { if (r > B + H) break; continue; }
        if (platziert.every(p => Math.abs(x - p.x) * 2 >= bw + p.bw || Math.abs(y - p.y) * 2 >= bh + p.bh)) {
          platziert.push({ w, x, y, fs, dreh, bw, bh });
          gefunden = true;
          break;
        }
      }
      if (!gefunden) ok = false;
    }
    if (ok || (letzter && platziert.length)) return platziert;
  }
  return null;
}
