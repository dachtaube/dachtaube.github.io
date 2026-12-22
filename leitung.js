/* Vorbereitungsseite – gemeinsam für Standpunkt-Linie und Brief an mich:
   Teilen (Link, QR, Code, Beamer), Steuerungs-Link, Löschfrist-Liste, Laden.

   leitung({
     art,                        sitzungsArt(…)
     sache: 'Standpunkt-Linie',  Name in Meldungen
     hash: 's',                  Adresse der Vorbereitung: #s=<id>
     seite: 'linie.html?s=',     Teilnahmeseite
     zweig: id => '…',           Zweig, in dem «meta» liegt
     leer(),                     Entwurf zeigen
     zeige(meta, baum)           Stand zeichnen
     neu(owner) → {meta, weitere(id)}   beim Erstellen (null: Eingabe fehlt)
   }) */
'use strict';
const $ = id => document.getElementById(id);
const DARSTELLUNGEN = ['farbe', 'dunkel', 'weiss'];

function leitung(cfg) {
  const L = { id: null, meta: null, baum: {} };
  let trenne = null;
  const meta = () => cfg.zweig(L.id) + '/meta';
  const link = id => new URL(cfg.seite + id, location.href).href;

  /* Werte unter meta ändern, mit Rückmeldung */
  L.setze = async (werte, weitere = {}) => {
    const a = Object.assign({}, weitere);
    for (const [n, w] of Object.entries(werte)) a[meta() + '/' + n] = w;
    const ok = await speichere(a);
    $('gespeichert').innerHTML = '<span class="ic ' + (ok ? 'ic-haken' : 'ic-warnung') + '" aria-hidden="true"></span> ' + (ok ? 'Gespeichert' : 'Nicht gespeichert');
    return ok;
  };

  function zeigeTeilen() {
    $('vor-erstellen').hidden = !!L.id;
    $('nach-erstellen').hidden = !L.id;
    $('steuerung').hidden = !L.id;
    $('gespeichert').textContent = '';
    $('keine-leitung').hidden = true;
    if (!L.id) return;
    $('link-feld').textContent = link(L.id);
    $('oeffnen-btn').href = link(L.id);
    $('qr-bild').replaceChildren(qrBildFuer(link(L.id), 'zum Mitmachen'));
  }

  async function lade(id) {
    if (trenne) trenne();
    trenne = null;
    L.id = id;
    L.meta = null;
    L.baum = {};
    $('erstellen-btn').disabled = false;
    zeigeTeilen();
    $('code-feld').hidden = true;
    if (!id) return cfg.leer();
    let erstes = true;
    trenne = verfolge(cfg.zweig(id), { beiAenderung: baum => {
      if (L.id !== id) return;
      L.baum = baum;
      L.meta = baum.meta || null;
      if (!L.meta) {
        if (erstes) { toast('Diese Sitzung gibt es nicht mehr.'); cfg.art.vergiss(id); location.hash = ''; }
        return;
      }
      if (erstes) {
        erstes = false;
        cfg.art.binLeitung(id, L.meta).then(ok => {
          if (L.id !== id) return;
          $('keine-leitung').hidden = ok;
          if (ok) { cfg.art.merke(id, { titel: L.meta.frage, c: L.meta.code }); zeichneListe(); }
        });
      }
      $('code-feld').hidden = !L.meta.code;
      $('code-wert').textContent = L.meta.code || '';
      $('code-adresse').textContent = kurzcodeAdresse();
      zeichneQrSchalter(L.meta.qr !== false);
      for (const k of DARSTELLUNGEN) $(k + '-btn').setAttribute('aria-pressed', (L.meta.darstellung || 'farbe') === k);
      cfg.zeige(L.meta, baum);
    }, beiStatus: (text, ok) => { if (!ok) $('gespeichert').textContent = text; } });
  }

  async function erstelle() {
    if ($('erstellen-btn').disabled) return;
    $('erstellen-btn').disabled = true;
    try {
      const n = cfg.neu(await meineKennung());
      if (!n) { $('erstellen-btn').disabled = false; return; }
      const id = neueId(12), k = neueId(24);
      const code = await cfg.art.erstelle(id, cfg.zweig(id) + '/meta', n.meta, n.weitere(id, k));
      cfg.art.merke(id, { titel: n.meta.frage, k, c: code });
      location.hash = cfg.hash + '=' + id;
    } catch (e) {
      toast(cfg.sache + ' konnte nicht erstellt werden (' + e.message + ').');
      $('erstellen-btn').disabled = false;
    }
  }

  async function kopiere(text, meldung) {
    try { await navigator.clipboard.writeText(text); toast(meldung); }
    catch (e) { prompt('Link kopieren:', text); }
  }
  L.kopiere = kopiere;
  L.link = link;

  async function leitungsLink() {
    const u = cfg.art.meine().find(x => x.id === L.id);
    if (!u || !u.k) return toast('Den Steuerungs-Link gibt es nur im Browser, der die Sitzung erstellt hat.');
    kopiere(new URL('./#' + cfg.hash + '=' + L.id + '&k=' + u.k, location.href).href, 'Steuerungs-Link kopiert. Gut aufbewahren!');
  }

  function zeichneListe() {
    const liste = cfg.art.meine();
    $('liste').replaceChildren();
    $('liste-leer').hidden = liste.length > 0;
    liste.forEach(u => {
      const el = document.createElement('div');
      el.className = 'eintrag' + (u.id === L.id ? ' aktiv' : '');
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = u.titel || cfg.sache;
      const datum = document.createElement('span');
      datum.className = 'datum';
      datum.textContent = new Date(u.t).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' });
      name.appendChild(datum);
      const knopf = (text, aktion) => {
        const b = document.createElement('button');
        b.className = 'btn btn-sec btn-klein';
        b.textContent = text;
        b.addEventListener('click', aktion);
        return b;
      };
      el.append(name,
        knopf('Bearbeiten', () => { location.hash = cfg.hash + '=' + u.id; scrollTo({ top: 0, behavior: 'smooth' }); }),
        Object.assign(document.createElement('a'), { className: 'btn btn-sec btn-klein', textContent: 'Öffnen', href: link(u.id), target: '_blank' }),
        knopf('Löschen', async () => {
          if (!confirm('«' + (u.titel || cfg.sache) + '» endgültig löschen?')) return;
          try {
            await cfg.art.loesche(u.id);
            cfg.art.vergiss(u.id);
            if (u.id === L.id) location.hash = ''; else zeichneListe();
            toast('Gelöscht.');
          } catch (e) { toast('Löschen fehlgeschlagen (' + e.message + ').'); }
        }));
      $('liste').appendChild(el);
    });
  }

  async function start() {
    const m = location.hash.match(new RegExp('[#&]' + cfg.hash + '=([a-z0-9]{12})'));
    const k = location.hash.match(/&k=([a-z0-9]{16,40})/);
    if (m && k) {
      /* Steuerungs-Link: Rechte für diesen Browser holen, Schlüssel aus der Adresse entfernen */
      history.replaceState(null, '', '#' + cfg.hash + '=' + m[1]);
      if (await cfg.art.werdeLeitung(m[1], k[1])) { cfg.art.merke(m[1], { k: k[1] }); toast('Du leitest jetzt mit.'); }
      else toast('Dieser Steuerungs-Link ist ungültig.');
    }
    await lade(m ? m[1] : null);
    zeichneListe();
  }

  $('testmodus').hidden = !!DB_URL;
  for (const k of DARSTELLUNGEN) $(k + '-btn').addEventListener('click', () => L.meta && L.setze({ darstellung: k }));
  $('erstellen-btn').addEventListener('click', erstelle);
  $('kopieren-btn').addEventListener('click', () => kopiere(link(L.id), 'Link kopiert.'));
  $('neue-btn').addEventListener('click', () => { location.hash = ''; });
  $('leitung-btn').addEventListener('click', leitungsLink);
  $('beamer-btn').addEventListener('click', () => {
    const w = window.open(link(L.id) + '&beamer=1', cfg.hash + '-beamer-' + L.id, 'popup,width=1280,height=800');
    if (!w) toast('Das Fenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.'); else w.focus();
  });
  $('qr-beamer-btn').addEventListener('click', () => L.meta && L.setze({ qr: L.meta.qr === false }));
  $('gross-btn').addEventListener('click', () => {
    $('overlay-titel').textContent = (L.meta && L.meta.frage) || cfg.sache;
    $('overlay-bild').replaceChildren(qrBildFuer(link(L.id), 'zum Mitmachen'));
    $('overlay-code').hidden = !(L.meta && L.meta.code);
    $('overlay-code').textContent = '';
    if (L.meta && L.meta.code) $('overlay-code').append('Code auf ' + kurzcodeAdresse(), codeFett(L.meta.code));
    $('overlay').classList.add('offen');
  });
  $('overlay').addEventListener('click', () => $('overlay').classList.remove('offen'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('overlay').classList.remove('offen'); });
  addEventListener('hashchange', start);
  addEventListener('DOMContentLoaded', () => {
    start();
    cfg.art.raeumeAuf().then(ids => { if (ids.length) zeichneListe(); });
  });
  return L;
}
