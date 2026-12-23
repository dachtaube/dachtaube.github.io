/* Startseite: Kacheln für einen Ablauf wählen; die Nummern zeigen die Reihenfolge */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const kacheln = [...document.querySelectorAll('.kachel[data-ablauf]')];
  let reihe = [], toolbox = false, waehlt = false;

  try {
    /* Mit Gespeichertem: ein Knopf «Abläufe», der beide Wege ausfährt */
    if (['ablauf-meine', 'raum-meine'].some(n => (JSON.parse(localStorage.getItem(n)) || []).length)) {
      $('ablauf-meine').hidden = $('ablauf-menue').hidden = false;
      /* Mini-Kacheln wandern auf den sichtbaren Knopf «Abläufe» */
      $('ablauf-menue').prepend($('ablauf-knopf').querySelector('.minikette'));
      $('ablauf-knopf-text').textContent = 'Neu zusammenstellen';
      $('ablauf-gruppe').classList.add('mit-liste');
    }
  } catch (e) {}

  function klappe(offen) {
    $('ablauf-gruppe').classList.toggle('offen', offen);
    $('ablauf-menue').setAttribute('aria-expanded', offen);
  }
  $('ablauf-menue').addEventListener('click', () => klappe(!$('ablauf-gruppe').classList.contains('offen')));

  function zeichne() {
    document.body.classList.toggle('waehlen', waehlt);
    $('ablauf-start').hidden = waehlt;
    $('ablauf-leiste').hidden = !waehlt;
    kacheln.forEach(k => {
      const typ = k.dataset.ablauf, istTb = typ === 'toolbox';
      const i = reihe.indexOf(typ), an = istTb ? toolbox : i >= 0;
      let nr = k.querySelector('.wahl-nr');
      if (!waehlt) {
        if (nr) nr.remove();
        k.removeAttribute('aria-pressed');
        k.removeAttribute('role');
        k.querySelector('.oeffnen').hidden = false;
        const h = k.querySelector('.wahl-hinweis');
        if (h) h.remove();
        return;
      }
      if (!nr) {
        nr = Object.assign(document.createElement('span'), { className: 'wahl-nr' });
        nr.setAttribute('aria-hidden', 'true');
        const h = Object.assign(document.createElement('span'), { className: 'wahl-hinweis oeffnen' });
        k.querySelector('.oeffnen').hidden = true;
        k.append(nr, h);
      }
      k.setAttribute('role', 'button');
      k.setAttribute('aria-pressed', an);
      nr.textContent = an ? (istTb ? '✓' : i + 1) : '＋';
      k.querySelector('.wahl-hinweis').textContent = istTb ? (an ? '✓ Läuft nebenbei mit' : 'Nebenbei dazunehmen') : (an ? '✓ Ausgewählt' : 'Antippen zum Wählen');
    });
    $('ablauf-los').disabled = !reihe.length;
    $('ablauf-text').textContent = reihe.length
      ? reihe.length + (reihe.length === 1 ? ' Aktivität' : ' Aktivitäten') + (toolbox ? ' + Toolbox' : '')
      : 'Kacheln in der gewünschten Reihenfolge antippen.';
  }

  $('ablauf-knopf').addEventListener('click', () => { waehlt = true; zeichne(); });
  $('ablauf-abbrechen').addEventListener('click', () => { waehlt = false; reihe = []; toolbox = false; klappe(false); zeichne(); });
  $('ablauf-los').addEventListener('click', () => {
    location.href = 'ablauf/index.html?neu=' + reihe.join(',') + '&tb=' + (toolbox ? 1 : 0);
  });
  function waehle(e) {
    if (!waehlt) return;
    e.preventDefault();
    const typ = e.currentTarget.dataset.ablauf;
    if (typ === 'toolbox') toolbox = !toolbox;
    else if (reihe.includes(typ)) reihe = reihe.filter(t => t !== typ);
    else reihe.push(typ);
    zeichne();
  }
  kacheln.forEach(k => {
    k.addEventListener('click', waehle);
    k.addEventListener('keydown', e => { if (e.key === ' ') waehle(e); });
  });
  /* «Zurück» aus der Planung: wieder die normale Startseite */
  addEventListener('pageshow', e => { if (e.persisted) { waehlt = false; reihe = []; toolbox = false; klappe(false); zeichne(); } });
})();
