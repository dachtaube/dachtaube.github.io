/* Gruppen im Sitzplan: Plätze mit einer Gruppe anmalen oder Sitznachbarn zusammenfassen.
   Liegt neben der Sitzordnung (k.tischgruppen) und verändert sie nicht. */
const TG_FARBEN = [['#14306e', '#b3c4f5'], ['#b3541e', '#f7c29c'], ['#1f7a3f', '#a8dfb8'], ['#7b2d8e', '#d6b5e8'],
  ['#b3123f', '#f5adc0'], ['#4a4a4a', '#c9c9c9'], ['#7a5c00', '#f2da7e'], ['#0b5d66', '#d3f1ee']];
const tgFarbe = i => TG_FARBEN[i % TG_FARBEN.length];
let tgMalen = false, tgGruppe = 0, tgStrich = null;

/* Gruppen, wie sie gerade unter «Gruppen bilden» stehen */
function tgAusAnzeige() {
  return (druckGruppen()[0] || { gruppen: [] }).gruppen.map(g => g.namen);
}

/* Gruppenpuzzle: jede Phase hat eigene Plätze. «sitz» gehört zur gezeigten Phase, «andere» zur anderen. */
function tgPuzzleGruppen(p, phase) {
  return phase === 'stamm' ? p.gruppen.map(g => g.map(x => x.n))
    : p.themen.map((thema, t) => p.gruppen.flatMap(g => g.filter(x => x.t === t).map(x => x.n)));
}
// Expertengruppen heissen wie ihr Thema A, B, C, alle anderen 1, 2, 3
const tgName = (t, i) => t.phase === 'experten' ? BUCHSTABEN[i] : String(i + 1);
function tgPhaseAngleichen(k) {
  const t = k.tischgruppen, p = k.puzzle;
  if (!t || !t.phase || !p || t.phase === p.ansicht) return;
  [t.sitz, t.andere] = [t.andere, t.sitz];
  t.phase = p.ansicht;
  t.gruppen = tgPuzzleGruppen(p, t.phase);
  tgGruppe = tgNaechste(t, 0);
}
// Neu gemischt: Die angemalten Flächen bleiben, die neuen Namen setzen sich hinein
function tgPuzzleNeu(k, alt) {
  const t = k.tischgruppen;
  if (!t || !t.phase || !alt) return;
  const besetze = (sitz, phase) => {
    const frueher = tgPuzzleGruppen(alt, phase), rest = tgPuzzleGruppen(k.puzzle, phase).map(g => g.slice());
    return Object.fromEntries(Object.keys(sitz)
      .map(p => [p, (rest[frueher.findIndex(g => g.includes(sitz[p]))] || []).shift()]).filter(x => x[1]));
  };
  t.sitz = besetze(t.sitz, t.phase);
  t.andere = besetze(t.andere, t.phase === 'stamm' ? 'experten' : 'stamm');
  t.gruppen = tgPuzzleGruppen(k.puzzle, t.phase);
  tgPhaseAngleichen(k);
}
const tgGesetzt = (t, i) => Object.values(t.sitz).filter(n => t.gruppen[i].includes(n)).length;
const tgIndex = (t, name) => t.gruppen.findIndex(g => g.includes(name));
// Nächste Gruppe, der noch Plätze fehlen
function tgNaechste(t, ab) {
  for (let n = 0; n < t.gruppen.length; n++) { const i = (ab + n) % t.gruppen.length; if (tgGesetzt(t, i) < t.gruppen[i].length) return i; }
  return ab;
}

function tgStarte() {
  const k = kl(), gruppen = tgAusAnzeige();
  if (!gruppen.length) return toast('Zuerst Gruppen bilden.');
  if (!k.plaetze.length) return toast('Setz zuerst Tische im Raum.');
  if (k.gruppenArt === 'puzzle') {
    const p = k.puzzle, t = k.tischgruppen;
    const passt = t && t.phase && JSON.stringify(t.gruppen) === JSON.stringify(tgPuzzleGruppen(p, t.phase));
    if (passt) t.an = true;
    else k.tischgruppen = { gruppen: tgPuzzleGruppen(p, p.ansicht), sitz: {}, an: true, phase: p.ansicht, andere: {} };
    tgPhaseAngleichen(k);
  } else {
    const t = k.tischgruppen, gleich = t && !t.phase && JSON.stringify(t.gruppen) === JSON.stringify(gruppen);
    k.tischgruppen = { gruppen, sitz: gleich ? t.sitz : {}, an: true };
  }
  if (bearbeiten) schalteBearbeiten(false);
  tgMalen = true;
  tgGruppe = tgNaechste(k.tischgruppen, 0);
  speichere(); zeichne();
  $('plan-box').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* Ein Platz beim Anmalen: setzt die nächste Person der Gruppe hin oder nimmt sie weg */
function tgMale(p) {
  const k = kl(), t = k.tischgruppen;
  if (!k.plaetze.includes(p)) return;
  const da = t.sitz[p], eigene = da !== undefined && tgIndex(t, da) === tgGruppe;
  if (tgStrich.weg === null) tgStrich.weg = eigene;
  if (tgStrich.weg) { if (eigene) delete t.sitz[p]; else return; }
  else {
    if (eigene) return;
    const sitzt = new Set(Object.values(t.sitz));
    const name = t.gruppen[tgGruppe].find(n => !sitzt.has(n));
    if (!name) { if (!tgStrich.voll) toast('Gruppe ' + tgName(t, tgGruppe) + ' sitzt schon vollständig.'); tgStrich.voll = true; return; }
    t.sitz[p] = name;
  }
  speichere(); zeichne();
}
function tgEnde() {
  if (!tgStrich) return;
  const t = kl().tischgruppen;
  // Nach dem Strich zur nächsten offenen Gruppe springen
  if (!tgStrich.weg && t && tgGesetzt(t, tgGruppe) >= t.gruppen[tgGruppe].length) { tgGruppe = tgNaechste(t, tgGruppe); zeichne(); }
  tgStrich = null;
}
const tgZelle = ev => { const e = document.elementFromPoint(ev.clientX, ev.clientY); return e && e.closest('#raster .zelle.platz'); };
$('raster').addEventListener('pointerdown', ev => {
  if (!tgMalen || !gpAktiv(kl()) || imBeamer()) return;
  const z = tgZelle(ev);
  if (!z) return;
  ev.preventDefault();
  if (z.hasPointerCapture && z.hasPointerCapture(ev.pointerId)) z.releasePointerCapture(ev.pointerId);
  tgStrich = { weg: null };
  tgMale(z.dataset.key);
});
document.addEventListener('pointermove', ev => { if (tgStrich) { const z = tgZelle(ev); if (z) tgMale(z.dataset.key); } });
['pointerup', 'pointercancel'].forEach(e => document.addEventListener(e, tgEnde));

/* Sitznachbarn: nah beieinander Sitzende zusammenfassen, niemand zügelt */
function tgNachbarGruppen(sitz, groesse) {
  const leute = Object.entries(sitz).map(([p, n]) => { const [r, c] = koord(p); return { p, n, x: c, y: r * 1.5 }; });
  const anzahl = Math.max(1, Math.floor(leute.length / groesse));
  const weg = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const zu = (g, a) => g.reduce((s, b) => s + weg(a, b), 0) / g.length;
  let beste = null, bester = Infinity;
  for (let v = 0; v < 300; v++) {
    const frei = mische([...leute]), gruppen = [];
    for (let i = 0; i < anzahl; i++) {
      // Am Rand beginnen: die Person, die am weitesten von der Mitte der Übrigen sitzt
      const mitte = { x: frei.reduce((s, a) => s + a.x, 0) / frei.length, y: frei.reduce((s, a) => s + a.y, 0) / frei.length };
      const start = v % 2 ? 0 : frei.reduce((m, a, j) => weg(a, mitte) > weg(frei[m], mitte) ? j : m, 0);
      const g = frei.splice(start, 1);
      while (g.length < groesse && frei.length) {
        let j = 0;
        frei.forEach((a, n) => { if (Math.min(...g.map(b => weg(a, b))) + zu(g, a) / 10 < Math.min(...g.map(b => weg(frei[j], b))) + zu(g, frei[j]) / 10) j = n; });
        g.push(frei.splice(j, 1)[0]);
      }
      gruppen.push(g);
    }
    frei.forEach(a => gruppen.reduce((m, g) => zu(g, a) + g.length * .3 < zu(m, a) + m.length * .3 ? g : m).push(a));
    const wert = gruppen.reduce((s, g) => s + g.reduce((t, a, i) => t + g.slice(i + 1).reduce((u, b) => u + weg(a, b) ** 2, 0), 0), 0);
    if (wert < bester) { bester = wert; beste = gruppen; }
  }
  // Nummern von vorne nach hinten, links nach rechts
  return beste.sort((a, b) => Math.min(...a.map(p => p.y * 100 + p.x)) - Math.min(...b.map(p => p.y * 100 + p.x)));
}
function tgSitznachbarn() {
  const k = kl(), da = new Set(anwesend());
  const sitz = Object.fromEntries(Object.entries(k.plan).filter(([p, n]) => da.has(n) && k.plaetze.includes(p)));
  if (!Object.keys(sitz).length) return toast('Zuerst den Sitzplan mischen: Noch sitzt niemand.');
  const g = zahl($('gruppengroesse').value, 2, 20, 3);
  $('gruppengroesse').value = g;
  const gruppen = tgNachbarGruppen(sitz, g).map(gr => gr.map(a => a.n));
  k.tischgruppen = { gruppen, sitz, an: true };
  tgMalen = false;
  if (bearbeiten) schalteBearbeiten(false);
  $('gruppen').replaceChildren(...gruppen.map((gr, i) => {
    const d = element('div', 'gruppe');
    d.append(element('b', '', 'Gruppe ' + (i + 1)), ...gr.map(n => element('span', '', n)));
    return d;
  }));
  speichere(); zeichne(); planeZustand();
  const ohne = da.size - Object.keys(sitz).length;
  if (ohne) toast(ohne + (ohne === 1 ? ' Person hat' : ' Personen haben') + ' keinen Platz und fehlt in den Gruppen.');
}

/* Rahmen: erst alle Flächen einer Gruppe mit dickem Rand, dann dieselben ohne Rand darüber.
   So bleibt nur der äussere Umriss, ohne Stufen und Kerben. */
function tgRahmen() {
  const huelle = $('raster-huelle'), raster = $('raster'), k = kl();
  let svg = huelle.querySelector('.tg-svg');
  if (!gpAktiv(k) || bearbeiten || !raster.clientWidth) { if (svg) svg.remove(); return; }
  const NS = 'http://www.w3.org/2000/svg';
  if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.classList.add('tg-svg'); svg.setAttribute('aria-hidden', 'true'); huelle.prepend(svg); }
  const t = k.tischgruppen, lp = document.body.classList.contains('sicht-lp');
  const b = raster.clientWidth / k.spalten, h = b * 2 / 3;
  // Rahmen bleibt innerhalb der eigenen Plätze, damit sich Nachbargruppen nicht berühren
  const rand = Math.max(2, Math.min(5, b * .045)), innen = rand + 1.5;
  // viewBox statt fester Grösse: die Zeichnung schrumpft beim Einpassen mit und hält den Plan nicht breit
  svg.setAttribute('viewBox', '0 0 ' + raster.clientWidth + ' ' + raster.clientHeight);
  svg.replaceChildren();
  const neu = (tag, attr) => { const e = document.createElementNS(NS, tag); Object.entries(attr).forEach(([a, w]) => e.setAttribute(a, w)); svg.appendChild(e); return e; };
  const marken = [];
  t.gruppen.forEach((gruppe, i) => {
    const orte = Object.keys(t.sitz).filter(p => gruppe.includes(t.sitz[p]))
      .map(p => { const [r, c] = koord(p); return lp ? [k.reihen - 1 - r, k.spalten - 1 - c] : [r, c]; })
      .sort((a, c) => a[0] - c[0] || a[1] - c[1]);
    if (!orte.length) return;
    const hat = new Set(orte.map(o => o.join()));
    const flaechen = [];
    const flaeche = (r, c, nr, nc) => flaechen.push({ x: c * b + innen, y: r * h + innen, width: nc * b - 2 * innen, height: nr * h - 2 * innen });
    orte.forEach(([r, c]) => {
      flaeche(r, c, 1, 1);
      const re = hat.has([r, c + 1].join()), un = hat.has([r + 1, c].join());
      if (re) flaeche(r, c, 1, 2);
      if (un) flaeche(r, c, 2, 1);
      if (re && un && hat.has([r + 1, c + 1].join())) flaeche(r, c, 2, 2);
    });
    const [dunkel, hell] = tgFarbe(i);
    // Je Gruppe ein einziger Pfad: sonst zeichnen sich an den Nahtstellen kleine Stufen ab
    const d = flaechen.map(f => `M${f.x} ${f.y}h${f.width}v${f.height}h${-f.width}z`).join('');
    neu('path', { d, fill: dunkel, stroke: dunkel, 'stroke-width': 2 * rand, 'stroke-linejoin': 'round' });
    neu('path', { d, fill: hell });
    // Jedes zusammenhängende Stück bekommt die Nummer, auch wenn die Gruppe im Raum geteilt ist
    const offen = new Set(hat);
    orte.forEach(([r, c]) => {
      if (!offen.has([r, c].join())) return;
      marken.push({ i, x: c * b, y: r * h });
      const stapel = [[r, c]];
      offen.delete([r, c].join());
      while (stapel.length) {
        const [y, x] = stapel.pop();
        [[y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]].forEach(o => { if (offen.delete(o.join())) stapel.push(o); });
      }
    });
  });
  const radius = Math.max(8, Math.min(20, h * .17));
  marken.forEach(m => {
    neu('circle', { cx: m.x + radius * .55, cy: m.y + radius * .55, r: radius, fill: tgFarbe(m.i)[0] });
    neu('text', { x: m.x + radius * .55, y: m.y + radius * .55, fill: '#fff', 'font-size': radius * 1.15, 'font-weight': 700, 'text-anchor': 'middle', 'dominant-baseline': 'central' }).textContent = tgName(t, m.i);
  });
}

/* Bedienung im Kontrollfenster */
function tgBedienung() {
  const k = kl(), t = k.tischgruppen, an = gpAktiv(k);
  document.body.classList.toggle('tg', an);
  document.body.classList.toggle('tg-malen', an && tgMalen);
  $('tg-wahl').hidden = !t;
  $('tg-wahl').querySelectorAll('[data-tg]').forEach(b => b.classList.toggle('aktiv', (b.dataset.tg === '1') === an));
  $('tg-box').hidden = !an || bearbeiten;
  if (!an) return;
  $('plan-datum').textContent = t.phase ? (t.phase === 'stamm' ? 'Stammgruppen' : 'Expertengruppen') : 'Gruppen';
  $('tg-phase').hidden = !t.phase || !k.puzzle;
  $('tg-phase').querySelectorAll('[data-tgphase]').forEach(b => b.classList.toggle('aktiv', b.dataset.tgphase === t.phase));
  $('tg-chips').hidden = $('tg-leeren').hidden = $('tg-fertig').hidden = !tgMalen;
  $('tg-aendern').hidden = tgMalen;
  $('tg-hinweis').textContent = tgMalen
    ? 'Gruppe wählen, dann Plätze antippen oder darüberstreichen. Die Namen füllen sich selbst, nochmals antippen nimmt sie weg.'
    : Object.keys(t.sitz).length ? 'Die Sitzordnung bleibt gespeichert.' : 'Noch sind keine Plätze angemalt: «Plätze ändern» antippen.';
  $('tg-chips').replaceChildren(...t.gruppen.map((gr, i) => {
    const n = tgGesetzt(t, i), c = element('button', 'tg-chip' + (i === tgGruppe ? ' aktiv' : ''));
    c.type = 'button';
    c.setAttribute('aria-pressed', i === tgGruppe);
    c.title = gr.join(', ');
    c.style.setProperty('--hell', tgFarbe(i)[1]);
    c.style.setProperty('--dunkel', tgFarbe(i)[0]);
    c.append(element('span', 'tg-nr', tgName(t, i)), element('span', '', n === gr.length ? '✓' : n + '/' + gr.length));
    c.addEventListener('click', () => { tgGruppe = i; zeichne(); });
    return c;
  }));
  const offen = t.gruppen[tgGruppe];
  $('tg-namen').hidden = !tgMalen;
  $('tg-namen').textContent = offen ? 'Gruppe ' + tgName(t, tgGruppe) + ': ' + offen.join(', ') : '';
}

$('tg-wahl').addEventListener('click', e => {
  const b = e.target.closest('[data-tg]');
  if (!b) return;
  kl().tischgruppen.an = b.dataset.tg === '1';
  tgMalen = false; auswahl = null;
  if (bearbeiten) schalteBearbeiten(false);
  speichere(); zeichne();
});
$('tg-fertig').addEventListener('click', () => { tgMalen = false; zeichne(); });
$('tg-aendern').addEventListener('click', () => { tgMalen = true; tgGruppe = tgNaechste(kl().tischgruppen, 0); zeichne(); });
$('tg-phase').querySelectorAll('[data-tgphase]').forEach(b => b.addEventListener('click', () => waehlePhase(b.dataset.tgphase)));
$('tg-leeren').addEventListener('click', () => { kl().tischgruppen.sitz = {}; tgGruppe = 0; speichere(); zeichne(); });
$('tg-verteilen').addEventListener('click', tgStarte);
$('wer-wahl').addEventListener('click', e => {
  const b = e.target.closest('[data-wer]');
  if (!b) return;
  kl().sitznachbarn = b.dataset.wer === 'sn';
  if (!kl().sitznachbarn) kl().gedaechtnis.neu = b.dataset.wer === 'neu';
  speichere(); zeigeGruppenArt();
});
new ResizeObserver(tgRahmen).observe($('raster'));
zeigeGruppenArt(); zeichne();
