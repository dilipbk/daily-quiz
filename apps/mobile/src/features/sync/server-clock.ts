import { storage } from '../../lib/storage';

const key = 'serverOffsetMs';

/** Notes the server's clock against the device's, from a `serverTime` the server just wrote (OFF-04). */
export function measureServerTime(serverTime: string, sentAt: number, receivedAt = Date.now()) {
  storage.set(key, Math.round(Date.parse(serverTime) - (sentAt + receivedAt) / 2));
}

/** The server's clock minus the device's, as last measured; `null` before any. */
export const serverOffsetMs = (): number | null => storage.getNumber(key) ?? null;
