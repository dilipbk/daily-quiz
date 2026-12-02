// The file `validateQuestion` returns is frozen all the way down and typed so (review item 1).
// Frozen, it can't change once approved for the build; typed so, its question is the file's own,
// as written, and can't stand where the engine's `Question` is wanted.

/**
 * A value as `frozenCopy` returns it: every array a readonly array and every object a readonly
 * object, all the way down. A record (an index signature) reads its fields as `unknown`. In a
 * question file that is a true_false payload, which the engine types `Record<string, never>`: it
 * holds no array to make readonly, and its `never` would let it stand where the engine's payload
 * goes. A frozen `{}` has no field, so reading its fields as `unknown` is still true of it.
 */
export type DeepReadonly<T> = T extends readonly (infer Item)[]
  ? readonly DeepReadonly<Item>[]
  : T extends object
    ? string extends keyof T
      ? Readonly<Record<string, unknown>>
      : { readonly [Key in keyof T]: DeepReadonly<T[Key]> }
    : T;

/**
 * A copy of plain data (what YAML and the schemas give: objects, arrays and primitives) with every
 * array and object frozen. `value` itself is left as it was, so a caller's input is never frozen.
 */
export function frozenCopy<T>(value: T): DeepReadonly<T> {
  if (Array.isArray(value)) {
    return Object.freeze(value.map((item: unknown) => frozenCopy(item))) as DeepReadonly<T>;
  }
  if (typeof value === 'object' && value !== null) {
    const fields = Object.entries(value).map(([name, field]): [string, unknown] => [
      name,
      frozenCopy(field),
    ]);
    return Object.freeze(Object.fromEntries(fields)) as DeepReadonly<T>;
  }
  return value as DeepReadonly<T>;
}
