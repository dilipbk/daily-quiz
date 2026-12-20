import { expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { Avatar, initialsOf } from './avatar';

it.each([
  ['QuietFalcon42', 'QF'],
  ['SamRivera_7', 'SR'],
  ['sam_kim', 'SK'],
  ['Sam', 'S'],
  ['quiz', 'Q'],
  ['x9_9', 'X'],
  ['42Falcon', 'F'],
  ['999', '9'],
])('PRF-05: %s shows %s', (username, initials) => {
  expect(initialsOf(username)).toBe(initials);
});

it('A11Y-01: the disc is decorative; the words around it name the player', async () => {
  await render(<Avatar username="QuietFalcon42" />);
  expect(screen.getByText('QF', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByText('QF')).toBeNull();
});
