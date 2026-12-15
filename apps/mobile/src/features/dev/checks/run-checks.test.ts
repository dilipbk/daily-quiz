import { describe, expect, it, jest } from '@jest/globals';

import { runChecks, type Check } from './run-checks';

const check = (id: string, overrides: Partial<Check> = {}): Check => ({
  id,
  label: `Check ${id}`,
  run: () => 'ok',
  ...overrides,
});

describe('runChecks', () => {
  it('returns an empty list when there are no checks', async () => {
    await expect(runChecks([])).resolves.toEqual([]);
  });

  it('reports pass, with what the check returned as the detail', async () => {
    const results = await runChecks([
      check('sync', { run: () => 'en-GB' }),
      check('async', { run: () => Promise.resolve('4.3.2') }),
    ]);

    expect(results).toEqual([
      { id: 'sync', label: 'Check sync', status: 'pass', detail: 'en-GB' },
      { id: 'async', label: 'Check async', status: 'pass', detail: '4.3.2' },
    ]);
  });

  it('reports fail with the message when a check throws, and still runs the checks after it', async () => {
    const after = jest.fn(() => 'still ran');

    const results = await runChecks([
      check('throws', {
        run: () => {
          throw new Error('native module not found');
        },
      }),
      check('after', { run: after }),
    ]);

    expect(results[0]).toMatchObject({ status: 'fail', detail: 'native module not found' });
    expect(results[1]).toMatchObject({ status: 'pass', detail: 'still ran' });
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('reports fail when a check rejects, whatever was thrown', async () => {
    const results = await runChecks([
      check('rejects', { run: () => Promise.reject(new Error('no such method')) }),
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- some code rejects with a string
      check('string', { run: () => Promise.reject('plain string') }),
    ]);

    expect(results[0]).toMatchObject({ status: 'fail', detail: 'no such method' });
    expect(results[1]).toMatchObject({ status: 'fail', detail: 'plain string' });
  });

  it('fails a check that never settles, and moves on', async () => {
    const results = await runChecks(
      [check('hangs', { run: () => new Promise(() => undefined) }), check('after')],
      20,
    );

    expect(results[0]).toMatchObject({ status: 'fail', detail: 'timed out after 20 ms' });
    expect(results[1]).toMatchObject({ status: 'pass' });
  });

  it('keeps the order the checks were given in', async () => {
    const results = await runChecks([
      check('slow', { run: () => new Promise((resolve) => setTimeout(resolve, 15)) }),
      check('fast'),
    ]);

    expect(results.map((result) => result.id)).toEqual(['slow', 'fast']);
  });

  it('rejects two checks with the same id', async () => {
    await expect(runChecks([check('mmkv'), check('mmkv')])).rejects.toThrow(
      'duplicate check id: mmkv',
    );
  });
});
