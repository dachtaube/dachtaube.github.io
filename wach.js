'use strict';
/* Bildschirm wach halten: im Beamer-Fenster und solange in der Toolbox Timer
   oder Stoppuhr laufen. Kennt der Browser das nicht, passiert nichts. */
(() => {
  if (!('wakeLock' in navigator)) return;
  let sperre = null, laeuft = false;
  const noetig = () => !!document.body && (document.body.classList.contains('beamer')
    || /[?&](beamer=|b=1(&|$))/.test(location.search)
    || (typeof tTakt !== 'undefined' && !!tTakt)                  // Toolbox: Timer
    || (typeof zeit !== 'undefined' && !!(zeit.sw && zeit.sw.an)));  // Toolbox: Stoppuhr
  async function pruefe() {
    if (laeuft) return;
    laeuft = true;
    try {
      if (noetig() && document.visibilityState === 'visible') {
        if (!sperre || sperre.released) sperre = await navigator.wakeLock.request('screen');
      } else if (sperre) {
        const alt = sperre; sperre = null; await alt.release();
      }
    } catch (e) { /* z. B. Akkusparmodus: später erneut */ }
    laeuft = false;
  }
  setInterval(pruefe, 3000);
  document.addEventListener('visibilitychange', pruefe);
  document.addEventListener('click', () => setTimeout(pruefe, 0));
  addEventListener('load', pruefe);
})();
