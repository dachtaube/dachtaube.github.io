/* Stand einer einzelnen Meldung: stand.html#<Kennung> (Link aus wunsch.js). */
'use strict';
(function () {
  const DB = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
  const STUFEN = ['neu', 'geplant', 'erledigt'];
  const $ = id => document.getElementById(id);

  async function lade() {
    const id = location.hash.slice(1);
    $('karte').hidden = true;
    $('meldung').textContent = 'Lade …';
    if (!/^[a-z0-9]{16}$/.test(id)) { $('meldung').textContent = 'Dieser Link ist unvollständig.'; return; }
    let e;
    try {
      const r = await fetch(DB + 'wunschbox/' + id + '.json');
      if (!r.ok) throw new Error(r.status);
      e = await r.json();
    } catch (fehler) { $('meldung').textContent = 'Keine Verbindung. Bitte neu laden.'; return; }
    if (!e) { $('meldung').textContent = 'Diese Meldung gibt es nicht mehr.'; return; }
    $('art').textContent = e.art === 'fehler' ? 'Fehler' : 'Idee';
    $('art').className = 'art ' + (e.art === 'fehler' ? 'fehler' : '');
    $('tool').textContent = e.tool;
    $('wann').textContent = new Date(e.t).toLocaleDateString('de-CH', { timeZone: 'Europe/Zurich', day: '2-digit', month: '2-digit', year: 'numeric' });
    $('text').textContent = e.text;
    /* «Nicht geplant» ersetzt die beiden letzten Schritte */
    const nein = e.status === 'abgelehnt';
    const ende = $('weg').children;
    ende[1].textContent = nein ? 'Nicht geplant' : 'Geplant';
    ende[2].hidden = nein;
    $('weg').style.gridTemplateColumns = 'repeat(' + (nein ? 2 : 3) + ',1fr)';
    const stufe = nein ? 1 : STUFEN.indexOf(e.status);
    [...$('weg').children].forEach((li, i) => {
      li.classList.toggle('an', i <= stufe);
      if (i === stufe) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('antwort').hidden = !e.antwort;
    $('antwort').querySelector('p').textContent = e.antwort || '';
    $('karte').hidden = false;
    $('meldung').textContent = '';
  }
  addEventListener('hashchange', lade);
  lade();
})();
