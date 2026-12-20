import { useUnistyles } from 'react-native-unistyles';

import { Avatar, Fan, GoalRing, ModuleCard } from '../../../design-system/components';
import { noop, type GalleryEntry } from '../entry';

export const avatarEntry: GalleryEntry = {
  'two words, header size': () => <Avatar username="QuietFalcon42" size={36} />,
  'one word': () => <Avatar username="Sam" />,
  underscore: () => <Avatar username="sam_kim" />,
};

function Daily5Fan() {
  const { colors } = useUnistyles().theme;
  return (
    <Fan domains={['food', 'words', 'nature', 'food', 'words']} edge={colors.surface} width={52} />
  );
}

export const moduleCardEntry: GalleryEntry = {
  'to play': () => (
    <ModuleCard
      title="Daily 5"
      meta="5 questions picked for you"
      label="Play Daily 5. 5 questions picked for you, about 1 minute."
      art={<Daily5Fan />}
      trailing="play"
      onPress={noop}
    />
  ),
  done: () => (
    <ModuleCard
      title="Daily 5"
      meta="Done for today · 4 of 5 correct"
      label="Daily 5. Done for today. 4 of 5 correct."
      art={<Daily5Fan />}
      trailing="done"
    />
  ),
  'with a tag, opens more': () => (
    <ModuleCard
      tag="In progress"
      title="World capitals"
      meta="Geography · question 4 of 10"
      label="Continue World capitals. Geography, question 4 of 10."
      trailing="chevron"
      onPress={noop}
    />
  ),
};

export const goalRingEntry: GalleryEntry = {
  'none yet': () => <GoalRing done={0} goal={50} />,
  'part way': () => <GoalRing done={22} goal={50} />,
  met: () => <GoalRing done={40} goal={20} />,
};
