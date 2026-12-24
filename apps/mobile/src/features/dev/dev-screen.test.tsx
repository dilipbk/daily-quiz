import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { setScenario } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { DevScreen } from './dev-screen';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
}));

const fetchMock = jest.spyOn(globalThis, 'fetch');

afterEach(() => {
  setScenario(undefined);
  queryClient.clear();
});

describe('the data source and the identity in the developer menu (§19.6, ADR 0042)', () => {
  it('plays a scenario, and makes another guest once the credential is forgotten', async () => {
    await render(<DevScreen />);
    expect(screen.getByRole('radio', { name: 'Real API' })).toBeChecked();
    expect(screen.getByText('No player yet')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Frozen streak' }));
    expect(screen.getByRole('radio', { name: 'Frozen streak' })).toBeChecked();
    expect(await screen.findByText('Player: player-0001')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Forget the auth session' }));
    await waitFor(() => {
      expect(screen.getByText('Player: player-0001')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Forget the device credential' }));
    expect(await screen.findByText('Player: player-0002')).toBeOnTheScreen();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('clears the query cache and keeps the player', async () => {
    setScenario('newPlayer');
    await render(<DevScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'New player' }));
    await screen.findByText('Player: player-0001');
    queryClient.setQueryData(['daily'], 'saved');

    await fireEvent.press(screen.getByRole('button', { name: 'Clear the query cache' }));
    expect(queryClient.getQueryData(['daily'])).toBeUndefined();
    expect(screen.getByText('Player: player-0001')).toBeOnTheScreen();
  });
});

describe('the dev seeds', () => {
  it('leaves a quiz midway that stays open for 30 days, so Continue can be reached', async () => {
    setScenario('newPlayer');
    await render(<DevScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Leave a quiz midway' }));
    await waitFor(() => {
      const session = queryClient.getQueryData<{ expiresAt: string }>([
        'session',
        'quiz',
        'quiz-periodic-table',
      ]);
      expect(Date.parse(session?.expiresAt ?? '')).toBeGreaterThan(
        Date.now() + 29 * 24 * 60 * 60 * 1000,
      );
    });
  });
});
