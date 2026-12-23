/* Startseite: Kacheln für einen Ablauf wählen; die Nummern zeigen die Reihenfolge */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const kacheln = [...document.querySelectorAll('.kachel[data-ablauf]')];
  /* Schritte in ihrer Reihenfolge; «neben» läuft ohne Nummer mit */
  const NUR_NEBEN = ['toolbox', 'schlange'], AUCH_NEBEN = 'fragenwand';
  let reihe = [], neben = new Set(), waehlt = false;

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
      const typ = k.dataset.ablauf, mit = neben.has(typ);
      const i = reihe.indexOf(typ), an = mit || i >= 0;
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
      nr.textContent = mit ? '✓' : an ? i + 1 : '＋';
      k.querySelector('.wahl-hinweis').textContent = mit ? '✓ Läuft nebenbei mit'
        : NUR_NEBEN.includes(typ) ? 'Nebenbei dazunehmen'
        : !an ? 'Antippen zum Wählen'
        : typ === AUCH_NEBEN ? '✓ Gewählt · nochmals: nebenbei' : '✓ Ausgewählt';
    });
    $('ablauf-los').disabled = !reihe.length;
    $('ablauf-text').textContent = reihe.length
      ? reihe.length + (reihe.length === 1 ? ' Aktivität' : ' Aktivitäten')
        + kacheln.filter(k => neben.has(k.dataset.ablauf)).map(k => ' + ' + k.querySelector('h2').textContent).join('')
      : 'Kacheln in der gewünschten Reihenfolge antippen.';
  }

  $('ablauf-knopf').addEventListener('click', () => { waehlt = true; zeichne(); });
  $('ablauf-abbrechen').addEventListener('click', () => { waehlt = false; reihe = []; neben.clear(); klappe(false); zeichne(); });
  $('ablauf-los').addEventListener('click', () => {
    location.href = 'ablauf/index.html?neu=' + reihe.join(',') + '&tb=' + (neben.has('toolbox') ? 1 : 0)
      + '&fragen=' + (neben.has('fragenwand') ? 1 : 0) + '&schlange=' + (neben.has('schlange') ? 1 : 0);
  });
  function waehle(e) {
    if (!waehlt) return;
    e.preventDefault();
    const typ = e.currentTarget.dataset.ablauf;
    if (NUR_NEBEN.includes(typ)) { if (!neben.delete(typ)) neben.add(typ); }
    else if (reihe.includes(typ)) {
      reihe = reihe.filter(t => t !== typ);
      if (typ === AUCH_NEBEN) neben.add(typ);
    } else if (!neben.delete(typ)) reihe.push(typ);
    zeichne();
  }
  kacheln.forEach(k => {
    k.addEventListener('click', waehle);
    k.addEventListener('keydown', e => { if (e.key === ' ') waehle(e); });
  });
  /* «Zurück» aus der Planung: wieder die normale Startseite */
  addEventListener('pageshow', e => { if (e.persisted) { waehlt = false; reihe = []; neben.clear(); klappe(false); zeichne(); } });
})();
