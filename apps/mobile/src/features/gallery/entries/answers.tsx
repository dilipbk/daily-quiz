import type { Renderings } from '@repo/contracts';
import { maxResponseLength } from '@repo/quiz-engine';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import {
  AnswerField,
  KeyHint,
  OrderingRow,
  type OrderingRowProps,
  type OrderingRowState,
} from '../../../design-system/components';
import { noop, type GalleryEntry } from '../entry';

const none: Renderings = { media: [], math: [], code: [] };
const words = (text: string) => [
  { type: 'paragraph' as const, children: [{ type: 'text' as const, text }] },
];

function Row({ text = 'Tokyo', ...props }: Partial<OrderingRowProps> & { text?: string }) {
  return (
    <View style={styles.ground}>
      <OrderingRow
        blocks={words(text)}
        renderings={none}
        place={2}
        count={4}
        state="idle"
        belongs={3}
        onPress={noop}
        onMove={noop}
        {...props}
      />
    </View>
  );
}

/** Typed against the states, so a new one with no panel fails the type check. */
const rowStates: Record<OrderingRowState, string> = {
  idle: 'idle',
  picked: 'picked up: drag',
  selected: 'selected to place: tap',
  locked: 'locked',
  correct: 'correct place',
  incorrect: 'incorrect place',
  revealed: 'revealed: moved to its place',
  disabled: 'disabled',
};

export const orderingRowEntry: GalleryEntry = {
  ...Object.fromEntries(
    Object.entries(rowStates).map(([state, name]) => [
      name,
      () => <Row state={state as OrderingRowState} />,
    ]),
  ),
  pressed: () => <Row preview="pressed" />,
  focused: () => <Row preview="focused" />,
  'long text, incorrect': () => (
    <Row state="incorrect" text="Louis XVI is tried by the National Convention and executed" />
  ),
};

function Field(props: { value: string; disabled?: boolean; format?: 'text' | 'number' }) {
  return (
    <View style={styles.ground}>
      <AnswerField
        format="text"
        maxLength={maxResponseLength}
        onChangeText={noop}
        onSubmit={noop}
        {...props}
      />
    </View>
  );
}

export const answerFieldEntry: GalleryEntry = {
  empty: () => <Field value="" />,
  typed: () => <Field value="Vincent van G" />,
  'at the cap': () => (
    <Field value={'who also painted Sunflowers '.repeat(10).slice(0, maxResponseLength)} />
  ),
  'read only: being checked': () => <Field value="Vincent van Gogh" disabled />,
};

export const keyHintEntry: GalleryEntry = {
  'four answers': () => <KeyHint count={4} />,
  'true or false': () => <KeyHint count={2} />,
};

const styles = StyleSheet.create((theme) => ({
  ground: { padding: theme.space.sm, backgroundColor: theme.category.sports.tint },
}));
