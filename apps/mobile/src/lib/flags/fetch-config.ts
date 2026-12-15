import { configCoreSchema, type ConfigCore } from '@repo/contracts';

const timeoutMs = 5000;

/**
 * `GET /config`, core only, so the flags parse even when a newer server sends tunables this
 * build can't read. Returns undefined on 304. A stand-in until FE-05's validating client.
 */
export async function fetchConfigCore(
  apiUrl: string,
  etag: string | undefined,
): Promise<{ core: ConfigCore; etag: string | null } | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(`${apiUrl}/config`, {
      headers: etag ? { 'If-None-Match': etag } : {},
      signal: controller.signal,
    });
    if (response.status === 304) return undefined;
    if (!response.ok) throw new Error(`GET /config answered ${String(response.status)}`);
    return {
      core: configCoreSchema.parse(await response.json()),
      etag: response.headers.get('ETag'),
    };
  } finally {
    clearTimeout(timer);
  }
}
