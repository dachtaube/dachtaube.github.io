'use strict';
const sitzungId = (param.get('b') || '').toLowerCase();
const basis = 'briefe/' + sitzungId;
let meta = null, marken = {};
let ansicht = null;          // 'schreiben' | 'abholen' | 'code' | 'lesen'
let offen = null;            // Ablageort des gerade gelesenen Briefs

const datum = t => new Date(t).toLocaleDateString('de-CH', { day: 'numeric', month: 'long' });

function zeige(a) {
  ansicht = a;
  for (const [id, n] of [['schreiben', 'schreiben'], ['code-ansicht', 'code'], ['abholen', 'abholen'], ['lesen', 'lesen']]) $(id).hidden = n !== a;
}

(async () => {
  if (!SITZUNG_ID.test(sitzungId)) return melde('Dieser Link ist unvollständig. Bitte den Link oder QR-Code der Leitung verwenden.');
  verfolge(basis + '/stand', { beiStatus, beiAenderung: baum => {
    meta = baum.meta || null;
    marken = baum.marken || {};
    if (!meta || meta.ablauf < Date.now()) return melde('Diese Briefrunde gibt es nicht (mehr).');
    zeigeInhalt();
    document.title = meta.frage + ' · Brief an mich';
    $('titel').textContent = meta.frage;
    qr = { link: new URL('brief.html?b=' + sitzungId, location.href).href, code: meta.code, titel: meta.frage, beschreibung: 'zum Brief an mich' };
    if (beamer) return zeichneBeamer();
    if (!ansicht) zeige(param.get('abholen') || meta.ab <= Date.now() ? 'abholen' : 'schreiben');
    $('abhol-hinweis').textContent = meta.ab > Date.now() ? 'Abholen ab ' + datum(meta.ab) + '.' : 'Gib deinen Code ein.';
    $('oeffnen-btn').disabled = meta.ab > Date.now();
  } });
})();

addEventListener('resize', () => beamer && meta && zeichneBeamer());

function zeichneBeamer() {
  const f = $('flaeche'), n = Object.keys(marken).length;
  f.hidden = false;
  einzeilig($('titel'), .5);
  const zahl = document.createElement('div');
  zahl.className = 'zahl';
  zahl.innerHTML = '<strong></strong><span></span>';
  zahl.children[0].textContent = n;
  zahl.children[1].textContent = n === 1 ? 'Brief versiegelt' : 'Briefe versiegelt';
  if (meta.qr !== false) {
    if (meta.code) {
      const c = document.createElement('small');
      c.append('Code auf ' + kurzcodeAdresse(), codeFett(meta.code));
      zahl.appendChild(c);
    }
    const bild = document.createElement('div');
    bild.className = 'bild';
    bild.appendChild(qrBildFuer(qr.link, qr.beschreibung));
    f.replaceChildren(bild, zahl);
  } else f.replaceChildren(zahl);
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
  x.fillText(qr.link.replace(/^https?:\/\//, ''), 400, 710, 760);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'brief-code.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
});
$('fertig-btn').addEventListener('click', () => {
  if (!confirm('Hast du deinen Code gesichert?')) return;
  $('code').replaceChildren();
  zeige('schreiben');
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
    }
  } catch (err) { toast('Das ging nicht. Bitte nochmals versuchen.'); }
  $('oeffnen-btn').disabled = false;
});
$('loeschen-btn').addEventListener('click', async () => {
  if (!confirm('Brief endgültig löschen?')) return;
  if (!(await speichere({ [basis + '/post/' + offen]: null }))) return toast('Löschen fehlgeschlagen.');
  $('brief-text').textContent = '';
  toast('Brief gelöscht.');
  zeige('abholen');
});
$('behalten-btn').addEventListener('click', () => { $('brief-text').textContent = ''; zeige('abholen'); });
