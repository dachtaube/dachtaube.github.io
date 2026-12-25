/* Vorlage weitergeben: der vorbereitete Inhalt reist im Link
   ─────────────────────────────────────────────────────────
   Wird vor dem Skript der Vorbereitungsseite geladen. Der Inhalt steht hinter
   dem «#» der Adresse (gepackt), er geht an keinen Server und braucht keine
   Datenbank. Antworten und Steuerungs-Schlüssel sind nie dabei.
   Die Seite braucht toast() und die Klassen .btn und .ic.

   vorlageKnopf({ tool, zeile | karte, holen, dabei, nicht })
   vorlageEmpfang(tool, pruefen, uebernehmen) */
'use strict';
(() => {
  const PARAMETER = 'vorlage=';
  const MAX_ENTPACKT = 300000;   // Schutz vor aufgeblähten fremden Links
  const LANG = 8000;             // ab hier kürzen manche Chats den Link

  /* Beim Laden merken: manche Seiten schreiben die Adresse beim Start um (Check-in) */
  let ankunft = location.hash;

  const stil = document.createElement('style');
  stil.textContent = ".ic-weitergeben{--i:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='18' cy='5' r='3'/%3E%3Ccircle cx='6' cy='12' r='3'/%3E%3Ccircle cx='18' cy='19' r='3'/%3E%3Cpath d='m8.6 13.5 6.8 4'/%3E%3Cpath d='m15.4 6.5-6.8 4'/%3E%3C/svg%3E\")}"
    + '.vt-zeile{display:flex;justify-content:flex-end;margin-top:.9rem}'
    + 'html.imraum .vt-zeile,html.imraum .vt-knopf{display:none!important}'
    + '.vt-fenster,.vt-angebot{background:var(--vt-grund,#fff);color:var(--vt-schrift,#1c1c1c);border:2px solid currentColor;border-radius:14px;font-family:var(--sans);line-height:1.45}'
    + '.vt-fenster{width:min(32rem,calc(100vw - 2rem));padding:1.4rem;margin:auto}'
    + '.vt-fenster::backdrop{background:rgba(0,0,0,.55)}'
    + '.vt-fenster h2,.vt-angebot h2{font-size:1.15rem;margin:0 0 .5rem;text-transform:none;letter-spacing:0;border:0;padding:0}'
    + '.vt-fenster p,.vt-angebot p{margin:.2rem 0}'
    + '.vt-fenster input{width:100%;margin-top:.9rem;padding:.6rem .7rem;border:1px solid currentColor;border-radius:8px;font:inherit;font-size:.85rem;background:color-mix(in srgb,currentColor 7%,transparent);color:inherit}'
    + '.vt-knoepfe{display:flex;gap:.6rem;flex-wrap:wrap;margin-top:.9rem}'
    + '.vt-knoepfe button{font:inherit;font-weight:700;cursor:pointer;border-radius:8px;border:1px solid currentColor;background:transparent;color:inherit;padding:.55rem 1rem}'
    + '.vt-knoepfe button.vt-voll{background:var(--vt-schrift,#1c1c1c);border-color:var(--vt-schrift,#1c1c1c);color:var(--vt-grund,#fff)}'
    + '.vt-knoepfe button:focus-visible{outline:3px solid currentColor;outline-offset:2px}'
    + '.vt-angebot{grid-column:1/-1;width:100%;padding:1.1rem 1.3rem;margin-bottom:1rem;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem 1.2rem;overflow-wrap:anywhere}'
    + '.vt-angebot .vt-knoepfe{margin:0}';
  document.head.appendChild(stil);

  const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
  const knopf = (klasse, text, tun) => { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', tun); return b; };

  const b64 = bytes => {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const ausB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

  /* «1…» gepackt, «0…» ungepackt (ältere Browser) */
  async function packe(obj) {
    const roh = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream !== 'function') return '0' + b64(roh);
    const strom = new Blob([roh]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return '1' + b64(new Uint8Array(await new Response(strom).arrayBuffer()));
  }
  async function entpacke(text) {
    let bytes = ausB64(text.slice(1));
    if (text[0] === '1') {
      const leser = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const teile = [];
      for (let n = 0; ;) {
        const { done, value } = await leser.read();
        if (done) break;
        if ((n += value.length) > MAX_ENTPACKT) { leser.cancel(); throw new Error('zu gross'); }
        teile.push(value);
      }
      bytes = new Uint8Array(await new Blob(teile).arrayBuffer());
    } else if (text[0] !== '0' || bytes.length > MAX_ENTPACKT) throw new Error('unbekannt');
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  /* Grund und Schrift wie die Seite, auch nach einem Wechsel der Darstellung */
  function faerbe(e) {
    const s = getComputedStyle(document.body);
    e.style.setProperty('--vt-grund', s.backgroundColor);
    e.style.setProperty('--vt-schrift', s.color);
  }

  async function zeigeFenster(tool, inhalt, dabei, nicht) {
    const link = location.origin + location.pathname + '#' + PARAMETER + await packe({ tool, d: inhalt });
    const f = el('dialog', 'vt-fenster');
    f.setAttribute('aria-label', 'Vorlage weitergeben');
    faerbe(f);
    const zeile = (titel, text) => { const p = el('p'); p.append(el('b', '', titel + ': '), text); return p; };
    const feld = el('input');
    feld.readOnly = true;
    feld.value = link;
    feld.setAttribute('aria-label', 'Link zur Vorlage');
    feld.addEventListener('focus', () => feld.select());
    f.append(el('h2', '', 'Vorlage weitergeben'), zeile('Dabei', dabei));
    if (nicht) f.append(zeile('Nicht dabei', nicht));
    f.append(feld);
    if (link.length > LANG) f.append(el('p', '', 'Sehr langer Link. Kommt er nicht vollständig an, lieber die exportierte Datei schicken.'));
    const reihe = el('div', 'vt-knoepfe');
    reihe.append(
      knopf('vt-voll', 'Link kopieren', async () => {
        try { await navigator.clipboard.writeText(link); toast('Link kopiert.'); }
        catch (e) { feld.focus(); toast('Bitte den Link von Hand kopieren.'); }
      }),
      knopf('', 'Schliessen', () => f.close()));
    f.append(reihe);
    f.addEventListener('close', () => f.remove());
    f.addEventListener('keydown', e => e.stopPropagation());   // Tastenkürzel der Seite ruhen
    document.body.appendChild(f);
    f.showModal();
    reihe.firstChild.focus();
  }

  /* zeile: Knopf kommt rechts in diese Zeile; karte: eigene Zeile am Ende der Karte.
     holen() liefert den Inhalt oder null, wenn es noch nichts weiterzugeben gibt. */
  window.vorlageKnopf = ({ tool, zeile, karte, klasse = 'btn btn-sec btn-klein', holen, dabei, nicht }) => {
    const b = knopf(klasse + ' vt-knopf', '', () => {
      const inhalt = holen();
      if (!inhalt) return toast('Noch nichts zum Weitergeben.');
      zeigeFenster(tool, inhalt, dabei(inhalt), nicht).catch(() => toast('Der Link konnte nicht erstellt werden.'));
    });
    const ic = el('span', 'ic ic-weitergeben');
    ic.setAttribute('aria-hidden', 'true');
    b.append(ic, ' Vorlage weitergeben');
    if (zeile) { b.style.marginLeft = 'auto'; zeile.appendChild(b); }
    else { const z = el('div', 'vt-zeile'); z.appendChild(b); karte.appendChild(z); }
  };

  /* pruefen(roh) → { inhalt, titel, info } oder null; uebernehmen(inhalt) → false bei Abbruch */
  window.vorlageEmpfang = (tool, pruefen, uebernehmen) => {
    let angebot = null;
    async function lies() {
      const h = (ankunft || location.hash).slice(1);
      ankunft = '';
      if (!h.startsWith(PARAMETER)) return;
      if (location.hash.slice(1) === h) history.replaceState(null, '', location.pathname + location.search);
      let neu = null;
      try {
        const paket = await entpacke(h.slice(PARAMETER.length));
        if (paket && paket.tool === tool && paket.d && typeof paket.d === 'object') neu = pruefen(paket.d);
      } catch (e) {}
      if (!neu) return toast('Dieser Vorlagen-Link ist unvollständig oder ungültig.', 5000);
      if (angebot) angebot.remove();
      angebot = el('div', 'vt-angebot');
      angebot.setAttribute('role', 'region');
      angebot.setAttribute('aria-label', 'Geteilte Vorlage');
      faerbe(angebot);
      const text = el('div');
      text.append(el('h2', '', 'Geteilte Vorlage: «' + neu.titel + '»'), el('p', '', neu.info));
      const reihe = el('div', 'vt-knoepfe');
      const weg = () => { angebot.remove(); angebot = null; };
      reihe.append(
        knopf('vt-voll', 'Übernehmen', () => { if (uebernehmen(neu.inhalt) !== false) { weg(); toast('Vorlage übernommen.'); } }),
        knopf('', 'Verwerfen', weg));
      angebot.append(text, reihe);
      (document.querySelector('main') || document.body).prepend(angebot);
      angebot.scrollIntoView({ block: 'nearest' });
    }
    addEventListener('hashchange', lies);
    lies();
  };
})();
