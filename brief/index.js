'use strict';
const BR = sitzungsArt('brief', 'briefe');
const tagWert = t => new Intl.DateTimeFormat('sv-SE').format(new Date(t));
const tagAnfang = w => new Date(w + 'T00:00:00').getTime();
const tagEnde = w => new Date(w + 'T23:59:59').getTime();
const inTagen = n => tagWert(Date.now() + n * 864e5);

/* Termine prüfen: liefert {ab, ablauf} oder null */
function termine() {
  const ab = tagAnfang($('ab').value), ablauf = tagEnde($('bis').value);
  if (!(ab && ablauf && ablauf > ab && ablauf > Date.now() && ablauf <= Date.now() + 366 * 864e5)) {
    toast('Bitte Termine prüfen: Löschen nach Abholen, höchstens in einem Jahr.');
    return null;
  }
  return { ab, ablauf };
}

/* Satzanfänge als Schreibhilfe, standardmässig aus */
const ANFAENGE = 'Bis dahin möchte ich\nStolz bin ich, wenn\nSchwierig wird\nDabei hilft mir';
let anfaengeAn = false;
function zeigeAnfaenge(an) {
  anfaengeAn = an;
  $('anfaenge-an').setAttribute('aria-pressed', an);
  $('anfaenge-aus').setAttribute('aria-pressed', !an);
}
const anfaengeText = () => $('anfaenge').value.split('\n').map(z => bereinigeText(z)).filter(Boolean).join('\n').slice(0, 600);

const L = leitung({
  art: BR, sache: 'Briefrunde', hash: 'b', seite: 'brief.html?b=',
  zweig: id => 'briefe/' + id + '/stand',
  leer() {
    $('anfaenge').value = ANFAENGE;
    zeigeAnfaenge(false);
    $('ab').value = inTagen(42);
    $('bis').value = inTagen(100);
  },
  zeige(m, baum) {
    if (document.activeElement !== $('frage')) $('frage').value = m.frage;
    if (document.activeElement !== $('ab')) $('ab').value = tagWert(m.ab);
    if (document.activeElement !== $('bis')) $('bis').value = tagWert(m.ablauf);
    if (document.activeElement !== $('anfaenge')) $('anfaenge').value = typeof m.anfaenge === 'string' ? m.anfaenge : ANFAENGE;
    zeigeAnfaenge(!!m.anfaengeAn);
    const n = Object.keys(baum.marken || {}).length;
    $('summe').textContent = n + (n === 1 ? ' Brief versiegelt' : ' Briefe versiegelt');
    // Rückblick erst zeigen, wenn abgeholt werden kann
    const z = rueckblickZahlen(baum);
    $('rueck-teil').hidden = !(m.ab <= Date.now() || z.n || m.zeigeRueckblick);
    $('rueck-zahl').textContent = rueckblickTitel(z.n);
    $('rueck-balken').replaceChildren(rueckblickBalken(z));
    $('rueck-an').setAttribute('aria-pressed', !!m.zeigeRueckblick);
    $('rueck-aus').setAttribute('aria-pressed', !m.zeigeRueckblick);
  },
  neu(owner) {
    const frage = bereinigeText($('frage').value).slice(0, 160);
    if (!frage) { $('frage').focus(); toast('Bitte zuerst eine Frage eingeben.'); return null; }
    const t = termine();
    if (!t) return null;
    const meta = { frage, owner, t: Date.now(), qr: true, ab: t.ab, ablauf: t.ablauf };
    // Nur mitschreiben, was gebraucht wird
    if (anfaengeAn) meta.anfaengeAn = true;
    if (anfaengeAn || anfaengeText() !== ANFAENGE) meta.anfaenge = anfaengeText();
    return {
      meta,
      weitere: (id, k) => ({ ['brief-ablauf/' + id]: t.ablauf, ['brief-geheim/' + id]: k })
    };
  }
});

for (const an of [false, true]) $(an ? 'rueck-an' : 'rueck-aus').addEventListener('click', () => {
  if (L.id && L.meta) L.setze({ zeigeRueckblick: an });
});

for (const an of [false, true]) $(an ? 'anfaenge-an' : 'anfaenge-aus').addEventListener('click', () => {
  zeigeAnfaenge(an);
  if (L.id && L.meta) L.setze({ anfaengeAn: an, anfaenge: anfaengeText() });
});
let anfaengeTimer = null;
$('anfaenge').addEventListener('input', () => {
  if (!L.id) return;
  clearTimeout(anfaengeTimer);
  const id = L.id;
  anfaengeTimer = setTimeout(() => { if (L.id === id) L.setze({ anfaenge: anfaengeText() }); }, 500);
});

let frageTimer = null;
$('frage').addEventListener('input', () => {
  if (!L.id) return;
  clearTimeout(frageTimer);
  const id = L.id;
  frageTimer = setTimeout(() => {
    const frage = bereinigeText($('frage').value).slice(0, 160);
    if (L.id === id && frage) { L.setze({ frage }); BR.merke(id, { titel: frage }); }
  }, 500);
});
for (const feld of ['ab', 'bis']) $(feld).addEventListener('change', () => {
  if (!L.id) return;
  const t = termine();
  if (t) L.setze({ ab: t.ab, ablauf: t.ablauf }, { ['brief-ablauf/' + L.id]: t.ablauf });
});
$('abhol-link-btn').addEventListener('click', () => L.kopiere(L.link(L.id) + '&abholen=1', 'Link zum Abholen kopiert.'));

/* ── Auf Papier ───────────────────────────────────────────── */
$('druck-btn').addEventListener('click', () => {
  const frage = bereinigeText($('frage').value).slice(0, 160);
  if (!frage) { $('frage').focus(); return toast('Bitte zuerst eine Frage eingeben.'); }
  druckVorlage('brief', { frage });
});
