/** UUIDv7: op tijd gesorteerd (goed voor indexen) en client-side te genereren. */
export function uuidv7(now: number = Date.now()): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  for (let i = 0; i < 6; i++) b[i] = Math.floor(now / 2 ** (8 * (5 - i))) & 0xff;
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Vaste id uit een sleutel. Twee toestellen maken zo voor hetzelfde ding dezelfde id, zodat samenvoegen klopt. */
export function stableId(key: string): string {
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a];
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    h = [h[1] ^ Math.imul(h[0] ^ c, 0x238f13af), h[2] ^ Math.imul(h[1] ^ c, 0xb17217f1), h[3] ^ Math.imul(h[2] ^ c, 0x38495ab5), h[0] ^ Math.imul(h[3] ^ c, 0xa1d38b45)];
  }
  const mix = (x: number) => { x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return (x ^ (x >>> 16)) >>> 0; };
  const sum = h[0] ^ h[1] ^ h[2] ^ h[3], s = h.map((x, i) => mix(x ^ Math.imul(sum, i + 1)).toString(16).padStart(8, "0")).join("");
  // Versie 8: vrij te kiezen inhoud.
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-8${s.slice(13, 16)}-${((parseInt(s[16], 16) & 3) | 8).toString(16)}${s.slice(17, 20)}-${s.slice(20)}`;
}
