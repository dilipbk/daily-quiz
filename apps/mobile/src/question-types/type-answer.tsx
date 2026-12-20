import type { SessionQuestion } from '@repo/contracts';
import { acceptedAs, maxResponseLength, type MvpTunables } from '@repo/quiz-engine';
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
  type AnswerNote,
  type AnswerState,
} from '../design-system/components';
import { useScreenReader } from '../lib/a11y/use-screen-reader';
import { i18n } from '../lib/i18n';
import type { AnswerZoneProps, QuestionRenderer } from '.';
import { Verdict } from './verdict';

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

const acceptance = (item: SessionQuestion, text: string, { type_answer }: MvpTunables) =>
  acceptedAs(typedOf(item).key, text, item.locale, type_answer);

/** Right by an alias or a typo: say so, and how the answer is spelled (DS-04 decision 33). */
function noteOf(
  item: SessionQuestion,
  match: ReturnType<typeof acceptance>,
): AnswerNote | undefined {
  if (match !== 'alias' && match !== 'typo') return undefined;
  const answer = answerOf(item);
  return match === 'alias'
    ? {
        line: i18n.t('session.type.fullAnswer', { answer }),
        said: i18n.t('session.type.announceAlias', { answer }),
      }
    : {
        line: i18n.t('session.type.typoAccepted', { answer }),
        said: i18n.t('session.type.announceTypo', { answer }),
      };
}

function Revealed({
  item,
  text,
  tunables,
}: { item: SessionQuestion; text: string } & Pick<AnswerZoneProps, 'tunables'>) {
  const match = acceptance(item, text, tunables);
  if (!match) {
    return (
      <>
        <Result text={text} state="incorrect" />
        <Result text={answerOf(item)} state="revealed" />
      </>
    );
  }
  const note = noteOf(item, match);
  return (
    <>
      <Result text={text} state="correct" />
      {note && (
        <Text variant="callout" weight={600}>
          {note.line}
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
  const timedOut = given === null;
  const text = sent ?? draft;
  // Nothing but spaces is a slip of the thumb, not an answer.
  const ready = sent === undefined && !timedOut && text.trim() !== '';
  const submit = () => {
    if (ready) onSubmit({ type: 'type_answer', response: { text } });
  };
  return (
    <View style={styles.zone}>
      {revealed && timedOut && <Verdict result="timeUp" />}
      {revealed && sent !== undefined && <Revealed item={item} text={sent} tunables={tunables} />}
      {/* Kept through the reveal, out of sight, so the keyboard stays up (DS-04 decision 32). */}
      <View
        // Never flattened: a new native parent would take the keyboard down.
        collapsable={false}
        // A timeout keeps what was typed in sight, not checked (DS-04 decision 34).
        style={revealed && !timedOut && styles.away}
        importantForAccessibility={revealed && !timedOut ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={revealed && !timedOut}
      >
        <AnswerField
          value={text}
          onChangeText={setDraft}
          onSubmit={submit}
          format={typedOf(item).payload.format}
          maxLength={maxResponseLength}
          disabled={sent !== undefined || timedOut}
          // With a screen reader the question is read first (A11Y-02).
          autoFocus={!screenReader}
        />
      </View>
      {revealed && timedOut && (
        <>
          <Text variant="callout" weight={600}>
            {t('session.type.notChecked')}
          </Text>
          <Result text={answerOf(item)} state="revealed" />
        </>
      )}
      <Button label={t('session.check')} disabled={!ready} onPress={submit} />
    </View>
  );
}

export const typeAnswer: QuestionRenderer = {
  Answers,
  answerText: answerOf,
  answerNote: (item, answer, tunables) =>
    answer.type === 'type_answer'
      ? noteOf(item, acceptance(item, answer.response.text, tunables))
      : undefined,
};

const styles = StyleSheet.create((theme) => ({
  zone: { gap: theme.space.md },
  away: { position: 'absolute', opacity: 0 },
}));
