/* Brief an mich – Verschlüsselung im Gerät
   Aus dem Code (drei Wörter) entstehen mit PBKDF2 der Ablageort (schluessel)
   und der AES-Schlüssel. In der Datenbank steht nur der verschlüsselte Text. */
'use strict';

const RUNDEN = 600000;
const codeNormal = t => String(t || '').toUpperCase().replace(/[^A-Z]+/g, ' ').trim();

function neuerCode() {
  const n = WOERTER.length, grenze = 65536 - (65536 % n), w = [];
  while (w.length < 3) {
    const z = crypto.getRandomValues(new Uint16Array(1))[0];
    if (z < grenze) w.push(WOERTER[z % n]);
  }
  return w.join(' ');
}

async function leiteAb(code, id) {
  const roh = await crypto.subtle.importKey('raw', new TextEncoder().encode(codeNormal(code)), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('brief:' + id), iterations: RUNDEN }, roh, 384));
  return {
    schluessel: Array.from(bits.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''),
    aes: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt'])
  };
}

async function versiegle(text, aes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(text)));
  let s = '';
  for (const b of [...iv, ...c]) s += String.fromCharCode(b);
  return btoa(s);
}

async function entsiegle(paket, aes) {
  const b = Uint8Array.from(atob(paket), z => z.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, aes, b.slice(12)));
}
