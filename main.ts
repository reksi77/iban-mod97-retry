import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Fastest Bulk IBAN Checksum Validator.
// One pass over the input bytes. A line that starts with two letters and
// two check digits (compact and groups-of-four layouts both do) takes a
// fast path; anything else walks the spaces. The body is scanned through
// a packed lookup table: LUT[byte] is (multiplier << 6) | value for a
// digit (x10, value 0-9) or letter (x100, value 10-35, either case), -1
// for a space, -2 for the newline, -3 for anything else (punctuation and
// the bytes of a non-ASCII letter included). The mod-97 remainder of the
// body is carried in a plain number and reduced only when it grows past
// 10^7, so the next step (x100 for a letter) stays below 2^30. The first
// four characters are folded in at the end of the line with a single %.
// Lines decided early (fewer than two leading letters, a bad character,
// a 35th character) skip to the next newline with Buffer.indexOf instead
// of walking the rest of the line. Answers are written byte by byte into
// one preallocated buffer and the file is written once.

const LUT = new Int16Array(256).fill(-3);
for (let k = 0; k < 10; k++) LUT[48 + k] = (10 << 6) | k;
for (let k = 0; k < 26; k++) { LUT[65 + k] = (100 << 6) | (10 + k); LUT[97 + k] = (100 << 6) | (10 + k); }
LUT[32] = -1;
LUT[10] = -2;

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + "/" + name);
const n = buf.length;

let cap = n + 1024;
let out = Buffer.allocUnsafe(cap);
let o = 0;
let i = 0;

while (i < n) {
  if (o + 11 > cap) {
    cap *= 2;
    const grown = Buffer.allocUnsafe(cap);
    out.copy(grown, 0, 0, o);
    out = grown;
  }

  // Fast path: the common line starts CC + two check digits with no
  // leading spaces (compact and groups-of-four layouts both do).
  let c0, c1, d2, d3, b;
  const b0 = buf[i], b1 = buf[i + 1], b2 = buf[i + 2], b3 = buf[i + 3];
  if (i + 3 < n && ((b0 | 32) - 97) >>> 0 < 26 && ((b1 | 32) - 97) >>> 0 < 26 &&
      (b2 - 48) >>> 0 < 10 && (b3 - 48) >>> 0 < 10) {
    c0 = b0 & 223; c1 = b1 & 223; d2 = b2 - 48; d3 = b3 - 48;
    i += 4;
  } else {
  // First non-space byte: must be an ASCII letter.
  b = buf[i];
  while (b === 32) {
    i++;
    if (i >= n) break;
    b = buf[i];
  }
  if (i >= n || b === 10) {
    // Empty line, spaces only, or a trailing spaces line.
    if (i < n) i++;
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  if (b >= 65 && b <= 90) c0 = b;
  else if (b >= 97 && b <= 122) c0 = b - 32;
  else {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  i++;

  // Second non-space byte: must also be an ASCII letter.
  while (i < n && buf[i] === 32) i++;
  if (i >= n || buf[i] === 10) {
    if (i < n) i++;
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  b = buf[i];
  if (b >= 65 && b <= 90) c1 = b;
  else if (b >= 97 && b <= 122) c1 = b - 32;
  else {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  i++;

  // Two check digits.
  while (i < n && buf[i] === 32) i++;
  if (i >= n || buf[i] === 10) {
    if (i < n) i++;
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  b = buf[i];
  if (b < 48 || b > 57) {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  d2 = b - 48;
  i++;
  while (i < n && buf[i] === 32) i++;
  if (i >= n || buf[i] === 10) {
    if (i < n) i++;
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  b = buf[i];
  if (b < 48 || b > 57) {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  d3 = b - 48;
  i++;
  }

  // Body: letters and digits, carrying the remainder.
  let count = 4;
  let rem = 0;
  let bad = false;
  while (true) {
    b = buf[i++];
    const e = LUT[b];
    if (e >= 0) {
      if (rem > 10000000) rem %= 97;
      rem = rem * (e >> 6) + (e & 63);
      if (++count > 34) {
        bad = true;
        break;
      }
    } else if (e === -1) {
      continue;
    } else if (e === -2) {
      break;
    } else {
      bad = true;
      break;
    }
  }

  let valid = false;
  if (bad) {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
  } else if (count >= 15) {
    // Fold in CC (as 10-35 each) and the two check digits, one %.
    const total = ((rem * 100 + (c0 - 55)) * 100 + (c1 - 55)) * 100 + d2 * 10 + d3;
    valid = total % 97 === 1;
  }

  out[o++] = c0;
  out[o++] = c1;
  out[o++] = 32;
  if (valid) {
    out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73;
    out[o++] = 68; out[o++] = 10;
  } else {
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  }
}

const outName = (name.endsWith(".in") ? name.slice(0, -3) : name) + ".out";
writeFileSync(outDir + "/" + outName, out.subarray(0, o));
