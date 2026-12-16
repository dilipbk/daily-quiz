import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints } from '@repo/contracts';

import { memorySecrets } from '../../mocks/memory-secrets';
import { createClient } from './client';
import type { Transport } from './http-transport';

const { authGuest, getConfig, getMe, updateMe } = endpoints;
const deadToken = 'a-token-no-server-ever-gave';

/**
 * The client's own suite (FE-05's done-when): one set of cases, run over the fake server and over
 * the real API, through the same schemas.
 */
export function describeClient(server: string, transport: () => Transport) {
  describe(`the API client over ${server}`, () => {
    const sent = jest.fn<(endpointId: string) => void>();
    let secrets = memorySecrets();

    const recorded: Transport = (request) => {
      sent(request.endpoint.id);
      return transport()(request);
    };
    /** The app as it starts: a new client over what the device has kept. */
    const launch = () => createClient({ secrets, transport: recorded });
    const sentIds = () => sent.mock.calls.map(([id]) => id);
    const loseToken = async (playerId: string) => {
      await secrets.set('auth-session', JSON.stringify({ playerId, token: deadToken }));
      sent.mockClear();
    };

    beforeEach(() => {
      secrets = memorySecrets();
      sent.mockClear();
    });

    it('ONB-02: the first call with a credential creates a guest, and a second returns the same player', async () => {
      const { playerId } = await launch().ensureGuest();
      const credential = await secrets.get('device-credential');
      await loseToken(playerId);

      const { playerId: again } = await launch().call(getMe, {});

      expect(again).toBe(playerId);
      expect(sentIds()).toEqual([getMe.id, authGuest.id, getMe.id]);
      expect(await secrets.get('device-credential')).toBe(credential);
    });

    it('SEC-02: a later launch uses the token it kept', async () => {
      const { playerId } = await launch().ensureGuest();
      sent.mockClear();
      await expect(launch().call(getMe, {})).resolves.toMatchObject({ playerId });
      expect(sentIds()).toEqual([getMe.id]);
    });

    it('SEC-02: callIfChanged signs in and renews as call does', async () => {
      const { playerId } = await launch().ensureGuest();
      await loseToken(playerId);
      const answer = await launch().callIfChanged(getMe, {}, undefined);
      expect(answer?.body.playerId).toBe(playerId);
      expect(sentIds()).toEqual([getMe.id, authGuest.id, getMe.id]);
    });

    it('SEC-02: concurrent requests with a dead token make one guest call', async () => {
      const { playerId } = await launch().ensureGuest();
      await loseToken(playerId);

      const client = launch();
      const players = await Promise.all([1, 2, 3, 4].map(() => client.call(getMe, {})));

      expect(players.map((player) => player.playerId)).toEqual(Array(4).fill(playerId));
      expect(sentIds().filter((id) => id === authGuest.id)).toHaveLength(1);
    });

    it('SEC-02: a known device id with another secret is refused, and the stored credential is unchanged', async () => {
      const { playerId } = await launch().ensureGuest();
      const { deviceId } = JSON.parse((await secrets.get('device-credential')) ?? '') as {
        deviceId: string;
      };
      const wrong = JSON.stringify({ deviceId, deviceSecret: 'w'.repeat(43) });
      await secrets.set('device-credential', wrong);
      await loseToken(playerId);

      await expect(launch().call(getMe, {})).rejects.toMatchObject({
        code: 'device_credential_invalid',
        status: 401,
      });
      expect(await secrets.get('device-credential')).toBe(wrong);
    });

    it("me.get and me.update parse with the registry's schemas", async () => {
      const client = launch();
      const player = await client.call(getMe, {});
      expect(player).toMatchObject({ kind: 'guest', dailyGoal: 'regular' });
      await expect(client.call(updateMe, { body: { dailyGoal: 'serious' } })).resolves.toEqual({
        ...player,
        dailyGoal: 'serious',
      });
      await expect(client.call(getMe, {})).resolves.toMatchObject({ dailyGoal: 'serious' });
    });

    it('config.get returns a body and an ETag, and nothing when the ETag matches', async () => {
      const client = launch();
      const first = await client.callIfChanged(getConfig, {}, undefined);
      expect(first?.etag).toMatch(/^(W\/)?".+"$/);
      expect(first?.body.flags).toBeDefined();
      await expect(client.callIfChanged(getConfig, {}, first?.etag)).resolves.toBeUndefined();
    });

    it('a player endpoint without a secret store fails without a request', async () => {
      const client = createClient({ transport: recorded });
      await expect(client.call(getMe, {})).rejects.toMatchObject({ code: 'unauthenticated' });
      await expect(client.ensureGuest()).rejects.toMatchObject({ code: 'unauthenticated' });
      expect(sent).not.toHaveBeenCalled();
    });
  });
}
