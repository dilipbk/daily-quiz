import { sql } from 'drizzle-orm';
import type { Executor } from '../src/db/client.ts';
import { players } from '../src/players/index.ts';

// Players for local work and for the plans tests assert on (D6, BE-02). A seed is the one writer
// to a module's table from outside the module (ADR 0091): it fills the table the way a migration
// shapes it, so it reaches the table through the module's index rather than through a command.

/**
 * Inserts players `00000000-0000-7000-8000-000000000001` up to `count`, in one statement however
 * many there are, and returns how many rows were new. Safe to run again: ids already there are
 * skipped.
 */
export async function seedPlayers(executor: Executor, count: number): Promise<number> {
  const result = await executor.execute(sql`
    INSERT INTO ${players} (${sql.identifier(players.id.name)})
    SELECT ('00000000-0000-7000-8000-' || lpad(i::text, 12, '0'))::uuid
      FROM generate_series(1, ${count}::int) AS i
    ON CONFLICT DO NOTHING`);
  return result.rowCount ?? 0;
}
