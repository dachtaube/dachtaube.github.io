/* Offline für Toolbox, Check-in und Eile mit Weile: Mit Netz wird immer frisch
   geladen, die Kopie dient nur, wenn das Netz fehlt. Fremde Adressen
   (Datenbank) bleiben unberührt. */
'use strict';
const KOPIE = 'holodeck-1';
/* Schon beim ersten Besuch sichern, damit es danach ohne Netz läuft */
const DATEIEN = ['./', 'index.html', 'index.css', 'index.js', 'favicon.svg', 'gemeinsam.js', 'gemeinsam.css', 'statistik.js', 'wunsch.js', 'wach.js', 'offline.js',
  'beamer-vollbild.js', 'vorlage-teilen.js', 'firebase-kern.js', 'qr.js', 'kurzcode.js', 'ablauf/auswahl.js', 'wunsch-neu.js', 'schriften/schrift.css',
  'toolbox/', 'toolbox/index.css', 'toolbox/index.js', 'toolbox/paare.js', 'toolbox/zeit.css', 'toolbox/zeit.js', 'toolbox/zimmer.css', 'toolbox/zimmer.js', 'toolbox/gruppenplan.css', 'toolbox/gruppenplan.js',
  'drucken/', 'drucken/drucken.css', 'drucken/drucken.js',
  'checkin/', 'checkin/index.css', 'checkin/index.js', 'checkin/fragen.js',
  'eilemitweile/', 'eilemitweile/index.css', 'eilemitweile/index.js', 'eilemitweile/szenarien.js', 'eilemitweile/eigene.js',
  'eilemitweile/spielfeld.html', 'eilemitweile/spielfeld.css', 'eilemitweile/spielfeld.js'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(KOPIE).then(c => Promise.all(DATEIEN.map(d => c.add(d).catch(() => {})))
    /* Schriftdateien stehen in schrift.css */
    .then(() => c.match('schriften/schrift.css')).then(r => r && r.text())
    .then(css => Promise.all([...String(css).matchAll(/url\(['"]?([^'")]+)/g)].map(m => c.add('schriften/' + m[1]).catch(() => {}))))));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const anfrage = e.request;
  if (anfrage.method !== 'GET' || new URL(anfrage.url).origin !== location.origin) return;
  /* «no-cache»: beim Server nachfragen, sonst mischen sich nach einer Änderung alte und neue Dateien */
  e.respondWith(fetch(anfrage, { cache: 'no-cache' }).then(antwort => {
    if (antwort.status === 200) {
      const kopie = antwort.clone(), ziel = new URL(anfrage.url);
      ziel.search = '';
      e.waitUntil(caches.open(KOPIE).then(c => c.put(ziel.href, kopie)));
    }
    return antwort;
  }).catch(async fehler => {
    const treffer = await caches.match(anfrage, { ignoreSearch: true });
    if (treffer) return treffer;
    throw fehler;
  }));
});
