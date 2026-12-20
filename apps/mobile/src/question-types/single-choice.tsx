import type { SessionQuestion } from '@repo/contracts';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import {
  AnswerButton,
  Blocks,
  KeyHint,
  useAnswerInk,
  wordsOf,
  type AnswerState,
} from '../design-system/components';
import type { AnswerZoneProps, QuestionRenderer } from '.';
import { stateOf, useChoiceKeys } from './choice';
import { Verdict } from './verdict';

function choiceOf({ question }: SessionQuestion) {
  if (question.type !== 'single_choice') throw new Error(`Not a single_choice: ${question.type}`);
  return question;
}
type Option = ReturnType<typeof choiceOf>['payload']['options'][number];

interface ChoiceProps {
  option: Option;
  renderings: SessionQuestion['renderings'];
  state: AnswerState;
  onPress: () => void;
}

function Choice({ option, renderings, state, onPress }: ChoiceProps) {
  return (
    <AnswerButton label={wordsOf(option.content, renderings)} state={state} onPress={onPress}>
      <Blocks
        blocks={option.content}
        renderings={renderings}
        color={useAnswerInk(state)}
        variant="headline"
        interactive={false}
      />
    </AnswerButton>
  );
}

function Answers({ item, given, revealed, onSubmit }: AnswerZoneProps) {
  const { payload, key } = choiceOf(item);
  const chosen =
    given === null ? null : given?.type === 'single_choice' ? given.response.optionId : undefined;
  const answer = (optionId: string) => {
    onSubmit({ type: 'single_choice', response: { optionId } });
  };
  const ids = payload.options.map(({ id }) => id);
  const { selected, hint } = useChoiceKeys(ids, chosen === undefined, answer);
  return (
    <View style={styles.list}>
      {chosen === null && revealed && <Verdict result="timeUp" />}
      {payload.options.map((option) => (
        <Choice
          key={option.id}
          option={option}
          renderings={item.renderings}
          state={stateOf(option.id, chosen, key.correctOptionId, revealed, selected)}
          onPress={() => {
            answer(option.id);
          }}
        />
      ))}
      {hint && <KeyHint count={ids.length} />}
    </View>
  );
}

export const singleChoice: QuestionRenderer = {
  Answers,
  answerText: (item) => {
    const { payload, key } = choiceOf(item);
    const right = payload.options.find(({ id }) => id === key.correctOptionId);
    return right ? wordsOf(right.content, item.renderings) : '';
  },
};

const styles = StyleSheet.create((theme) => ({ list: { gap: theme.space.md } }));
