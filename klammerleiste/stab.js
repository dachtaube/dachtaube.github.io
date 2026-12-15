/* Klammerleiste – der Holzstab mit den Klammern
   Wird von der Kontrollzentrum-, Teilnahme- und Beamer-Ansicht gleich gezeichnet.
   zeichneStab(box, liste, {ich, abnehmen(id), knopf, klickbar, leer, spalten, still})
   liste: [[id, klammer], …] nach Zeit geordnet; die erste hängt unten und ist als Nächstes dran.
   spalten > 1 (Beamer mit vielen Klammern): Der erste Stab ist voll, dann geht es rechts weiter. */
'use strict';

const ART = {
  frage: { name: 'Frage', ic: 'ic-frage' },
  fertig: { name: 'Fertig', ic: 'ic-haken' },
  dringend: { name: 'Dringende Frage', ic: 'ic-warnung' }
};
const artVon = k => k.art === 'fertig' ? 'fertig' : k.dringend ? 'dringend' : 'frage';

function zeichneStab(box, liste, opt) {
  opt = opt || {};
  const spalten = Math.max(1, Math.min(opt.spalten || 1, Math.ceil(liste.length / 2) || 1));
  if (!box._stab) {
    box.innerHTML = '<div class="stab-reihe"><p class="stab-leer"></p></div>';
    box._stab = { el: new Map(), reihe: box.querySelector('.stab-reihe') };
  }
  const st = box._stab;
  const { el: elemente, reihe } = st;
  const bewegen = !opt.still && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vorher = new Map();
  elemente.forEach((li, id) => { const r = li.getBoundingClientRect(); vorher.set(id, [r.left, r.top]); });

  /* Stäbe bereitstellen */
  const staebe = () => [...reihe.querySelectorAll('.stab')];
  while (staebe().length < spalten) {
    const s = document.createElement('div');
    s.className = 'stab';
    s.innerHTML = '<div class="holz" aria-hidden="true"></div><ol class="klammern"></ol>';
    reihe.insertBefore(s, reihe.querySelector('.stab-leer'));
  }
  const ols = [...reihe.querySelectorAll('.klammern')];

  /* Abgenommene Klammern gleiten nach rechts weg */
  for (const [id, li] of elemente) {
    if (liste.some(([i]) => i === id)) continue;
    elemente.delete(id);
    li.classList.add('geht');
    if (bewegen && li.isConnected && st.gezeichnet) {
      li.style.pointerEvents = 'none';
      li.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(3em)', opacity: 0 }], { duration: 280, easing: 'ease-in' })
        .finished.then(() => li.remove(), () => li.remove());
    } else li.remove();
  }

  const jetzt = Date.now();
  const proSpalte = Math.ceil(liste.length / spalten) || 1;
  liste.forEach(([id, k], i) => {
    let li = elemente.get(id);
    const neu = !li;
    if (neu) {
      li = document.createElement('li');
      li.innerHTML = '<div class="koerper"><span class="feder" aria-hidden="true"></span><span class="ic" aria-hidden="true"></span>'
        + '<span class="name"></span><span class="zeit"></span></div><span class="marke"></span>';
      li.addEventListener('click', e => {
        const o = box._stab.opt;
        if (!o.abnehmen) return;
        if (o.klickbar || e.target.closest('.erledigt')) o.abnehmen(id);
      });
      elemente.set(id, li);
    }
    /* column-reverse: in DOM-Reihenfolge, die erste steht unten */
    const ol = ols[Math.floor(i / proSpalte)];
    const soll = [...ol.children].filter(c => !c.classList.contains('geht'))[i % proSpalte];
    if (soll !== li) ol.insertBefore(li, soll || null);
    const art = artVon(k);
    li.className = 'klammer art-' + art + (id === opt.ich ? ' meins' : '') + (i === 0 ? ' erste' : '') + (opt.klickbar && opt.abnehmen ? ' klickbar' : '');
    li.querySelector('.koerper .ic').className = 'ic ' + ART[art].ic;
    li.querySelector('.name').textContent = k.name;
    li.querySelector('.zeit').textContent = wartezeit(k.t, jetzt).replace('seit ', '');
    li.title = ART[art].name + ' von ' + k.name + ', ' + wartezeit(k.t, jetzt) + (opt.klickbar && opt.abnehmen ? ' – anklicken: erledigt' : '');
    const marke = li.querySelector('.marke');
    marke.textContent = i === 0 ? 'Als Nächstes' : (id === opt.ich ? 'Du' : '');
    marke.hidden = !marke.textContent;
    let knopf = li.querySelector('.erledigt');
    if (opt.abnehmen && opt.knopf && !knopf) {
      knopf = document.createElement('button');
      knopf.className = 'erledigt';
      knopf.innerHTML = '<span class="ic ic-haken" aria-hidden="true"></span> Erledigt';
      li.insertBefore(knopf, marke);
    } else if (!(opt.abnehmen && opt.knopf) && knopf) knopf.remove();
    if (knopf) knopf.setAttribute('aria-label', 'Erledigt: ' + k.name);
    if (neu && bewegen && st.gezeichnet) {
      li.animate([{ transform: 'translateX(4em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.3,.7,.3,1)' });
    }
  });

  /* Überzählige, leere Stäbe entfernen */
  for (let s = staebe(); s.length > spalten && !s[s.length - 1].querySelector('.klammer:not(.geht)'); s = staebe()) s[s.length - 1].remove();

  if (bewegen && st.gezeichnet) {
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
  const leer = box.querySelector('.stab-leer');
  leer.textContent = opt.leer || 'Noch keine Klammern.';
  leer.hidden = liste.length > 0;
  reihe.classList.toggle('ist-leer', !liste.length);
}
