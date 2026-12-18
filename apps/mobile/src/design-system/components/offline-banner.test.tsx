import { expect, it, jest } from '@jest/globals';
import { themes } from '@repo/design-tokens';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { StyleSheet as Unistyles } from 'react-native-unistyles';

import '../../lib/i18n';

// As on a device, a style read after a theme change is a new object. Unistyles' mock makes it once.
const create = Unistyles.create;
jest
  .spyOn(Unistyles, 'create')
  .mockImplementation(
    ((styles: Parameters<typeof create>[0]) =>
      new Proxy({}, { get: (_, name) => Reflect.get(create(styles), name) as unknown })) as never,
  );

it.each([
  ['dark', 'light'],
  ['light', 'dark'],
] as const)(
  'A11Y-06: shown in %s, then hidden while the theme turns %s, it takes the new colours',
  async (before, after) => {
    const { OfflineBanner } =
      jest.requireActual<typeof import('./offline-banner')>('./offline-banner');
    const ground = () =>
      StyleSheet.flatten(screen.getByLabelText('Offline. Saved.').props.style as object);

    Unistyles.configure({ themes: { [before]: themes[before] } as never });
    const view = await render(<OfflineBanner visible detail="Saved." />);
    expect(ground()).toMatchObject({ backgroundColor: themes[before].colors.surfaceSunken });

    await view.rerender(<OfflineBanner visible={false} detail="Saved." />);
    Unistyles.configure({ themes: { [after]: themes[after] } as never });
    await view.rerender(<OfflineBanner visible detail="Saved." />);
    expect(ground()).toMatchObject({ backgroundColor: themes[after].colors.surfaceSunken });
    expect(screen.getByText(/Saved/)).toHaveStyle({ color: themes[after].colors.textPrimary });
  },
);
