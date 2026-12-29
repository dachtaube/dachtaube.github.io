/* Countdown für Umfrage und Wortwolke. meta/ende ist der Zeitpunkt, an dem die
   Eingabe schliesst; gesperrt wird dort von der Vorbereitungsseite. */
'use strict';
let countdownTakt = null;
const countdownText = ende => {
  const s = Math.max(0, Math.ceil((ende - Date.now()) / 1000));
  return 'noch ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

/* Beamer und Geräte: Restzeit unten in der Mitte */
function countdownZeige(ende) {
  clearInterval(countdownTakt);
  let el = document.getElementById('countdown');
  if (typeof ende !== 'number' || ende <= Date.now()) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'countdown';
    el.setAttribute('role', 'timer');
    el.style.cssText = 'position:fixed;left:50%;bottom:2.6rem;transform:translateX(-50%);z-index:40;padding:.35em .9em;border-radius:.5em;background:#1c1c1c;color:#fff;font:700 clamp(1.3rem,4vh,2.6rem) var(--sans);font-variant-numeric:tabular-nums;white-space:nowrap';
    document.body.appendChild(el);
  }
  const male = () => {
    el.textContent = countdownText(ende);
    if (Date.now() >= ende) { clearInterval(countdownTakt); el.remove(); }
  };
  male();
  countdownTakt = setInterval(male, 250);
}

/* Vorbereitungsseite: Knöpfe (data-s = Sekunden, 0 = aus), Restzeit, Schliessen am Ende */
let countdownWache = null;
function countdownSteuerung(ende, gesperrt, setze) {
  const teil = document.getElementById('countdown-wahl');
  clearInterval(countdownWache);
  const laeuft = typeof ende === 'number' && !gesperrt;
  teil.querySelectorAll('[data-s]').forEach(b => {
    b.onclick = () => {
      teil.dataset.dauer = b.dataset.s;
      setze(+b.dataset.s ? { gesperrt: false, ende: Date.now() + b.dataset.s * 1000 } : { ende: null });
    };
    b.setAttribute('aria-pressed', String(laeuft ? b.dataset.s === teil.dataset.dauer : b.dataset.s === '0'));
  });
  const rest = document.getElementById('countdown-rest');
  if (!laeuft) { rest.textContent = ''; return; }
  const pruefe = () => {
    rest.textContent = countdownText(ende);
    if (Date.now() >= ende) { clearInterval(countdownWache); setze({ gesperrt: true, ende: null }); }
  };
  countdownWache = setInterval(pruefe, 250);
  pruefe();
}
