// UUIDs that work everywhere, including insecure http:// pages on the LAN.
// The browser's crypto.randomUUID (which expo-crypto delegates to on web) only
// exists on secure origins (https / localhost); getRandomValues always exists.
import * as Crypto from 'expo-crypto';

export function randomUUID() {
  try {
    return Crypto.randomUUID();
  } catch {
    const b = Crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; // version 4
    b[8] = (b[8] & 0x3f) | 0x80; // variant 10xx
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0'));
    return [
      h.slice(0, 4).join(''), h.slice(4, 6).join(''), h.slice(6, 8).join(''),
      h.slice(8, 10).join(''), h.slice(10).join(''),
    ].join('-');
  }
}
