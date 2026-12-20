import type { ImageBlock } from '@repo/content-blocks';
import type { SessionQuestion } from '@repo/contracts';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import {
  AnswerButton,
  Button,
  imageOf,
  KeyHint,
  Picture,
  Text,
  useAnswerInk,
  usePictureStatus,
  type AnswerState,
  type PictureStatus,
} from '../design-system/components';
import { useLargeText } from '../design-system/use-large-text';
import { i18n } from '../lib/i18n';
import type { AnswerZoneProps, QuestionRenderer } from '.';
import { stateOf, useChoiceKeys } from './choice';
import { Verdict } from './verdict';

function choiceOf({ question }: SessionQuestion) {
  if (question.type !== 'image_choice') throw new Error(`Not an image_choice: ${question.type}`);
  return question;
}

// The schema holds no noun for the pictures, so they are counted.
const labelOf = (place: number) => i18n.t('session.image.optionLabel', { n: place });

interface TileProps {
  image: ImageBlock;
  place: number;
  item: SessionQuestion;
  state: AnswerState;
  attempt: number;
  onStatus: (status: PictureStatus) => void;
  onPress: () => void;
}

/** A picture never blocks its answer: its label is always there, and always a target (DS-03 8.2). */
function Tile({ image, place, item, state, attempt, onStatus, onPress }: TileProps) {
  const { t } = useTranslation();
  const found = !!imageOf(image.assetId, item.renderings);
  const [status, setStatus] = usePictureStatus(found, attempt);
  useEffect(() => {
    onStatus(status);
  }, [status, onStatus]);
  const label = labelOf(place);
  const said = {
    loading: t('session.image.tileLoading', { label }),
    slow: t('session.image.tileLoading', { label }),
    loaded: t('session.image.tile', { label, alt: image.alt }),
    failed: t('session.image.tileFailed', { label, alt: image.alt }),
  }[status];
  const ink = useAnswerInk(state);
  return (
    <View style={styles.cell}>
      <AnswerButton
        label={said}
        state={state}
        onPress={onPress}
        picture={
          <Picture
            block={image}
            renderings={item.renderings}
            status={status}
            onStatus={setStatus}
            attempt={attempt}
            aspectRatio={4 / 3}
          />
        }
      >
        <Text variant="headline" color={ink}>
          {label}
        </Text>
      </AnswerButton>
    </View>
  );
}

/** Two to a row, one at the accessibility sizes; three leave the fourth cell empty (DS-04 §9). */
function Answers({ item, given, revealed, onSubmit }: AnswerZoneProps) {
  const { t } = useTranslation();
  const large = useLargeText();
  const { payload, key } = choiceOf(item);
  const chosen =
    given === null ? null : given?.type === 'image_choice' ? given.response.optionId : undefined;
  const answer = (optionId: string) => {
    onSubmit({ type: 'image_choice', response: { optionId } });
  };
  const ids = payload.options.map(({ id }) => id);
  const { selected, hint } = useChoiceKeys(ids, chosen === undefined, answer);
  const [attempts, setAttempts] = useState<Partial<Record<string, number>>>({});
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const perRow = large ? 1 : 2;
  const rows = Array.from({ length: Math.ceil(payload.options.length / perRow) }, (_, row) =>
    payload.options.slice(row * perRow, (row + 1) * perRow),
  );
  return (
    <View style={styles.grid}>
      {chosen === null && revealed && <Verdict result="timeUp" />}
      {rows.map((row, at) => (
        <View key={at} testID="picture-row" style={styles.row}>
          {row.map((option) => (
            <Tile
              key={option.id}
              image={option.image}
              place={payload.options.indexOf(option) + 1}
              item={item}
              state={stateOf(option.id, chosen, key.correctOptionId, revealed, selected)}
              attempt={attempts[option.id] ?? 0}
              onStatus={(status) => {
                setFailed((now) => {
                  if ((status === 'failed') === now.has(option.id)) return now;
                  const next = new Set(now);
                  if (status === 'failed') next.add(option.id);
                  else next.delete(option.id);
                  return next;
                });
              }}
              onPress={() => {
                answer(option.id);
              }}
            />
          ))}
          {row.length < perRow && <View style={styles.cell} />}
        </View>
      ))}
      {hint && <KeyHint count={ids.length} />}
      {failed.size > 0 && (
        <Button
          label={t('session.image.reload')}
          variant="tertiary"
          icon="reload"
          align="start"
          onPress={() => {
            setAttempts((now) => ({
              ...now,
              ...Object.fromEntries(Array.from(failed, (id) => [id, (now[id] ?? 0) + 1])),
            }));
          }}
        />
      )}
    </View>
  );
}

const rightOption = (item: SessionQuestion) => {
  const { payload, key } = choiceOf(item);
  const index = payload.options.findIndex(({ id }) => id === key.correctOptionId);
  return { index, option: payload.options[index] };
};

export const imageChoice: QuestionRenderer = {
  Answers,
  answerText: (item) => labelOf(rightOption(item).index + 1),
  answerPicture: (item) => rightOption(item).option?.image,
};

const styles = StyleSheet.create((theme) => ({
  grid: { gap: theme.space.md },
  row: { flexDirection: 'row', gap: theme.space.md },
  cell: { flex: 1 },
}));
