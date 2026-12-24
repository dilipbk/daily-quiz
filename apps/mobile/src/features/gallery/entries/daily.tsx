import { ResultSummary, StatusTag, StreakFlame } from '../../../design-system/components';
import { useUnistyles } from 'react-native-unistyles';

import type { GalleryEntry } from '../entry';

const marks = [true, true, false, true, true, true, false, true];

export const resultSummaryEntry: GalleryEntry = {
  'Global Daily, cheering': () => (
    <ResultSummary kind="Global Daily" marks={marks} elapsedMs={100_400} streak={13} />
  ),
  'Global Daily, with its rank': () => (
    <ResultSummary
      kind="Global Daily"
      marks={marks}
      elapsedMs={100_400}
      streak={13}
      percentile={72}
    />
  ),
  'Global Daily, rank on its way': () => (
    <ResultSummary
      kind="Global Daily"
      marks={marks}
      elapsedMs={100_400}
      streak={13}
      percentile="held"
    />
  ),
  'Global Daily, calm, streak not known': () => (
    <ResultSummary kind="Global Daily" marks={[false, true, false, false]} elapsedMs={58_000} />
  ),
};

export const streakFlameEntry: GalleryEntry = {
  lit: () => <StreakFlame />,
  inactive: () => <StreakFlame state="inactive" />,
  frozen: () => <StreakFlame state="frozen" />,
};

function OutlinedTag() {
  const { theme } = useUnistyles();
  return <StatusTag label="In progress" color={theme.colors.textPrimary} />;
}

export const statusTagEntry: GalleryEntry = {
  'neutral, with a mark': () => <StatusTag icon="snow" label="Frozen" />,
  'outlined in a colour': () => <OutlinedTag />,
};
