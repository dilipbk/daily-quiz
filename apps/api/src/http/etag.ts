// Entity tags and `If-None-Match` (RFC 9110 §8.8.3, §13.1.2). The header comes from the client,
// so it is parsed strictly and in one pass: anything that is not a well-formed list never matches,
// and the worst a malformed header costs its sender is a full answer instead of a 304.

/** The characters our own tags use: `etagc` without obs-text, at least one. */
const TAG = /^[\x21\x23-\x7E]+$/;
/** `etagc`, which a client's tag may use (obs-text included), any number. */
const ETAGC = /^[\x21\x23-\x7E\x80-\xFF]*$/;

export function etagHeader(tag: string, strength: 'weak' | 'strong'): string {
  if (!TAG.test(tag)) throw new Error('An entity tag must be one or more of %x21 / %x23-7E.');
  return strength === 'weak' ? `W/"${tag}"` : `"${tag}"`;
}

/** Weak comparison, as `If-None-Match` requires: `W/` is ignored on either side. `*` matches. */
export function matchesIfNoneMatch(header: string | undefined, tag: string): boolean {
  if (header === undefined) return false;
  if (withoutOws(header) === '*') return true;
  return opaqueTagsOf(header)?.includes(tag) ?? false;
}

function isOws(char: string | undefined): boolean {
  return char === ' ' || char === '\t';
}

/** The value without OWS at either end, by scanning: `/[ \t]+$/` backtracks on a run of spaces. */
function withoutOws(value: string): string {
  let start = 0;
  let end = value.length;
  while (isOws(value[start])) start += 1;
  while (end > start && isOws(value[end - 1])) end -= 1;
  return value.slice(start, end);
}

/** The opaque tags of a `#entity-tag` list (RFC 9110 §5.6.1), or `undefined` if it is not one. */
function opaqueTagsOf(value: string): string[] | undefined {
  const tags: string[] = [];
  let at = 0;
  for (;;) {
    while (isOws(value[at])) at += 1;
    // An element, unless this one is empty.
    if (at < value.length && value[at] !== ',') {
      if (value.startsWith('W/', at)) at += 2;
      if (value[at] !== '"') return undefined;
      const close = value.indexOf('"', at + 1);
      if (close === -1) return undefined;
      const opaque = value.slice(at + 1, close);
      if (!ETAGC.test(opaque)) return undefined;
      tags.push(opaque);
      at = close + 1;
      while (isOws(value[at])) at += 1;
    }
    if (at >= value.length) return tags;
    if (value[at] !== ',') return undefined;
    at += 1;
  }
}
