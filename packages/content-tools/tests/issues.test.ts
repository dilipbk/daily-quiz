import { describe, expect, it } from 'vitest';
import { levelOf, type Issue, type Severity } from '../src/index.ts';

const issue = (severity: Severity): Issue => ({
  code: 'schema.invalid_value',
  severity,
  path: ['prompt'],
  message: 'a message',
  rules: [],
});

describe('levelOf', () => {
  it('levelOf: an error is invalid, pending alone is draft, warnings alone are ready', () => {
    expect(levelOf([])).toBe('ready');
    expect(levelOf([issue('warning')])).toBe('ready');
    expect(levelOf([issue('pending'), issue('warning')])).toBe('draft');
    expect(levelOf([issue('error')])).toBe('invalid');
    expect(levelOf([issue('warning'), issue('pending'), issue('error')])).toBe('invalid');
  });
});
