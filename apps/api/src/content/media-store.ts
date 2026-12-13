import { AwsClient } from 'aws4fetch';

/** Where originals are read from and variants are written to: R2, or memory in a test or a seed. */
export interface MediaStore {
  /** Undefined when there is no such object. */
  get(key: string): Promise<Uint8Array | undefined>;
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
}

export function memoryMediaStore(): MediaStore & { keys(): string[] } {
  const objects = new Map<string, Uint8Array>();
  return {
    get: (key) => Promise.resolve(objects.get(key)),
    put: (key, body) => Promise.resolve(void objects.set(key, body)),
    keys: () => [...objects.keys()],
  };
}

export interface R2Settings {
  /** `https://<account>.r2.cloudflarestorage.com` */
  readonly endpoint: string;
  readonly bucket: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
}

const TIMEOUT_MS = 15_000;

export function r2MediaStore(settings: R2Settings): MediaStore {
  const { endpoint, bucket, accessKeyId, secretAccessKey } = settings;
  // No retries: a failed publish is refused at once, and its reviewer runs it again.
  const r2 = new AwsClient({
    accessKeyId,
    secretAccessKey,
    service: 's3',
    region: 'auto',
    retries: 0,
  });
  const send = async (key: string, init: RequestInit): Promise<Response> => {
    const response = await r2.fetch(`${endpoint}/${bucket}/${key}`, {
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok && response.status !== 404) {
      throw new Error(`R2 answered ${String(response.status)} to a ${init.method ?? 'GET'}.`);
    }
    return response;
  };
  return {
    async get(key) {
      const response = await send(key, {});
      return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
    },
    async put(key, body, contentType) {
      const response = await send(key, {
        method: 'PUT',
        body,
        // A variant's key holds its original's hash, so what is at a key never changes.
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
      if (!response.ok) throw new Error('R2 answered 404 to a PUT: no such bucket.');
    },
  };
}
