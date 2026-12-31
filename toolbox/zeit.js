/* Karte «Zeit»: Umschalter Timer / Stoppuhr / Uhr, dazu Stoppuhr, Uhr und Banner.
   Der Timer selbst steht in index.js. Alles Übrige liegt in localStorage; das
   Beamer-Fenster liest es von dort mit. */
const ZEIT_KEY = SPEICHER + '-zeit';
function zeitLaden() {
  const z = { modus: 'timer', blatt: false, sekunden: false, datum: true, text: '', bis: 0, ab: 0, sw: { an: false, seit: 0, bisher: 0, runden: [] } };
  try { const g = JSON.parse(localStorage.getItem(ZEIT_KEY)); if (g) Object.assign(z, g); } catch (e) {}
  return z;
}
let zeit = zeitLaden();
if (!BEAMER_FENSTER) {
  // Stehengebliebenes vom Vortag nicht weiterführen
  if (zeit.sw.an && Date.now() - zeit.sw.seit > 6 * 3600e3) zeit.sw = { an: false, seit: 0, bisher: 0, runden: [] };
  if (zeit.bis && Date.now() - zeit.bis > 3600e3) zeit.bis = 0;
}
function zeitSpeichern() { try { localStorage.setItem(ZEIT_KEY, JSON.stringify(zeit)); } catch (e) {} zeitZeichne(); }
function zeitModus() { return zeit.modus; }

const zwei = n => String(n).padStart(2, '0');
const uhrzeit = (d, sek) => zwei(d.getHours()) + ':' + zwei(d.getMinutes()) + (sek ? ':' + zwei(d.getSeconds()) : '');
function dauerText(ms) {   // 02:47.3
  const z = Math.floor(ms / 100), s = Math.floor(z / 10), h = Math.floor(s / 3600);
  return (h ? h + ':' : '') + zwei(Math.floor(s / 60) % 60) + ':' + zwei(s % 60) + '.' + (z % 10);
}
const zehntel = t => t.slice(0, -2) + '<small>' + t.slice(-2) + '</small>';
const swStand = () => zeit.sw.bisher + (zeit.sw.an ? Date.now() - zeit.sw.seit : 0);

function swStartPause() {
  const s = zeit.sw;
  if (s.an) { s.bisher = swStand(); s.an = false; } else { s.seit = Date.now(); s.an = true; }
  zeitSpeichern();
}
/* Leertaste, Klick ins Flyover: je nach Art. Die Uhr hat nichts zu starten. */
function leertaste() {
  if (zeit.modus === 'timer') timerStartPause();
  if (zeit.modus === 'stoppuhr') swStartPause();
}

/* Zifferblatt */
const BLATT = (() => {
  const striche = Array.from({ length: 60 }, (_, i) => `<line y1="-95" y2="${i % 5 ? -91 : -84}" stroke-width="${i % 5 ? 1 : 3}" transform="rotate(${i * 6})"/>`).join('');
  const zahlen = Array.from({ length: 12 }, (_, i) => { const a = (i + 1) * Math.PI / 6; return `<text x="${(68 * Math.sin(a)).toFixed(1)}" y="${(6 - 68 * Math.cos(a)).toFixed(1)}">${i + 1}</text>`; }).join('');
  return `<svg class="blatt" viewBox="-100 -100 200 200" role="img"><circle r="98"/>${striche}${zahlen}<line class="z-h" y2="-45"/><line class="z-m" y2="-72"/><line class="z-s" y2="-80"/></svg>`;
})();
const datumText = d => zeit.datum ? d.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
function stelleBlatt(wurzel, d) {
  if (!wurzel.querySelector('.blatt')) { wurzel.innerHTML = BLATT; delete wurzel.dataset.stand; }   // davor standen Ziffern
  const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60;
  const drehe = (k, g) => wurzel.querySelector(k).setAttribute('transform', `rotate(${g.toFixed(2)})`);
  drehe('.z-h', h * 30); drehe('.z-m', m * 6); drehe('.z-s', s * 6);
  wurzel.querySelector('.z-s').style.display = zeit.sekunden ? '' : 'none';
  wurzel.firstElementChild.setAttribute('aria-label', uhrzeit(d));
}

/* Banner: «Pause bis 10:15 | noch 17 min», beim Timer «Endet um 10:15» */
function restText(ms) {
  const min = Math.ceil(ms / 60000);
  return min < 60 ? 'noch ' + min + ' min' : 'noch ' + Math.floor(min / 60) + ' h ' + zwei(min % 60) + ' min';
}
function bannerStand() {
  if (zeit.modus === 'uhr' && zeit.bis) {
    const rest = zeit.bis - Date.now();
    return { links: (zeit.text ? zeit.text + ' bis ' : 'Bis ') + uhrzeit(new Date(zeit.bis)), rechts: rest > 0 ? restText(rest) : 'Zeit ist um',
      anteil: Math.max(0, Math.min(1, 1 - rest / (zeit.bis - zeit.ab || 1))), fertig: rest <= 0 };
  }
  if (zeit.modus === 'timer') {
    const t = BEAMER_FENSTER ? (letzterZustand && letzterZustand.timer) : { laeuft: !!tTakt, ende: tEnde };
    if (t && t.laeuft) return { links: 'Endet um ' + uhrzeit(new Date(t.ende)), rechts: '', anteil: 0 };
  }
  return null;
}

// Nur schreiben, was sich geändert hat: Jede Änderung stösst Beamer und Flyover an
function setze(el, html) { if (el.dataset.stand !== html) { el.dataset.stand = html; el.innerHTML = html; } }
function zeitZeichne() {
  const karte = $('timer-box'), jetzt = new Date();
  if (karte.dataset.modus !== zeit.modus) karte.dataset.modus = zeit.modus;
  karte.querySelectorAll('[data-modus]').forEach(b => { const an = b.dataset.modus === zeit.modus; b.classList.toggle('aktiv', an); b.setAttribute('aria-pressed', an); });
  karte.querySelectorAll('[data-blatt]').forEach(b => b.classList.toggle('aktiv', (b.dataset.blatt === '1') === zeit.blatt));
  karte.querySelectorAll('[data-zeige]').forEach(b => { b.classList.toggle('aktiv', zeit[b.dataset.zeige]); b.setAttribute('aria-pressed', zeit[b.dataset.zeige]); });

  setze($('sw-anzeige'), zehntel(dauerText(swStand())));
  setze($('sw-start'), zeit.sw.an ? ic('pause') + 'Pause' : ic('play') + (zeit.sw.bisher ? 'Weiter' : 'Start'));
  if ($('sw-runde').disabled === zeit.sw.an) $('sw-runde').disabled = !zeit.sw.an;
  const liste = $('sw-liste');
  const runden = zeit.sw.runden.map((t, i) => `<li><b>${i + 1}</b><span>${i ? '+ ' : ''}${dauerText(t - (zeit.sw.runden[i - 1] || 0))}</span><span>${dauerText(t)}</span></li>`).join('');
  if (liste.dataset.stand !== runden) { setze(liste, runden); liste.scrollTop = liste.scrollHeight; }

  setze($('u-datum'), datumText(jetzt));
  $('u-anzeige').hidden = zeit.blatt;
  $('u-blatt').hidden = !zeit.blatt;
  if (zeit.blatt) stelleBlatt($('u-blatt'), jetzt); else setze($('u-anzeige'), uhrzeit(jetzt, zeit.sekunden));
  $('u-anzeige').classList.toggle('lang', zeit.sekunden);

  const b = bannerStand(), banner = $('z-banner');
  banner.hidden = !b;
  if (b) {
    const [links, rechts] = banner.querySelectorAll('span');
    if (links.textContent !== b.links) links.textContent = b.links;
    if (rechts.textContent !== b.rechts) rechts.textContent = b.rechts;
    const breite = (b.anteil * 100).toFixed(1) + '%';
    if (banner.firstElementChild.style.width !== breite) banner.firstElementChild.style.width = breite;
    banner.classList.toggle('fertig', !!b.fertig);
  }
}

/* Flyover: Stoppuhr und Uhr; beim Timer übernimmt index.js */
function zeitKurz() { return zeit.modus === 'stoppuhr' ? dauerText(swStand()) : uhrzeit(new Date(), zeit.sekunden); }
function flyZeit(d) {
  const ziel = d.getElementById('fly-inhalt');
  if (zeit.modus === 'timer') {
    if (!ziel.querySelector('.timer-rahmen')) ziel.innerHTML = FLY_QUELLE.timer();
    return false;
  }
  if (!ziel.querySelector('.fly-zeit')) { ziel.innerHTML = '<div class="fly-zeit"></div>'; }
  const el = ziel.firstElementChild;
  if (el.dataset.art !== zeit.modus) {
    el.dataset.art = zeit.modus;
    delete el.dataset.stand;
    el.innerHTML = zeit.modus === 'uhr' ? '<div class="fly-datum"></div><div class="fly-uhr"></div><div class="fly-banner"></div>' : '';
  }
  if (zeit.modus === 'stoppuhr') { setze(el, zehntel(zeitKurz())); return true; }
  const jetzt = new Date(), b = bannerStand(), [datum, uhr, banner] = el.children;
  setze(datum, datumText(jetzt));
  if (zeit.blatt) stelleBlatt(uhr, jetzt); else setze(uhr, zeitKurz());
  // textContent: Der Bannertext ist frei eingegeben
  const text = b ? b.links + ' · ' + b.rechts : '';
  if (banner.textContent !== text) banner.textContent = text;
  return true;
}

/* Safari zeigt das Flyover als Video: dieselbe Uhr auf die Zeichenfläche */
function vpUhr(g, W, H, schrift) {
  const jetzt = new Date(), datum = datumText(jetzt), b = bannerStand();
  const oben = datum ? H * .18 : 0, unten = b ? H * .18 : 0, mitte = oben + (H - oben - unten) / 2;
  const zeile = (text, y, anteil) => { g.font = '700 ' + Math.round(H * anteil) + 'px ' + schrift; g.fillText(text, W / 2, y, W * .94); };
  if (datum) zeile(datum, H * .11, .08);
  if (b) zeile(b.links + ' · ' + b.rechts, H * .9, .08);
  if (!zeit.blatt) return zeile(zeitKurz(), mitte, Math.min(W * .2, H * .38) / H);
  const r = (H - oben - unten) * .46;
  g.save();
  g.translate(W / 2, mitte); g.scale(r / 100, r / 100); g.strokeStyle = g.fillStyle; g.lineCap = 'round';
  const strich = (grad, von, bis, breite) => {
    const a = grad * Math.PI / 180;
    g.lineWidth = breite; g.beginPath(); g.moveTo(von * Math.sin(a), -von * Math.cos(a)); g.lineTo(bis * Math.sin(a), -bis * Math.cos(a)); g.stroke();
  };
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 98, 0, 2 * Math.PI); g.stroke();
  for (let i = 0; i < 60; i++) strich(i * 6, i % 5 ? 91 : 84, 95, i % 5 ? 1 : 3);
  g.font = '700 16px ' + schrift;
  for (let i = 1; i <= 12; i++) g.fillText(i, 68 * Math.sin(i * Math.PI / 6), -68 * Math.cos(i * Math.PI / 6));
  const s = jetzt.getSeconds(), m = jetzt.getMinutes() + s / 60;
  strich((jetzt.getHours() % 12 + m / 60) * 30, 0, 45, 6); strich(m * 6, 0, 72, 4);
  if (zeit.sekunden) strich(s * 6, 0, 80, 1.5);
  g.restore();
}

/* Bedienung */
$('timer-box').querySelectorAll('[data-modus]').forEach(b => b.addEventListener('click', () => { zeit.modus = b.dataset.modus; zeitSpeichern(); flyPlane(); }));
$('timer-box').querySelectorAll('[data-blatt]').forEach(b => b.addEventListener('click', () => { zeit.blatt = b.dataset.blatt === '1'; zeitSpeichern(); }));
$('timer-box').querySelectorAll('[data-zeige]').forEach(b => b.addEventListener('click', () => { zeit[b.dataset.zeige] = !zeit[b.dataset.zeige]; zeitSpeichern(); }));
$('sw-start').addEventListener('click', swStartPause);
$('sw-reset').addEventListener('click', () => { zeit.sw = { an: false, seit: 0, bisher: 0, runden: [] }; zeitSpeichern(); });
$('sw-runde').addEventListener('click', () => { if (zeit.sw.an && zeit.sw.runden.length < 99) { zeit.sw.runden.push(swStand()); zeitSpeichern(); } });

$('u-text').value = zeit.text;
if (zeit.bis) $('u-bis').value = uhrzeit(new Date(zeit.bis));
$('u-text').addEventListener('input', () => { zeit.text = $('u-text').value.trim(); zeitSpeichern(); });
$('u-bis').addEventListener('change', () => {
  const roh = $('u-bis').value.trim();
  if (!roh) { zeit.bis = 0; return zeitSpeichern(); }
  const m = roh.match(/^(\d{1,2})[:.h]?(\d{2})$/) || roh.match(/^(\d{1,2})$/);
  if (!m || +m[1] > 23 || +(m[2] || 0) > 59) { zeit.bis = 0; zeitSpeichern(); return toast('Uhrzeit bitte so eingeben: 10:15'); }
  const d = new Date();
  d.setHours(+m[1], +(m[2] || 0), 0, 0);
  if (Date.now() - d > 12 * 3600e3) d.setDate(d.getDate() + 1);   // über Mitternacht
  $('u-bis').value = uhrzeit(d);
  if (d <= Date.now()) { zeit.bis = 0; zeitSpeichern(); return toast('Diese Uhrzeit ist schon vorbei.'); }
  zeit.bis = d.getTime(); zeit.ab = Date.now();
  ton();   // Ton freischalten, solange eine Eingabe vorliegt
  zeitSpeichern();
});

/* Signal zur «bis»-Zeit, nur im Kontrollfenster */
const uhrTon = $('uhr-ton');
[['', 'Kein Signal'], ...Object.entries(TIMER_TOENE).map(([id, [name]]) => [id, name])].forEach(([id, name]) => uhrTon.add(new Option(name, id)));
let uhrTonWahl = null;
try { uhrTonWahl = localStorage.getItem(SPEICHER + '-uhr-ton'); } catch (e) {}
uhrTon.value = uhrTonWahl === '' || TIMER_TOENE[uhrTonWahl] ? uhrTonWahl : 'gong';
uhrTon.addEventListener('change', () => {
  try { localStorage.setItem(SPEICHER + '-uhr-ton', uhrTon.value); } catch (e) {}
  if (uhrTon.value) TIMER_TOENE[uhrTon.value][1]();
});
let davor = Date.now();
function zeitTakt() {
  const jetzt = Date.now();
  if (!BEAMER_FENSTER && zeit.bis && davor < zeit.bis && jetzt >= zeit.bis && jetzt - zeit.bis < 60000 && uhrTon.value) TIMER_TOENE[uhrTon.value][1]();
  davor = jetzt;
  zeitZeichne();
  if (flyFenster && !flyFenster.closed && flyAnsicht === 'timer' && zeit.modus !== 'timer') flyZeit(flyFenster.document);
}
window.addEventListener('storage', e => { if (e.key === ZEIT_KEY) { zeit = zeitLaden(); zeitZeichne(); } });
setInterval(zeitTakt, 100);
zeitZeichne();
