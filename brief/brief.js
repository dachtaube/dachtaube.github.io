'use strict';
const sitzungId = (param.get('b') || '').toLowerCase();
const basis = 'briefe/' + sitzungId;
const eigenerLink = new URL('brief.html?b=' + sitzungId, location.href).href;   // zum Abholen, auch im Ablauf
let meta = null, marken = {}, stand = {};
let ansicht = null;          // 'schreiben' | 'abholen' | 'code' | 'lesen'
let offen = null;            // Ablageort des gerade gelesenen Briefs

const datum = t => new Date(t).toLocaleDateString('de-CH', { day: 'numeric', month: 'long' });

function zeige(a) {
  ansicht = a;
  for (const [id, n] of [['schreiben', 'schreiben'], ['code-ansicht', 'code'], ['abholen', 'abholen'], ['lesen', 'lesen']]) $(id).hidden = n !== a;
}

/* Satzanfänge der Leitung als Knöpfe über dem Brief */
const PUNKTE = /\s*(…|\.{2,})$/;
const anfang = z => z.replace(PUNKTE, '').trim();   // so kommt er in den Brief
let anfaengeStand = null;
function zeigeAnfaenge() {
  const zeilen = meta.anfaengeAn && typeof meta.anfaenge === 'string'
    ? meta.anfaenge.split('\n').map(z => z.trim()).filter(z => anfang(z)).slice(0, 8) : [];
  const stand = zeilen.join('\n');
  $('anfaenge').hidden = !zeilen.length;
  if (stand === anfaengeStand) return;
  anfaengeStand = stand;
  $('anfaenge').replaceChildren(...zeilen.map(z => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = PUNKTE.test(z) ? z : z + ' …';   // eigene Punkte bleiben
    b.addEventListener('click', () => {
      const t = $('text'), bisher = t.value.replace(/\s+$/, '');
      const neu = (bisher ? bisher + '\n' : '') + anfang(z) + ' ';
      if (neu.length > t.maxLength) return toast('Dein Brief ist voll.');
      t.value = neu; t.focus(); t.setSelectionRange(neu.length, neu.length);
    });
    return b;
  }));
}

(async () => {
  if (!SITZUNG_ID.test(sitzungId)) return melde('Dieser Link ist unvollständig. Bitte den Link oder QR-Code der Leitung verwenden.');
  verfolge(basis + '/stand', { beiStatus, beiAenderung: baum => {
    stand = baum;
    meta = baum.meta || null;
    marken = baum.marken || {};
    if (!meta || meta.ablauf < Date.now()) return melde('Diese Briefrunde gibt es nicht (mehr).');
    raumMeta(meta);
    zeigeInhalt();
    zeigeDarstellung(meta);
    document.title = meta.frage + ' · Brief an mich';
    $('titel').textContent = meta.frage;
    zeigeAnfaenge();
    qr = { link: raumLink(eigenerLink), code: meta.code, titel: meta.frage, beschreibung: 'zum Brief an mich' };
    if (beamer) return zeichneBeamer();
    if (!ansicht) zeige(param.get('abholen') || meta.ab <= Date.now() ? 'abholen' : 'schreiben');
    $('abhol-hinweis').textContent = meta.ab > Date.now() ? 'Abholen ab ' + datum(meta.ab) + '.' : 'Gib deinen Code ein.';
    $('oeffnen-btn').disabled = meta.ab > Date.now();
  } });
})();

addEventListener('resize', () => beamer && meta && zeichneBeamer());

function zeichneBeamer() {
  const f = $('flaeche'), n = Object.keys(marken).length, qrAn = meta.qr !== false;
  f.hidden = false;
  einzeilig($('titel'), .5);
  if (meta.zeigeRueckblick) {
    const z = rueckblickZahlen(stand);
    beitrittsBuehne(false, {});
    zeigeQrEcke(qrAn);
    const titel = Object.assign(document.createElement('div'), { className: 'warte-einheit rueck-unten', textContent: rueckblickTitel(z.n) });
    f.replaceChildren(rueckblickBalken(z), titel);
    return;
  }
  beitrittsBuehne(!n && qrAn, { titel: meta.frage, link: qr.link, code: meta.code, beschreibung: qr.beschreibung });
  zeigeQrEcke(qrAn && (n > 0 || imRaum));
  const zahl = document.createElement('div');
  zahl.className = 'warte';
  zahl.innerHTML = '<div class="warte-zahl"></div><div class="warte-einheit"></div>';
  zahl.children[0].textContent = n;
  zahl.children[1].textContent = n === 1 ? 'Brief versiegelt' : 'Briefe versiegelt';
  f.replaceChildren(zahl);
}

$('schreiben').addEventListener('submit', async e => {
  e.preventDefault();
  const text = $('text').value.trim();
  if (!text) { $('text').focus(); return toast('Dein Brief ist noch leer.'); }
  if (!crypto.subtle) return toast('Dieser Browser kann nicht verschlüsseln.');
  $('versiegeln-btn').disabled = true;
  try {
    await meineKennung();
    const code = neuerCode();
    const { schluessel, aes } = await leiteAb(code, sitzungId);
    await schreibeWurzel({
      [basis + '/post/' + schluessel]: { c: await versiegle(text, aes), t: SERVERZEIT },
      [basis + '/stand/marken/' + neueId(12)]: true
    });
    $('text').value = '';
    $('code').replaceChildren(...code.split(' ').map(w => Object.assign(document.createElement('div'), { textContent: w })));
    $('code-hinweis').textContent = 'Ohne Code lässt sich der Brief nicht mehr öffnen. Abholen ab ' + datum(meta.ab) + '.';
    document.body.dataset.halten = '1';   // im Ablauf: nicht wegschalten, bevor der Code gesichert ist
    zeige('code');
  } catch (err) { toast('Nicht gespeichert. Bitte nochmals versuchen.'); }
  $('versiegeln-btn').disabled = false;
});

$('bild-btn').addEventListener('click', () => {
  const c = document.createElement('canvas');
  c.width = 800; c.height = 800;
  const x = c.getContext('2d');
  x.fillStyle = '#9b2c43'; x.fillRect(0, 0, 800, 800);
  x.fillStyle = '#fff'; x.textAlign = 'center';
  x.font = '700 40px "IBM Plex Sans", sans-serif';
  x.fillText('Brief an mich', 400, 100);
  x.font = '700 80px "IBM Plex Sans", sans-serif';
  [...$('code').children].forEach((w, i) => x.fillText(w.textContent, 400, 280 + i * 110, 740));
  x.font = '400 32px "IBM Plex Sans", sans-serif';
  x.fillText('Abholen ab ' + datum(meta.ab), 400, 650);
  x.fillText(eigenerLink.replace(/^https?:\/\//, ''), 400, 710, 760);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'brief-code.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
});
/* Ganztägiger Termin am Abholtag; der Code gehört bewusst nicht hinein */
$('kalender-btn').addEventListener('click', () => {
  const tag = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const von = new Date(meta.ab), bis = new Date(von.getFullYear(), von.getMonth(), von.getDate() + 1);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Holodeck//Brief an mich//DE', 'BEGIN:VEVENT',
    'UID:' + neueId(16) + '@holodeck', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ''),
    'DTSTART;VALUE=DATE:' + tag(von), 'DTEND;VALUE=DATE:' + tag(bis), 'SUMMARY:Brief an mich abholen',
    'DESCRIPTION:Mit deinem Code öffnen: ' + eigenerLink, 'URL:' + eigenerLink,
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'brief-abholen.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  $('kalender-hinweis').hidden = false;
});
$('fertig-btn').addEventListener('click', () => {
  if (!confirm('Hast du deinen Code gesichert?')) return;
  $('code').replaceChildren();
  $('kalender-hinweis').hidden = true;
  delete document.body.dataset.halten;
  zeige('schreiben');
  if (parent !== window) parent.postMessage('frei', location.origin);
});
$('zu-abholen').addEventListener('click', () => zeige('abholen'));
$('zu-schreiben').addEventListener('click', () => zeige('schreiben'));

$('abholen').addEventListener('submit', async e => {
  e.preventDefault();
  const code = codeNormal($('eingabe').value);
  if (code.split(' ').length !== 3) return toast('Der Code besteht aus drei Wörtern.');
  $('oeffnen-btn').disabled = true;
  try {
    const { schluessel, aes } = await leiteAb(code, sitzungId);
    const post = await liesPfad(basis + '/post/' + schluessel);
    if (!post) toast('Zu diesem Code gibt es keinen Brief.');
    else {
      $('brief-text').textContent = await entsiegle(post.c, aes);
      $('brief-datum').textContent = 'Dein Brief vom ' + datum(post.t);
      offen = schluessel;
      $('eingabe').value = '';
      zeige('lesen');
      await zeigeRueckFrage();
    }
  } catch (err) { toast('Das ging nicht. Bitte nochmals versuchen.'); }
  $('oeffnen-btn').disabled = false;
});
/* Rückblick: pro Brief einmal, gespeichert wird nur die Wahl */
let rueckKennung = null;
async function zeigeRueckFrage() {
  $('rueck-frage').hidden = true;
  rueckKennung = await rueckblickKennung(offen);
  rueckStand(!!(stand.rueckblick && stand.rueckblick[rueckKennung]));
  $('rueck-frage').hidden = false;
}
function rueckStand(fertig) {
  $('rueck-wahl').hidden = fertig;
  $('rueck-hinweis').textContent = fertig ? 'Danke, deine Antwort ist gezählt.' : 'Anonym gezählt. Freiwillig.';
}
$('rueck-wahl').replaceChildren(...RUECK.map(([wert, knopf]) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn sec', textContent: knopf });
  b.addEventListener('click', async () => {
    const id = rueckKennung;
    if (!(await speichere({ [basis + '/stand/rueckblick/' + id]: wert }))) return toast('Nicht gespeichert. Bitte nochmals versuchen.');
    if (id === rueckKennung) rueckStand(true);
  });
  return b;
}));

$('loeschen-btn').addEventListener('click', async () => {
  if (!confirm('Brief endgültig löschen?')) return;
  if (!(await speichere({ [basis + '/post/' + offen]: null }))) return toast('Löschen fehlgeschlagen.');
  $('brief-text').textContent = '';
  toast('Brief gelöscht.');
  zeige('abholen');
});
$('behalten-btn').addEventListener('click', () => { $('brief-text').textContent = ''; zeige('abholen'); });
