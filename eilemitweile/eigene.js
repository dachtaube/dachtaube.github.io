/* Eigene Szenarien
   ─────────────────────────────────────────────────────────
   Ohne Schulcode bleiben sie in diesem Browser. Mit Schulcode (derselbe wie bei den
   Zimmervorlagen der Toolbox) liegen sie für die Schule unter «szenarien/<Schule>/<id>»
   («haupt» ist die erste Schule). Die Liste liest nur, wer den Code hat; ein einzelnes
   Szenario liest, wer seine Adresse kennt – so kommt es per QR-Code an die Tische. */
'use strict';
(() => {
  const LOKAL = 'eilemitweile.eigene', KUERZEL = 'zimmer-kuerzel', SCHULE = 'zimmer-schule';
  const LISTEN = ['wahrheit', 'pflicht', 'begegnung', 'zone'];
  const MAX_ZEILEN = 100, MAX_ZEICHEN = 200, MAX_FELD = 6000;
  const lies = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) || sonst; } catch (e) { return sonst; } };
  const text = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const merke = (k, w) => { try { localStorage.setItem(k, w); return true; } catch (e) { return false; } };

  /* ref → Daten. Lokal: «lokal.<id>», Schule: «<s>.<id>» */
  let lokal = lies(LOKAL, {}), schulListe = {};
  let zugang = false, admin = false;
  const schule = () => text(SCHULE) || 'haupt';
  const pfad = ref => 'szenarien/' + ref.replace('.', '/');
  const istRef = r => /^(haupt|[a-z0-9]{12})\.[a-z0-9]{12}$/.test(r);

  async function db(p, methode, wert, ohne) {
    const t = ohne ? null : await token();
    const r = await fetch(wurzelUrl(p, t), methode ? { method: methode, body: JSON.stringify(wert) } : undefined);
    if (!r.ok) throw Object.assign(new Error('Datenbank ' + r.status), { status: r.status });
    return r.json();
  }
  const darfNicht = e => e.status === 401 || e.status === 403;

  /* Zeilen eines Felds: gesäubert und begrenzt */
  const zeilen = t => String(t || '').split('\n').map(z => z.replace(/[\u0000-\u001F\u007F\u200B\u202A-\u202E\u2060-\u2069\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_ZEICHEN)).filter(Boolean).slice(0, MAX_ZEILEN);

  /* Gespeicherte Daten → Szenario wie in szenarien.js; null, wenn etwas fehlt */
  function alsSzenario(ref, d) {
    if (!d || typeof d.name !== 'string' || !d.name.trim() || !LISTEN.every(k => zeilen(d[k]).length)) return null;
    const basis = SZENARIEN.find(s => s.id === d.basis) || SZENARIEN[0];
    const label = String(d.label || '').trim().slice(0, 24) || basis.begegnung.label;
    const wie = label === basis.begegnung.label;
    const wahrheit = zeilen(d.wahrheit), pflicht = zeilen(d.pflicht);
    const quelle = ref.startsWith('lokal.') ? 'In diesem Browser' : schulListe[ref] ? 'Schule' + (d.kuerzel ? ' · ' + d.kuerzel : '') : 'Empfangen';
    return {
      id: ref, eigen: true, name: d.name.trim().slice(0, 40),
      sub: quelle + ' · ' + wahrheit.length + ' Wahrheit, ' + pflicht.length + ' Pflicht',
      intro: '',
      wahrheit, pflicht,
      begegnung: { label, saetze: zeilen(d.begegnung), hinweis: wie ? basis.begegnung.hinweis : 'Sprich die Person an, auf deren Feld du gelandet bist. Beide erhalten einen Punkt.' },
      zone: { saetze: zeilen(d.zone), hinweis: wie ? basis.zone.hinweis : 'Sprich die ganze Gruppe an. Im nächsten Zug verlässt du die Zone über eine beliebige Treppe.' }
    };
  }
  const daten = ref => schulListe[ref] || lokal[ref];
  const darfAendern = ref => ref.startsWith('lokal.') || !!(schulListe[ref] && (admin || (anmeldung && schulListe[ref].von === anmeldung.uid)));

  /* Auswahl neu aufbauen; merkt die gewählte Kennung über das Laden hinweg */
  function aktualisiere(wahl) {
    const alle = Object.assign({}, lokal, schulListe);
    EIGENE = Object.entries(alle).map(([ref, d]) => alsSzenario(ref, d)).filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
    const ziel = wahl || text(SPEICHER) || szenario.id;
    szenario = SZENARIEN.concat(EIGENE).find(s => s.id === ziel) || SZENARIEN[0];
    for (const k in stapel) if (k.includes('.')) delete stapel[k];
    baueAuswahl();
  }
  const speichereLokal = () => merke(LOKAL, JSON.stringify(lokal));

  /* ── Knöpfe unter der Auswahl ────────────────────────── */
  window.zeichneEigeneKnoepfe = () => {
    const ref = szenario.eigen ? szenario.id : null;
    $('sz-bearbeiten').hidden = !(ref && darfAendern(ref));
    $('sz-teilen').hidden = !(ref && !ref.startsWith('lokal.'));
    $('sz-loeschen').hidden = !(ref && (darfAendern(ref) || !schulListe[ref]));   // fremde der Schule bleiben
    $('sz-loeschen').textContent = ref && !darfAendern(ref) ? 'Entfernen' : 'Löschen';
    $('sz-code').hidden = !DB_URL || zugang;
  };

  /* ── Schulcode ───────────────────────────────────────── */
  async function ladeSchule() {
    const s = schule();
    admin = !!(await db('wunsch-leiter/' + anmeldung.uid).catch(() => null));
    const liste = (await db('szenarien/' + s)) || {};
    schulListe = {};
    for (const [id, d] of Object.entries(liste)) if (istRef(s + '.' + id)) schulListe[s + '.' + id] = d;
    zugang = true;
  }
  async function meldeAn(code, kuerzel) {
    await token();
    if (code) {
      const s = code.length >= 8 && !/[.$#\[\]\/]/.test(code) ? await db('zimmer-codes/' + encodeURIComponent(code)).catch(() => null) : null;
      if (s) await db('zimmer-set-zugang/' + s + '/' + anmeldung.uid, 'PUT', code);
      else await db('zimmer-zugang/' + anmeldung.uid, 'PUT', code);
      merke(SCHULE, s || '');
    }
    await ladeSchule();
    merke(KUERZEL, kuerzel);
  }
  const fenster = $('sz-fenster');
  $('sz-code').addEventListener('click', () => {
    $('sz-meldung').textContent = '';
    $('sz-kuerzel').value = text(KUERZEL);
    fenster.showModal();
  });
  $('sz-abbrechen').addEventListener('click', () => fenster.close());
  $('sz-anmelden').addEventListener('submit', async e => {
    e.preventDefault();
    const code = $('sz-schulcode').value.trim().toLowerCase(), k = $('sz-kuerzel').value.trim();
    if (!code) return $('sz-schulcode').focus();
    if (k.length !== 3) { $('sz-meldung').textContent = 'Das Kürzel hat drei Zeichen.'; return $('sz-kuerzel').focus(); }
    try { await meldeAn(code, k); }
    catch (err) { $('sz-meldung').textContent = darfNicht(err) ? 'Der Schulcode stimmt nicht.' : 'Das hat nicht geklappt. Prüfe die Verbindung.'; return; }
    $('sz-schulcode').value = '';
    fenster.close();
    aktualisiere();
  });

  /* ── Erfassen ────────────────────────────────────────── */
  let offen = null;   // ref beim Bearbeiten, null bei neu
  let basis = 'leer', unveraendert = '';
  const felder = () => Object.fromEntries(['name', 'label'].concat(LISTEN).map(k => [k, $('ed-' + k).value]));
  function fuelle(d) {
    $('ed-label').value = d.label || '';
    for (const k of LISTEN) $('ed-' + k).value = d[k] || '';
  }
  const ausVorlage = s => ({ label: s.begegnung.label, wahrheit: s.wahrheit.join('\n'), pflicht: s.pflicht.join('\n'), begegnung: s.begegnung.saetze.join('\n'), zone: s.zone.saetze.join('\n') });
  function zeichneBasis() {
    $('ed-basis').replaceChildren(...[{ id: 'leer', name: 'Leer' }].concat(SZENARIEN).map(s => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn' + (s.id === basis ? ' btn-voll' : ''), textContent: s.name });
      b.setAttribute('aria-pressed', s.id === basis);
      b.addEventListener('click', () => {
        const jetzt = JSON.stringify(felder());
        if (jetzt !== unveraendert && !confirm('Die Karten durch «' + s.name + '» ersetzen?')) return;
        basis = s.id;
        fuelle(s.id === 'leer' ? { label: 'Kompliment' } : ausVorlage(s));
        unveraendert = JSON.stringify(felder());
        zeichneBasis();
      });
      return b;
    }));
  }
  function oeffneEditor(ref) {
    offen = ref;
    const d = ref ? daten(ref) : { label: 'Kompliment' };
    basis = d.basis || 'leer';
    $('ed-name').value = d.name || '';
    fuelle(d);
    unveraendert = JSON.stringify(felder());
    $('ed-vorlagen').hidden = !!ref;
    zeichneBasis();
    $('ed-wo').textContent = ref && ref.startsWith('lokal.') && !zugang || !ref && !zugang
      ? 'Wird nur in diesem Browser gespeichert.' + (DB_URL ? ' Für die Schule und die anderen Tische braucht es den Schulcode.' : '')
      : 'Wird für die Schule gespeichert.';
    zeige('editor');
  }
  $('sz-neu').addEventListener('click', () => oeffneEditor(null));
  $('sz-bearbeiten').addEventListener('click', () => oeffneEditor(szenario.id));
  $('ed-abbrechen').addEventListener('click', () => zeige('start'));
  $('ed-speichern').addEventListener('click', async () => {
    const name = $('ed-name').value.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) { $('ed-name').focus(); return toast('Bitte einen Namen eingeben.'); }
    const d = { name, label: $('ed-label').value.trim().slice(0, 24), basis };
    for (const k of LISTEN) {
      d[k] = zeilen($('ed-' + k).value).join('\n');
      if (!d[k]) { $('ed-' + k).focus(); return toast('Jedes Feld braucht mindestens eine Zeile.'); }
      if (d[k].length > MAX_FELD) { $('ed-' + k).focus(); return toast('Dieses Feld ist zu lang. Bitte etwas kürzen.'); }
    }
    let ref = offen;
    /* Mit Schulcode liegt es bei der Schule; ein bisher lokales zieht dabei um */
    if (zugang && (!ref || ref.startsWith('lokal.') || schulListe[ref])) {
      const neu = !ref || ref.startsWith('lokal.') ? schule() + '.' + neueId(12) : ref;
      const alt = schulListe[neu];
      d.von = alt ? alt.von : anmeldung.uid;
      d.kuerzel = alt ? alt.kuerzel : text(KUERZEL);
      $('ed-speichern').disabled = true;
      try { await db(pfad(neu), 'PUT', d); }
      catch (e) { return toast(darfNicht(e) ? 'Dafür fehlt die Berechtigung.' : 'Nicht gespeichert. Prüfe die Verbindung.', 5000); }
      finally { $('ed-speichern').disabled = false; }
      if (ref && ref !== neu) { delete lokal[ref]; speichereLokal(); }
      schulListe[neu] = d;
      ref = neu;
    } else {
      ref = ref || 'lokal.' + neueId(12);
      lokal[ref] = d;
      if (!speichereLokal()) return toast('Der Browser lässt das Speichern nicht zu.');
    }
    merke(SPEICHER, ref);
    aktualisiere(ref);
    zeige('start');
    toast('«' + name + '» gespeichert.');
  });

  $('sz-loeschen').addEventListener('click', async () => {
    const ref = szenario.id, name = szenario.name;
    if (!darfAendern(ref)) { delete lokal[ref]; speichereLokal(); aktualisiere(SZENARIEN[0].id); return; }
    const beiSchule = !!schulListe[ref];
    if (!confirm('«' + name + '»' + (beiSchule ? ' für alle' : '') + ' löschen?')) return;
    if (beiSchule) {
      try { await db(pfad(ref), 'DELETE'); }
      catch (e) { return toast('Löschen fehlgeschlagen.'); }
      delete schulListe[ref];
    }
    delete lokal[ref];
    speichereLokal();
    aktualisiere(SZENARIEN[0].id);
    merke(SPEICHER, SZENARIEN[0].id);
  });

  /* ── An die Tische ───────────────────────────────────── */
  const teilLink = ref => new URL('./#sz=' + ref, location.href).href;
  $('sz-teilen').addEventListener('click', () => {
    $('tl-name').textContent = szenario.name;
    $('tl-qr').replaceChildren(qrBildFuer(teilLink(szenario.id), 'zum Spiel'));
    $('tl-link').textContent = teilLink(szenario.id);
    zeige('teilen');
  });
  $('tl-zurueck').addEventListener('click', () => zeige('start'));
  $('tl-kopieren').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('tl-link').textContent); toast('Link kopiert.'); }
    catch (e) { prompt('Link kopieren:', $('tl-link').textContent); }
  });

  /* Per QR-Code gekommen: Szenario ohne Anmeldung lesen und im Browser behalten */
  async function empfange() {
    const m = location.hash.match(/^#sz=([a-z0-9.]+)$/);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    const ref = m[1];
    if (!DB_URL || !istRef(ref)) return toast('Dieser Link ist ungültig.', 5000);
    let d = null;
    try { d = await db(pfad(ref), null, null, true); }
    catch (e) { return toast('Das Szenario liess sich nicht laden.', 5000); }
    if (!alsSzenario(ref, d)) return toast('Dieses Szenario gibt es nicht mehr.', 5000);
    delete d.von;
    lokal[ref] = d;
    speichereLokal();
    merke(SPEICHER, ref);
    zeige('start');
    aktualisiere(ref);
    toast('«' + d.name + '» ist bereit.');
  }

  addEventListener('hashchange', empfange);
  aktualisiere();
  empfange();
  /* Nur wer den Code schon einmal eingegeben hat, meldet sich an */
  if (DB_URL && text(KUERZEL)) token().then(ladeSchule).then(() => aktualisiere()).catch(() => {});
})();
