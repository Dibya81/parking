import { describe, expect, it } from 'vitest';
import { formatPlateForDisplay, normalisePlate, stripPlate } from '../../../src/core/utils/plate';

describe('plate', () => {
  it('strips spaces/hyphens and uppercases', () => {
    expect(stripPlate('ka 05 mx-2291')).toBe('KA05MX2291');
  });

  it('normalises an already-clean plate unchanged', () => {
    expect(normalisePlate('KA 05 MX 2291')).toBe('KA05MX2291');
  });

  it('fixes common OCR swaps (O/0, I/1, S/5) only in the trailing digit run', () => {
    // OCR misread the final 4 digits "2291" as "22O1" and "2951" as "29S1"
    expect(normalisePlate('KA05MX22O1')).toBe('KA05MX2201');
    expect(normalisePlate('KA05MX29S1')).toBe('KA05MX2951');
  });

  it('formats a normalised plate back for display', () => {
    expect(formatPlateForDisplay('KA05MX2291')).toBe('KA 05 MX 2291');
  });
});
