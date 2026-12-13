import { describe, expect, it } from 'vitest';
import { adminEndpoints, contentEditSchema, rejectionSchema } from '../src/areas/admin.ts';
import { endpointList } from '../src/endpoints.ts';
import { errorCodes } from '../src/errors.ts';

// The admin console's registry (ADM-01, ADR 0111), held to the rules of the players' registry.
const list = Object.values(adminEndpoints);
const pathNames = (path: string): string[] =>
  [...path.matchAll(/:([A-Za-z][A-Za-z0-9]*)/g)].map((match) => match[1] ?? '').sort();

describe('the admin registry', () => {
  it('every endpoint is under /admin/, and only sign-in is open to someone not signed in', () => {
    for (const endpoint of list) expect(endpoint.path, endpoint.id).toMatch(/^\/admin\//);
    expect(list.filter((endpoint) => endpoint.access !== 'admin')).toEqual([
      adminEndpoints.adminSignIn,
    ]);
  });

  it('shares no id and no route with the players’ registry or with itself', () => {
    const all = [...endpointList, ...list];
    expect(new Set(all.map((endpoint) => endpoint.id)).size).toBe(all.length);
    expect(new Set(all.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).size).toBe(
      all.length,
    );
  });

  it('paths, error codes and statuses follow the registry’s rules, and nothing is cached', () => {
    for (const endpoint of list) {
      expect(pathNames(endpoint.path), endpoint.id).toEqual(
        Object.keys(endpoint.params?.shape ?? {}).sort(),
      );
      for (const code of endpoint.errors) expect(errorCodes, endpoint.id).toContain(code);
      expect(endpoint.success.status === 204, endpoint.id).toBe(endpoint.success.body === null);
      expect(endpoint.caching, endpoint.id).toBe('none');
      if (endpoint.method === 'GET') expect(endpoint.body, endpoint.id).toBeNull();
    }
  });

  it('DLY-08: no decision’s body can name its reviewer', () => {
    expect(adminEndpoints.adminApprove.body).toBeNull();
    expect(rejectionSchema.safeParse({ reason: 'unclear', reviewer: 'someone' }).success).toBe(
      false,
    );
    expect(contentEditSchema.safeParse({ file: {}, reviewer: 'someone' }).success).toBe(false);
  });
});
