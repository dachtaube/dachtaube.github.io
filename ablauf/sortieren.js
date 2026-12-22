/* Reihenfolge durch Ziehen ändern (Maus, Stift, Finger) oder mit Alt + Pfeiltasten.
   Jedes Kind von «box» braucht data-nr; gezogen wird am Element «griff» darin
   (ohne «griff» am ganzen Kind). fertig(reihenfolge) erhält die alten Nummern neu geordnet. */
'use strict';
function sortierbar(box, { griff, fertig }) {
  let zug = null, geklickt = false;
  const kinder = () => [...box.children].filter(k => k.dataset.nr !== undefined);
  const melde = () => fertig(kinder().map(k => Number(k.dataset.nr)));
  box.addEventListener('pointerdown', e => {
    const kind = e.target.closest('[data-nr]');
    if (!kind || e.button > 0 || (griff && !e.target.closest(griff))) return;
    zug = { kind, x: e.clientX, y: e.clientY, aktiv: false, vorher: kinder() };
  });
  addEventListener('pointermove', e => {
    if (!zug) return;
    if (!zug.aktiv && Math.hypot(e.clientX - zug.x, e.clientY - zug.y) < 6) return;
    zug.aktiv = true;
    zug.kind.classList.add('zieht');
    e.preventDefault();
    const ziel = kinder().find(k => {
      if (k === zug.kind) return false;
      const r = k.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    if (!ziel) return;
    const liste = kinder();
    box.insertBefore(zug.kind, liste.indexOf(ziel) > liste.indexOf(zug.kind) ? ziel.nextSibling : ziel);
  }, { passive: false });
  const ende = () => {
    if (!zug) return;
    const { aktiv, kind, vorher } = zug;
    zug = null;
    if (!aktiv) return;
    kind.classList.remove('zieht');
    geklickt = true;
    setTimeout(() => { geklickt = false; });
    if (kinder().some((k, i) => k !== vorher[i])) melde();
  };
  addEventListener('pointerup', ende);
  addEventListener('pointercancel', ende);
  /* Nach dem Ziehen keinen Klick auslösen */
  box.addEventListener('click', e => { if (geklickt) { e.stopPropagation(); e.preventDefault(); } }, true);
  box.addEventListener('keydown', e => {
    const richtung = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    const kind = e.target.closest('[data-nr]');
    if (!e.altKey || !richtung || !kind) return;
    e.preventDefault();
    const liste = kinder(), ziel = liste[liste.indexOf(kind) + richtung];
    if (!ziel) return;
    box.insertBefore(kind, richtung > 0 ? ziel.nextSibling : ziel);
    melde();
    const neu = box.querySelector('[data-nr="' + (liste.indexOf(kind) + richtung) + '"]');
    if (neu) neu.focus();
  });
}
