/// <reference types="node" />
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { themeNames } from '@repo/design-tokens';
import { render, screen } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ReactNative from 'react-native';
import { UnistylesRuntime } from 'react-native-unistyles';

import { entries } from '.';

// Spec §12.9's FE-02 list, as far as FE-02a builds it.
const built = ['button', 'skeleton', 'empty-state', 'error-state', 'toast', 'offline-banner'];

const cases = Object.entries(entries).flatMap(([name, entry]) =>
  Object.entries(entry).map(([state, draw]) => [`${name}: ${state}`, draw] as const),
);

describe('the gallery (§12.9, ADR 0043)', () => {
  it('has an entry for every component FE-02a builds', () => {
    expect(Object.keys(entries)).toEqual(expect.arrayContaining(built));
  });

  it("is photographed whole: the capture script's counts match the entries", () => {
    const script = readFileSync(join(__dirname, '../../../scripts/capture-gallery.sh'), 'utf8');
    for (const [name, entry] of Object.entries(entries))
      expect(script).toContain(`${name}:${String(Object.keys(entry).length)}:`);
  });

  describe.each([1, 3.2])('at font scale %s', (fontScale) => {
    beforeEach(() => {
      jest
        .spyOn(ReactNative, 'useWindowDimensions')
        .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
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
