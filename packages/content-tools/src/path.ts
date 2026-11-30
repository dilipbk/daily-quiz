import type { Issue } from './issues.ts';

/** Where a value sits, from the root of a file: `['question', 'payload', 'options', 0, 'content']`. */
export type Path = Issue['path'];

/** The value at `path`, following own properties only; `undefined` when the path leads nowhere. */
export const valueAt = (root: unknown, path: readonly (string | number)[]): unknown => {
  let value = root;
  for (const key of path) {
    if (typeof value !== 'object' || value === null || !Object.hasOwn(value, key)) return undefined;
    value = (value as Record<string | number, unknown>)[key];
  }
  return value;
};

function replaced(root: unknown, path: readonly (string | number)[], value: unknown): unknown {
  const [key, ...rest] = path;
  if (key === undefined) return value;
  if (Array.isArray(root) && typeof key === 'number') {
    const copy: unknown[] = [...(root as unknown[])];
    copy[key] = replaced(copy[key], rest, value);
    return copy;
  }
  if (typeof root === 'object' && root !== null && !Array.isArray(root)) {
    const copy: Record<string, unknown> = { ...root };
    copy[key] = replaced(copy[key], rest, value);
    return copy;
  }
  return root;
}

/**
 * A copy of `root` with `value` at `path`. Every object and list on the way is copied and nothing
 * is changed in place; a path through something that isn't an object or a list changes nothing.
 */
export const setIn = <T>(root: T, path: readonly (string | number)[], value: unknown): T =>
  replaced(root, path, value) as T;

/** Whether `path` is `prefix` or lies beneath it. */
export const startsWith = (path: Path, prefix: Path): boolean =>
  prefix.length <= path.length && prefix.every((key, index) => path[index] === key);
