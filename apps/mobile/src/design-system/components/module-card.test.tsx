import { expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { setFontScale } from '../../set-font-scale';
import { ModuleCard } from './module-card';

it('A11Y-01: a card is one button named by its action; its parts are not read again', async () => {
  setFontScale(1);
  const onPress = jest.fn();
  await render(
    <ModuleCard
      title="Daily 5"
      meta="5 questions picked for you"
      label="Play Daily 5. 5 questions picked for you, about 1 minute."
      art={<Text>art</Text>}
      trailing="play"
      onPress={onPress}
    />,
  );
  const card = screen.getByRole('button', {
    name: 'Play Daily 5. 5 questions picked for you, about 1 minute.',
  });
  await fireEvent.press(card);
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('art')).toBeNull();
  expect(screen.getByText('art', { includeHiddenElements: true })).toBeTruthy();
});

it('A11Y-01: without an action it is one text, not a button', async () => {
  await render(
    <ModuleCard
      title="Daily 5"
      meta="Done for today · 4 of 5 correct"
      label="Daily 5. Done for today. 4 of 5 correct."
      trailing="done"
    />,
  );
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByLabelText('Daily 5. Done for today. 4 of 5 correct.')).toBeTruthy();
});

it('A11Y-03: drops its art at the largest text so the words get the width', async () => {
  setFontScale(2);
  await render(
    <ModuleCard title="Daily 5" meta="m" label="l" art={<Text>art</Text>} trailing="chevron" />,
  );
  expect(screen.queryByText('art', { includeHiddenElements: true })).toBeNull();
});
