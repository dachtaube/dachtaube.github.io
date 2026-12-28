/* Warteschlange – der Zeitstrahl
   Wird von der Kontrollzentrum-, Teilnahme- und Beamer-Ansicht gleich gezeichnet.
   zeichneStrahl(box, liste, {richtung, ich, abnehmen(id), knopf, klickbar, leer, still, notiz})
   liste: [[id, meldung], …] nach Zeit geordnet; die erste ist als Nächstes dran.
   richtung 'quer': Punkte nebeneinander, bei Platzmangel in mehreren Zeilen (Beamer).
   richtung 'hoch': Punkte untereinander mit Name (und Wartezeit, ausser mit zeit:false) daneben (Handy, Kontrollzentrum). */
'use strict';

const ART = {
  frage: { name: 'Frage', ic: 'ic-frage' },
  fertig: { name: 'Fertig', ic: 'ic-haken' },
  dringend: { name: 'Dringend', ic: 'ic-warnung' }
};
const artVon = k => k.art === 'fertig' ? 'fertig' : k.dringend ? 'dringend' : 'frage';

function zeichneStrahl(box, liste, opt) {
  opt = opt || {};
  if (!box._strahl) {
    box.innerHTML = '<ol class="strahl"></ol><p class="strahl-leer"></p>';
    box._strahl = { el: new Map(), ol: box.querySelector('.strahl') };
  }
  const st = box._strahl;
  const { el: elemente, ol } = st;
  ol.className = 'strahl ' + (opt.richtung === 'quer' ? 'quer' : 'hoch');
  const bewegen = !opt.still && st.gezeichnet && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vorher = new Map();
  if (bewegen) elemente.forEach((li, id) => { const r = li.getBoundingClientRect(); vorher.set(id, [r.left, r.top]); });

  /* Erledigte Meldungen blenden aus */
  for (const [id, li] of elemente) {
    if (liste.some(([i]) => i === id)) continue;
    elemente.delete(id);
    li.classList.add('geht');
    if (bewegen && li.isConnected) {
      li.style.pointerEvents = 'none';
      li.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.85)' }], { duration: 250, easing: 'ease-in' })
        .finished.then(() => li.remove(), () => li.remove());
    } else li.remove();
  }

  const jetzt = Date.now();
  liste.forEach(([id, k], i) => {
    let li = elemente.get(id);
    const neu = !li;
    if (neu) {
      li = document.createElement('li');
      li.innerHTML = '<span class="kreis"></span><span class="text"><span class="name"></span><span class="notiz" hidden></span><span class="zeit"></span></span>';
      li.addEventListener('click', e => {
        const o = box._strahl.opt;
        if (!o.abnehmen) return;
        if (o.klickbar || e.target.closest('.erledigt')) o.abnehmen(id);
      });
      elemente.set(id, li);
    }
    const soll = [...ol.children].filter(c => !c.classList.contains('geht'))[i];
    if (soll !== li) ol.insertBefore(li, soll || null);
    const art = artVon(k);
    li.className = 'punkt art-' + art + (i === 0 ? ' erste' : '') + (id === opt.ich ? ' meins' : '') + (opt.klickbar && opt.abnehmen ? ' klickbar' : '');
    /* Im Kreis: die Nummer; dringend und fertig zeigen ihr Symbol */
    const kreis = li.querySelector('.kreis');
    const inhalt = art === 'frage' || i === 0 ? String(i + 1) : art;
    if (kreis.dataset.inhalt !== inhalt) {
      kreis.dataset.inhalt = inhalt;
      kreis.innerHTML = /^\d+$/.test(inhalt) ? inhalt : '<span class="ic ' + ART[art].ic + '" aria-hidden="true"></span>';
    }
    li.querySelector('.name').textContent = k.name;
    /* «Worum geht's?» zeigt nur das Kontrollzentrum */
    const notiz = opt.notiz && typeof k.notiz === 'string' ? k.notiz : '';
    li.querySelector('.notiz').textContent = notiz;
    li.querySelector('.notiz').hidden = !notiz;
    /* Wartezeit nur, wenn gewünscht (Kontrollzentrum); Beamer und Handy zeigen sie nicht */
    const mitZeit = opt.zeit !== false;
    const teile = [art !== 'frage' && opt.richtung !== 'quer' ? ART[art].name : '', mitZeit ? wartezeit(k.t, jetzt).replace('seit ', '') : ''].filter(Boolean);
    li.querySelector('.zeit').textContent = teile.join(' · ');
    li.querySelector('.zeit').hidden = !teile.length;
    li.title = (i + 1) + '. ' + k.name + ' – ' + ART[art].name + (mitZeit ? ', ' + wartezeit(k.t, jetzt) : '') + (opt.klickbar && opt.abnehmen ? ' (anklicken: erledigt)' : '');
    let knopf = li.querySelector('.erledigt');
    if (opt.abnehmen && opt.knopf && !knopf) {
      knopf = document.createElement('button');
      knopf.className = 'erledigt';
      knopf.innerHTML = '<span class="ic ic-haken" aria-hidden="true"></span> Erledigt';
      li.appendChild(knopf);
    } else if (!(opt.abnehmen && opt.knopf) && knopf) knopf.remove();
    if (knopf) knopf.setAttribute('aria-label', 'Erledigt: ' + k.name);
    if (neu && st.gezeichnet && !opt.still && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      li.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.3,.7,.3,1)' });
    }
  });

  markiereZeilenende(ol);
  if (bewegen) {
    elemente.forEach((li, id) => {
      const alt = vorher.get(id);
      if (!alt) return;
      const r = li.getBoundingClientRect();
      const dx = alt[0] - r.left, dy = alt[1] - r.top;
      if (dx || dy) li.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.3,.7,.3,1)' });
    });
  }
  st.opt = opt;
  st.gezeichnet = true;
  const leer = box.querySelector('.strahl-leer');
  leer.textContent = opt.leer || 'Niemand wartet.';
  leer.hidden = liste.length > 0;
}

/* Quer: Die Verbindungslinie endet am Zeilenende, nicht am Fensterrand */
function markiereZeilenende(ol) {
  const punkte = [...ol.children].filter(c => !c.classList.contains('geht'));
  punkte.forEach((li, i) => {
    const naechster = punkte[i + 1];
    li.classList.toggle('ende', !naechster || (ol.classList.contains('quer') && naechster.offsetTop !== li.offsetTop));
  });
}
