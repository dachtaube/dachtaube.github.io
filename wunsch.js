/* Wunschbox: Knopf «Idee oder Fehler?» im Seitenkopf der Vorbereitungsseiten,
   auf der Startseite die Kachel mit data-wunsch
   ─────────────────────────────────────────────────────────
   Einbinden nach statistik.js, der Tool-Name kommt aus dessen data-tool:
   <script src="../wunsch.js" defer></script>
   Gesendet wird ohne Anmeldung. Gelesen wird in wunschbox.html.
   Lädt bewusst kein firebase-kern.js, damit es zu jeder Seite passt. */
'use strict';
(function () {
  const DB = 'https://feedbackboard-c850f-default-rtdb.europe-west1.firebasedatabase.app/';
  const TOOLS = {
    toolbox: 'Toolbox', gespraechsrunden: 'Gesprächsrunden', feedbackboard: 'Feedbackboard', checkin: 'Check-in',
    umfrage: 'Umfrage', warteschlange: 'Warteschlange', eilemitweile: 'Eile mit Weile', fragenwand: 'Fragenwand',
    wortwolke: 'Wortwolke', exitticket: 'Exit-Ticket', bingo: 'Eisbrecher-Bingo', lernkarten: 'Lernkarten-Duell',
    standpunkt: 'Standpunkt-Linie', brief: 'Brief an mich',
    startseite: 'Startseite'
  };
  const zaehler = document.querySelector('script[data-tool]');
  const tool = TOOLS[zaehler && zaehler.dataset.tool];
  const kopf = document.querySelector('.kopf');
  const start = document.querySelector('.zur-start');
  const kachel = document.querySelector('[data-wunsch]');   // Startseite: eigene Kachel statt Knopf im Kopf
  if (!tool || !(kachel || (kopf && start))) return;
  const anker = kachel || start;

  const ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v3.5M12 13.5v.1"/></svg>';

  const stil = document.createElement('style');
  stil.textContent = `
.wunsch-zeile{display:flex;justify-content:flex-end;width:100%;height:0;position:relative;z-index:5}
.wunsch-zeile.eigen{height:auto}
.wunsch-knopf{position:relative;display:inline-flex;align-items:center;gap:7px;height:max-content;margin:3.5px;padding:2px 8px;border:0;border-radius:5px;
  font:700 .875rem/1 var(--sans);text-transform:uppercase;letter-spacing:.08em;white-space:nowrap;cursor:pointer;
  background:var(--wf);color:var(--wg);outline:1.5px solid var(--wf);outline-offset:2px}
.wunsch-knopf::after{content:"";position:absolute;inset:-10px -6px}
.wunsch-knopf:focus-visible{outline-width:3px;outline-offset:3px}
.wunsch-fenster{margin:auto;width:min(32rem,calc(100% - 2rem));max-height:calc(100% - 2rem);overflow:auto;padding:1.4rem;
  background:var(--wg);color:var(--wf);border:.18rem solid var(--wf);border-radius:.9rem;box-shadow:0 1rem 3rem rgba(0,0,0,.35);font-family:var(--sans)}
.wunsch-fenster::backdrop{background:rgba(0,0,0,.55)}
.wunsch-fenster h2{font-size:1.25rem;text-transform:uppercase;letter-spacing:.12em;margin:0 0 .3rem}
.wunsch-fenster p{margin:0;font-size:.9rem;line-height:1.4}
.wunsch-fenster button{font:700 .875rem var(--sans);min-height:2.7rem;padding:0 1.1em;cursor:pointer;background:transparent;color:var(--wf);border:.14em solid var(--wf)}
.wunsch-fenster button[aria-pressed=true],.wunsch-fenster .wunsch-senden{background:var(--wf);color:var(--wg)}
.wunsch-fenster button:disabled{opacity:.5;cursor:default}
.wunsch-fenster button:focus-visible,.wunsch-fenster textarea:focus,.wunsch-fenster input:focus{outline:.18rem solid var(--wf);outline-offset:.12rem}
.wunsch-art{display:flex;gap:.5rem;margin:1rem 0 .9rem}
.wunsch-art button{border-radius:99px}
.wunsch-fenster textarea,.wunsch-fenster input{display:block;width:100%;box-sizing:border-box;font:400 1rem var(--sans);color:var(--wf);
  background:color-mix(in srgb,var(--wf) 7%,transparent);border:.14em solid var(--wf);border-radius:.45em;padding:.65em .85em;margin:0 0 .7rem}
.wunsch-fenster textarea{min-height:7rem;resize:vertical}
.wunsch-fenster ::placeholder{color:var(--wf);opacity:.55}
.wunsch-meldung{min-height:1.3em;font-weight:700}
.wunsch-fuss{display:flex;justify-content:flex-end;gap:.6rem;margin-top:.6rem}
.wunsch-fuss button{border-radius:.45em;text-transform:uppercase;letter-spacing:.08em}
html.imraum .wunsch-fenster{display:none}
@media print{.wunsch-zeile,.wunsch-fenster{display:none}}`;
  document.head.appendChild(stil);

  /* Farben der Seite: Schrift wie der Holodeck-Link, Grund wie dahinter */
  function farben(el) {
    let k = anker, grund = 'rgba(0, 0, 0, 0)';
    while (k && (grund = getComputedStyle(k).backgroundColor) === 'rgba(0, 0, 0, 0)') k = k.parentElement;
    el.style.setProperty('--wf', getComputedStyle(anker).color);
    el.style.setProperty('--wg', k ? grund : '#fff');
  }

  if (!kachel) knopfImKopf();
  function knopfImKopf() {
    const zeile = document.createElement('div');
    zeile.className = 'wunsch-zeile';
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'wunsch-knopf';
    knopf.innerHTML = ICON + ' Idee oder Fehler?';
    zeile.appendChild(knopf);
    const titel = kopf.querySelector('h1');
    if (titel) titel.before(zeile); else kopf.appendChild(zeile);
    farben(zeile);

    /* Der Knopf liegt neben dem Titel. Wird es zu eng, bekommt er eine eigene Zeile. */
    function einpassen() {
      zeile.classList.remove('eigen');
      zeile.style.marginBottom = '-' + (parseFloat(getComputedStyle(kopf).rowGap) || 0) + 'px';
      if (!titel || !knopf.offsetWidth) return;
      const t = titel.getBoundingClientRect(), k = knopf.getBoundingClientRect();
      if (t.right + 12 > k.left && t.top < k.bottom + 6) {
        zeile.classList.add('eigen');
        zeile.style.marginBottom = '';
      }
    }
    einpassen();
    addEventListener('resize', einpassen);
    if (document.fonts) document.fonts.ready.then(einpassen);
    knopf.addEventListener('click', oeffne);
  }

  /* ── Meldefenster ─────────────────────────────────────── */
  const fenster = document.createElement('dialog');
  fenster.className = 'wunsch-fenster';
  fenster.setAttribute('aria-labelledby', 'wunsch-titel');
  fenster.innerHTML = `<form novalidate>
<h2 id="wunsch-titel">Idee oder Fehler?</h2><p></p>
<div class="wunsch-art"><button type="button" data-art="idee" aria-pressed="true">Idee</button><button type="button" data-art="fehler" aria-pressed="false">Fehler</button></div>
<textarea maxlength="1000" aria-label="Meldung"></textarea>
<input type="text" maxlength="60" placeholder="Name (freiwillig)" aria-label="Name (freiwillig)">
<p class="wunsch-meldung" aria-live="polite"></p>
<div class="wunsch-fuss"><button type="button" class="wunsch-zu">Abbrechen</button><button type="submit" class="wunsch-senden">Senden</button></div>
</form>`;
  document.body.appendChild(fenster);
  const form = fenster.querySelector('form');
  const text = fenster.querySelector('textarea');
  const name = fenster.querySelector('input');
  const meldung = fenster.querySelector('.wunsch-meldung');
  const senden = fenster.querySelector('.wunsch-senden');
  const arten = [...fenster.querySelectorAll('[data-art]')];
  fenster.querySelector('p').textContent = 'Tool: ' + tool;
  let art = 'idee', zuUhr = null;

  function waehle(neu) {
    art = neu;
    for (const b of arten) b.setAttribute('aria-pressed', String(b.dataset.art === art));
    text.placeholder = art === 'idee' ? 'Was wünschst du dir?' : 'Was ist passiert?';
  }
  waehle(art);
  for (const b of arten) b.addEventListener('click', () => waehle(b.dataset.art));
  if (kachel) kachel.addEventListener('click', e => { e.preventDefault(); oeffne(); });
  function oeffne() {
    clearTimeout(zuUhr);
    farben(fenster);
    meldung.textContent = '';
    senden.disabled = false;
    fenster.showModal();
    text.focus();
  }
  fenster.querySelector('.wunsch-zu').addEventListener('click', () => fenster.close());
  /* Tastenkürzel der Seite (z. B. Timer) sollen beim Schreiben nicht auslösen */
  fenster.addEventListener('keydown', e => e.stopPropagation());

  function zufall() {
    const z = 'abcdefghijkmnpqrstuvwxyz23456789';
    return [...crypto.getRandomValues(new Uint8Array(16))].map(b => z[b % z.length]).join('');
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!text.value.trim()) { meldung.textContent = 'Bitte Text eingeben.'; text.focus(); return; }
    const eintrag = { art, tool, text: text.value.trim(), t: { '.sv': 'timestamp' }, status: 'neu' };
    if (name.value.trim()) eintrag.name = name.value.trim();
    senden.disabled = true;
    meldung.textContent = 'Wird gesendet …';
    try {
      const r = await fetch(DB + 'wunschbox/' + zufall() + '.json', { method: 'PUT', body: JSON.stringify(eintrag) });
      if (!r.ok) throw new Error(r.status);
      text.value = '';
      meldung.textContent = 'Gesendet. Danke!';
      zuUhr = setTimeout(() => fenster.close(), 1400);
    } catch (fehler) {
      meldung.textContent = 'Nicht gesendet. Bitte nochmals versuchen.';
      senden.disabled = false;
    }
  });
})();
