/**
 * Plate normalisation (Section 06: "Plates are stored twice: as typed
 * (`KA 05 MX 2291`) and normalised (`KA05MX2291`, uppercase, no spaces,
 * common OCR swaps fixed)"). This module produces the normalised form used
 * for every lookup and comparison.
 */

/** Common OCR confusions on Indian plates, applied only to the normalised copy. */
const OCR_FIXES: ReadonlyArray<readonly [RegExp, string]> = [
  [/O/g, '0'],
  [/I/g, '1'],
  [/S/g, '5'], // applied last-resort only to the numeric-looking suffix, see normalisePlate
];

/** Uppercases, strips everything but letters/digits. Does not apply OCR fixes. */
export function stripPlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Normalises a plate for storage and matching. Indian plates are
 * `SS DD LL(L) NNNN` (state code, RTO code, series letters, a 4-digit
 * number); OCR commonly confuses O/0, I/1 and S/5, and only in the final
 * 4-character number, so the fix is applied to that fixed-width tail by
 * position, not by matching `\d`, since an OCR'd letter would not match
 * `\d` in the first place and a position-based split still finds it.
 */
export function normalisePlate(raw: string): string {
  const stripped = stripPlate(raw);
  if (stripped.length <= 4) return stripped;
  const head = stripped.slice(0, -4);
  const tail = stripped.slice(-4);
  let fixedTail = tail;
  for (const [pattern, replacement] of OCR_FIXES) {
    fixedTail = fixedTail.replace(pattern, replacement);
  }
  return `${head}${fixedTail}`;
}

export function formatPlateForDisplay(normalised: string): string {
  // KA05MX2291 -> KA 05 MX 2291 (best-effort; falls back to the raw string).
  const match = /^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{3,4})$/.exec(normalised);
  if (!match) return normalised;
  const [, state, rto, series, number] = match;
  return `${state} ${rto} ${series} ${number}`;
}
