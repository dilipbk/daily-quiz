// `pnpm --filter @repo/api staff add <handle> --role reviewer|admin`, `staff disable <handle>`,
// `staff password <handle>`: who may sign in to the admin console (ADR 0111). It connects through
// ADMIN_DATABASE_URL as the admin role, asks for a password on the terminal and never prints it.
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { staffHandleSchema, staffRoleSchema } from '@repo/contracts/admin';
import { createDb } from '../src/db/client.ts';
import { errorLogFields } from '../src/db/errors.ts';
import { createAdminPool } from '../src/db/pool.ts';
import { ConfigError, readAdminDatabaseUrl } from '../src/env.ts';
import { createLogger } from '../src/observability/log.ts';
import { StaffRefusal, addStaff, changeStaff } from '../src/staff/index.ts';

const USAGE =
  'usage: staff add <handle> --role reviewer|admin | staff disable <handle> | staff password <handle>';

/** Reads one line from the terminal without echoing it. */
async function promptPassword(): Promise<string> {
  process.stderr.write('Password: ');
  const silent = new Writable({
    write: (_chunk, _encoding, done) => {
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output: silent, terminal: true });
  try {
    return await terminal.question('');
  } finally {
    terminal.close();
    process.stderr.write('\n');
  }
}

/** Runs the command and returns the exit code. A line never holds the URL or a password (CS-26). */
export async function runStaff(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
  print: (line: string) => void,
  readPassword: () => Promise<string> = promptPassword,
): Promise<number> {
  const [command, handleArg, flag, roleArg, ...rest] = argv.filter((arg) => arg !== '--');
  const handle = staffHandleSchema.safeParse(handleArg);
  const role = staffRoleSchema.safeParse(roleArg);
  const adding = command === 'add' && flag === '--role' && role.success && rest.length === 0;
  const changing = (command === 'disable' || command === 'password') && flag === undefined;
  if (!handle.success || !(adding || changing)) {
    print(USAGE);
    return 1;
  }
  let databaseUrl: string;
  try {
    databaseUrl = readAdminDatabaseUrl(env);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    print(error.message);
    return 1;
  }
  const logger = createLogger(print, Date.now);
  const pool = createAdminPool(databaseUrl, logger);
  try {
    const db = createDb(pool);
    if (command === 'add' && role.success) {
      await addStaff(db, { handle: handle.data, role: role.data, password: await readPassword() });
    } else if (command === 'password') {
      await changeStaff(db, handle.data, { password: await readPassword() });
    } else {
      await changeStaff(db, handle.data, { disabled: true });
    }
    print(`${command}: ${handle.data}`);
    return 0;
  } catch (error) {
    if (error instanceof StaffRefusal) print(error.message);
    else logger.error('staff command failed', { ...errorLogFields(error) });
    return 1;
  } finally {
    await pool.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await runStaff(process.argv.slice(2), process.env, console.log);
}
