/* Umfrage – Darstellung von Skala und Schätzfrage (Beamer und Geräte) */
'use strict';

/* Säulen je Stufe, darunter Zahlen, Enden und Durchschnitt */
function zeichneSaeulen(box, liste, meta) {
  const max = Math.max(1, ...liste.map(([, o]) => stimmenVon(o)));
  const el = (klasse, text) => { const e = document.createElement('div'); e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
  const saeulen = el('saeulen'), achse = el('achse'), enden = el('enden');
  liste.forEach(([, o]) => {
    const n = stimmenVon(o), s = el('saeule'), i = document.createElement('i');
    i.style.height = (n / max * 100) + '%';
    const raum = el('raum');
    raum.appendChild(i);
    s.append(el('wert', n), raum);
    saeulen.appendChild(s);
    achse.appendChild(el('stufe', o.text));
  });
  enden.append(el('', meta.links || ''), el('', meta.rechts || ''));
  box.append(saeulen, achse, enden);
}
function durchschnitt(liste) {
  let n = 0, summe = 0;
  liste.forEach(([, o]) => { const z = stimmenVon(o); n += z; summe += z * (Number(o.text) || 0); });
  return n ? (summe / n).toLocaleString('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : null;
}

/* Schätzungen als Punkte auf dem Zahlenstrahl, mit Auflösung als Marke */
function zeichnePunkte(box, werte, loesung) {
  const alle = loesung === null ? werte : werte.concat(loesung);
  let von = Math.min(...alle), bis = Math.max(...alle);
  if (von === bis) { von -= 1; bis += 1; }
  const roh = (bis - von) / 5, zehner = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 5, 10].map(f => f * zehner).find(s => s >= roh);
  von = Math.floor(von / schritt) * schritt; bis = Math.ceil(bis / schritt) * schritt;
  const X = v => 40 + (v - von) / (bis - von) * 920;
  const faecher = new Map();
  werte.forEach(v => { const k = Math.round((X(v) - 40) / 24); if (!faecher.has(k)) faecher.set(k, []); faecher.get(k).push(v); });
  const hoch = Math.max(1, ...Array.from(faecher.values(), l => l.length));
  const r = Math.min(11, 190 / hoch / 2.2);
  let s = '<rect x="40" y="300" width="920" height="5"/>';
  faecher.forEach((l, k) => l.forEach((v, i) => { s += '<circle cx="' + (40 + k * 24) + '" cy="' + (300 - r - 5 - i * (2 * r + 3)) + '" r="' + r + '"/>'; }));
  for (let v = von, i = 0; v <= bis + schritt / 2 && i < 20; v += schritt, i++) s += '<text x="' + X(v) + '" y="336" font-size="22">' + zahlText(+v.toPrecision(12)) + '</text>';
  if (loesung !== null) {
    const x = X(loesung), t = zahlText(loesung), b = Math.max(110, t.length * 18 + 40), links = Math.max(0, Math.min(1000 - b, x - b / 2));
    s += '<rect class="marke" x="' + (x - 3) + '" y="50" width="6" height="255"/><rect class="marke" x="' + links + '" y="6" width="' + b + '" height="50" rx="10"/>'
      + '<text class="auf-marke" x="' + (links + b / 2) + '" y="41" font-size="30">' + t + '</text>';
  }
  const h = document.createElement('div');
  h.innerHTML = '<svg class="strahl" viewBox="0 0 1000 345" role="img" aria-label="Schätzungen">' + s + '</svg>';   // nur Zahlen
  box.appendChild(h.firstChild);
}
