/* Zimmervorlagen: Tischanordnungen für die Zimmer der Schule
   ─────────────────────────────────────────────────────────
   Zugang mit Schulcode, ohne Konto. Gespeichert werden nur Tische und das
   Kürzel der erstellenden Person, keine Namen aus den Listen.
   Verwaltung (alles ändern, Schulcode festlegen): der Browser, der die
   Wunschbox mit dem geheimen Link geöffnet hat.

   Datenbank: zimmer-code, zimmer-zugang/<uid>, zimmer/<z>, zimmer-plaene/<z>/<a>
   Regeln in ../feedbackboard/database.rules.json. */
'use strict';
(() => {
  const KUERZEL = 'zimmer-kuerzel';
  let kuerzel = '';
  try { kuerzel = localStorage.getItem(KUERZEL) || ''; } catch (e) {}
  let admin = false, zimmer = {}, plaene = {};

  async function db(pfad, methode, wert) {
    const t = await token();
    const r = await fetch(wurzelUrl(pfad, t), methode ? { method: methode, body: JSON.stringify(wert) } : undefined);
    if (!r.ok) throw Object.assign(new Error('Datenbank ' + r.status), { status: r.status });
    return r.json();
  }
  const darfNicht = e => e.status === 401 || e.status === 403;
  const meine = x => admin || (anmeldung && x.von === anmeldung.uid);

  /* ── Fenster ─────────────────────────────────────────── */
  const fenster = document.createElement('dialog');
  fenster.className = 'zv';
  document.body.appendChild(fenster);
  fenster.addEventListener('keydown', e => e.stopPropagation());   // Leertaste und § gehören hier nicht dem Timer

  const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
  const knopf = (klasse, text, tun) => { const b = el('button', klasse, text); b.type = 'button'; if (tun) b.addEventListener('click', tun); return b; };
  function symbolKnopf(name, titel, tun) {
    const b = knopf('btn btn-sec btn-icon', null, tun);
    b.innerHTML = ic(name); b.title = titel; b.setAttribute('aria-label', titel);
    return b;
  }
  function feld(beschriftung, platzhalter, max) {
    const i = el('input'); i.type = 'text'; i.placeholder = platzhalter; i.maxLength = max; i.autocomplete = 'off';
    const l = el('label', 'mit-abstand', beschriftung);
    i.id = 'zv-' + beschriftung.replace(/\W+/g, '-').toLowerCase(); l.htmlFor = i.id;
    return [l, i];
  }
  function zeige(titel, inhalt, { schmal = false, zurueck = null } = {}) {
    const kopf = el('div', 'zv-kopf');
    if (zurueck) kopf.appendChild(knopf('btn btn-sec', '← Zimmer', zurueck));
    kopf.appendChild(el('h2', null, titel));
    const zu = symbolKnopf('x', 'Schliessen', () => fenster.close());
    kopf.appendChild(zu);
    fenster.classList.toggle('schmal', schmal);
    fenster.replaceChildren(kopf, ...inhalt);
    if (!fenster.open) fenster.showModal();
  }
  const fehler = () => toast('Das hat nicht geklappt. Prüfe die Verbindung.');
  /* Schreiben; bei Ablehnung Meldung statt Abbruch */
  async function schreibe(tun) {
    try { await tun(); return true; }
    catch (e) { if (darfNicht(e)) toast('Dafür fehlt die Berechtigung.'); else fehler(); return false; }
  }

  /* ── Zugang ──────────────────────────────────────────── */
  async function lade() {
    const [z, p] = await Promise.all([db('zimmer'), db('zimmer-plaene')]);
    zimmer = z || {}; plaene = p || {};
  }
  async function oeffne() {
    if (!DB_URL) return toast('Zimmervorlagen brauchen die Datenbank.');
    zeige('Zimmervorlagen', [el('p', null, 'Lädt …')], { schmal: true });
    try {
      await token();
      admin = !!(await db('wunsch-leiter/' + anmeldung.uid).catch(() => null));
      if (admin && !(await db('zimmer-code'))) return codeFestlegen();
      try { await lade(); }
      catch (e) { if (darfNicht(e)) return anmelden(true); throw e; }
      if (kuerzel.length !== 3) return anmelden(false);
      liste();
    } catch (e) { fenster.close(); fehler(); }
  }

  function anmelden(mitCode) {
    const form = el('form');
    const meldung = el('div', 'zv-fehler'); meldung.setAttribute('role', 'alert');
    const [cl, code] = feld('Schulcode', 'Code eingeben', 40);
    const [kl_, kurz] = feld('Dein Kürzel', 'z. B. ZoF', 3);
    kurz.value = kuerzel;
    if (mitCode) form.append(cl, code);
    form.append(kl_, kurz, meldung);
    if (mitCode) form.appendChild(el('div', 'hint', 'Nur beim ersten Mal in diesem Browser.'));
    const zeile = el('div', 'zeile'); const weiter = el('button', 'btn btn-voll', 'Weiter'); zeile.appendChild(weiter);
    form.appendChild(zeile);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const k = kurz.value.trim();
      if (mitCode && !code.value.trim()) return code.focus();
      if (k.length !== 3) { meldung.textContent = 'Das Kürzel hat drei Zeichen.'; return kurz.focus(); }
      weiter.disabled = true;
      try {
        if (mitCode) await db('zimmer-zugang/' + anmeldung.uid, 'PUT', code.value.trim().toLowerCase());
        kuerzel = k;
        try { localStorage.setItem(KUERZEL, k); } catch (err) {}
        await lade();
        liste();
      } catch (err) {
        weiter.disabled = false;
        meldung.textContent = darfNicht(err) ? 'Der Schulcode stimmt nicht.' : 'Das hat nicht geklappt. Prüfe die Verbindung.';
      }
    });
    zeige('Zimmervorlagen', [form], { schmal: true });
    (mitCode ? code : kurz).focus();
  }

  function codeFestlegen() {
    const form = el('form');
    const meldung = el('div', 'zv-fehler'); meldung.setAttribute('role', 'alert');
    const [l, code] = feld('Neuer Schulcode', 'mindestens 8 Zeichen', 40);
    form.append(l, code, meldung, el('div', 'hint', 'Diesen Code gibst du dem Team. Nach einer Änderung geben ihn alle neu ein.'));
    const zeile = el('div', 'zeile'); zeile.appendChild(el('button', 'btn btn-voll', 'Speichern')); form.appendChild(zeile);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const c = code.value.trim().toLowerCase();
      if (c.length < 8) { meldung.textContent = 'Mindestens 8 Zeichen.'; return; }
      if (!await schreibe(() => db('zimmer-code', 'PUT', c))) return;
      toast('Schulcode gespeichert.');
      oeffne();
    });
    zeige('Zimmervorlagen', [form], { schmal: true });
    code.focus();
  }

  /* ── Liste der Zimmer ────────────────────────────────── */
  const sortiert = obj => Object.entries(obj).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'de', { numeric: true }));
  const anzahl = n => n === 0 ? 'noch leer' : n === 1 ? '1 Vorlage' : n + ' Vorlagen';
  const vergeben = (obj, name, ausser) => Object.entries(obj).some(([id, x]) => id !== ausser && norm(String(x.name)) === norm(name));

  function liste() {
    const [, suche] = feld('Suche', 'Zimmer suchen', 40);
    suche.setAttribute('aria-label', 'Zimmer suchen');
    const ul = el('ul', 'zv-liste');
    const fuelle = () => {
      ul.replaceChildren();
      const q = norm(suche.value);
      const treffer = sortiert(zimmer).filter(([, z]) => norm(String(z.name)).includes(q));
      treffer.forEach(([id, z]) => {
        const li = el('li'), b = knopf('zv-zimmer', null, () => raumAnsicht(id));
        b.append(el('span', 'zv-name', z.name), el('span', 'zv-neben', anzahl(Object.keys(plaene[id] || {}).length)), el('span', 'zv-pfeil', '→'));
        li.appendChild(b); ul.appendChild(li);
      });
      if (!treffer.length) ul.appendChild(el('li', null, q ? 'Kein Zimmer gefunden.' : 'Noch kein Zimmer.'));
    };
    suche.addEventListener('input', fuelle);
    fuelle();

    const neu = el('form', 'zv-neu');
    const [nl, name] = feld('Neues Zimmer', 'Bezeichnung', 40);
    nl.className = '';
    const zeile = el('div', 'zeile'); zeile.append(name, el('button', 'btn btn-sec', 'Hinzufügen'));
    neu.append(nl, zeile);
    neu.addEventListener('submit', async e => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n) return name.focus();
      if (vergeben(zimmer, n)) return toast('«' + n + '» gibt es schon.');
      const id = neueId(12), z = { name: n, kuerzel, von: anmeldung.uid };
      if (!await schreibe(() => db('zimmer/' + id, 'PUT', z))) return;
      zimmer[id] = z;
      raumAnsicht(id);
    });

    const unten = el('div');
    unten.appendChild(knopf('text-btn', 'Kürzel ändern', () => anmelden(false)));
    if (admin) unten.appendChild(knopf('text-btn', 'Schulcode ändern', codeFestlegen));
    zeige('Zimmervorlagen', [suche, ul, neu, unten]);
  }

  /* ── Ein Zimmer ──────────────────────────────────────── */
  const alsRaum = a => pruefeRaumVoll({
    name: a.name, reihen: a.reihen, spalten: a.spalten, pult: a.pult,
    plaetze: String(a.plaetze || '').split(',').filter(Boolean),
    paare: String(a.paare || '').split(',').filter(Boolean)
  });

  function mini(r) {
    const m = el('span', 'zv-mini'), drin = new Set(r.plaetze);
    m.setAttribute('aria-hidden', 'true');
    m.style.gridTemplateColumns = 'repeat(' + r.spalten + ',1fr)';
    for (let z = 0; z < r.reihen; z++) for (let s = 0; s < r.spalten; s++) {
      const i = el('i'); if (!drin.has(z + '-' + s)) i.style.visibility = 'hidden';
      m.appendChild(i);
    }
    return m;
  }

  function raumAnsicht(zid) {
    const z = zimmer[zid];
    if (!z) return liste();
    const eigene = plaene[zid] || {};
    const ul = el('ul', 'zv-liste');
    sortiert(eigene).forEach(([aid, a]) => {
      const r = alsRaum(a), li = el('li'), name = el('span', 'zv-name', a.name);
      name.appendChild(el('span', 'zv-neben', 'von ' + (anmeldung && a.von === anmeldung.uid ? 'dir' : a.kuerzel)));
      li.append(mini(r), name);
      const k = el('span', 'zv-knoepfe');
      if (meine(a)) {
        k.append(symbolKnopf('stift', 'Umbenennen', () => benenneVorlage(zid, aid)),
          symbolKnopf('papierkorb', 'Löschen', () => loescheVorlage(zid, aid)));
      }
      k.appendChild(knopf('btn btn-voll', 'Laden', () => uebernimm(z, a)));
      li.appendChild(k);
      ul.appendChild(li);
    });
    if (!ul.children.length) ul.appendChild(el('li', null, 'Noch keine Vorlage.'));

    const zeile = el('div', 'zeile');
    zeile.appendChild(knopf('btn btn-sec', 'Aktuelle Anordnung hier speichern', () => speichereVorlage(zid)));
    const teile_ = [ul, zeile, el('div', 'hint', 'Gespeichert werden nur die Tische, keine Namen.')];
    if (meine(z)) {
      const unten = el('div');
      unten.appendChild(knopf('text-btn', 'Zimmer umbenennen', () => benenneZimmer(zid)));
      if (admin || !Object.keys(eigene).length) unten.appendChild(knopf('text-btn', 'Zimmer löschen', () => loescheZimmer(zid)));
      teile_.push(unten);
    }
    zeige(z.name, teile_, { zurueck: liste });
  }

  function frage(text, vorschlag) { return (prompt(text, vorschlag || '') || '').trim().slice(0, 40); }

  async function speichereVorlage(zid) {
    const k = kl();
    if (!k.plaetze.length) return toast('Setz zuerst Tische im Raum.');
    if (bearbeiten) schalteBearbeiten(false);
    const name = frage('Name der Vorlage (z. B. Reihen, Hufeisen):');
    if (!name) return;
    const eigene = plaene[zid] || {};
    let aid = Object.keys(eigene).find(id => norm(String(eigene[id].name)) === norm(name));
    if (aid) {
      if (!meine(eigene[aid])) return toast('«' + name + '» gibt es schon. Wähl einen anderen Namen.');
      if (!confirm('Vorlage «' + eigene[aid].name + '» überschreiben?')) return;
    }
    const alt = aid && eigene[aid];
    aid = aid || neueId(12);
    const a = { name, kuerzel: alt ? alt.kuerzel : kuerzel, von: alt ? alt.von : anmeldung.uid,
      reihen: k.reihen, spalten: k.spalten, plaetze: k.plaetze.join(','), paare: k.paare.join(','), pult: k.pult || 'mitte' };
    if (!await schreibe(() => db('zimmer-plaene/' + zid + '/' + aid, 'PUT', a))) return;
    (plaene[zid] = eigene)[aid] = a;
    toast('Vorlage «' + name + '» gespeichert.');
    raumAnsicht(zid);
  }

  async function benenneVorlage(zid, aid) {
    const a = plaene[zid][aid], name = frage('Neuer Name der Vorlage:', a.name);
    if (!name || name === a.name) return;
    if (vergeben(plaene[zid], name, aid)) return toast('«' + name + '» gibt es schon.');
    const neu = Object.assign({}, a, { name });
    if (!await schreibe(() => db('zimmer-plaene/' + zid + '/' + aid, 'PUT', neu))) return;
    plaene[zid][aid] = neu;
    raumAnsicht(zid);
  }

  async function loescheVorlage(zid, aid) {
    if (!confirm('Vorlage «' + plaene[zid][aid].name + '» für alle löschen?')) return;
    if (!await schreibe(() => db('zimmer-plaene/' + zid + '/' + aid, 'DELETE'))) return;
    delete plaene[zid][aid];
    raumAnsicht(zid);
  }

  async function benenneZimmer(zid) {
    const z = zimmer[zid], name = frage('Neue Bezeichnung des Zimmers:', z.name);
    if (!name || name === z.name) return;
    if (vergeben(zimmer, name, zid)) return toast('«' + name + '» gibt es schon.');
    const neu = Object.assign({}, z, { name });
    if (!await schreibe(() => db('zimmer/' + zid, 'PUT', neu))) return;
    zimmer[zid] = neu;
    raumAnsicht(zid);
  }

  async function loescheZimmer(zid) {
    const n = Object.keys(plaene[zid] || {}).length;
    if (!confirm('«' + zimmer[zid].name + '»' + (n ? ' mit ' + anzahl(n) : '') + ' für alle löschen?')) return;
    const ok = await schreibe(async () => {
      if (n) await db('zimmer-plaene/' + zid, 'DELETE');
      await db('zimmer/' + zid, 'DELETE');
    });
    if (!ok) return;
    delete zimmer[zid]; delete plaene[zid];
    liste();
  }

  /* Vorlage als eigenen Raum ablegen. Ein gleichnamiger, abweichender Raum bleibt unberührt. */
  function uebernimm(z, a) {
    const r = alsRaum(a), basis = z.name + ' · ' + a.name;
    const gleich = x => [x.reihen, x.spalten, x.pult || 'mitte', [...x.plaetze].sort(), [...(x.paare || [])].sort()].join(';');
    let name = basis, id;
    for (let n = 2; ; n++) {
      id = Object.keys(daten.raeume).find(i => norm(daten.raeume[i].name) === norm(name));
      if (!id || gleich(daten.raeume[id]) === gleich(r)) break;
      name = basis + ' (' + n + ')';
    }
    if (bearbeiten) schalteBearbeiten(false);
    if (!id) { id = neueKennung(); daten.raeume[id] = Object.assign(r, { name }); }
    kl().raum = id;
    fuelleRaeume();
    wendeRaumAn(daten.raeume[id]);
    fenster.close();
    toast('«' + name + '» geladen.');
  }

  document.getElementById('zimmer-btn').addEventListener('click', oeffne);
})();
