/* Wunschbox: Knopf «Idee oder Fehler?» im Seitenkopf der Vorbereitungsseiten,
   auf der Startseite die Kachel mit data-wunsch
   ─────────────────────────────────────────────────────────
   Einbinden nach statistik.js, der Tool-Name kommt aus dessen data-tool:
   <script src="../wunsch.js" defer></script>
   Gesendet wird ohne Anmeldung. Gelesen wird in wunschbox.html.
   Lädt bewusst kein firebase-kern.js, damit es zu jeder Seite passt.

   Stand für Meldende: Die Kennungen der eigenen Meldungen bleiben im Browser
   (localStorage «wunsch-meine»). Wer die Kennung hat, darf genau diese Meldung
   lesen (stand.html#<Kennung>). Gibt es Neues, erscheint ein Punkt am Knopf. */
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
  const STAND_SEITE = new URL('stand.html', document.currentScript.src).href;
  const MEINE = 'wunsch-meine';
  const STATUS = { neu: 'Eingegangen', geplant: 'Geplant', erledigt: 'Erledigt', abgelehnt: 'Nicht geplant' };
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
.wunsch-fenster .wunsch-geraet{display:flex;align-items:center;gap:.55em;font-size:.9rem;margin:0 0 .5rem;cursor:pointer}
.wunsch-fenster .wunsch-geraet input{display:inline-block;width:1.1rem;height:1.1rem;flex:none;margin:0;padding:0;accent-color:var(--wf)}
.wunsch-meldung{min-height:1.3em;font-weight:700}
.wunsch-fuss{display:flex;justify-content:flex-end;gap:.6rem;margin-top:.6rem}
.wunsch-fuss button{border-radius:.45em;text-transform:uppercase;letter-spacing:.08em}
.wunsch-fenster [hidden]{display:none}
.wunsch-punkt{position:absolute;top:-9px;right:-9px;width:14px;height:14px;border-radius:99px;background:#ef6f53;box-shadow:0 0 0 2.5px var(--wg,#fff)}
[data-wunsch]{position:relative}
[data-wunsch] .wunsch-punkt{top:12px;right:12px}
.wunsch-nur-vorlesen{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.wunsch-reiter{display:flex;gap:.5rem;flex-wrap:wrap;margin:1rem 0 .2rem}
.wunsch-reiter button{border-radius:99px}
.wunsch-link{display:block;margin:.7rem 0;padding:.65em .85em;border:.14em solid var(--wf);border-radius:.45em;font-size:.85rem;overflow-wrap:anywhere;user-select:all;
  color:inherit;background:color-mix(in srgb,var(--wf) 7%,transparent)}
.wunsch-fenster .wunsch-zusatz{margin-top:.6rem}
.wunsch-eintrag{border:.14em solid color-mix(in srgb,var(--wf) 35%,transparent);border-radius:.6rem;padding:.7rem .85rem;margin:.7rem 0}
.wunsch-zeile1{display:flex;justify-content:space-between;gap:.6rem;font-size:.8rem;font-weight:700}
.wunsch-stand{text-transform:uppercase;letter-spacing:.08em;white-space:nowrap}
.wunsch-fenster .wunsch-eintrag p{margin:.35rem 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
.wunsch-fenster .wunsch-eintrag .wunsch-antwort{border-left:.22rem solid var(--wf);padding-left:.6rem;margin-top:.5rem}
.wunsch-mehr{display:flex;gap:1rem;margin-top:.5rem;font-size:.75rem}
.wunsch-mehr a{color:inherit}
.wunsch-fenster .wunsch-mehr button{min-height:0;padding:0;border:0;font:400 .75rem var(--sans);text-decoration:underline}
.wunsch-fuss{flex-wrap:wrap}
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

  let knopfEl = kachel;
  if (!kachel) knopfImKopf();
  function knopfImKopf() {
    const zeile = document.createElement('div');
    zeile.className = 'wunsch-zeile';
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'wunsch-knopf';
    knopf.innerHTML = ICON + ' Idee oder Fehler?';
    knopfEl = knopf;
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
  fenster.innerHTML = `<h2 id="wunsch-titel">Idee oder Fehler?</h2>
<div class="wunsch-reiter" hidden><button type="button" data-ansicht="neu">Neu melden</button><button type="button" data-ansicht="meine"></button></div>
<form novalidate>
<p></p>
<div class="wunsch-art"><button type="button" data-art="idee" aria-pressed="true">Idee</button><button type="button" data-art="fehler" aria-pressed="false">Fehler</button></div>
<textarea maxlength="1000" aria-label="Meldung"></textarea>
<input type="text" maxlength="60" placeholder="Name (freiwillig)" aria-label="Name (freiwillig)">
<label class="wunsch-geraet" hidden><input type="checkbox" checked> <span></span></label>
<p class="wunsch-meldung" aria-live="polite"></p>
<div class="wunsch-fuss"><button type="button" class="wunsch-zu">Abbrechen</button><button type="submit" class="wunsch-senden">Senden</button></div>
</form>
<div class="wunsch-gesendet" hidden>
<p>Mit diesem Link siehst du später, ob deine Meldung geplant oder erledigt ist und ob es eine Antwort gibt. Speichere oder kopiere ihn.</p>
<a class="wunsch-link" target="_blank" rel="noopener"></a>
<p class="wunsch-zusatz"></p>
<p class="wunsch-meldung" aria-live="polite"></p>
<div class="wunsch-fuss"><button type="button" class="wunsch-kopieren">Link kopieren</button><button type="button" class="wunsch-speichern">Als Datei speichern</button><button type="button" class="wunsch-zu wunsch-senden">Fertig</button></div>
</div>
<div class="wunsch-meine" hidden>
<div class="wunsch-liste" aria-live="polite"></div>
<div class="wunsch-fuss"><button type="button" class="wunsch-zu">Schliessen</button></div>
</div>`;
  document.body.appendChild(fenster);
  const form = fenster.querySelector('form');
  const text = fenster.querySelector('textarea');
  const name = fenster.querySelector('input[type=text]');
  /* Bei Fehlern: Gerät und Browser, grob und ohne Kennung, abwählbar */
  const geraetZeile = fenster.querySelector('.wunsch-geraet');
  const geraetHaken = geraetZeile.querySelector('input');
  const geraet = geraetName();
  geraetZeile.querySelector('span').textContent = 'Mein Gerät angeben: ' + geraet;
  const meldung = form.querySelector('.wunsch-meldung');
  const senden = form.querySelector('.wunsch-senden');
  const reiter = fenster.querySelector('.wunsch-reiter');
  const ansichten = [...reiter.querySelectorAll('[data-ansicht]')];
  const gesendet = fenster.querySelector('.wunsch-gesendet');
  const meine = fenster.querySelector('.wunsch-meine');
  const liste = fenster.querySelector('.wunsch-liste');
  const linkEl = fenster.querySelector('.wunsch-link');
  const linkMeldung = gesendet.querySelector('.wunsch-meldung');
  const arten = [...fenster.querySelectorAll('[data-art]')];
  fenster.querySelector('p').textContent = 'Tool: ' + tool;
  let art = 'idee', link = '';

  function geraetName() {
    const a = navigator.userAgent;
    const g = /iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) || (/Macintosh/.test(a) && navigator.maxTouchPoints > 1) ? 'iPad'
      : /Android/.test(a) ? 'Android' : /Windows/.test(a) ? 'Windows' : /Macintosh/.test(a) ? 'Mac' : /CrOS/.test(a) ? 'Chromebook' : /Linux/.test(a) ? 'Linux' : 'Unbekanntes Gerät';
    const b = /Edg(A|iOS)?\//.test(a) ? 'Edge' : /Firefox|FxiOS/.test(a) ? 'Firefox' : /SamsungBrowser/.test(a) ? 'Samsung Internet'
      : /Chrome|CriOS/.test(a) ? 'Chrome' : /Safari/.test(a) ? 'Safari' : 'anderer Browser';
    return g + ', ' + b;
  }
  function waehle(neu) {
    art = neu;
    for (const b of arten) b.setAttribute('aria-pressed', String(b.dataset.art === art));
    text.placeholder = art === 'idee' ? 'Was wünschst du dir?' : 'Was ist passiert?';
    geraetZeile.hidden = art !== 'fehler';
  }
  waehle(art);
  for (const b of arten) b.addEventListener('click', () => waehle(b.dataset.art));
  if (kachel) kachel.addEventListener('click', e => { e.preventDefault(); oeffne(); });
  function oeffne() {
    farben(fenster);
    meldung.textContent = '';
    senden.disabled = false;
    zeige(knopfEl.querySelector('.wunsch-punkt') ? 'meine' : 'neu');
    fenster.showModal();
    if (!form.hidden) text.focus();
  }
  for (const b of fenster.querySelectorAll('.wunsch-zu')) b.addEventListener('click', () => fenster.close());
  for (const b of ansichten) b.addEventListener('click', () => zeige(b.dataset.ansicht));

  /* 'neu' (Formular), 'gesendet' (Link) oder 'meine' (eigene Meldungen) */
  function zeige(ansicht) {
    const anzahl = gemerkt().length;
    form.hidden = ansicht !== 'neu';
    gesendet.hidden = ansicht !== 'gesendet';
    meine.hidden = ansicht !== 'meine';
    fenster.querySelector('h2').textContent = ansicht === 'gesendet' ? 'Gesendet. Danke!' : 'Idee oder Fehler?';
    reiter.hidden = ansicht === 'gesendet' || !anzahl;
    ansichten[1].textContent = 'Meine Meldungen · ' + anzahl;
    for (const b of ansichten) b.setAttribute('aria-pressed', String(b.dataset.ansicht === ansicht));
    if (ansicht === 'meine') zeigeMeine();
  }

  /* ── Eigene Meldungen ─────────────────────────────────── */
  function gemerkt() {
    try { const l = JSON.parse(localStorage.getItem(MEINE)); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  }
  function merke(l) {
    try { localStorage.setItem(MEINE, JSON.stringify(l)); return true; } catch (e) { return false; }
  }
  const standVon = e => e.status + '|' + (e.antwort || '');

  /* Gelöschte Meldungen fallen weg; bei Netzfehlern bleibt der Eintrag ohne Inhalt */
  async function holeMeine() {
    const geholt = await Promise.all(gemerkt().map(async m => {
      try {
        const r = await fetch(DB + 'wunschbox/' + m.id + '.json');
        if (!r.ok) return { id: m.id, gesehen: m.gesehen };
        const e = await r.json();
        return e ? { id: m.id, gesehen: m.gesehen, e } : { id: m.id, weg: true };
      } catch (fehler) { return { id: m.id, gesehen: m.gesehen }; }
    }));
    const weg = geholt.filter(m => m.weg).map(m => m.id);
    if (weg.length) merke(gemerkt().filter(m => !weg.includes(m.id)));
    return geholt.filter(m => !m.weg);
  }

  function punkt(an) {
    const da = knopfEl.querySelector('.wunsch-punkt');
    if (!an) { if (da) da.remove(); return; }
    if (da) return;
    const p = document.createElement('span');
    p.className = 'wunsch-punkt';
    p.innerHTML = '<span class="wunsch-nur-vorlesen">Neues zu deiner Meldung</span>';
    if (!kachel) p.style.setProperty('--wg', knopfEl.parentElement.style.getPropertyValue('--wg'));
    knopfEl.appendChild(p);
  }
  const istNeu = m => Boolean(m.e) && standVon(m.e) !== m.gesehen;
  if (gemerkt().length) holeMeine().then(l => punkt(l.some(istNeu)));

  function el(name, klasse, inhalt) {
    const e = document.createElement(name);
    if (klasse) e.className = klasse;
    if (inhalt !== undefined) e.textContent = inhalt;
    return e;
  }

  async function zeigeMeine() {
    liste.replaceChildren(el('p', '', 'Lade …'));
    const geholt = await holeMeine();
    liste.replaceChildren(...geholt.slice().reverse().map(m => {
      const karte = el('div', 'wunsch-eintrag');
      if (m.e) {
        const kopfzeile = el('div', 'wunsch-zeile1');
        kopfzeile.append(el('span', '', (m.e.art === 'fehler' ? 'Fehler' : 'Idee') + ' · ' + m.e.tool),
          el('span', 'wunsch-stand', (istNeu(m) ? '● ' : '') + (STATUS[m.e.status] || m.e.status)));
        karte.append(kopfzeile, el('p', '', m.e.text));
        if (m.e.antwort) karte.append(el('p', 'wunsch-antwort', m.e.antwort));
      } else karte.append(el('p', '', 'Gerade nicht abrufbar.'));
      const mehr = el('div', 'wunsch-mehr');
      const zum = el('a', '', 'Link öffnen');
      zum.href = STAND_SEITE + '#' + m.id;
      zum.target = '_blank';
      zum.rel = 'noopener';
      const weg = el('button', '', 'Aus diesem Browser entfernen');
      weg.type = 'button';
      weg.addEventListener('click', () => {
        if (!confirm('Aus diesem Browser entfernen? Ohne gespeicherten Link findest du die Meldung nicht wieder.')) return;
        merke(gemerkt().filter(x => x.id !== m.id));
        zeige(gemerkt().length ? 'meine' : 'neu');
      });
      mehr.append(zum, weg);
      karte.append(mehr);
      return karte;
    }));
    if (!geholt.length) { zeige('neu'); return; }
    merke(gemerkt().map(m => {
      const g = geholt.find(x => x.id === m.id);
      return g && g.e ? { id: m.id, gesehen: standVon(g.e) } : m;
    }));
    punkt(false);
  }

  /* ── Link zur Meldung ─────────────────────────────────── */
  fenster.querySelector('.wunsch-kopieren').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link);
      linkMeldung.textContent = 'Kopiert.';
    } catch (e) {
      getSelection().selectAllChildren(linkEl);
      linkMeldung.textContent = 'Bitte den markierten Link von Hand kopieren.';
    }
  });
  /* Als kleine HTML-Datei: öffnet sich auf jedem Gerät im Browser und leitet weiter */
  fenster.querySelector('.wunsch-speichern').addEventListener('click', () => {
    const datei = '<!DOCTYPE html>\n<meta charset="utf-8">\n<meta http-equiv="refresh" content="0; url=' + link + '">\n' +
      '<title>Meine Meldung · Holodeck</title>\n<p><a href="' + link + '">Meine Meldung öffnen</a></p>\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([datei], { type: 'text/html;charset=utf-8' }));
    a.download = 'meine-meldung-holodeck.html';
    fenster.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    linkMeldung.textContent = 'Datei gespeichert.';
  });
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
    const mitGeraet = art === 'fehler' && geraetHaken.checked;
    if (mitGeraet) eintrag.geraet = geraet;
    senden.disabled = true;
    meldung.textContent = 'Wird gesendet …';
    try {
      const id = zufall();
      const sende = () => fetch(DB + 'wunschbox/' + id + '.json', { method: 'PUT', body: JSON.stringify(eintrag) });
      let r = await sende();
      /* Solange die neuen Datenbankregeln fehlen, wird «geraet» abgelehnt: dann ohne */
      if (!r.ok && mitGeraet) { delete eintrag.geraet; r = await sende(); }
      if (!r.ok) throw new Error(r.status);
      text.value = '';
      meldung.textContent = '';
      link = STAND_SEITE + '#' + id;
      linkEl.href = link;
      linkEl.textContent = link.replace(/^https?:\/\//, '');
      linkMeldung.textContent = '';
      const gespeichert = merke(gemerkt().concat({ id, gesehen: 'neu|' }).slice(-20));
      gesendet.querySelector('.wunsch-zusatz').textContent = !gespeichert ? '' :
        'In diesem Browser zeigt dir zudem ein roter Punkt ' +
        (kachel ? 'auf der Kachel «Was fehlt dir?»' : 'am Knopf «Idee oder Fehler?»') +
        ', dass es Neues gibt, solange die Browserdaten nicht gelöscht werden. Verlässlich ist nur der gespeicherte Link.';
      zeige('gesendet');
    } catch (fehler) {
      meldung.textContent = 'Nicht gesendet. Bitte nochmals versuchen.';
      senden.disabled = false;
    }
  });
})();
