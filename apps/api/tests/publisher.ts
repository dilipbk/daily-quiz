import {
  memoryMediaStore,
  publishCollection,
  publishQuestion,
  publishQuiz,
  retireItem,
} from '../src/content/index.ts';
import { parseLocalDate } from '@repo/game-rules';
import { createDb } from '../src/db/client.ts';
import type { TestDatabase } from './db/harness.ts';

export const today = parseLocalDate('2026-12-13');
export const reviewer = 'example-reviewer';
export const paragraph = (text: string) => ({
  type: 'paragraph',
  children: [{ type: 'text', text }],
});

interface QuizParts {
  readonly topic: string;
  readonly questions?: readonly string[];
  readonly title?: string;
  readonly version?: number;
  /** When the item was first imported: what a list is ordered by. */
  readonly at?: string;
}

/** Publishes small content into a test's database, as the catalogue and quiz sessions read it. */
export function publisher(db: TestDatabase) {
  /** The staff the content is published and retired by. */
  const addStaff = () =>
    db.staffPool.query(
      `INSERT INTO staff (handle, role) VALUES ('example-reviewer', 'reviewer'), ('example-admin', 'admin')`,
    );

  const admin = () => createDb(db.staffPool);
  const deps = () => ({
    db: admin(),
    media: memoryMediaStore(),
    mediaBaseUrl: 'https://media.example.com',
  });

  async function addVersion(kind: string, id: string, version: number, file: unknown, at?: string) {
    await db.pool.query(
      `INSERT INTO content_items (kind, id, created_at) VALUES ($1, $2, coalesce($3, now()))
       ON CONFLICT DO NOTHING`,
      [kind, id, at ?? null],
    );
    await db.pool.query(
      `INSERT INTO content_versions (kind, id, version, file, file_hash)
       VALUES ($1, $2, $3, $4::text::jsonb, md5($4::text))`,
      [kind, id, version, JSON.stringify(file)],
    );
  }

  /** A true-or-false question, published. */
  async function question(id: string, parts: Record<string, unknown> = {}, version = 1) {
    await addVersion('question', id, version, {
      id,
      locale: 'en',
      domain: 'science',
      difficulty: 'medium',
      drafter: { person: 'example-drafter' },
      factCheck: { checker: { person: 'example-checker' } },
      prompt: [paragraph('Is it so?')],
      question: { type: 'true_false', payload: {}, key: { value: true } },
      explanation: [paragraph('It is.')],
      sources: [{ title: 'A source', url: 'https://example.com/a' }],
      ...parts,
    });
    await publishQuestion(deps(), { id, version, reviewer, today });
  }

  /** A quiz of the questions named, published. */
  async function quiz(id: string, parts: QuizParts) {
    const { topic, questions = ['q-plain'], title = `Quiz ${id}`, version = 1, at } = parts;
    await addVersion(
      'quiz',
      id,
      version,
      {
        id,
        locale: 'en',
        title,
        domain: 'science',
        topic,
        drafter: { person: 'example-drafter' },
        questions,
      },
      at,
    );
    await publishQuiz(deps(), { id, version, reviewer, today });
  }

  async function collection(slug: string, quizzes: readonly string[], version = 1) {
    await addVersion('collection', slug, version, { slug, title: `Collection ${slug}`, quizzes });
    await publishCollection(deps(), { id: slug, version, reviewer, today });
  }

  const retire = (kind: 'question' | 'quiz' | 'collection', id: string) =>
    retireItem(admin(), kind, id, 'example-admin');

  return { deps, addStaff, addVersion, question, quiz, collection, retire };
}
