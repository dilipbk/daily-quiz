import { describe, expect, it } from '@jest/globals';
import { domainsFixture } from '@repo/contracts/fixtures';

import { domainOf } from './domains';
import { i18n } from './i18n';

describe('domains (§11.4)', () => {
  it('gives each launch domain its own paper and mark, and the name the API gives it', () => {
    const looks = domainsFixture.domains.map(({ slug }) => domainOf(slug));
    expect(looks.map(({ nameKey }) => i18n.t(nameKey))).toEqual(
      domainsFixture.domains.map(({ name }) => name),
    );
    expect(new Set(looks.map(({ category }) => category)).size).toBe(11);
    expect(new Set(looks.map(({ icon }) => icon)).size).toBe(11);
  });

  it('still draws a domain this build has never heard of', () => {
    expect(i18n.t(domainOf('astrology').nameKey)).toBe('General');
  });
});
