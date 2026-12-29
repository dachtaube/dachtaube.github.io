/* Zimmervorlagen: Tischanordnungen für die Zimmer der Schule
   ─────────────────────────────────────────────────────────
   Zugang mit Schulcode, ohne Konto. Gespeichert werden nur Tische und das
   Kürzel der erstellenden Person, keine Namen aus den Listen.
   Verwaltung (alles ändern, Schulcode festlegen): der Browser, der die
   Wunschbox mit dem geheimen Link geöffnet hat.

   Datenbank, erste Schule: zimmer-code, zimmer-zugang/<uid>, zimmer/<z>,
   zimmer-plaene/<z>/<a>. Weitere Schulen (nur die Verwaltung legt sie an):
   zimmer-schulen/<s> (Name, Code), zimmer-codes/<code> → <s>,
   zimmer-set-zugang/<s>/<uid>, zimmer-set/<s>/zimmer und /plaene.
   Regeln in ../feedbackboard/database.rules.json. */
'use strict';
(() => {
  const KUERZEL = 'zimmer-kuerzel';
  const NAMEN = ['Standard', 'Gruppen', 'Prüfung', 'Hufeisen', 'Reihen', 'Kreis'];
  let zurueckZu = null;   // nach «Jetzt Tische setzen» gleich wieder in dieses Zimmer
  let kuerzel = '';
  try { kuerzel = localStorage.getItem(KUERZEL) || ''; } catch (e) {}
  let admin = false, zimmer = {}, plaene = {}, schulen = {};
  /* '' ist die erste Schule; ihre Daten liegen direkt an der Wurzel */
  const SCHULE = 'zimmer-schule', ERSTE = 'PMS';
  let schule = '';
  try { schule = localStorage.getItem(SCHULE) || ''; } catch (e) {}
  function waehle(s) { schule = s; try { localStorage.setItem(SCHULE, s); } catch (e) {} }
  const zPfad = () => schule ? 'zimmer-set/' + schule + '/zimmer' : 'zimmer';
  const pPfad = () => schule ? 'zimmer-set/' + schule + '/plaene' : 'zimmer-plaene';
  const schulName = s => (schulen[s || 'haupt'] || {}).name || (s ? 'Schule' : ERSTE);
  /* Als Datenbank-Schlüssel tauglich */
  const codeOk = c => c.length >= 8 && !/[.$#\[\]\/]/.test(c);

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
    const [z, p] = await Promise.all([db(zPfad()), db(pPfad())]);
    zimmer = z || {}; plaene = p || {};
  }
  async function oeffne() {
    if (!DB_URL) return toast('Zimmervorlagen brauchen die Datenbank.');
    zeige('Zimmervorlagen', [el('p', null, 'Lädt …')], { schmal: true });
    try {
      await token();
      admin = !!(await db('wunsch-leiter/' + anmeldung.uid).catch(() => null));
      if (admin) {
        schulen = (await db('zimmer-schulen').catch(() => null)) || {};
        if (schule && !schulen[schule]) waehle('');
        if (!schule && !(await db('zimmer-code'))) return codeFestlegen();
      }
      try { await lade(); }
      catch (e) { if (darfNicht(e)) return anmelden(true); throw e; }
      if (kuerzel.length !== 3) return anmelden(false);
      const zid = zurueckZu; zurueckZu = null;
      if (zid && zimmer[zid]) raumAnsicht(zid); else liste();
    } catch (e) { fenster.close(); fehler(); }
  }

  /* Der Code bestimmt die Schule */
  async function tritt(c) {
    const s = codeOk(c) ? await db('zimmer-codes/' + encodeURIComponent(c)).catch(() => null) : null;
    if (s) await db('zimmer-set-zugang/' + s + '/' + anmeldung.uid, 'PUT', c);
    else await db('zimmer-zugang/' + anmeldung.uid, 'PUT', c);
    waehle(s || '');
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
        if (mitCode) await tritt(code.value.trim().toLowerCase());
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
      meldung.textContent = await codeFehler(c);
      if (meldung.textContent) return;
      const ok = await schreibe(async () => {
        if (!schule) return db('zimmer-code', 'PUT', c);
        const alt = schulen[schule].code;
        await db('zimmer-codes/' + encodeURIComponent(c), 'PUT', schule);
        await db('zimmer-schulen/' + schule + '/code', 'PUT', c);
        if (alt) await db('zimmer-codes/' + encodeURIComponent(alt), 'DELETE');
      });
      if (!ok) return;
      toast('Schulcode gespeichert.');
      oeffne();
    });
    zeige(Object.keys(schulen).length ? 'Code: ' + schulName(schule) : 'Zimmervorlagen', [form], { schmal: true });
    code.focus();
  }

  /* Leer, wenn der Code frei und gültig ist */
  async function codeFehler(c) {
    if (c.length < 8) return 'Mindestens 8 Zeichen.';
    if (!codeOk(c)) return 'Ohne . $ # [ ] und /';
    const vergebenerCode = c === await db('zimmer-code').catch(() => null) || Object.values(schulen).some(x => x.code === c);
    return vergebenerCode ? 'Diesen Code gibt es schon.' : '';
  }

  /* ── Weitere Schulen (nur Verwaltung) ────────────────── */
  function neueSchule() {
    const form = el('form');
    const meldung = el('div', 'zv-fehler'); meldung.setAttribute('role', 'alert');
    const [nl, name] = feld('Name der Schule', 'z. B. Schule Lindenhof', 40);
    const [cl, code] = feld('Schulcode', 'mindestens 8 Zeichen', 40);
    form.append(nl, name, cl, code, meldung, el('div', 'hint', 'Diese Schule sieht nur ihre eigenen Zimmer.'));
    form.addEventListener('input', () => { meldung.textContent = ''; });
    const zeile = el('div', 'zeile'); zeile.appendChild(el('button', 'btn btn-voll', 'Anlegen')); form.appendChild(zeile);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const n = name.value.trim(), c = code.value.trim().toLowerCase();
      if (!n) return name.focus();
      meldung.textContent = await codeFehler(c);
      if (meldung.textContent) return;
      const id = neueId(12);
      const ok = await schreibe(async () => {
        await db('zimmer-schulen/' + id, 'PUT', { name: n, code: c });
        await db('zimmer-codes/' + encodeURIComponent(c), 'PUT', id);
      });
      if (!ok) return;
      waehle(id);
      toast('«' + n + '» angelegt.');
      oeffne();
    });
    zeige('Neue Schule', [form], { schmal: true, zurueck: liste });
    name.focus();
  }

  async function loescheSchule() {
    const x = schulen[schule];
    if (!confirm('«' + x.name + '» mit allen Zimmern und Vorlagen löschen?')) return;
    const ok = await schreibe(async () => {
      await db('szenarien/' + schule, 'DELETE').catch(() => {});   // Szenarien von Eile mit Weile
      await db('zimmer-set/' + schule, 'DELETE');
      if (x.code) await db('zimmer-codes/' + encodeURIComponent(x.code), 'DELETE');
      await db('zimmer-schulen/' + schule, 'DELETE');
    });
    if (!ok) return;
    waehle('');
    oeffne();
  }

  /* Auswahl der Schule über der Zimmerliste */
  function schulWahl() {
    const sel = el('select', 'zv-schule'); sel.setAttribute('aria-label', 'Schule');
    const ids = ['', ...sortiert(schulen).filter(([id]) => id !== 'haupt').map(([id]) => id)];
    ids.forEach(id => { const o = el('option', null, schulName(id)); o.value = id; sel.appendChild(o); });
    sel.value = schule;
    sel.addEventListener('change', () => { waehle(sel.value); oeffne(); });
    return sel;
  }

  /* ── Liste der Zimmer ────────────────────────────────── */
  const sortiert = obj => Object.entries(obj).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'de', { numeric: true }));
  const anzahl = n => n === 0 ? 'noch leer' : n === 1 ? '1 Vorlage' : n + ' Vorlagen';
  const vergeben = (obj, name, ausser) => Object.entries(obj).some(([id, x]) => id !== ausser && norm(String(x.name)) === norm(name));

  const kern = name => {
    const n = norm(String(name)).replace(/[^\p{L}\p{N}]+/gu, '');
    return n.replace(/^(schulzimmer|klassenzimmer|zimmer|raum|zi)(?=\p{N})/u, '') || n;
  };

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
    const rueckfrage = el('div', 'zv-kasten'); rueckfrage.hidden = true; rueckfrage.setAttribute('role', 'alert');
    neu.appendChild(rueckfrage);
    name.addEventListener('input', () => { rueckfrage.hidden = true; });
    async function lege(n) {
      const id = neueId(12), z = { name: n, kuerzel, von: anmeldung.uid };
      if (!await schreibe(() => db(zPfad() + '/' + id, 'PUT', z))) return;
      zimmer[id] = z;
      raumAnsicht(id);
    }
    neu.addEventListener('submit', e => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n) return name.focus();
      if (vergeben(zimmer, n)) return toast('«' + n + '» gibt es schon.');
      const aehnlich = Object.keys(zimmer).find(id => kern(zimmer[id].name) === kern(n));
      if (!aehnlich) return lege(n);
      const vorhanden = zimmer[aehnlich].name;
      const frageText = el('p', null, 'Meinst du «' + vorhanden + '»? Das gibt es schon.');
      const zeile_ = el('div', 'zeile');
      zeile_.append(knopf('btn btn-voll', vorhanden + ' öffnen', () => raumAnsicht(aehnlich)), knopf('btn btn-sec', 'Trotzdem neu', () => lege(n)));
      rueckfrage.replaceChildren(frageText, zeile_);
      rueckfrage.hidden = false;
    });

    const unten = el('div');
    unten.appendChild(knopf('text-btn', 'Kürzel ändern', () => anmelden(false)));
    if (admin) {
      const anzeige = el('p', 'zv-code'); anzeige.hidden = true; anzeige.setAttribute('role', 'status');
      const zeigen = knopf('text-btn', 'Schulcode anzeigen', async () => {
        if (anzeige.hidden) {
          try { anzeige.replaceChildren('Schulcode: ', el('b', null, schule ? schulen[schule].code : await db('zimmer-code'))); }
          catch (e) { return fehler(); }
        }
        anzeige.hidden = !anzeige.hidden;
        zeigen.textContent = anzeige.hidden ? 'Schulcode anzeigen' : 'Schulcode verbergen';
      });
      unten.append(zeigen, knopf('text-btn', 'Schulcode ändern', codeFestlegen), knopf('text-btn', 'Schule hinzufügen', neueSchule));
      if (schule) unten.appendChild(knopf('text-btn', 'Schule löschen', loescheSchule));
      unten.appendChild(anzeige);
    }
    const teile_ = [suche, ul, neu, unten];
    if (admin && Object.keys(schulen).some(id => id !== 'haupt')) teile_.unshift(schulWahl());
    zeige('Zimmervorlagen', teile_);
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

    const teile_ = [schritte(), ul, speicherKasten(zid), el('div', 'hint', 'Gespeichert werden nur die Tische, keine Namen.')];
    if (meine(z)) {
      const unten = el('div');
      unten.appendChild(knopf('text-btn', 'Zimmer umbenennen', () => benenneZimmer(zid)));
      if (admin || !Object.keys(eigene).length) unten.appendChild(knopf('text-btn', 'Zimmer löschen', () => loescheZimmer(zid)));
      teile_.push(unten);
    }
    zeige(z.name, teile_, { zurueck: liste });
  }

  function frage(text, vorschlag) { return (prompt(text, vorschlag || '') || '').trim().slice(0, 40); }

  const hatTische = () => !!kl().plaetze.length;
  const gleich = r => [r.reihen, r.spalten, r.pult || 'mitte', [...r.plaetze].sort(), [...(r.paare || [])].sort()].join(';');

  /* Wo man steht: erledigte Schritte mit Haken, der nächste fett */
  function schritte() {
    const ol = el('ol', 'zv-schritte');
    const fertig = [hatTische(), true, false];   // im Zimmer ist «Zimmer wählen» erledigt
    const dran = fertig.indexOf(false);
    ['Tische setzen', 'Zimmer wählen', 'Speichern'].forEach((text, i) => {
      const li = el('li', i === dran ? 'dran' : null, (fertig[i] ? '✓ ' : '') + text);
      if (i === dran) li.setAttribute('aria-current', 'step');
      ol.appendChild(li);
    });
    return ol;
  }

  function speicherKasten(zid) {
    const kasten = el('div', 'zv-kasten');
    if (!hatTische()) {
      kasten.append(el('p', null, 'Im Plan sind noch keine Tische.'), knopf('btn btn-voll', 'Jetzt Tische setzen', () => {
        zurueckZu = zid;
        fenster.close();
        if (!bearbeiten) schalteBearbeiten(true);
        document.getElementById('plan-box').scrollIntoView({ behavior: 'smooth' });
        toast('Danach wieder «Zimmervorlagen» öffnen.');
      }));
      return kasten;
    }
    const k = kl(), eigene = plaene[zid] || {};
    const schon = Object.values(eigene).find(a => gleich(alsRaum(a)) === gleich(k));
    if (schon) {
      kasten.appendChild(el('p', null, 'Die Anordnung im Plan ist hier schon als «' + schon.name + '» gespeichert.'));
      return kasten;
    }
    const form = el('form'), reihe = el('div', 'zv-speichern'), rechts = el('div');
    const chips = el('div', 'zv-namen'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Name');
    const [, eigener] = feld('Eigener Name', 'oder eigener Name', 40);
    eigener.setAttribute('aria-label', 'Eigener Name');
    let gewaehlt = vergeben(eigene, NAMEN[0]) ? '' : NAMEN[0];
    const markiere = () => chips.querySelectorAll('button').forEach(b => {
      b.classList.toggle('aktiv', b.textContent === gewaehlt);
      b.setAttribute('aria-pressed', b.textContent === gewaehlt);
    });
    /* Schon belegte Namen nicht anbieten */
    NAMEN.filter(n => !vergeben(eigene, n)).forEach(n => {
      chips.appendChild(knopf('preset', n, () => { gewaehlt = n; eigener.value = ''; markiere(); }));
    });
    eigener.addEventListener('input', () => { gewaehlt = ''; markiere(); });
    markiere();
    rechts.append(el('label', null, 'Name'), chips, eigener);
    reihe.append(mini(k), rechts);
    form.append(el('label', null, 'Das wird gespeichert'), reihe, el('button', 'btn btn-voll', 'Vorlage speichern'));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const name = eigener.value.trim() || gewaehlt;
      if (!name) return toast('Wähl zuerst einen Namen.');
      speichereVorlage(zid, name);
    });
    kasten.appendChild(form);
    return kasten;
  }

  async function speichereVorlage(zid, name) {
    const k = kl();
    if (!k.plaetze.length) return toast('Setz zuerst Tische im Raum.');
    if (bearbeiten) schalteBearbeiten(false);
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
    if (!await schreibe(() => db(pPfad() + '/' + zid + '/' + aid, 'PUT', a))) return;
    (plaene[zid] = eigene)[aid] = a;
    toast('Vorlage «' + name + '» gespeichert.');
    raumAnsicht(zid);
  }

  async function benenneVorlage(zid, aid) {
    const a = plaene[zid][aid], name = frage('Neuer Name der Vorlage:', a.name);
    if (!name || name === a.name) return;
    if (vergeben(plaene[zid], name, aid)) return toast('«' + name + '» gibt es schon.');
    const neu = Object.assign({}, a, { name });
    if (!await schreibe(() => db(pPfad() + '/' + zid + '/' + aid, 'PUT', neu))) return;
    plaene[zid][aid] = neu;
    raumAnsicht(zid);
  }

  async function loescheVorlage(zid, aid) {
    if (!confirm('Vorlage «' + plaene[zid][aid].name + '» für alle löschen?')) return;
    if (!await schreibe(() => db(pPfad() + '/' + zid + '/' + aid, 'DELETE'))) return;
    delete plaene[zid][aid];
    raumAnsicht(zid);
  }

  async function benenneZimmer(zid) {
    const z = zimmer[zid], name = frage('Neue Bezeichnung des Zimmers:', z.name);
    if (!name || name === z.name) return;
    if (vergeben(zimmer, name, zid)) return toast('«' + name + '» gibt es schon.');
    const neu = Object.assign({}, z, { name });
    if (!await schreibe(() => db(zPfad() + '/' + zid, 'PUT', neu))) return;
    zimmer[zid] = neu;
    raumAnsicht(zid);
  }

  async function loescheZimmer(zid) {
    const n = Object.keys(plaene[zid] || {}).length;
    if (!confirm('«' + zimmer[zid].name + '»' + (n ? ' mit ' + anzahl(n) : '') + ' für alle löschen?')) return;
    const ok = await schreibe(async () => {
      if (n) await db(pPfad() + '/' + zid, 'DELETE');
      await db(zPfad() + '/' + zid, 'DELETE');
    });
    if (!ok) return;
    delete zimmer[zid]; delete plaene[zid];
    liste();
  }

  /* Vorlage als eigenen Raum ablegen. Ein gleichnamiger, abweichender Raum bleibt unberührt. */
  function uebernimm(z, a) {
    const r = alsRaum(a), basis = z.name + ' · ' + a.name;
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
