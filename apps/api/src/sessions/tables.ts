import type { Completion, CompletionResult } from '@repo/contracts';
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { QuestionPins } from '../content/index.ts';
import type { DataMap } from '../db/data-map.ts';
import { players } from '../players/tables.ts';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.
const at = (name: string) => timestamp(name, { withTimezone: true });

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id),
    source: text('source', { enum: ['global_daily', 'quiz'] }).notNull(),
    mode: text('mode', { enum: ['standard', 'relaxed', 'practice'] }).notNull(),
    /** A daily's date and the version of its body; null for a quiz. */
    localDate: date('local_date'),
    contentVersion: text('content_version'),
    /** Counts a player's sessions of one quiz, from 1 (ADR 0124). */
    attempt: integer('attempt').notNull().default(1),
    /** A quiz's own columns; null for a daily. */
    quizId: text('quiz_id'),
    quizVersion: integer('quiz_version'),
    questionPins: jsonb('question_pins').$type<QuestionPins>(),
    createdAt: at('created_at').notNull().defaultNow(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [
    unique('sessions_player_source_date_key').on(table.playerId, table.source, table.localDate),
    uniqueIndex('sessions_player_id_quiz_id_attempt_key')
      .on(table.playerId, table.quizId, table.attempt)
      .where(sql`quiz_id IS NOT NULL`),
  ],
);

/** A session's one completion, as credited (ADR 0121). Appended, never changed. */
export const completions = pgTable(
  'completions',
  {
    sessionId: uuid('session_id')
      .primaryKey()
      .references(() => sessions.id),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id),
    idempotencyKey: text('idempotency_key').notNull(),
    requestHash: text('request_hash').notNull(),
    engineVersion: integer('engine_version').notNull(),
    completedAt: at('completed_at').notNull(),
    receivedAt: at('received_at').notNull(),
    creditedDate: date('credited_date').notNull(),
    dailyDate: date('daily_date'),
    totalPoints: integer('total_points').notNull(),
    ranked: boolean('ranked').notNull(),
    signals: text('signals').array().notNull(),
    answers: jsonb('answers').$type<Completion['answers']>().notNull(),
    result: jsonb('result').$type<CompletionResult>().notNull(),
  },
  (table) => [
    unique('completions_player_id_idempotency_key_key').on(table.playerId, table.idempotencyKey),
    index('completions_daily_date_total_points_idx')
      .on(table.dailyDate, table.totalPoints)
      .where(sql`ranked AND daily_date IS NOT NULL`),
  ],
);

/** Game data keyed by the player, nothing personal. Deleting an account deletes it. */
export const dataMapEntries: DataMap = {
  'public.sessions': {
    area: 'game',
    kind: 'state',
    grants: ['SELECT', 'INSERT'],
    columns: {
      id: 'none',
      player_id: 'player_ref',
      source: 'none',
      mode: 'none',
      local_date: 'none',
      content_version: 'none',
      attempt: 'none',
      quiz_id: 'none',
      quiz_version: 'none',
      question_pins: {
        class: 'none',
        reviewed:
          'The question versions a quiz session plays and what they are scored with (ADR 0124). No player data.',
      },
      created_at: 'none',
      expires_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
  'public.completions': {
    area: 'game',
    kind: 'ledger',
    grants: ['SELECT', 'INSERT'],
    columns: {
      session_id: 'none',
      player_id: 'player_ref',
      idempotency_key: 'none',
      request_hash: 'none',
      engine_version: 'none',
      completed_at: 'none',
      received_at: 'none',
      credited_date: 'none',
      daily_date: 'none',
      total_points: 'none',
      ranked: 'none',
      signals: 'none',
      answers: {
        class: 'none',
        reviewed:
          "The answers given: question ids, chosen options and times. A typed answer is free text the player wrote, at most 256 characters, kept until the account is deleted and shown to nobody. PRIV-05's forms count it.",
      },
      result: {
        class: 'none',
        reviewed:
          "The server's grades, points, XP and progress, as first answered. No player text.",
      },
    },
    onAccountDeletion: 'delete',
  },
};
