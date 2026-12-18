import {
  DailyCard,
  ResultSummary,
  StatusTag,
  StreakFlame,
} from '../../../design-system/components';
import { noop, type GalleryEntry } from '../entry';

const domains = [
  'science',
  'geography',
  'history',
  'sports',
  'science',
  'technology',
  'arts-literature',
  'geography',
];
const marks = [true, true, false, true, true, true, false, true];

export const dailyCardEntry: GalleryEntry = {
  available: () => <DailyCard state="available" domains={domains} onPlay={noop} />,
  completed: () => <DailyCard state="completed" domain="science" marks={marks} streak={13} />,
  'completed, streak not known': () => (
    <DailyCard state="completed" domain="geography" marks={[false, true, false]} />
  ),
  'next unlock': () => (
    <DailyCard
      state="unlock"
      domain="science"
      marks={marks}
      streak={13}
      minutesLeft={7 * 60 + 42}
      onSeeResult={noop}
    />
  ),
  'next unlock, last minute': () => (
    <DailyCard
      state="unlock"
      domain="history"
      marks={marks}
      streak={1}
      minutesLeft={0}
      onSeeResult={noop}
    />
  ),
};

export const resultSummaryEntry: GalleryEntry = {
  'Global Daily, cheering': () => (
    <ResultSummary kind="Global Daily" marks={marks} elapsedMs={100_400} streak={13} />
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

export const statusTagEntry: GalleryEntry = {
  'neutral, with a mark': () => <StatusTag icon="snow" label="Frozen" />,
};
