import { DatabaseError } from 'pg';
import { describe, expect, it } from 'vitest';
import { dbErrorFields, errorLogFields } from '../src/db/errors.ts';
import { uniqueViolation } from './support.ts';

// What of a database error may be logged (ADR 0099, CS-26): its SQLSTATE and the identifiers a
// migration wrote, read by one function. Never a message, a detail, the SQL or its parameters.

const MARKER = 'do-not-log-7f3a';

/** A server's error with only a code, a severity and the fields given. */
function serverError(fields: Record<string, unknown>): DatabaseError {
  return Object.assign(new DatabaseError('x', 0, 'error'), {
    severity: 'ERROR',
    code: '23505',
    ...fields,
  });
}

/** `error` wrapped `depth` times, each wrapper holding the one below as its cause. */
function wrapped(error: Error, depth: number): Error {
  let outer = error;
  for (let i = 0; i < depth; i += 1) outer = new Error(`Failed query ${MARKER}`, { cause: outer });
  return outer;
}

describe('dbErrorFields', () => {
  it('only the allowed fields are copied', () => {
    const fields = dbErrorFields(uniqueViolation(MARKER));

    expect(fields).toEqual({
      sqlstate: '23505',
      severity: 'ERROR',
      schema: 'public',
      table: 'players',
      column: 'email',
      dataType: 'text',
      constraint: 'players_email_key',
      routine: '_bt_check_unique',
    });
    expect(JSON.stringify(fields)).not.toContain(MARKER);

    // Every field outside the allow-list, each shaped like an identifier so the pattern alone
    // would let it through: only the allow-list keeps it out.
    const unsafe = ['detail', 'hint', 'position', 'internalPosition', 'internalQuery', 'where'];
    const others = Object.fromEntries(
      [...unsafe, 'file', 'line', 'name', 'length'].map((name) => [name, 'do_not_log']),
    );
    const named = Object.assign(new DatabaseError('do_not_log', 0, 'error'), {
      severity: 'ERROR',
      code: '23505',
      ...others,
    });
    expect(dbErrorFields(named)).toEqual({ sqlstate: '23505', severity: 'ERROR' });
  });

  it('a field that is not a plain identifier is dropped', () => {
    const longest = `c${'x'.repeat(62)}`;
    expect(dbErrorFields(serverError({ constraint: 'x"; y', table: longest }))).toEqual({
      sqlstate: '23505',
      severity: 'ERROR',
      table: longest,
    });
    expect(dbErrorFields(serverError({ constraint: `c${'x'.repeat(63)}` }))).toEqual({
      sqlstate: '23505',
      severity: 'ERROR',
    });
    expect(dbErrorFields(serverError({ column: 1, schema: '1abc', routine: 'a b' }))).toEqual({
      sqlstate: '23505',
      severity: 'ERROR',
    });
  });

  it('a code that is not five characters of A to Z and 0 to 9 gives undefined', () => {
    for (const code of ['2350', '235050', '2350a', '23 05', '', 23505, undefined]) {
      expect(dbErrorFields(serverError({ code })), String(code)).toBeUndefined();
    }
    // A Node error's code has no severity beside it: not the server's.
    const nodeError = Object.assign(new Error('x'), { code: 'EPIPE' });
    expect(dbErrorFields(nodeError)).toBeUndefined();
    expect(dbErrorFields(serverError({ severity: undefined }))).toBeUndefined();
  });

  it('the pg error is found under cause, up to five deep, and not at six', () => {
    const error = serverError({ table: 'players' });
    const expected = { sqlstate: '23505', severity: 'ERROR', table: 'players' };
    for (const depth of [0, 1, 5]) expect(dbErrorFields(wrapped(error, depth))).toEqual(expected);
    expect(dbErrorFields(wrapped(error, 6))).toBeUndefined();
  });

  it('a value that is not an Error gives undefined', () => {
    for (const value of [
      { code: '23505', severity: 'ERROR' },
      new Error('x', { cause: { code: '23505', severity: 'ERROR' } }),
      '23505',
      null,
      undefined,
    ]) {
      expect(dbErrorFields(value)).toBeUndefined();
    }
  });
});

describe('errorLogFields', () => {
  it("a wrapped database error gives the wrapper's name and the SQLSTATE, never a message", () => {
    const fields = errorLogFields(uniqueViolation(MARKER));

    // Drizzle's error keeps Error's name.
    expect(fields).toEqual({ error: 'Error', sqlstate: '23505' });
    expect(JSON.stringify(fields)).not.toContain(MARKER);
  });

  it('any other failure gives its name, or its type when it is not an Error', () => {
    expect(errorLogFields(new TypeError(MARKER))).toEqual({
      error: 'TypeError',
      sqlstate: undefined,
    });
    expect(errorLogFields(MARKER)).toEqual({ error: 'string', sqlstate: undefined });
  });
});
