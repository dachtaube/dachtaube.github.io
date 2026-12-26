/* Wird vor dem Skript der Seite geladen; eigene Datei, damit auch Seiten ohne gemeinsam.js sie nutzen. */
'use strict';

/* ── Beamer: Knopf «Vollbild» ─────────────────────────────
   Jedes Beamer-Fenster hat genau diesen einen Knopf (auch Taste F). Er blendet
   sich nach drei Sekunden ohne Maus oder Taste aus; alles andere wird auf der
   Vorbereitungsseite gesteuert. Eingebettet (Ablauf) zählt das Fenster aussen. */
document.addEventListener('DOMContentLoaded', () => {
  const eingebettet = window.parent !== window;
  if (!document.body.classList.contains('beamer') && !/[?&](beamer|b)=1(&|$)/.test(location.search)) return;
  const regen = ['pointermove', 'pointerdown', 'keydown'];
  if (eingebettet) {                       // Bewegung nach aussen melden
    regen.forEach(e => addEventListener(e, () => parent.postMessage({ typ: 'zeiger' }, location.origin), { passive: true }));
    return;
  }
  const el = document.documentElement;
  if (!el.requestFullscreen && !el.webkitRequestFullscreen) return;
  const stil = document.createElement('style');
  stil.textContent = '#vollbild-knopf{position:fixed;left:16px;bottom:16px;z-index:90;display:flex;align-items:center;gap:.5em;min-height:2.8rem;padding:.4em 1em;font:700 1rem var(--sans,"IBM Plex Sans",sans-serif);color:#1c1c1c;background:#fff;border:2px solid #1c1c1c;border-radius:.45em;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .4s}'
    + '#vollbild-knopf.da,#vollbild-knopf:focus-visible{opacity:1;pointer-events:auto}'
    + '#vollbild-knopf i{width:1.1em;height:1.1em;background:currentColor;-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat;--i:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'black\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5\'/%3E%3C/svg%3E")}'
    + 'html.ruht,html.ruht body{cursor:none}';
  document.head.appendChild(stil);
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.id = 'vollbild-knopf';
  knopf.title = 'Vollbild ein/aus (Taste F)';
  knopf.innerHTML = '<i aria-hidden="true"></i>Vollbild';
  const umschalten = () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r) r.catch(() => {}); }
  };
  knopf.addEventListener('click', e => { e.stopPropagation(); umschalten(); knopf.blur(); });
  knopf.addEventListener('dblclick', e => e.stopPropagation());
  document.body.appendChild(knopf);
  let ruhe = null;
  const wach = () => {
    knopf.classList.add('da');
    el.classList.remove('ruht');
    clearTimeout(ruhe);
    ruhe = setTimeout(() => { knopf.classList.remove('da'); el.classList.add('ruht'); }, 3000);
  };
  regen.forEach(e => addEventListener(e, wach, { passive: true }));
  addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.typ === 'zeiger') wach(); });
  addEventListener('keydown', e => {
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.defaultPrevented && !window.vollbildUmschalten && !e.target.closest('input,textarea,select')) umschalten();
  });
  wach();
});
