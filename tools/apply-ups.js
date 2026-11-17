// Applies a .ups patch to a ROM, checking all three checksums stored in the patch.
// Usage: node apply-ups.js <rom> <patch.ups> <output>
const fs = require('fs');
const { crc32 } = require('zlib');
const [rom, patch, out] = process.argv.slice(2);
const src = fs.readFileSync(rom), p = fs.readFileSync(patch);

if (p.toString('ascii', 0, 4) !== 'UPS1') throw new Error('Not a UPS patch');
if (crc32(p.subarray(0, p.length - 4)) !== p.readUInt32LE(p.length - 4)) throw new Error('Patch file is corrupted');
if (crc32(src) !== p.readUInt32LE(p.length - 12)) throw new Error('Wrong base ROM (checksum mismatch)');

let i = 4;
const vlq = () => { let v = 0, shift = 1; for (;;) { const x = p[i++]; v += (x & 0x7f) * shift; if (x & 0x80) break; shift *= 128; v += shift; } return v; };
const inSize = vlq(), outSize = vlq();
if (inSize !== src.length) throw new Error('Wrong base ROM size');

const dst = Buffer.alloc(outSize);
src.copy(dst, 0, 0, Math.min(src.length, outSize));
let pos = 0;
const end = p.length - 12;
while (i < end) {
  pos += vlq();
  for (;;) { const x = p[i++]; if (x === 0) { pos++; break; } dst[pos] = (pos < src.length ? src[pos] : 0) ^ x; pos++; }
}
if (crc32(dst) !== p.readUInt32LE(p.length - 8)) throw new Error('Result checksum mismatch');
fs.writeFileSync(out, dst);
console.log(`OK: wrote ${out} (${(outSize / 1048576).toFixed(0)} MB), all checksums match`);
