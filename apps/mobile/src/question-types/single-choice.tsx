import type { SessionQuestion } from '@repo/contracts';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import {
  AnswerButton,
  Blocks,
  useAnswerInk,
  wordsOf,
  type AnswerState,
} from '../design-system/components';
import type { AnswerZoneProps, QuestionRenderer } from '.';

function choiceOf({ question }: SessionQuestion) {
  if (question.type !== 'single_choice') throw new Error(`Not a single_choice: ${question.type}`);
  return question;
}
type Option = ReturnType<typeof choiceOf>['payload']['options'][number];

function stateOf(id: string, chosen: string | undefined, right: string, revealed: boolean) {
  if (chosen === undefined) return 'idle';
  if (!revealed) return id === chosen ? 'locked' : 'disabled';
  if (id === right) return id === chosen ? 'correct' : 'revealed';
  return id === chosen ? 'incorrect' : 'disabled';
}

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
      />
    </AnswerButton>
  );
}

function Answers({ item, given, revealed, onSubmit }: AnswerZoneProps) {
  const { payload, key } = choiceOf(item);
  const chosen = given?.type === 'single_choice' ? given.response.optionId : undefined;
  return (
    <View style={styles.list}>
      {payload.options.map((option) => (
        <Choice
          key={option.id}
          option={option}
          renderings={item.renderings}
          state={stateOf(option.id, chosen, key.correctOptionId, revealed)}
          onPress={() => {
            onSubmit({ type: 'single_choice', response: { optionId: option.id } });
          }}
        />
      ))}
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
