/* Ablauf – Räume und das Anlegen der Aktivitäten
   ─────────────────────────────────────────────────────────
   Ein Ablauf im Raum liegt unter «raeume/<id>» (meta, schritte, da), daneben
   «raum-ablauf/<id>». Jeder Schritt verweist auf eine gewöhnliche Sitzung des
   Tools (Wortwolke, Umfrage, Exit-Ticket); Check-in braucht keine.
   Regeln: feedbackboard/database.rules.json. DB_URL leer: Testmodus.
   Wird nach firebase-kern.js und kurzcode.js geladen. */
'use strict';

const RAUM_ID = /^[a-z0-9]{12}$/;
const RAUM_FRIST = 30 * 864e5;   // wie die Sitzungen der Tools: 1 Monat

/* Die Aktivitäten, die in einen Ablauf passen. «meine», «geraet» und die Knoten sind die des Tools. */
const art = (name, farbe, praefix, rest) => Object.assign({ name, farbe, praefix, geheim: praefix + '-geheim', frist: praefix + '-ablauf', leiter: praefix + '-leiter', geraet: praefix + '-geraet', meine: praefix + '-meine', test: id => praefix + '-test-' + id }, rest);
const ARTEN = {
  checkin: { name: 'Check-in', farbe: '#ef6f53' },
  /* wie der Check-in ohne eigene Sitzung: Text und Zeit */
  auftrag: { name: 'Auftrag', farbe: '#9db4c6' },
  wortwolke: art('Wortwolke', '#e66fa5', 'wolke', { seite: '../wortwolke/', teil: 'wolke.html?w=', hash: 'w', sammlung: 'wolken' }),
  umfrage: art('Umfrage', '#63b85c', 'umfrage', { seite: '../umfrage/', teil: 'umfrage.html?u=', hash: 'u', sammlung: 'umfragen' }),
  exitticket: art('Exit-Ticket', '#a99bf0', 'ticket', { seite: '../exitticket/', teil: 'ticket.html?t=', hash: 't', sammlung: 'tickets' }),
  fragenwand: art('Fragenwand', '#f08a24', 'wand', { seite: '../fragenwand/', teil: 'frage.html?w=', hash: 'w', sammlung: 'waende', test: id => 'wand-test-waende/' + id }),
  board: art('Feedbackboard', '#f2b705', 'feedbackboard', { seite: '../feedbackboard/', teil: 'board.html?b=', hash: 'b', sammlung: 'boards', geheim: 'geheim', frist: 'ablauf', leiter: 'leiter' }),
  duell: art('Lernkarten-Duell', '#8fc1ef', 'duell', { seite: '../lernkarten/', teil: 'duell.html?d=', hash: 'd', sammlung: 'duelle' }),
  bingo: art('Bingo', '#d9c28f', 'bingo', { seite: '../bingo/', teil: 'bingo.html?b=', hash: 'b', sammlung: 'bingos' }),
  /* «baum»: im Testmodus im gemeinsamen Baum von ../sitzung.js; «zweig»: wo «meta» liegt; «schrift»: helle Schrift auf dunkler Farbe */
  standpunkt: art('Standpunkt-Linie', '#146c68', 'standpunkt', { seite: '../standpunkt/', teil: 'linie.html?s=', hash: 's', sammlung: 'standpunkte', baum: true, schrift: '#ffffff' }),
  brief: art('Brief an mich', '#9b2c43', 'brief', { seite: '../brief/', teil: 'brief.html?b=', hash: 'b', sammlung: 'briefe', zweig: '/stand', baum: true, schrift: '#ffffff' }),
  /* nur nebenbei, kein Schritt */
  schlange: art('Warteschlange', '#0027a9', 'schlange', { seite: '../warteschlange/', teil: 'schlange.html?s=', hash: 's', sammlung: 'schlangen' })
};

const SCHRITT_ARTEN = Object.keys(ARTEN).filter(t => t !== 'schlange');

/* Läuft nebenbei: Feld im Entwurf, in «meta» die Sitzung und «auf dem Beamer» */
const NEBEN = [
  { typ: 'fragenwand', wahl: 'fragen', id: 'wand', zeigen: 'wandzeigen', titel: 'Fragen', knopf: 'Fragen', geraet: 'Frage stellen', eintraege: 'fragen', offen: f => !f.beantwortet },
  { typ: 'schlange', wahl: 'schlange', id: 'schlange', zeigen: 'schlangezeigen', titel: 'Warteschlange', knopf: 'Warteschlange', geraet: 'Melden', eintraege: 'meldungen', offen: () => true }
];

const sauber = (t, max) => String(t == null ? '' : t).replace(/[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

const raumUrl = (id, pfad, token) => wurzelUrl('raeume/' + id + (pfad ? '/' + pfad : ''), token);

async function raumKennung() {
  if (DB_URL && API_KEY) { await token(); return anmeldung.uid; }
  let id = localStorage.getItem('raum-geraet');
  if (!id) { id = neueId(16); localStorage.setItem('raum-geraet', id); }
  return id;
}

/* Restzeit des Timers; «ende» negativ: angehalten */
function uhrText(ende) {
  const s = Math.max(0, Math.ceil((ende < 0 ? -ende : ende - Date.now()) / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

/* Schritte als Liste (die Datenbank liefert Feld oder Objekt) */
const schriftAuf = typ => (ARTEN[typ] && ARTEN[typ].schrift) || '#1c1c1c';

const schrittListe = baum => Object.values((baum && baum.schritte) || {}).filter(s => s && ARTEN[s.typ]);

/* Verbindung zu einem Raum: {schreibe(pfad, wert), ergaenze(pfad, objekt), lies(), trenne()} */
function raumVerbinde(id, cb) {
  return echtzeit('raum-test-' + id, (pfad, t) => raumUrl(id, pfad, t), cb);
}

/* Mehrere Stellen auf einmal ändern; null löscht */
async function raumSchreibe(aenderungen) {
  if (!DB_URL) {
    for (const [pfad, wert] of Object.entries(aenderungen)) {
      const t = teile(pfad);
      if (t[0] === 'kurzcodes') continue;   // Kurzcodes gibt es nur mit Datenbank
      const a = Object.values(ARTEN).find(x => x.sammlung === t[0]);
      if (/^(standpunkt|brief)/.test(t[0])) {
        let alles = {};
        try { alles = JSON.parse(localStorage.getItem('test-datenbank')) || {}; } catch (e) {}
        localStorage.setItem('test-datenbank', JSON.stringify(setzeIn(alles, pfad, wert) || {}));
        const c = new BroadcastChannel('test-datenbank'); c.postMessage(1); c.close();
        continue;
      }
      const sammlung = !!a || t[0] === 'raeume';
      const k = a ? a.test(t[1]) : t[0] === 'raeume' ? 'raum-test-' + t[1] : t[0].split('-')[0] + '-test-' + t[0];
      const rest = t.slice(sammlung ? 2 : 1).join('/');
      let baum = {};
      try { baum = JSON.parse(localStorage.getItem(k)) || {}; } catch (e) {}
      baum = setzeIn(baum, rest, wert) || {};
      if (Object.keys(baum).length) localStorage.setItem(k, JSON.stringify(baum)); else localStorage.removeItem(k);
      const c = new BroadcastChannel(k); c.postMessage({ pfad: rest, wert, art: 'put' }); c.close();
    }
    return true;
  }
  const r = await fetch(wurzelUrl('', await token()), { method: 'PATCH', body: JSON.stringify(aenderungen) });
  if (!r.ok) throw new Error(r.status === 401 ? 'keine Berechtigung' : 'Datenbank antwortet mit ' + r.status);
  return true;
}

/* Kennung, unter der das Tool die Leitung führt (Testmodus: eigene je Tool) */
function toolKennung(art, ich) {
  if (DB_URL && API_KEY) return ich;
  const n = art.geraet;
  let id = localStorage.getItem(n);
  if (!id) { id = neueId(16); localStorage.setItem(n, id); }
  return id;
}

/* Timer des Schritts, nur wenn eingeschaltet */
const mitUhr = (schritt, s) => s.min > 0 ? Object.assign(schritt, { min: s.min }) : schritt;

/* Sitzung eines Schritts vorbereiten: ergänzt «aenderungen», liefert den Schritt für den Raum
   und «merke», das sie in «Meine …» des Tools einträgt. */
function neueSitzung(s, ich, jetzt, aenderungen) {
  if (s.typ === 'checkin') {
    return { schritt: mitUhr({ typ: 'checkin', titel: s.art === 'out' ? 'Check-out' : 'Check-in', art: s.art, fokus: s.fokus, eigene: String(s.eigene || '').slice(0, 2000), frage: s.frage }, s), merke: () => {} };
  }
  if (s.typ === 'auftrag') {
    return { schritt: mitUhr({ typ: 'auftrag', titel: 'Auftrag', frage: zeilen(s.frage).join('\n').slice(0, 300) }, s), merke: () => {} };
  }
  const art = ARTEN[s.typ], id = neueId(12), k = neueId(24), titel = sauber(s.frage, s.typ === 'wortwolke' || s.typ === 'umfrage' || s.typ === 'exitticket' ? 200 : 120);
  const owner = toolKennung(art, ich);
  const wurzel = art.sammlung + '/' + id + (art.zweig || '');
  /* Standpunkt-Linie und Brief haben ein eigenes, strenges «meta» ohne «gesperrt» */
  const m = s.typ === 'brief' ? { owner, t: jetzt, frage: titel, qr: true, ab: jetzt + s.abTage * 864e5, ablauf: jetzt + (s.abTage + 60) * 864e5 }
    : s.typ === 'standpunkt' ? { owner, t: jetzt, frage: titel, runde: 1, zeigen: false, ansicht: s.ansicht, qr: true, frist: '1m', ablauf: jetzt + RAUM_FRIST }
    : { owner, t: jetzt, gesperrt: false, frist: '1m', ablauf: jetzt + RAUM_FRIST };
  const verborgen = s.ergebnisse === 'verborgen' ? 'verborgen' : 'live';
  if (s.typ === 'wortwolke') Object.assign(m, { frage: titel, modus: s.modus === 'karten' ? 'karten' : 'wolke', anzahl: s.anzahl || 3, ergebnisse: verborgen, darstellung: 'rosa' });
  if (s.typ === 'umfrage') {
    Object.assign(m, { frage: titel, punkte: s.punkte || 1, vorschlaege: !!s.vorschlaege, ergebnisse: verborgen, darstellung: 'hell' });
    zeilen(s.antworten).forEach((text, i) => { aenderungen[wurzel + '/antworten/' + neueId(10)] = { text: text.slice(0, 140), von: m.owner, t: jetzt + i, aus: false }; });
  }
  if (s.typ === 'exitticket') {
    const fragen = {};
    s.fragen.filter(q => sauber(q.text, 160)).slice(0, 4).forEach((q, i) => { fragen['f' + (i + 1)] = { typ: q.typ, text: sauber(q.text, 160) }; });
    Object.assign(m, { frage: titel, fragen, ergebnisse: verborgen, mindest: 3, texte: 'zeigen', darstellung: 'lila' });
  }
  if (s.typ === 'fragenwand') Object.assign(m, { titel, moderation: !!s.moderation, anonym: s.anonym !== false, abstimmen: true, minus: false, darstellung: 'hell' });
  if (s.typ === 'board') {
    const farben = ['gruen', 'rosa', 'gelb', 'blau', 'orange', 'violett'];
    const bloecke = zeilen(s.bloecke).slice(0, 6).map((text, i) => ({ id: neueId(6), farbe: farben[i], text: text.slice(0, 80) }));
    Object.assign(m, { titel, bloecke, layout: s.layout === 'spalten' ? 'spalten' : 'frei', punkte: 0 });
  }
  if (s.typ === 'duell') {
    Object.assign(m, { titel, karten: kartenObjekt(kartenAusText(s.karten).karten), modus: s.modus, teams: s.teams, anzahl: s.anzahl, zeit: s.zeit, fuellen: true, qr: true, darstellung: 'hell' });
  }
  if (s.typ === 'schlange') Object.assign(m, { titel, namen: '', fertig: true, dringend: true, darstellung: 'hell' });
  if (s.typ === 'bingo') {
    Object.assign(m, { titel, groesse: s.groesse === 16 ? 16 : 9, mehrfach: false, vorlage: 'eigene', aussagen: Object.assign({}, aussagenAusText(s.aussagen, 80, 40)), darstellung: 'hell' });
  }
  aenderungen[wurzel + '/meta'] = m;
  aenderungen[art.frist + '/' + id] = m.ablauf;
  aenderungen[art.geheim + '/' + id] = k;
  return { schritt: mitUhr({ typ: s.typ, id, titel }, s), k, merke: () => merkeSitzung(art, id, titel, k) };
}

/* «Meine …» eines Tools, samt Schlüssel zur Leitung */
function meineSitzungen(art) {
  try { return JSON.parse(localStorage.getItem(art.meine)) || []; } catch (e) { return []; }
}
function merkeSitzung(art, id, titel, k) {
  const liste = meineSitzungen(art).filter(e => e.id !== id);
  liste.unshift({ id, frage: titel, titel, t: Date.now(), k });
  localStorage.setItem(art.meine, JSON.stringify(liste));
}

/* Nicht leere Zeilen eines Textfelds */
const zeilen = t => String(t || '').split('\n').map(z => sauber(z, 300)).filter(Boolean);

/* Raum samt aller Sitzungen in einem Schritt anlegen; liefert die Kennung des Raums */
async function erzeugeRaum(entwurf) {
  const ich = await raumKennung();
  const jetzt = Date.now(), id = neueId(12);
  const aenderungen = {};
  const teileListe = entwurf.schritte.map(s => neueSitzung(s, ich, jetzt, aenderungen));
  const neben = NEBEN.filter(n => entwurf[n.wahl]).map(n => [n, neueSitzung({ typ: n.typ, frage: n.titel, anonym: true }, ich, jetzt, aenderungen)]);
  const meta = { name: sauber(entwurf.name, 80) || 'Ablauf', owner: ich, t: jetzt, ablauf: jetzt + RAUM_FRIST, pos: -1, pause: false, qr: true, toolbox: !!entwurf.toolbox };
  neben.forEach(([n, t]) => { meta[n.id] = t.schritt.id; });
  aenderungen['raeume/' + id + '/meta'] = meta;
  aenderungen['raeume/' + id + '/schritte'] = teileListe.map(t => t.schritt);
  aenderungen['raum-ablauf/' + id] = meta.ablauf;
  for (let versuch = 0; ; versuch++) {
    delete aenderungen['kurzcodes/' + meta.code];
    meta.code = neuerKurzcode();
    aenderungen['kurzcodes/' + meta.code] = { typ: 'raum', id };
    try { await raumSchreibe(aenderungen); break; }
    catch (e) { if (versuch >= 4) throw e; }
  }
  teileListe.forEach(t => t.merke());
  neben.forEach(([, t]) => t.merke());
  const liste = meineRaeume().filter(r => r.ablauf > jetzt);
  liste.unshift({ id, name: meta.name, t: jetzt, ablauf: meta.ablauf });
  localStorage.setItem('raum-meine', JSON.stringify(liste.slice(0, 20)));
  return id;
}

function meineRaeume() {
  try { return JSON.parse(localStorage.getItem('raum-meine')) || []; } catch (e) { return []; }
}

/* Zufällige Check-in-Frage (braucht checkin/fragen.js), möglichst nicht «bisher» */
function checkinFrage(s, bisher) {
  const eigene = zeilen(s.eigene);
  const basis = (window.CHECKIN_FRAGEN || []).filter(f => f.art === (s.art || 'in') && (!s.fokus || s.fokus === 'alle' || f.fokus === s.fokus)).map(f => f.text);
  const topf = eigene.length ? eigene : basis;
  const neu = topf.filter(t => t !== bisher);
  const aus = neu.length ? neu : topf;
  return aus[Math.floor(Math.random() * aus.length)] || 'Wie bist du heute da?';
}

/* ── Leitung: zweites Gerät und spontane Schritte ─────────── */
async function dbHole(pfad) {
  const r = await fetch(wurzelUrl(pfad, await token()));
  return r.ok ? r.json() : null;
}
async function dbSetze(pfad, wert) {
  const r = await fetch(wurzelUrl(pfad, await token()), { method: 'PUT', body: JSON.stringify(wert) });
  return r.ok;
}

const raumEintrag = id => meineRaeume().find(r => r.id === id);
function merkeRaum(id, daten) {
  const liste = meineRaeume();
  const e = liste.find(r => r.id === id);
  if (e) Object.assign(e, daten); else liste.unshift({ id, ...daten });
  localStorage.setItem('raum-meine', JSON.stringify(liste.slice(0, 20)));
}

/* ── Beenden und löschen ──────────────────────────────────── */
function vergissRaum(id) {
  localStorage.setItem('raum-meine', JSON.stringify(meineRaeume().filter(r => r.id !== id)));
}

/* Wert lesen; null: gibt es nicht. Wirft, wenn die Datenbank nicht antwortet. */
async function liesSicher(pfad, testSchluessel) {
  if (!DB_URL) {
    try { return JSON.parse(localStorage.getItem(testSchluessel)); } catch (e) { return null; }
  }
  const r = await fetch(wurzelUrl(pfad, await token()));
  if (r.status === 401) return null;   // abgelaufen
  if (!r.ok) throw new Error('Datenbank antwortet mit ' + r.status);
  return r.json();
}

/* {meta, schritte} eines Raums, sonst null */
async function raumStand(id) {
  const baum = await liesSicher('raeume/' + id, 'raum-test-' + id);
  return baum && baum.meta ? { meta: baum.meta, schritte: schrittListe(baum) } : null;
}

/* Ans Ende stellen; die Ergebnisse bleiben */
async function beendeRaum(id) {
  const stand = await raumStand(id);
  if (!stand) return;
  const meta = 'raeume/' + id + '/meta/';
  await raumSchreibe({ [meta + 'pos']: stand.schritte.length, [meta + 'pause']: false, [meta + 'uhr']: null });
}

/* Raum samt Ergebnissen löschen (nur das Gerät, das ihn gestartet hat).
   Versiegelte Briefe bleiben, sie werden erst später abgeholt. */
async function loescheRaum(id) {
  const stand = await raumStand(id);
  if (!stand) return vergissRaum(id);
  const liste = sitzungen(stand.meta, stand.schritte).filter(s => s.typ !== 'brief');
  await uebernimmSitzungen(id, liste);   // auf anderen Geräten ergänzte Schritte
  for (const s of liste) {
    const art = ARTEN[s.typ], wurzel = art.sammlung + '/' + s.id;
    const lies = () => liesSicher(wurzel + '/meta', art.test(s.id));
    const m = await lies();
    if (m) {
      const weg = { [wurzel]: null, [art.frist + '/' + s.id]: null, [art.geheim + '/' + s.id]: null, [art.leiter + '/' + s.id]: null };
      if (m.code) weg['kurzcodes/' + m.code] = null;
      await raumSchreibe(weg);
    }
    localStorage.setItem(art.meine, JSON.stringify(meineSitzungen(art).filter(e => e.id !== s.id)));
  }
  const weg = {};
  ['raeume', 'raum-ablauf', 'raum-geheim', 'raum-leiter', 'raum-schluessel'].forEach(n => { weg[n + '/' + id] = null; });
  await raumSchreibe(weg);
  vergissRaum(id);
}

/* Darf dieses Gerät den Raum steuern? */
async function binRaumLeitung(id, meta, ich) {
  if (!DB_URL || meta.owner === ich) return true;
  try { return (await dbHole('raum-leiter/' + id + '/' + ich)) !== null; } catch (e) { return false; }
}

/* Schlüssel aus dem Steuerungs-Link einlösen */
async function werdeRaumLeitung(id, k, meta) {
  if (!DB_URL) return true;
  const ich = await raumKennung();
  if (!await dbSetze('raum-leiter/' + id + '/' + ich, k)) return false;
  merkeRaum(id, { k, name: meta.name, t: meta.t, ablauf: meta.ablauf });
  return true;
}

/* Die Leitung der Sitzungen übernehmen, die auf einem anderen Gerät angelegt wurden.
   Liefert true, wenn alle Schritte hier steuerbar sind. */
const fehlendeSitzungen = schritte => DB_URL ? schritte.filter(s => s.id && !meineSitzungen(ARTEN[s.typ]).some(e => e.id === s.id)) : [];
async function uebernimmSitzungen(raum, schritte) {
  const fehlen = fehlendeSitzungen(schritte);
  if (!fehlen.length) return true;
  const ich = await raumKennung();
  const schluessel = await dbHole('raum-schluessel/' + raum) || {};
  let alle = true;
  for (const s of fehlen) {
    const art = ARTEN[s.typ], k = schluessel[s.id];
    if (k && await dbSetze(art.leiter + '/' + s.id + '/' + ich, k)) merkeSitzung(art, s.id, s.titel, k);
    else alle = false;
  }
  return alle;
}

/* Alle Sitzungen eines Raums: die der Schritte und was nebenbei läuft */
const sitzungen = (meta, schritte) => schritte.filter(s => s.id).concat(NEBEN.filter(n => meta[n.id]).map(n => ({ typ: n.typ, id: meta[n.id], titel: n.titel })));

/* Steuerungs-Link für den Raum: Schlüssel anlegen und die der Sitzungen hinterlegen */
async function steuerungsLink(id, meta, schritte) {
  const basis = new URL('raum.html?r=' + id, location.href).href;
  if (!DB_URL) return basis;
  let k = (raumEintrag(id) || {}).k;
  if (!k) {
    k = neueId(24);
    if (!await dbSetze('raum-geheim/' + id, k)) throw new Error('keine Berechtigung');
    merkeRaum(id, { k, name: meta.name, t: meta.t, ablauf: meta.ablauf });
  }
  const aenderungen = {};
  sitzungen(meta, schritte).forEach(s => {
    const e = meineSitzungen(ARTEN[s.typ]).find(x => x.id === s.id);
    if (e && e.k) aenderungen['raum-schluessel/' + id + '/' + s.id] = e.k;
  });
  if (Object.keys(aenderungen).length) await raumSchreibe(aenderungen);
  return basis + '#k=' + k;
}
