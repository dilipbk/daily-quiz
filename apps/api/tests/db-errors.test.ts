import { describe, expect, it } from 'vitest';
import { serverSqlstate } from '../src/db/errors.ts';

// Which part of a database error may be logged (CS-26): the server's SQLSTATE, never a message.
describe('serverSqlstate', () => {
  const fromServer = Object.assign(new Error('canceling statement'), {
    code: '57014',
    severity: 'ERROR',
  });

  it('is the code of an error the server sent', () => {
    expect(serverSqlstate(fromServer)).toBe('57014');
  });

  it("is read through Drizzle's wrapper, whose cause is pg's error", () => {
    expect(serverSqlstate(new Error('Failed query', { cause: fromServer }))).toBe('57014');
  });

  it('is undefined for a Node error, a non-error and a wrapper of nothing from the server', () => {
    expect(serverSqlstate(Object.assign(new Error('x'), { code: 'EPIPE' }))).toBeUndefined();
    expect(serverSqlstate('57014')).toBeUndefined();
    expect(serverSqlstate(undefined)).toBeUndefined();
    expect(serverSqlstate(new Error('Failed query', { cause: new Error('x') }))).toBeUndefined();
  });
});
