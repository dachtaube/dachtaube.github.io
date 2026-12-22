'use strict';
const ENTWURF = 'standpunkt-entwurf';
let entwurf = { frage: '', ansicht: 'huegel' };
try { Object.assign(entwurf, JSON.parse(localStorage.getItem(ENTWURF))); } catch (e) {}
const speichereEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch (e) {} };

const L = leitung({
  art: SP, sache: 'Standpunkt-Linie', hash: 's', seite: 'linie.html?s=',
  zweig: id => 'standpunkte/' + id,
  leer() {
    $('frage').value = entwurf.frage;
    zeichneAnsichtWahl(entwurf.ansicht);
  },
  zeige(m, baum) {
    if (document.activeElement !== $('frage')) $('frage').value = m.frage;
    zeichneAnsichtWahl(ansichtVon(m));
    const liste = punkteListe(baum.punkte), zwei = m.runde === 2;
    const n = zwei ? liste.filter(p => istPunkt(p.b)).length : ersteRunde(liste).length;
    $('runde-label').textContent = zwei ? '2. Runde' : '1. Runde';
    $('summe').textContent = n + (zwei ? ' neu gesetzt' : ' gesetzt');
    $('zeigen-btn').textContent = m.zeigen ? 'Ergebnis verbergen' : 'Ergebnis zeigen';
    $('runde-btn').hidden = zwei;
    $('runde-btn').disabled = !ersteRunde(liste).length;
    $('fristen').querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.frist === m.frist));
    $('frist-info').textContent = 'Wird am ' + new Date(m.ablauf).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) + ' gelöscht.';
  },
  neu(owner) {
    const frage = bereinigeText(entwurf.frage).slice(0, MAX_FRAGE);
    if (!frage) { $('frage').focus(); toast('Bitte zuerst eine These eingeben.'); return null; }
    const jetzt = Date.now(), ablauf = jetzt + 30 * 864e5;
    return {
      meta: { frage, owner, t: jetzt, runde: 1, zeigen: false, ansicht: entwurf.ansicht, qr: true, frist: '1m', ablauf },
      weitere: (id, k) => ({ ['standpunkt-ablauf/' + id]: ablauf, ['standpunkt-geheim/' + id]: k })
    };
  }
});

function zeichneAnsichtWahl(a) {
  for (const k in ANSICHT_NAMEN) $('ansicht-' + k).setAttribute('aria-pressed', k === a);
}
for (const k in ANSICHT_NAMEN) $('ansicht-' + k).addEventListener('click', () => {
  if (L.id) return L.setze({ ansicht: k });
  entwurf.ansicht = k;
  speichereEntwurf();
  zeichneAnsichtWahl(k);
});

let frageTimer = null;
$('frage').addEventListener('input', () => {
  if (!L.id) { entwurf.frage = $('frage').value; return speichereEntwurf(); }
  clearTimeout(frageTimer);
  const id = L.id;
  frageTimer = setTimeout(async () => {
    const frage = bereinigeText($('frage').value).slice(0, MAX_FRAGE);
    if (L.id !== id || !frage) return;
    if (await L.setze({ frage })) SP.merke(id, { titel: frage });
  }, 500);
});

$('zeigen-btn').addEventListener('click', () => L.setze({ zeigen: !L.meta.zeigen }));
$('runde-btn').addEventListener('click', () => L.setze({ runde: 2, zeigen: false }));
$('neu-btn').addEventListener('click', () => {
  if (!confirm('Alle Punkte löschen und mit der 1. Runde beginnen?')) return;
  const weg = {};
  for (const uid in L.baum.punkte || {}) weg['standpunkte/' + L.id + '/punkte/' + uid] = null;
  L.setze({ runde: 1, zeigen: false }, weg);
});
FRISTEN.forEach(([kurz, name, tage]) => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.dataset.frist = kurz;
  b.textContent = name;
  b.addEventListener('click', () => {
    const ablauf = Date.now() + tage * 864e5;
    L.setze({ frist: kurz, ablauf }, { ['standpunkt-ablauf/' + L.id]: ablauf });
  });
  $('fristen').appendChild(b);
});
