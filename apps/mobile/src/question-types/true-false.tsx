import type { SessionQuestion } from '@repo/contracts';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import {
  AnswerButton,
  KeyHint,
  Text,
  useAnswerInk,
  type AnswerState,
} from '../design-system/components';
import { i18n } from '../lib/i18n';
import type { AnswerZoneProps, QuestionRenderer } from '.';
import { stateOf, useChoiceKeys } from './choice';
import { Verdict } from './verdict';

function keyOf({ question }: SessionQuestion) {
  if (question.type !== 'true_false') throw new Error(`Not a true_false: ${question.type}`);
  return question.key;
}

const wordsKey = (value: boolean) => (value ? 'session.answer.true' : 'session.answer.false');

function Choice({
  value,
  state,
  onPress,
}: {
  value: boolean;
  state: AnswerState;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const label = t(wordsKey(value));
  return (
    <AnswerButton label={label} state={state} onPress={onPress}>
      <Text variant="headline" color={useAnswerInk(state)}>
        {label}
      </Text>
    </AnswerButton>
  );
}

/** The two tiles of `single_choice`, at the same height and place (DS-04 decision 26). */
function Answers({ item, given, revealed, onSubmit }: AnswerZoneProps) {
  const key = keyOf(item);
  const chosen =
    given === null ? null : given?.type === 'true_false' ? String(given.response.value) : undefined;
  const answer = (value: boolean) => {
    onSubmit({ type: 'true_false', response: { value } });
  };
  const { selected, hint } = useChoiceKeys(['true', 'false'], chosen === undefined, (id) => {
    answer(id === 'true');
  });
  return (
    <View style={styles.list}>
      {chosen === null && revealed && <Verdict result="timeUp" />}
      {[true, false].map((value) => (
        <Choice
          key={String(value)}
          value={value}
          state={stateOf(String(value), chosen, String(key.value), revealed, selected)}
          onPress={() => {
            answer(value);
          }}
        />
      ))}
      {hint && <KeyHint count={2} />}
    </View>
  );
}

export const trueFalse: QuestionRenderer = {
  Answers,
  answerText: (item) => i18n.t(wordsKey(keyOf(item).value)),
};

const styles = StyleSheet.create((theme) => ({ list: { gap: theme.space.md } }));
