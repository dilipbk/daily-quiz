import type { SessionQuestion } from '@repo/contracts';
import { acceptedAs, maxResponseLength } from '@repo/quiz-engine';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import {
  AnswerButton,
  AnswerField,
  Button,
  Text,
  useAnswerInk,
  type AnswerState,
} from '../design-system/components';
import { useScreenReader } from '../lib/a11y/use-screen-reader';
import type { AnswerZoneProps, QuestionRenderer } from '.';

function typedOf({ question }: SessionQuestion) {
  if (question.type !== 'type_answer') throw new Error(`Not a type_answer: ${question.type}`);
  return question;
}

const answerOf = (item: SessionQuestion) => typedOf(item).key.accepted[0] ?? '';

/** A result that is read, not chosen: the typed text in the answer's tile (DS-04 decision 33). */
function Result({ text, state }: { text: string; state: AnswerState }) {
  return (
    <AnswerButton label={text} state={state}>
      <Text variant="headline" color={useAnswerInk(state)}>
        {text}
      </Text>
    </AnswerButton>
  );
}

function Revealed({
  item,
  text,
  tunables,
}: { item: SessionQuestion; text: string } & Pick<AnswerZoneProps, 'tunables'>) {
  const { t } = useTranslation();
  const answer = answerOf(item);
  const match = acceptedAs(typedOf(item).key, text, item.locale, tunables.type_answer);
  if (!match) {
    return (
      <>
        <Result text={text} state="incorrect" />
        <Result text={answer} state="revealed" />
      </>
    );
  }
  return (
    <>
      <Result text={text} state="correct" />
      {match !== 'exact' && (
        <Text variant="callout" weight={600}>
          {t(match === 'alias' ? 'session.type.fullAnswer' : 'session.type.typoAccepted', {
            answer,
          })}
        </Text>
      )}
    </>
  );
}

function Answers({ item, given, revealed, tunables, onSubmit }: AnswerZoneProps) {
  const { t } = useTranslation();
  const screenReader = useScreenReader();
  const [draft, setDraft] = useState('');
  const sent = given?.type === 'type_answer' ? given.response.text : undefined;
  const text = sent ?? draft;
  // Nothing but spaces is a slip of the thumb, not an answer (plan question 2).
  const ready = sent === undefined && text.trim() !== '';
  const submit = () => {
    if (ready) onSubmit({ type: 'type_answer', response: { text } });
  };
  return (
    <View style={styles.zone}>
      {revealed && sent !== undefined ? (
        <Revealed item={item} text={sent} tunables={tunables} />
      ) : (
        <AnswerField
          value={text}
          onChangeText={setDraft}
          onSubmit={submit}
          format={typedOf(item).payload.format}
          maxLength={maxResponseLength}
          disabled={sent !== undefined}
          // With a screen reader the question is read first (A11Y-02).
          autoFocus={!screenReader}
        />
      )}
      <Button label={t('session.check')} disabled={!ready} onPress={submit} />
    </View>
  );
}

export const typeAnswer: QuestionRenderer = { Answers, answerText: answerOf };

const styles = StyleSheet.create((theme) => ({ zone: { gap: theme.space.md } }));
