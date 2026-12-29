/* Teilen – gemeinsam für die Vorbereitungsseiten
   ─────────────────────────────────────────────────────────
   QR-Code und Kurzcode, «Gross zeigen», Links kopieren und die Löschfrist.
   Wird nach gemeinsam.js, kurzcode.js und vor dem Skript der Seite geladen.
   Die Seite braucht dafür #overlay, #code-feld und #toast. */
'use strict';

/* Grosser QR-Code über der ganzen Seite, mit Titel und Kurzcode */
function zeigeOverlay({ titel, link, code, beschreibung }) {
  const el = id => document.getElementById(id);
  el('overlay-titel').textContent = titel;
  el('overlay-bild').replaceChildren(qrBildFuer(link, beschreibung));
  el('overlay-code').hidden = !code;
  el('overlay').classList.toggle('mit-code', !!code);
  el('overlay-code').replaceChildren(...(code ? ['Code auf ' + kurzcodeAdresse(), codeFett(code)] : []));
  el('overlay').classList.add('offen');
}

/* Kurzcode unter dem QR-Code; liefert, ob es einen gibt */
function zeigeKurzcode(code) {
  const el = id => document.getElementById(id);
  el('code-feld').hidden = !code;
  if (!code) return false;
  el('code-wert').textContent = code;
  el('code-adresse').textContent = kurzcodeAdresse();
  return true;
}

async function kopiereLink(link) {
  try { await navigator.clipboard.writeText(link); toast('Link kopiert.'); }
  catch (e) { toast('Kopieren nicht möglich – Link bitte markieren und kopieren.'); }
}

/* Link, mit dem sich die Sitzung auch in einem anderen Browser steuern lässt.
   schluessel: der bisherige oder leer; sonst wird einer angelegt («geheim») und gemerkt.
   anker: z. B. «w=<id>»; sache: z. B. «diese Wortwolke». */
async function kopiereSteuerung({ schluessel, geheim, merke, anker, sache }) {
  let k = schluessel;
  if (!k) {
    k = neueId(24);
    try { await schreibeWurzel({ [geheim]: k }); }
    catch (e) { return toast('Für ' + sache + ' lässt sich hier kein Steuerungs-Link erstellen.'); }
    merke(k);
  }
  const link = new URL('./#' + anker + '&k=' + k, location.href).href;
  try { await navigator.clipboard.writeText(link); toast('Steuerungs-Link kopiert. Gut aufbewahren!'); }
  catch (e) { prompt('Steuerungs-Link (gut aufbewahren):', link); }
}

/* Löschfrist setzen: in den Angaben der Sitzung und in der Ablaufliste */
async function speichereFrist(frist, sitzung, ablaufPfad, still) {
  const ablauf = frist.ms ? Date.now() + frist.ms : null;
  try {
    await schreibeWurzel({ [sitzung + '/meta/frist']: frist.id, [sitzung + '/meta/ablauf']: ablauf, [ablaufPfad]: ablauf });
  } catch (e) { if (!still) toast('Nicht gespeichert (' + e.message + ').'); }
}
