import { httpsUrlSchema, localeSchema } from '@repo/contracts';
import { regionCodes } from '../data/region-codes.ts';
import { taxonomy } from '../data/taxonomy.ts';
import { blockPath } from '../build.ts';
import type { Content } from '../build.ts';
import { oneOf } from '../issues.ts';
import type { Issue, IssueCode } from '../issues.ts';
import type { Path } from '../path.ts';
import { contentPolicy } from '../policy.ts';
import type { QuestionShape } from '../schemas.ts';
import { blockLinks } from '../text.ts';

// The labels of a question file and the links it shows. They are checked once the shape is read,
// beside the blocks and the engine rather than before them, so a wrong label never hides another
// mistake. `questionFileSchema` runs the same function, so both say the same thing.

export const sourceRules: readonly string[] = ['SAFE-07', 'PLAY-06', 'EG-44'];
const taxonomyRules = ['TX-01', 'TX-08'];

const error = (code: IssueCode, rules: readonly string[], path: Path, message: string): Issue => ({
  code,
  severity: 'error',
  path,
  message,
  rules: [...rules],
});

const isContentLocale = (locale: string): boolean =>
  localeSchema.safeParse(locale).success && contentPolicy.locales.includes(locale);

const regionHint = (code: string): string => {
  if (code === 'UK') return ' The United Kingdom is "GB".';
  const upper = code.toUpperCase();
  return regionCodes.has(upper) ? ` Write it in upper case: "${upper}".` : '';
};

/** Each value of a list that is listed again, where it repeats. */
const repeats = (values: readonly string[], path: Path, noun: string): Issue[] =>
  values.flatMap((value, index) =>
    values.indexOf(value) < index
      ? [
          error(
            'schema.invalid_value',
            [],
            [...path, index],
            `List each ${noun} once: "${value}" is already listed.`,
          ),
        ]
      : [],
  );

const notHttps = (url: string, path: Path): Issue[] =>
  httpsUrlSchema.safeParse(url).success
    ? []
    : [
        error(
          'source.not_https',
          sourceRules,
          path,
          'Link to the page by its https:// address: lowercase "https://", a named host, no port and no spaces.',
        ),
      ];

const isTracking = (name: string): boolean => {
  const lower = name.toLowerCase();
  const { prefixes, names } = contentPolicy.trackingParameters;
  return names.includes(lower) || prefixes.some((prefix) => lower.startsWith(prefix));
};

/** A parameter's name as written: the text before "=", with a "%xx" it holds decoded where it can be. */
const parameterName = (parameter: string): string => {
  const name = parameter.split('=')[0] ?? '';
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
};

/** EG-44: a link of a source, or inside the text, with a parameter that only tracks a visit. */
const trackingParameters = (url: string, path: Path): Issue[] => {
  const hash = url.indexOf('#');
  const fragment = hash === -1 ? '' : url.slice(hash);
  const beforeFragment = hash === -1 ? url : url.slice(0, hash);
  const mark = beforeFragment.indexOf('?');
  if (mark === -1) return [];
  const parameters = beforeFragment.slice(mark + 1).split('&');
  const tracking = parameters.filter((parameter) => isTracking(parameterName(parameter)));
  if (tracking.length === 0) return [];
  const kept = parameters.filter((parameter) => !tracking.includes(parameter));
  const without = `${beforeFragment.slice(0, mark)}${kept.length === 0 ? '' : `?${kept.join('&')}`}${fragment}`;
  const names = [...new Set(tracking.map((parameter) => `"${parameterName(parameter)}"`))];
  const noun = names.length === 1 ? 'the tracking parameter' : 'the tracking parameters';
  return [
    error(
      'source.tracking_parameter',
      sourceRules,
      path,
      `Remove ${noun} ${names.join(', ')} from this link, which tracks the visit and adds nothing to the page: link to "${without}".`,
    ),
  ];
};

/** Links inside the text (EG-44), in the content `validateBlocks` passed. */
export const blockLinkIssues = (contents: readonly Content[]): Issue[] =>
  contents.flatMap((content) =>
    content.blocks.flatMap((block, index) =>
      blockLinks(block).flatMap(({ path, href }) =>
        trackingParameters(href, [...blockPath(content, index), ...path]),
      ),
    ),
  );

/** The locale, and the domain with its topic: what a quiz holds beside a question. A topic is optional only where the file's own schema says so. */
export function categoryIssues(file: {
  readonly locale: string;
  readonly domain: string;
  readonly topic?: string | undefined;
}): Issue[] {
  const issues: Issue[] = [];

  if (!isContentLocale(file.locale)) {
    issues.push(
      error(
        'locale.unsupported',
        ['L10N-11', 'TA-17'],
        ['locale'],
        `Use ${oneOf(contentPolicy.locales)}. No other content locale is supported yet.`,
      ),
    );
  }

  const domain = taxonomy.domains.find((known) => known.id === file.domain);
  if (domain === undefined) {
    issues.push(
      error(
        'taxonomy.unknown_domain',
        taxonomyRules,
        ['domain'],
        `Use ${oneOf(taxonomy.domains.map((known) => known.id))} (taxonomy.md §2).`,
      ),
    );
  } else if (file.topic !== undefined && !domain.topics.some((topic) => topic.id === file.topic)) {
    issues.push(
      error(
        'taxonomy.unknown_topic',
        taxonomyRules,
        ['topic'],
        `Use a topic of ${domain.id}: ${oneOf(domain.topics.map((topic) => topic.id))} (taxonomy.md §3).`,
      ),
    );
  }
  return issues;
}

/** Locale, domain and topic, tags, region tags, and the sources' count and links, tracking parameters included. */
export function labelIssues(file: QuestionShape): Issue[] {
  const issues: Issue[] = categoryIssues(file);

  const tags = file.tags ?? [];
  tags.forEach((tag, index) => {
    if (taxonomy.tags.includes(tag)) return;
    issues.push(
      error(
        'taxonomy.unknown_tag',
        taxonomyRules,
        ['tags', index],
        `Use ${oneOf(taxonomy.tags)} (taxonomy.md §4).`,
      ),
    );
  });
  issues.push(...repeats(tags, ['tags'], 'tag'));

  const regionTags = file.regionTags ?? [];
  regionTags.forEach((code, index) => {
    if (regionCodes.has(code)) return;
    issues.push(
      error(
        'region.invalid_code',
        ['L10N-06', 'TX-09'],
        ['regionTags', index],
        `Use an assigned ISO 3166-1 alpha-2 code in upper case, such as "GB" or "NO".${regionHint(code)}`,
      ),
    );
  });
  issues.push(...repeats(regionTags, ['regionTags'], 'region tag'));

  if (file.sources.length > contentPolicy.maxSources) {
    issues.push(
      error(
        'source.too_many',
        sourceRules,
        ['sources'],
        `List at most ${String(contentPolicy.maxSources)} sources: the ones a player most needs.`,
      ),
    );
  }
  file.sources.forEach((source, index) => {
    issues.push(
      ...notHttps(source.url, ['sources', index, 'url']),
      ...trackingParameters(source.url, ['sources', index, 'url']),
    );
  });
  (file.factCheck?.sources ?? []).forEach((source, index) => {
    issues.push(
      ...notHttps(source.url, ['factCheck', 'sources', index, 'url']),
      ...trackingParameters(source.url, ['factCheck', 'sources', index, 'url']),
    );
  });

  return issues;
}
