/// <reference types="node" />
import { beforeEach, describe, expect, it } from '@jest/globals';
import { themeNames } from '@repo/design-tokens';
import { render, renderHook, screen } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { UnistylesRuntime } from 'react-native-unistyles';

import { useLargeText } from '../../design-system/use-large-text';
import { setFontScale } from '../../set-font-scale';
import { entries, galleryMarker } from '.';

// Spec §12.9's FE-02 list, as far as FE-02a, FE-02b and FE-02c build it.
const built = [
  'button',
  'skeleton',
  'empty-state',
  'error-state',
  'toast',
  'offline-banner',
  'question-view',
  'answer-button',
  'explanation-panel',
  'daily-card',
  'result-summary',
  'streak-flame',
  'status-tag',
];

const cases = Object.entries(entries).flatMap(([name, entry]) =>
  Object.entries(entry).map(([state, draw]) => [`${name}: ${state}`, draw] as const),
);

describe('the gallery (§12.9, ADR 0043)', () => {
  it('has an entry for every component that is built', () => {
    expect(Object.keys(entries)).toEqual(expect.arrayContaining(built));
  });

  it("is photographed whole: the capture script's counts match the entries", () => {
    const script = readFileSync(join(__dirname, '../../../scripts/capture-gallery.sh'), 'utf8');
    for (const [name, entry] of Object.entries(entries))
      expect(script).toContain(`${name}:${String(Object.keys(entry).length)}:`);
  });

  it('is searched for in the web build by the marker it holds', () => {
    const ci = readFileSync(join(__dirname, '../../../../../.github/workflows/ci.yml'), 'utf8');
    expect(ci).toContain(galleryMarker);
  });

  describe.each([
    [1, false],
    [3.2, true],
  ])('at font scale %s', (fontScale, large) => {
    beforeEach(() => {
      setFontScale(fontScale);
    });

    it(`draws the ${large ? 'large-text' : 'ordinary'} layout`, async () => {
      const { result } = await renderHook(useLargeText);
      expect(result.current).toBe(large);
    });

    it.each(cases)(
      '%s renders in every theme, each control with a role and a label',
      async (_, draw) => {
        for (const theme of themeNames) {
          UnistylesRuntime.setTheme(theme);
          const view = await render(<>{draw()}</>);
          // A11Y-01: nothing tappable is anonymous.
          for (const control of screen.queryAllByRole('button')) {
            expect(control.props.accessibilityLabel).toBeTruthy();
            expect(control.props.accessibilityState).toBeDefined();
          }
          await view.unmount();
        }
      },
    );
  });
});
