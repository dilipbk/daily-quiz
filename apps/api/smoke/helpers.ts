// What the smoke, the probe and the tests share. It sits beside the smoke rather than in src/,
// which never uses it: smoke/ and tests/ stay out of the image (.dockerignore).
import type { Endpoint } from '@repo/contracts';
import { fixtures } from '@repo/contracts/fixtures';

/** The text parsed as JSON, or `undefined` when it isn't JSON. */
export function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** A registry path as OpenAPI writes it: `/quizzes/:quizId` is `/quizzes/{quizId}`. */
export function openApiPath(path: string): string {
  return path.replace(/:(\w+)/g, '{$1}');
}

/** The endpoint's path, with each `:name` filled from its params fixture in `contracts`. */
export function pathOf(endpoint: Endpoint): string {
  const fixture = fixtures.find(
    (candidate) => candidate.endpoint === endpoint.id && candidate.part === 'params',
  );
  const params = (fixture?.value ?? {}) as Readonly<Record<string, string>>;
  return endpoint.path.replace(/:(\w+)/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`No params fixture gives ${endpoint.id} its ${name}.`);
    return encodeURIComponent(value);
  });
}
