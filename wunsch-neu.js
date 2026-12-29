/* Startseite: Hinweis auf neue Meldungen – nur im Browser, in dem die Wunschbox
   schon mit dem geheimen Link geöffnet wurde. Alle anderen laden hier nichts.
   «Neu» heisst: nach dem letzten Besuch der Wunschbox eingegangen. */
'use strict';
(function () {
  let schluessel, gesehen;
  try {
    schluessel = localStorage.getItem('wunschbox-schluessel');
    gesehen = +localStorage.getItem('wunschbox-gesehen') || 0;
  } catch (e) { return; }
  const kopf = document.querySelector('.kopf');
  if (!schluessel || !kopf) return;

  async function pruefe() {
    const t = await token();
    const anmelden = await fetch(wurzelUrl('wunsch-leiter/' + anmeldung.uid, t), { method: 'PUT', body: JSON.stringify(schluessel) });
    if (!anmelden.ok) return;
    const r = await fetch(wurzelUrl('wunschbox', t), { cache: 'no-store' });
    if (!r.ok) return;
    const n = Object.values(await r.json() || {}).filter(e => e.status === 'neu' && e.t > gesehen).length;
    if (!n) return;
    const a = document.createElement('a');
    a.className = 'wunsch-neu';
    a.href = 'wunschbox.html';
    a.textContent = n === 1 ? '1 neue Meldung' : n + ' neue Meldungen';
    /* Eigene Reihe mit den Spalten der Kacheln: rechtsbündig mit «Anleitung» und der letzten Kachel */
    const reihe = document.createElement('div');
    reihe.className = 'wunsch-reihe';
    reihe.appendChild(a);
    kopf.prepend(reihe);
  }

  const kern = document.createElement('script');
  kern.src = 'firebase-kern.js';
  kern.onload = () => pruefe().catch(() => {});   // ohne Netz bleibt die Seite, wie sie ist
  document.head.appendChild(kern);
})();
