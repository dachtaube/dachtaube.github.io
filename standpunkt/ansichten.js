/* Standpunkt-Linie – die Beamer-Ansichten als SVG, mit Animation
   zeichneAnsicht(svg, {ansicht, paare, erste, runde, links, rechts}) zeichnet
   und animiert nur, wenn sich Ansicht, Runde oder Frage ändern («marke»). */
'use strict';

const SV = (() => {
  const FARBEN = {   // Schrift, Nein, Ja, Mitte
    farbe: ['#ffffff', '#ffffff', '#1c1c1c', '#8fd3c3'],
    dunkel: ['#f2f2f2', '#f2f2f2', '#2fb3a6', '#8a8f94'],
    weiss: ['#1c1c1c', '#9a9a9a', '#146c68', '#b9ddd7']
  };
  const NAMEN = { farbe: ['Dunkel', 'Weiss'], dunkel: ['Grün', 'Weiss'], weiss: ['Grün', 'Grau'] };   // Ja, Nein
  let S, W, D, M;
  const X = v => 150 + v * 130;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const cl = t => Math.max(0, Math.min(1, t));
  const lerp = (a, b, t) => a + (b - a) * t;
  const esc = t => String(t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
  const T = (x, y, t, s = 28, a = 'middle', o = 1) => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="${a}" fill="${S}" opacity="${o}">${esc(t)}</text>`;
  const zaehle = (liste, v) => liste.filter(x => x === v).length;
  const enden = (d, y) => T(X(0), y, d.links, 40, 'start') + T(X(10), y, d.rechts, 40, 'end');
  const fuss = t => T(20, 685, t.toUpperCase(), 22, 'start', .9);

  function bilanz(d) {
    const auf = d.paare.filter(([a, b]) => b > a).length, ab = d.paare.filter(([a, b]) => b < a).length;
    return { auf, ab, gleich: d.paare.length - auf - ab };
  }
  const summe = d => { const b = bilanz(d); return `${b.auf} Richtung ${d.rechts} · ${b.ab} Richtung ${d.links} · ${b.gleich} unverändert`; };
  const personen = n => n + (n === 1 ? ' Person' : ' Personen');

  /* 1. Runde (alle Ansichten ausser Hügel): Punkte auf der Linie */
  function punkte(d, t) {
    const hoch = Math.max(1, ...d.erste.map(v => zaehle(d.erste, v)));
    const r = Math.min(22, 440 / hoch / 2.2), stand = {};
    let s = `<rect x="${X(0)}" y="560" width="1300" height="8" fill="${D}"/>` + enden(d, 625);
    d.erste.forEach((v, k) => {
      const i = stand[v] = (stand[v] ?? -1) + 1;
      const p = ease(cl((t - k * 25) / 500));
      s += `<circle cx="${X(v)}" cy="${560 - r - 8 - i * (2 * r + 6)}" r="${r * p}" fill="${D}"/>`;
    });
    return s + fuss(personen(d.erste.length));
  }

  const ANSICHTEN = {
    huegel: { dauer: d => d.runde === 2 ? 4200 : 1500, zeichne(d, t) {
      const erste = d.runde === 2 ? d.paare.map(p => p[0]) : d.erste;
      const zweite = d.paare.map(p => p[1]);
      const a = ease(cl(t / 1300)), b = d.runde === 2 ? ease(cl((t - 2200) / 1800)) : 0;
      const dichte = (liste, i) => liste.reduce((s, v) => s + Math.exp(-((i / 10 - v) ** 2) / 1.3), 0);
      const reihe = liste => Array.from({ length: 101 }, (_, i) => dichte(liste, i));
      const e = reihe(erste), z = d.runde === 2 ? reihe(zweite) : e;
      const mass = 440 / Math.max(.001, ...e, ...z);
      const pfad = werte => 'M' + werte.map((y, i) => `${X(i / 10).toFixed(1)},${(590 - y * mass).toFixed(1)}`).join(' L');
      let s = `<path d="${pfad(e.map((y, i) => lerp(y * a, z[i], b)))} L${X(10)},590 L${X(0)},590Z" fill="${D}"/>`;
      if (d.runde === 2 && t > 2200) s += `<path d="${pfad(e)}" fill="none" stroke="${W}" stroke-width="7" stroke-dasharray="16 12" opacity="${cl((t - 2200) / 500)}"/>`;
      s += `<rect x="${X(0)}" y="588" width="1300" height="6" fill="${D}"/>` + enden(d, 645);
      if (d.runde === 2) {
        s += T(20, 30, t > 2200 ? 'gestrichelt: vorher' : 'vorher', 28, 'start');
        if (t > 2200) s += T(20, 70, 'gefüllt: nachher', 28, 'start');
      }
      return s + fuss(d.runde === 2 && t > 3800 ? summe(d) : personen(erste.length));
    } },

    stroemung: { dauer: () => 3600, zeichne(d, t) {
      const art = v => v < 5 ? 0 : v === 5 ? 1 : 2, F = [W, M, D], N = [d.links, 'Mitte', d.rechts];
      const vor = [0, 1, 2].map(i => d.paare.filter(p => art(p[0]) === i).length);
      const nach = [0, 1, 2].map(i => d.paare.filter(p => art(p[1]) === i).length);
      const U = Math.min(36, 440 / Math.max(1, d.paare.length));
      const oben = (z, i) => 60 + z.slice(0, i).reduce((a, b) => a + b, 0) * U + i * 60;
      const p = ease(cl((t - 800) / 2200));
      let s = `<clipPath id="fluss"><rect x="400" y="0" width="${800 * p}" height="700"/></clipPath><g clip-path="url(#fluss)">`;
      const belegtV = [0, 0, 0], belegtN = [0, 0, 0];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const n = d.paare.filter(([a, b]) => art(a) === i && art(b) === j).length;
        if (!n) continue;
        const y = oben(vor, i) + belegtV[i] * U, z = oben(nach, j) + belegtN[j] * U, h = n * U;
        belegtV[i] += n; belegtN[j] += n;
        s += `<path d="M400 ${y}C800 ${y} 800 ${z} 1200 ${z}V${z + h}C800 ${z + h} 800 ${y + h} 400 ${y + h}Z" fill="${F[j]}" opacity="${i === j ? .45 : .82}"/>`;
      }
      s += '</g>';
      const o = cl((t - 2600) / 600);
      /* Beschriftungen: auch leere Gruppen nennen, aber nicht übereinander */
      for (let i = 0; i < 3; i++) {
        s += `<rect x="356" y="${oben(vor, i)}" width="44" height="${vor[i] * U}" fill="${F[i]}"/>` + T(336, oben(vor, i) + vor[i] * U / 2 + 13, `${N[i]} ${vor[i]}`, 38, 'end');
        s += `<g opacity="${o}"><rect x="1200" y="${oben(nach, i)}" width="44" height="${nach[i] * U}" fill="${F[i]}"/>` + T(1264, oben(nach, i) + nach[i] * U / 2 + 13, `${N[i]} ${nach[i]}`, 38, 'start') + '</g>';
      }
      return s + T(378, 30, 'vorher') + T(1222, 30, 'nachher', 28, 'middle', o) + fuss(o === 1 ? summe(d) : personen(d.paare.length));
    } },

    wege: { dauer: d => 2400 + Math.min(2000, d.paare.length * 110), zeichne(d, t) {
      const vor = d.paare.map(p => p[0]), nach = d.paare.map(p => p[1]);
      const takt = Math.min(110, 2000 / Math.max(1, d.paare.length));
      const sv = {}, sn = {};
      let s = '';
      [...d.paare].sort((p, q) => p[0] - q[0] || p[1] - q[1]).forEach(([a, b], k) => {
        const i = sv[a] = (sv[a] ?? -1) + 1, j = sn[b] = (sn[b] ?? -1) + 1;
        const na = zaehle(vor, a), nb = zaehle(nach, b);
        const x = X(a) + (i - (na - 1) / 2) * Math.min(26, 110 / na), z = X(b) + (j - (nb - 1) / 2) * Math.min(26, 110 / nb);
        const p = ease(cl((t - 600 - k * takt) / 1600)), c = b > a ? D : W, o = b === a ? .4 : 1;
        s += `<path d="M${x} 90C${x} 330 ${z} 270 ${z} 540" pathLength="1" fill="none" stroke="${c}" stroke-width="7" stroke-dasharray="1 2" stroke-dashoffset="${1 - p}" opacity="${p ? o : 0}"/><circle cx="${x}" cy="90" r="11" fill="${D}"/>`;
        if (p === 1) s += `<circle cx="${z}" cy="540" r="11" fill="${D}"/>`;
      });
      const b = bilanz(d), fertig = t >= this.dauer(d) - 200;
      return s + T(20, 100, 'vorher', 28, 'start') + T(20, 550, 'nachher', 28, 'start') + enden(d, 625)
        + fuss(fertig ? `${(NAMEN[d.darstellung] || NAMEN.farbe)[0]}: ${b.auf} Richtung ${d.rechts} · ${(NAMEN[d.darstellung] || NAMEN.farbe)[1]}: ${b.ab} Richtung ${d.links} · Blass: ${b.gleich} unverändert` : personen(d.paare.length));
    } },

    kometen: { dauer: () => 4800, zeichne(d, t) {
      const n = d.paare.length, r = Math.max(9, Math.min(22, 260 / Math.max(1, n)));
      let s = `<rect x="${X(0)}" y="580" width="1300" height="8" fill="${D}"/>` + enden(d, 645);
      d.paare.forEach(([a, b], k) => {
        const y = 70 + ((k * .618034) % 1) * 470;   // gleichmässig verteilt, unabhängig von der Anzahl
        const p = ease(cl((t - 1400 - (k % 6) * 150) / 2000)), x = lerp(X(a), X(b), p);
        const da = cl((t - k * Math.min(40, 900 / n)) / 300);
        if (a !== b && p > 0) s += `<path d="M${X(a)} ${y}L${x} ${y - r + 2}V${y + r - 2}Z" fill="${W}" opacity=".75"/>`;
        s += `<circle cx="${x}" cy="${y}" r="${r * da}" fill="${D}"/>`;
      });
      return s + T(20, 30, t < 1400 ? 'vorher' : t > 4200 ? 'nachher' : '', 28, 'start')
        + fuss(t > 4200 ? 'Der Schweif zeigt, woher der Punkt kommt · ' + summe(d) : personen(n));
    } }
  };

  const laufend = new WeakMap();
  function zeichne(svg, d) {
    const nurPunkte = d.runde !== 2 && d.ansicht !== 'huegel';
    const a = nurPunkte ? { dauer: () => 1400, zeichne: punkte } : ANSICHTEN[d.ansicht];
    const marke = [d.ansicht, d.runde, d.links, d.rechts, d.marke].join('|');   // Farbwechsel ohne neue Animation
    let z = laufend.get(svg);
    if (!z || z.marke !== marke) {
      if (z) cancelAnimationFrame(z.raf);
      z = { marke, start: null };
      laufend.set(svg, z);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) z.start = -1e9;
    }
    z.d = d; z.a = a;
    cancelAnimationFrame(z.raf);
    const schritt = jetzt => {
      if (z.start === null) z.start = jetzt;
      const dauer = z.a.dauer(z.d), t = Math.min(dauer, jetzt - z.start);
      [S, W, D, M] = FARBEN[z.d.darstellung] || FARBEN.farbe;
      svg.innerHTML = z.a.zeichne(z.d, t);
      if (t < dauer) z.raf = requestAnimationFrame(schritt);
    };
    z.raf = requestAnimationFrame(schritt);
  }
  const vergiss = svg => { const z = laufend.get(svg); if (z) cancelAnimationFrame(z.raf); laufend.delete(svg); };
  return { zeichne, vergiss };
})();
