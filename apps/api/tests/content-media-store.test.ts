import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { r2MediaStore } from '../src/content/index.ts';

// The R2 store against a local server that keeps what it is sent: no test reaches a bucket (ADR 0109).
const objects = new Map<string, { body: Buffer; headers: Record<string, unknown> }>();
const server = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on('data', (chunk: Buffer) => chunks.push(chunk));
  request.on('end', () => {
    const key = request.url ?? '';
    if (key.includes('broken')) return void response.writeHead(500).end();
    if (request.method === 'PUT') {
      objects.set(key, { body: Buffer.concat(chunks), headers: request.headers });
      return void response.writeHead(200).end();
    }
    const held = objects.get(key);
    response.writeHead(held ? 200 : 404).end(held?.body);
  });
});
let store: ReturnType<typeof r2MediaStore>;

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  store = r2MediaStore({
    endpoint: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
    bucket: 'media',
    accessKeyId: 'test-id',
    secretAccessKey: 'test-secret',
  });
});
afterAll(() => void server.close());

describe('ADR 0109: r2MediaStore', () => {
  it('writes an object under the bucket, signed for R2, and reads it back', async () => {
    await store.put('images/a/1.avif', new Uint8Array([1, 2, 3]), 'image/avif');
    const sent = objects.get('/media/images/a/1.avif');
    expect(sent?.headers).toMatchObject({
      'content-type': 'image/avif',
      'cache-control': 'public, max-age=31536000, immutable',
    });
    expect(sent?.headers.authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=test-id\/\d{8}\/auto\/s3\/aws4_request, /,
    );
    expect(await store.get('images/a/1.avif')).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('answers undefined for an object that is not there', async () => {
    expect(await store.get('images/none')).toBeUndefined();
  });

  it('fails on any other answer, naming the status and never the address', async () => {
    await expect(store.get('broken')).rejects.toThrow('R2 answered 500 to a GET.');
    await expect(store.put('broken', new Uint8Array(), 'x/y')).rejects.toThrow('R2 answered 500');
  });
});
