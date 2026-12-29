'use strict';
/* Beitritt mit Kurzcode: führt direkt zur Sitzung (Feedbackboard, Umfrage, …) */
const eingabe = document.getElementById('code-eingabe');
const meldung = document.getElementById('code-meldung');
const knopf = document.getElementById('code-btn');

async function tritBei() {
  const code = kurzcodeNormal(eingabe.value);
  meldung.textContent = '';
  if (!code) { eingabe.focus(); meldung.textContent = 'Bitte Code eingeben.'; return; }
  if (!istKurzcode(code)) {
    eingabe.focus();
    meldung.textContent = code.length !== KURZCODE_LAENGE
      ? 'Der Code hat ' + KURZCODE_LAENGE + ' Zeichen.'
      : 'Diesen Code gibt es nicht. Ein Code enthält kein 0, O, 1, I oder L.';
    return;
  }
  knopf.disabled = true;
  meldung.textContent = 'Suche …';
  try {
    const ziel = await loeseKurzcode(code);
    if (ziel) { location.href = ziel; return; }
    meldung.textContent = 'Diesen Code gibt es nicht (mehr). Bitte nochmals prüfen.';
  } catch (e) {
    meldung.textContent = 'Keine Verbindung. Bitte nochmals versuchen.';
  }
  knopf.disabled = false;
  eingabe.focus();
}

document.getElementById('beitritt').addEventListener('submit', e => { e.preventDefault(); tritBei(); });
eingabe.addEventListener('input', () => { meldung.textContent = ''; });

/* Zurück-Taste nach dem Beitritt: Seite kommt aus dem Zwischenspeicher, Knopf wieder freigeben */
addEventListener('pageshow', e => { if (e.persisted) { knopf.disabled = false; meldung.textContent = ''; } });

/* Direkt mit Code in der Adresse, z. B. dachtaube.github.io/#K7M3P */
let hash = location.hash.slice(1);
try { hash = decodeURIComponent(hash); } catch (e) { /* ungültige Kodierung: so lassen */ }
const ausAdresse = kurzcodeNormal(hash);
if (istKurzcode(ausAdresse)) { eingabe.value = ausAdresse; tritBei(); }

/* Reiter: zeigt nur die Kacheln einer Gruppe; «Alle» zeigt alle */
const reiter = document.getElementById('reiter');
const mehrRechts = () => reiter.classList.toggle('mehr', reiter.scrollLeft + reiter.clientWidth < reiter.scrollWidth - 1);
/* Die Kacheln sind in jeder Gruppe so hoch wie unter «Alle»: zuerst alle zeigen, messen, dann filtern */
function filtere() {
  const raster = document.querySelector('main');
  const kacheln = [...raster.querySelectorAll('.kachel')];
  const gruppe = reiter.querySelector('[aria-pressed=true]').dataset.zeige;
  raster.style.gridAutoRows = '';
  kacheln.forEach(k => { k.hidden = false; });
  if (!gruppe) return;
  const hoehe = kacheln[0].getBoundingClientRect().height;
  raster.style.gridAutoRows = hoehe + 'px';
  kacheln.forEach(k => { k.hidden = !(k.dataset.gruppe || '').split(' ').includes(gruppe); });
}
function zeigeReiter(wahl) {
  reiter.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === wahl)));
  filtere();
}
/* Beim Zusammenstellen eines Ablaufs stehen zuerst wieder alle Kacheln da */
document.getElementById('ablauf-knopf').addEventListener('click', () => {
  zeigeReiter(reiter.querySelector('[data-zeige=""]'));
  reiter.scrollLeft = 0;
});
reiter.addEventListener('click', e => {
  const wahl = e.target.closest('button');
  if (!wahl) return;
  zeigeReiter(wahl);
  wahl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
reiter.addEventListener('scroll', mehrRechts, { passive: true });
addEventListener('resize', () => { mehrRechts(); filtere(); });
document.fonts.ready.then(() => { mehrRechts(); filtere(); });
