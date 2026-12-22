/* Teilnahmeseite – gemeinsam für Standpunkt-Linie und Brief an mich:
   Verbindungsstatus, Meldung, QR-Code (Ecke und gross). */
'use strict';
const $ = id => document.getElementById(id);
const param = new URLSearchParams(location.search);
const beamer = param.get('beamer') === '1';
document.body.classList.toggle('beamer', beamer);
const imRaum = ABLAUF.has('raum');   // im Ablauf eingebettet: keine Beitritts-Bühne, QR-Code führt in den Raum

function beiStatus(text, ok) {
  $('status').firstElementChild.textContent = text;
  $('status').classList.toggle('aus', !ok);
}
function melde(text) {
  $('meldung').hidden = false;
  $('inhalt').hidden = true;
  $('meldung').firstElementChild.textContent = text;
}
function zeigeDarstellung(meta) {
  for (const k of ['weiss', 'dunkel']) document.body.classList.toggle('m-' + k, meta.darstellung === k);
}
function zeigeInhalt() {
  $('meldung').hidden = true;
  $('inhalt').hidden = false;
}

/* qr: {link, code, titel, beschreibung} */
let qr = null;
function zeigeQrEcke(an) {
  const e = $('qr-ecke');
  if (an && !e.querySelector('img')) e.prepend(qrBildFuer(qr.link, qr.beschreibung));
  let c = e.querySelector('.eck-code');
  if (qr.code && !c) {
    c = document.createElement('div');
    c.className = 'eck-code';
    c.append(kurzcodeAdresse(), codeFett(qr.code));
    e.appendChild(c);
  }
  e.hidden = !an;
  document.body.style.setProperty('--qr-platz', an ? (e.offsetWidth + 16) + 'px' : '0px');
}
function zeigeGross() {
  if (!qr) return;
  $('overlay-titel').textContent = qr.titel;
  $('overlay-bild').replaceChildren(qrBildFuer(qr.link, qr.beschreibung));
  $('overlay-link').textContent = qr.link;
  $('overlay').classList.toggle('mit-code', !!qr.code);
  $('overlay-code').hidden = !qr.code;
  $('overlay-code').textContent = '';
  if (qr.code) $('overlay-code').append('Code auf ' + kurzcodeAdresse(), codeFett(qr.code));
  $('overlay').classList.add('offen');
}
$('qr-btn').addEventListener('click', zeigeGross);
$('qr-ecke').addEventListener('click', zeigeGross);
$('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
