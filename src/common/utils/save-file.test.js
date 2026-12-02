import { describe, expect, it } from 'vitest';
import { fileNameFrom } from './save-file.js';

describe('fileNameFrom', () => {
  it('reads a quoted name and strips path separators', () => {
    expect(fileNameFrom(new Headers({ 'Content-Disposition': 'attachment; filename="survey-1.csv"' }), 'x.csv')).toBe('survey-1.csv');
    expect(fileNameFrom(new Headers({ 'Content-Disposition': 'attachment; filename="a/b.csv"' }), 'x.csv')).toBe('a_b.csv');
  });
  it('falls back without a header', () => {
    expect(fileNameFrom(new Headers(), 'x.csv')).toBe('x.csv');
    expect(fileNameFrom(undefined, 'x.csv')).toBe('x.csv');
  });
});
