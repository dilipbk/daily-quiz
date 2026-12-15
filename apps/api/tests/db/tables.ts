import * as content from '../../src/content/tables.ts';
import * as identity from '../../src/identity/tables.ts';
import * as players from '../../src/players/tables.ts';
import * as progress from '../../src/progress/tables.ts';
import * as rateLimit from '../../src/rate-limit/tables.ts';
import * as sessions from '../../src/sessions/tables.ts';
import * as staff from '../../src/staff/tables.ts';

/**
 * Every module's `tables.ts`, whole. A module that adds a table file adds one line here, and the
 * drift test then holds each table it exports to the migrated schema (ADR 0091, BE-02).
 */
export const moduleTables: readonly Readonly<Record<string, unknown>>[] = [
  content,
  identity,
  players,
  progress,
  rateLimit,
  sessions,
  staff,
];
