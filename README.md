# iban-mod97-retry

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reksi77/iban-mod97-retry/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reksi77/iban-mod97-retry/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Entry for the make.fun bounty
[Fastest Bulk IBAN Checksum Validator in Node](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9):
validate one candidate IBAN per input line (ISO 13616 mod-97), answering
`<CC> VALID`, `<CC> INVALID`, or `XX INVALID` when fewer than two leading
ASCII letters remain after spaces are stripped and the line is upper-cased.
Least total CPU over the hidden tests wins.

## How it works

`main.ts` (plain JavaScript, Node 22 standard library only) makes one pass
over the input bytes:

- The single file in the input directory is read once with `readFileSync`.
- A line starting with two letters and two check digits (compact and
  groups-of-four layouts both do) takes a fast path; anything else walks
  the spaces. No strings, no regular expressions, no per-line allocation.
- The body is scanned through a packed lookup table: one `Int16Array`
  entry per byte holds `(multiplier << 6) | value` for a digit (x10,
  value 0-9) or a letter of either case (x100, value 10-35), and a
  negative code for space, newline, or anything else.
- The mod-97 remainder of the body (everything after the first four
  characters) is carried in a plain number and reduced only when it passes
  10^7, so the next step (x100 for a letter) stays below 2^30 and `%`
  runs a handful of times per line instead of once per character.
- The country code and check digits are folded into the remainder at the
  end of the line with one final `% 97`.
- Lines decided early — fewer than two leading letters, a character
  outside `[A-Za-z0-9 ]`, a letter among the check digits, or a 35th
  character — skip straight to the next newline with `Buffer.indexOf`
  (a native memchr) instead of walking the rest of the line.
- Answers are written byte by byte into one preallocated buffer
  (grown only if a test is mostly empty lines) and written out once.

Non-ASCII letters never match: their UTF-8 bytes fall outside every
accepted range, so such a line is `XX INVALID` when one leads, and
`<CC> INVALID` when one appears inside.

## Run

The grader runs `node main.ts` with the test mounted at `/input` and
expects the answers in `/output`. Locally, `MAKEFUN_INPUT_DIR` and
`MAKEFUN_OUTPUT_DIR` point at the directories instead.

## License

MIT — see [LICENSE](LICENSE).
