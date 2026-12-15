import { describe, expect, it } from '@jest/globals';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import ExploreLayout from '../../app/(tabs)/(explore)/_layout';
import { storage } from '../../lib/storage';

const routes = {
  index: () => <Text>today</Text>,
  '(explore)/_layout': ExploreLayout,
  '(explore)/explore': () => <Text>explore</Text>,
};

describe('a flag turned off remotely hides its feature (§18.6)', () => {
  it('redirects Explore to Today while the flag is off', async () => {
    storage.set('flags', '{"explore":false}');
    await renderRouter(routes, { initialUrl: '/explore' });
    expect(screen).toHavePathname('/');
    expect(screen.getByText('today')).toBeTruthy();
  });

  it('shows Explore while the flag is on', async () => {
    storage.set('flags', '{"explore":true}');
    await renderRouter(routes, { initialUrl: '/explore' });
    expect(screen).toHavePathname('/explore');
  });
});
