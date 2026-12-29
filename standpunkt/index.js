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
    zeichneBegruendungen(m, baum);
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

/* Liste der Begründungen: ein Klick zeigt eine am Beamer, ein zweiter blendet sie aus */
function zeichneBegruendungen(m, baum) {
  const an = m.begruendung === true;
  $('warum-ja').setAttribute('aria-pressed', an);
  $('warum-nein').setAttribute('aria-pressed', !an);
  const liste = an && m.zeigen ? begruendungen(baum.punkte, m.runde) : [];
  const n = an ? begruendungen(baum.punkte, m.runde).length : 0;
  $('warum-hint').textContent = !an ? 'Freiwillig und anonym, höchstens 80 Zeichen.'
    : liste.length ? 'Antippen zeigt sie am Beamer.'
    : m.zeigen ? 'Noch keine Begründung.'
    : n + (n === 1 ? ' Begründung' : ' Begründungen') + ', nach «Ergebnis zeigen» wählbar.';
  const box = $('warum-liste');
  box.hidden = !liste.length;
  const fokus = document.activeElement?.dataset?.uid;
  box.replaceChildren(...liste.map(x => {
    const k = document.createElement('button');
    k.type = 'button';
    k.className = 'warum-zeile';
    k.dataset.uid = x.uid;
    k.setAttribute('aria-pressed', m.blase === x.uid);
    const wo = document.createElement('small'), t = document.createElement('span');
    wo.textContent = STAND_NAME(x.v);
    t.textContent = x.text;
    k.append(wo, t);
    k.addEventListener('click', () => L.setze({ blase: L.meta.blase === x.uid ? null : x.uid }));
    return k;
  }));
  if (fokus) box.querySelector('[data-uid="' + CSS.escape(fokus) + '"]')?.focus();
}
/* «blase» nur anfassen, wenn eine offen ist */
const ohneBlase = werte => (L.meta.blase ? Object.assign(werte, { blase: null }) : werte);
$('warum-ja').addEventListener('click', () => L.meta && L.setze({ begruendung: true }));
$('warum-nein').addEventListener('click', () => L.meta && L.setze(ohneBlase({ begruendung: null })));

$('zeigen-btn').addEventListener('click', () => L.setze(ohneBlase({ zeigen: !L.meta.zeigen })));
$('runde-btn').addEventListener('click', () => L.setze(ohneBlase({ runde: 2, zeigen: false })));
$('neu-btn').addEventListener('click', () => {
  if (!confirm('Alle Punkte löschen und mit der 1. Runde beginnen?')) return;
  const weg = {};
  for (const uid in L.baum.punkte || {}) weg['standpunkte/' + L.id + '/punkte/' + uid] = null;
  L.setze(ohneBlase({ runde: 1, zeigen: false }), weg);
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

/* ── Export: 0 = Nein … 10 = Ja ───────────────────────────── */
const dateiname = () => (L.meta.frage || 'Standpunkt-Linie').slice(0, 60).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const punkteOderMeldung = () => {
  const liste = L.meta ? punkteListe(L.baum.punkte).filter(p => istPunkt(p.a) || istPunkt(p.b)) : [];
  if (!liste.length) toast('Es gibt noch keine Punkte.');
  return liste;
};

$('csv-btn').addEventListener('click', () => {
  const liste = punkteOderMeldung();
  if (!liste.length) return;
  /* Die These ist eine Eingabe: ein vorangestelltes ' verhindert, dass Excel sie als Formel liest */
  const feld = t => '"' + String(t).replace(/^(?=[=+\-@\t\r\n])/, "'").replace(/"/g, '""') + '"';
  const wert = w => (istPunkt(w) ? w : '');
  const zeilen = liste.map((p, i) => [i + 1, wert(p.a), wert(p.b)].join(';'));
  const blob = new Blob(['\ufeff' + feld(L.meta.frage) + '\r\n' + feld('0 = Nein, 10 = Ja') + '\r\nNr;1. Runde;2. Runde\r\n' + zeilen.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = dateiname() + '.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

$('pdf-btn').addEventListener('click', () => {
  const liste = punkteOderMeldung();
  if (!liste.length) return;
  const esc = t => String(t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
  const tabelle = (titel, werte) => {
    if (!werte.length) return '';
    const n = Array.from({ length: 11 }, (_, i) => werte.filter(w => w === i).length), max = Math.max(1, ...n);
    const schnitt = (werte.reduce((a, b) => a + b, 0) / werte.length).toFixed(1).replace('.', ',');
    return '<section><h2>' + titel + '</h2><p>' + werte.length + (werte.length === 1 ? ' Punkt' : ' Punkte') + ' · Ø ' + schnitt + '</p><table>'
      + n.map((z, i) => '<tr><td class="n">' + (i === 0 ? '0 · Nein' : i === 10 ? '10 · Ja' : i) + '</td><td><span style="width:' + z / max * 100 + '%"></span></td><td class="z">' + z + '</td></tr>').join('') + '</table></section>';
  };
  const w = window.open('', '_blank');
  if (!w) return toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.');
  const titel = esc(L.meta.frage);
  const zweite = liste.filter(p => istPunkt(p.b)).length ? paare(liste).map(p => p[1]) : [];
  w.document.write('<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>' + titel + '</title><link rel="stylesheet" href="' + new URL('../schriften/schrift.css', location.href).href + '"><style>'
    + "body{font-family:'IBM Plex Sans','DejaVu Sans',Verdana,sans-serif;color:#1c1c1c;margin:0;font-size:10pt}"
    + 'h1{font-size:13pt;margin:0 0 .15cm;line-height:1.3}h2{font-size:11pt;margin:.6cm 0 .1cm}p{margin:0 0 .3cm;opacity:.7;font-size:9pt}section{break-inside:avoid}'
    + 'table{width:100%;border-collapse:collapse}td{padding:.08cm .15cm;border-bottom:1px solid #ddd}td.n{width:2.5cm}td.z{text-align:right;width:1.2cm}'
    + 'td span{display:block;height:.35cm;background:#146c68;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + '@page{size:A4;margin:1.5cm 1.8cm}@media screen{body{max-width:19cm;margin:1.5cm auto;padding:0 1cm}}'
    + '</style></head><body><h1>' + titel + '</h1><p>' + esc(new Date().toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' })) + '</p>'
    + tabelle('1. Runde', ersteRunde(liste)) + tabelle('2. Runde (wer nicht neu gesetzt hat, bleibt stehen)', zweite) + '</body></html>');
  w.document.close();
  setTimeout(() => w.document.fonts.ready.then(() => { try { w.focus(); w.print(); } catch (e) {} }), 500);
});

/* ── Auf Papier ───────────────────────────────────────────── */
$('druck-btn').addEventListener('click', () => {
  const these = bereinigeText($('frage').value).slice(0, MAX_FRAGE);
  if (!these) { $('frage').focus(); return toast('Bitte zuerst eine These eingeben.'); }
  druckVorlage('standpunkt', { these });
});
