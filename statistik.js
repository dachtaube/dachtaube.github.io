/* Anonyme Nutzungszähler
   ─────────────────────────────────────────────────────────
   Zählt, wie oft ein Tool geöffnet wird: pro Tool und Tag eine Zahl, mehr
   nicht. Keine Kennung, keine Anmeldung, keine Inhalte, keine Cookies. Gezählt
   wird einmal pro Browser-Tab (Merker im sessionStorage), nicht bei jedem
   Neuladen. Schlägt die Meldung fehl, passiert nichts: Das Tool läuft normal.
   Ein Browser lässt sich ausnehmen (Häkchen im Reiter «Nutzung», gemerkt im
   localStorage unter «statistik-nicht-zaehlen»).

   Einbinden (Tool-Name wie in den Datenbankregeln unter «statistik»):
   <script src="../statistik.js" data-tool="toolbox" defer></script>

   In der Datenbank: statistik/<tool>/<JJJJ-MM-TT> = Anzahl (Regeln:
   feedbackboard/database.rules.json; die Zahl lässt sich nur um 1 erhöhen).
   Anzeige: wunschbox.html, Reiter «Nutzung» */
(function () {
  'use strict';
  try {
    const skript = document.currentScript;
    const tool = skript && skript.dataset.tool;
    if (!tool || !/^[a-z]+$/.test(tool)) return;

    /* Gleiche Datenbank wie firebase-kern.js */
    const DB = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';

    /* Dieser Browser ist ausgenommen (eigene Besuche) */
    try {
      if (localStorage.getItem('statistik-nicht-zaehlen')) return;
    } catch (e) { /* localStorage gesperrt: normal zählen */ }

    const merker = 'statistik-' + tool;
    try {
      if (sessionStorage.getItem(merker)) return;
      sessionStorage.setItem(merker, '1');
    } catch (e) { /* sessionStorage gesperrt: lieber einmal zu viel zählen */ }

    /* Tag nach Schweizer Zeit, Format JJJJ-MM-TT */
    const tag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(new Date());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tag)) return;

    fetch(DB + 'statistik/' + tool + '/' + tag + '.json', {
      method: 'PUT',
      body: JSON.stringify({ '.sv': { increment: 1 } }),
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    }).catch(function () {});
  } catch (e) { /* nie stören */ }
})();
