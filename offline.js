'use strict';
/* Meldet sw.js an (liegt neben dieser Datei). */
if ('serviceWorker' in navigator) {
  const sw = new URL('sw.js', document.currentScript.src).href;
  addEventListener('load', () => navigator.serviceWorker.register(sw).catch(() => {}));
}
