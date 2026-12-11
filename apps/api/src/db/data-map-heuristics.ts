import type { CatalogColumn } from './data-map.ts';

// The data map's heuristics for personal data (D3, BE-02): the names and types that suggest a
// person, a contact or a location. The gate in data-map.ts applies them to every column.

/**
 * Rule 3: names that suggest personal data, matched against a name's parts split at `_`. `x`
 * matches a whole part, `x*` a part that starts with it, `*x` one that ends with it and `*x*` one
 * that holds it; a pattern with `_` matches that many consecutive parts. `ip` only starts a part,
 * so `recipient`, `tip` and `skip` pass while `ipv4` does not. `*token*` catches `tokens_used`:
 * a false positive costs one written reviewed reason, and a false negative is the failure.
 */
export const PERSONAL_NAMES: readonly string[] = [
  '*email*',
  '*mail*',
  '*phone*',
  '*name*',
  '*address*',
  'ip*',
  '*token*',
  '*secret*',
  '*password*',
  '*birth*',
  '*user_agent*',
  '*useragent*',
  'dob',
  'ssn',
];

/** Rule 3: types that hold an address on a network or a device. */
export const PERSONAL_TYPES: ReadonlySet<string> = new Set(['inet', 'cidr', 'macaddr', 'macaddr8']);

/**
 * Rule 4, PRIV-08: names of a contact list or a precise location, matched as PERSONAL_NAMES are.
 * `lat`, `lng` and `lon` are whole parts only, so `latency_ms` and `translated_at` pass;
 * `location*` only starts a part, so `allocation` passes (`geolocation` is caught by `geo*`).
 * `lon`, `latlng*`, `latlon*`, `coords`, `coordinates` and `gps*` are not in D3's list; they are
 * added because a miss is the failure. `coords` and `coordinates` are whole parts, so
 * `coordinator_id` passes.
 */
export const CONTACT_OR_LOCATION_NAMES: readonly string[] = [
  '*contact*',
  '*latitude*',
  '*longitude*',
  'lat',
  'lng',
  'lon',
  'geo*',
  'location*',
  'latlng*',
  'latlon*',
  'coords',
  'coordinates',
  'gps*',
];

/** Rule 4, PRIV-08: Postgres's geometric types and PostGIS's. */
export const LOCATION_TYPES: ReadonlySet<string> = new Set([
  'point',
  'line',
  'lseg',
  'box',
  'path',
  'polygon',
  'circle',
  'geometry',
  'geography',
  'box2d',
  'box3d',
]);

/**
 * Types that may hold anything, a person included (I6): outside identity and device tables a
 * column of one is classed personal or carries a reviewed reason saying what it holds.
 */
export const CONTAINER_TYPES: ReadonlySet<string> = new Set(['json', 'jsonb', 'hstore', 'xml']);

function partMatches(part: string, pattern: string): boolean {
  const starts = pattern.startsWith('*');
  const ends = pattern.endsWith('*');
  const word = pattern.slice(starts ? 1 : 0, ends ? -1 : undefined);
  if (starts && ends) return part.includes(word);
  if (starts) return part.endsWith(word);
  if (ends) return part.startsWith(word);
  return part === word;
}

/** True when the column's name matches one of `patterns`, read as PERSONAL_NAMES describes. */
export function nameMatches(column: string, patterns: readonly string[]): boolean {
  const parts = column.toLowerCase().split('_');
  return patterns.some((pattern) => {
    const width = pattern.split('_').length;
    for (let i = 0; i + width <= parts.length; i += 1) {
      if (partMatches(parts.slice(i, i + width).join('_'), pattern)) return true;
    }
    return false;
  });
}

/** The first of the column's base types, its composite's fields' included, that is in `types`. */
export function typeIn(column: CatalogColumn, types: ReadonlySet<string>): string | undefined {
  return [column.type, ...column.fieldTypes].find((type) => types.has(type));
}
