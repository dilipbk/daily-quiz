import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

import { Avatar, ModuleCard } from '../../../design-system/components';
import { Seat, type SeatProps } from '../../daily';
import { noop, type GalleryEntry } from '../entry';

export const avatarEntry: GalleryEntry = {
  'two words, header size': () => <Avatar username="QuietFalcon42" size={36} />,
  'one word': () => <Avatar username="Sam" />,
  underscore: () => <Avatar username="sam_kim" />,
};

export const moduleCardEntry: GalleryEntry = {
  'to play': () => (
    <ModuleCard
      title="Daily 5"
      meta="5 questions picked for you"
      label="Play Daily 5. 5 questions picked for you, about 1 minute."
      art={<Avatar username="Sam" />}
      trailing="play"
      onPress={noop}
    />
  ),
  done: () => (
    <ModuleCard
      title="Daily 5"
      meta="Done for today · 4 of 5 correct"
      label="Daily 5. Done for today. 4 of 5 correct."
      art={<Avatar username="Sam" />}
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

/** On the sea they lie on. */
function OnTheSea(props: Omit<SeatProps, 'colors' | 'onPress'>) {
  const { theme } = useUnistyles();
  const colors = theme.today.science;
  return (
    <View style={{ backgroundColor: colors.sea, padding: theme.space.sm }}>
      <Seat {...props} colors={colors} onPress={noop} />
    </View>
  );
}

// ADR 0137 decision 3: what can lie on Today's seabed.
export const seatEntry: GalleryEntry = {
  'the Daily 5': () => (
    <OnTheSea art="daily5" label="Play Daily 5" spoken="Play Daily 5, picked for you" />
  ),
  'the Daily 5, left midway': () => (
    <OnTheSea
      art="daily5"
      label="Finish Daily 5"
      detail="2 of 5 done"
      spoken="Finish Daily 5, 2 of 5 done"
    />
  ),
  'today’s eight': () => (
    <OnTheSea
      art="eight"
      label="Play today’s eight"
      spoken="Play today’s eight, same for everyone"
    />
  ),
  'a challenge that ends today, from a long name': () => (
    <OnTheSea
      art="challenge"
      initial="Q"
      label="Beat QuizzyOtter482"
      detail="Ends in 5 hr"
      spoken="Beat QuizzyOtter482’s 640 points. Ends in 5 hours"
    />
  ),
  'several challenges': () => (
    <OnTheSea
      art="challenge"
      initial="M"
      label="Beat Maya"
      detail="2 more waiting"
      spoken="Beat Maya’s 640 points. 2 more challenges waiting"
    />
  ),
  'a challenge left midway': () => (
    <OnTheSea
      art="challenge"
      initial="M"
      label="Finish Maya’s"
      detail="3 of 8 done"
      spoken="Finish Maya’s challenge, 3 of 8 done"
    />
  ),
  'a quiz left open': () => (
    <OnTheSea art="quiz" label="Finish quiz" spoken="Finish Volcanoes, 4 of 10 done" />
  ),
  'a challenge to send': () => (
    <OnTheSea art="bottle" label="Challenge" spoken="Challenge a friend with today’s eight" />
  ),
  'the score to share': () => (
    <OnTheSea
      art="score"
      label="Share"
      spoken="Share your score, 7 of 8"
      score={{ text: '7/8', marks: [true, true, false, true, true, true, true, true] }}
    />
  ),
};
