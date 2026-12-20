import { globalDailySetFixture } from '@repo/contracts/fixtures';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import {
  AnswerButton,
  Blocks,
  ExplanationPanel,
  QuestionView,
  Text,
  useAnswerInk,
  Verdict,
  type AnswerButtonProps,
  type AnswerState,
} from '../../../design-system/components';
import { noop, type GalleryEntry } from '../entry';

const none = { media: [], math: [], code: [] };
const words = (text: string) => [
  { type: 'paragraph' as const, children: [{ type: 'text' as const, text }] },
];
const python = globalDailySetFixture.questions.find(({ id }) => id === 'q-python-len');
const tokens = [
  { text: 'for', kind: 'keyword' },
  { text: ' moon ', kind: 'variable' },
  { text: 'in', kind: 'keyword' },
  { text: ' moons[', kind: 'plain' },
  { text: '2', kind: 'number' },
  { text: ':]: ', kind: 'punctuation' },
  { text: 'print(moon, ', kind: 'plain' },
  { text: '"is far from Jupiter"', kind: 'string' },
  { text: ') ', kind: 'plain' },
  { text: '# the outer ones', kind: 'comment' },
];
const long = {
  type: 'code' as const,
  language: 'python',
  source: tokens.map(({ text }) => text).join(''),
};

export const questionViewEntry: GalleryEntry = {
  'short, a deep paper': () => (
    <QuestionView
      at={1}
      total={3}
      domain="geography"
      prompt={words('Which is the largest ocean on Earth?')}
      renderings={none}
    />
  ),
  'long, a bright paper': () => (
    <QuestionView
      at={2}
      total={3}
      domain="sports"
      prompt={words(
        'Which country has reached the final of every edition of this tournament since it was first held in 1930, whether or not it won?',
      )}
      renderings={none}
    />
  ),
  'with code': () => python && <QuestionView at={2} total={3} {...python} />,
};

export const codeEntry: GalleryEntry = {
  'every colour, wider than the page': () => (
    <Blocks blocks={[long]} renderings={{ ...none, code: [{ ...long, lines: [tokens] }] }} />
  ),
  'not rendered yet': () => <Blocks blocks={[long]} renderings={none} />,
};

function Answer({ state, ...props }: Partial<AnswerButtonProps> & { state: AnswerState }) {
  const label = props.label ?? 'Jupiter';
  return (
    <AnswerButton onPress={noop} {...props} label={label} state={state}>
      <Text variant="headline" color={useAnswerInk(state)}>
        {label}
      </Text>
    </AnswerButton>
  );
}

/** Typed against the states, so a new one with no panel fails the type check. */
const answerStates: Record<AnswerState, string> = {
  idle: 'idle',
  selected: 'selected: key 1 to 4',
  locked: 'locked',
  correct: 'correct',
  incorrect: 'incorrect',
  revealed: 'revealed: right, not chosen',
  disabled: 'disabled: not chosen',
};

export const answerButtonEntry: GalleryEntry = {
  ...Object.fromEntries(
    Object.entries(answerStates).map(([state, name]) => [
      name,
      () => (
        <View style={styles.ground}>
          <Answer state={state as AnswerState} />
        </View>
      ),
    ]),
  ),
  pressed: () => <Answer state="idle" preview="pressed" />,
  focused: () => <Answer state="idle" preview="focused" />,
  'result, read only': () => <Answer state="correct" label="van Gogh" onPress={undefined} />,
  'long answer': () => (
    <Answer state="correct" label="The gravitational constant multiplied by the planet's mass" />
  ),
};

const sources = [
  { title: 'NASA Science: Jupiter facts', url: 'https://science.nasa.gov/jupiter/' },
  { title: 'Encyclopaedia Britannica: Jupiter', url: 'https://www.britannica.com/place/Jupiter' },
];
const why = words(
  'Jupiter turns once in just under ten hours, the fastest of the eight planets, even though it is the largest.',
);

export const explanationPanelEntry: GalleryEntry = {
  'correct, one source': () => (
    <ExplanationPanel
      result="correct"
      answer="Jupiter"
      blocks={why}
      renderings={none}
      sources={sources.slice(0, 1)}
    />
  ),
  'incorrect, two sources': () => (
    <ExplanationPanel
      result="incorrect"
      answer="Jupiter"
      blocks={why}
      renderings={none}
      sources={sources}
    />
  ),
  "time's up": () => (
    <ExplanationPanel
      result="timeUp"
      answer="Jupiter"
      blocks={why}
      renderings={none}
      sources={sources.slice(0, 1)}
    />
  ),
  'with code': () => (
    <ExplanationPanel
      result="correct"
      answer="5"
      blocks={[...words('len() counts the characters.'), long]}
      renderings={none}
      sources={sources.slice(0, 1)}
    />
  ),
};

const styles = StyleSheet.create((theme) => ({
  ground: { padding: theme.space.sm, backgroundColor: theme.category.science.tint },
}));

export const verdictEntry: GalleryEntry = {
  correct: () => <Verdict result="correct" />,
  incorrect: () => <Verdict result="incorrect" />,
  "time's up": () => <Verdict result="timeUp" />,
};
