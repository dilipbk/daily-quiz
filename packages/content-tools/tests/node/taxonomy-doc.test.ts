import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { taxonomy } from '../../src/index.ts';

// Reads docs/content/taxonomy.md, so it is compiled with Node's types (see ./tsconfig.json).

const doc = readFileSync(
  join(import.meta.dirname, '..', '..', '..', '..', 'docs', 'content', 'taxonomy.md'),
  'utf8',
);

interface Row {
  id: string;
  name: string;
}

/** The text between a heading line and the next heading of the same or a higher level. */
const section = (heading: RegExp, level: number): string => {
  const lines = doc.split('\n');
  const start = lines.findIndex((line) => heading.test(line));
  if (start < 0) throw new Error(`no heading matches ${String(heading)}`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => new RegExp(`^#{1,${String(level)}} `).test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
};

/** The Id and Name columns of the first table in a block of Markdown. */
const tableRows = (block: string): Row[] =>
  block
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map((line) => {
      const cells = line.split('|').map((cell) => cell.trim());
      return { id: (cells[1] ?? '').replaceAll('`', ''), name: cells[2] ?? '' };
    });

describe('the taxonomy data', () => {
  it('equals the domain, topic and tag tables of docs/content/taxonomy.md', () => {
    const domains = tableRows(section(/^## 2\. Domains/, 2));
    expect(domains).toHaveLength(11);

    const topics = section(/^## 3\. Topics/, 2);
    const fromDoc = domains.map((domain) => {
      const heading = `### ${domain.name} (\`${domain.id}\`)`;
      const start = topics.split('\n').indexOf(heading);
      expect(start, heading).toBeGreaterThanOrEqual(0);
      return { ...domain, topics: tableRows(section(new RegExp(`^${escapeRegExp(heading)}$`), 3)) };
    });
    // The §3 sections must be the whole of §3: one heading per domain, in order.
    expect([...topics.matchAll(/^### .+\((`[^`]+`)\)$/gm)].map((m) => m[1])).toEqual(
      domains.map((domain) => `\`${domain.id}\``),
    );

    expect(taxonomy.domains).toEqual(fromDoc);

    const tagLine = section(/^## 4\. Tags/, 2)
      .split('\n')
      .find((line) => line.startsWith('`'));
    const tags = [...(tagLine ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    expect(tags.length).toBeGreaterThan(0);
    expect(taxonomy.tags).toEqual(tags);
  });
});

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
