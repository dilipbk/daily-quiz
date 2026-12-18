import { beforeEach, describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { ResultMarks, ResultSummary } from '.';
import '../../lib/i18n';
import { setFontScale } from '../../set-font-scale';

const twoOfThree = [true, false, true];

beforeEach(() => {
  setFontScale(1);
});

describe('ResultMarks (A11Y-05)', () => {
  it('is one image, read as a word for each mark', async () => {
    await render(<ResultMarks marks={twoOfThree} />);
    expect(
      screen.getByRole('image', { name: 'Results: correct, incorrect, correct' }),
    ).toBeTruthy();
  });
});

describe('ResultSummary (RES-01)', () => {
  const summary = (streak?: number) =>
    render(
      <ResultSummary kind="Global Daily" marks={twoOfThree} elapsedMs={100_400} streak={streak} />,
    );

  it('reads the score as one heading', async () => {
    await summary(4);
    expect(screen.getByRole('header', { name: 'Global Daily. 2 of 3. 67% correct.' })).toBeTruthy();
  });

  it('shows the time, and says it in words', async () => {
    await summary(4);
    expect(screen.getByText('1 min, 40 sec')).toBeTruthy();
    expect(screen.getByLabelText('Time, 1 minute, 40 seconds')).toBeTruthy();
  });

  it('shows the streak in days, and leaves it out while it is unknown', async () => {
    await summary(1);
    expect(screen.getByLabelText('Streak, 1 day')).toBeTruthy();
    await screen.unmount();
    await summary(undefined);
    expect(screen.queryByText('Streak')).toBeNull();
  });
});
