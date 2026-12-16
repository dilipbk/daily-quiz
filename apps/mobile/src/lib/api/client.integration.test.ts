import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { endpoints } from '@repo/contracts';

import { memorySecrets } from '../../mocks/memory-secrets';
import { nodeFetch, silentServer, startApi } from '../../../test-support/real-api';
import { createClient } from './client';
import { describeClient } from './client.suite';
import { httpTransport, type Transport } from './http-transport';

// FE-05's done-when: the suite the fake server passes, over HTTP against the real API. Needs
// Docker, as the API's database tests do.

let transport: Transport;
let stop = () => Promise.resolve();

beforeAll(async () => {
  const api = await startApi();
  stop = api.stop;
  transport = httpTransport(api.url, nodeFetch);
}, 180_000);

afterAll(() => stop());

describeClient('the real API', () => transport);

describe('what only HTTP can show (ADR 0042)', () => {
  it("SEC-06: the eleventh refused secret answers 429, and the error carries the header's seconds", async () => {
    const secrets = memorySecrets();
    await createClient({ secrets, transport }).ensureGuest();
    const { deviceId } = JSON.parse((await secrets.get('device-credential')) ?? '') as {
      deviceId: string;
    };
    const guess = { deviceId, deviceSecret: 'g'.repeat(43) };

    // The header alone: a problem without its own seconds, as a proxy might send.
    const headerOnly: Transport = async (request) => {
      const answer = await transport(request);
      return { ...answer, body: undefined };
    };
    const refused = createClient({ transport });
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      await expect(refused.call(endpoints.authGuest, { body: guess })).rejects.toMatchObject({
        code: 'device_credential_invalid',
      });
    }
    for (const over of [transport, headerOnly]) {
      const error: unknown = await createClient({ transport: over })
        .call(endpoints.authGuest, { body: guess })
        .catch((reason: unknown) => reason);
      expect(error).toMatchObject({ code: 'rate_limited', status: 429 });
      const { retryAfterSeconds } = error as { retryAfterSeconds: number };
      expect(retryAfterSeconds).toBeGreaterThan(0);
      expect(retryAfterSeconds).toBeLessThanOrEqual(600);
    }
  });

  it('SEC-06: a server that never answers is a timeout after the limit', async () => {
    const silent = await silentServer();
    const client = createClient({ transport: httpTransport(silent.url, nodeFetch) });
    await expect(
      client.callIfChanged(endpoints.getConfig, {}, undefined, { timeoutMs: 200 }),
    ).rejects.toMatchObject({ code: 'timeout' });
    await silent.stop();
  });
});
