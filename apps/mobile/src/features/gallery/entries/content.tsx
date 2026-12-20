import type { Block, ImageBlock, Inline, TextSpan } from '@repo/content-blocks';
import type { ImageAsset, Renderings } from '@repo/contracts';
import { globalDailySetFixture } from '@repo/contracts/fixtures';
import { Image, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import {
  AnswerButton,
  Blocks,
  ExplanationPanel,
  Picture,
  QuestionView,
  Text,
  useAnswerInk,
  type AnswerState,
  type PictureStatus,
} from '../../../design-system/components';
import riverPicture from '../../../../assets/gallery/river.png';
import { noop, type GalleryEntry } from '../entry';

const none: Renderings = { media: [], math: [], code: [] };
const span = (text: string, marks?: TextSpan['marks']): TextSpan =>
  marks ? { type: 'text', text, marks } : { type: 'text', text };
const paragraph = (...children: Inline[]): Block => ({ type: 'paragraph', children });

// A picture bundled with the app, so the loaded state shows with no network.
const river: ImageAsset = {
  assetId: 'gallery-river',
  kind: 'image',
  width: 800,
  height: 600,
  placeholder: null,
  sources: [
    {
      url: Image.resolveAssetSource(riverPicture)?.uri ?? '',
      format: 'png',
      width: 800,
      bytes: 4663,
    },
  ],
};
const riverBlock: ImageBlock = {
  type: 'image',
  assetId: river.assetId,
  alt: 'Map: a long river crossing a desert to the sea',
};
const withRiver: Renderings = { ...none, media: [river] };

const solveForX = globalDailySetFixture.questions.find(({ id }) => id === 'q-solve-for-x');
// The fixture's formula repeated past the row, so the panel scrolls a true picture.
const twos = 50;
const wideLatex = '2'.repeat(twos);
const wideMath: Renderings = {
  ...none,
  math: (solveForX?.renderings.math ?? []).map(({ svg, heightEx }) => ({
    latex: wideLatex,
    svg: svg
      .replace(/viewBox="[^"]*"/, `viewBox="0 -750 ${String(twos * 600)} 1000"`)
      .replace(/<use[^>]*><\/use>/, (glyph) =>
        Array.from({ length: twos }, (_, at) =>
          glyph.replace('<use', `<use x="${String(at * 600)}"`),
        ).join(''),
      ),
    widthEx: (twos * 600) / 442,
    heightEx,
  })),
};

export const blocksEntry: GalleryEntry = {
  'inline marks': () => (
    <Blocks
      blocks={[
        paragraph(
          span('Water is H'),
          span('2', ['subscript']),
          span('O; light covers 3 × 10'),
          span('8', ['superscript']),
          span(' m/s. '),
          span('Bold', ['bold']),
          span(', '),
          span('italic', ['italic']),
          span(' and '),
          span('len(word)', ['code']),
          span('.'),
        ),
      ]}
      renderings={none}
    />
  ),
  'a link, on a paper': () => (
    <QuestionView
      at={1}
      total={8}
      domain="geography"
      prompt={[
        paragraph(span('Which river is shown on this map?')),
        paragraph(
          span('The map comes from '),
          {
            type: 'link',
            href: 'https://en.wikipedia.org/wiki/Nile',
            children: [span('the Nile article')],
          },
          span('.'),
        ),
      ]}
      renderings={none}
    />
  ),
  'quote and list': () => (
    <Blocks
      blocks={[
        { type: 'quote', children: [span('Eppur si muove.')] },
        {
          type: 'list',
          ordered: true,
          items: [{ children: [span('Mercury')] }, { children: [span('Venus')] }],
        },
        { type: 'list', ordered: false, items: [{ children: [span('A moon of Jupiter')] }] },
      ]}
      renderings={none}
    />
  ),
  'maths, on a paper': () => solveForX && <QuestionView at={4} total={8} {...solveForX} />,
  'maths wider than its row': () => (
    <QuestionView
      at={4}
      total={8}
      domain="math-logic"
      prompt={[paragraph(span('What does this sum to?')), { type: 'math', latex: wideLatex }]}
      renderings={wideMath}
    />
  ),
  'a picture, arrived': () => (
    <QuestionView
      at={2}
      total={8}
      domain="geography"
      prompt={[paragraph(span('Which river is shown on this map?')), riverBlock]}
      renderings={withRiver}
    />
  ),
  'a picture that failed': () => (
    <QuestionView
      at={2}
      total={8}
      domain="geography"
      prompt={[paragraph(span('Which river is shown on this map?')), riverBlock]}
      renderings={none}
    />
  ),
};

// The fixture's photos never load: their placeholder stays, as for a picture still on its way.
const mammal = globalDailySetFixture.questions.find(({ id }) => id === 'q-which-is-a-mammal');
const onItsWay = (status: PictureStatus) =>
  status === 'loading' || status === 'slow'
    ? {
        block: { ...riverBlock, assetId: 'animal-dolphin' },
        renderings: mammal?.renderings ?? none,
      }
    : { block: riverBlock, renderings: withRiver };

/** Held in one state, as a picture that is still on its way can't be photographed. */
function Held({ status }: { status: PictureStatus }) {
  return <Picture {...onItsWay(status)} status={status} onStatus={noop} attempt={0} />;
}

export const pictureEntry: GalleryEntry = {
  loading: () => <Held status="loading" />,
  'still loading': () => <Held status="slow" />,
  failed: () => <Held status="failed" />,
};

function PictureAnswer({ state, status }: { state: AnswerState; status: PictureStatus }) {
  const label = 'Picture 2';
  return (
    <View style={styles.cell}>
      <AnswerButton
        label={label}
        state={state}
        onPress={noop}
        picture={
          <Picture
            {...onItsWay(status)}
            status={status}
            onStatus={noop}
            attempt={0}
            aspectRatio={4 / 3}
          />
        }
      >
        <Text variant="headline" color={useAnswerInk(state)}>
          {label}
        </Text>
      </AnswerButton>
    </View>
  );
}

export const answerPictureEntry: GalleryEntry = {
  'idle, arrived': () => (
    <View style={styles.ground}>
      <PictureAnswer state="idle" status="loaded" />
      <PictureAnswer state="idle" status="slow" />
    </View>
  ),
  'idle, failed': () => (
    <View style={styles.ground}>
      <PictureAnswer state="idle" status="failed" />
      <View style={styles.cell} />
    </View>
  ),
  'locked and disabled': () => (
    <View style={styles.ground}>
      <PictureAnswer state="locked" status="loaded" />
      <PictureAnswer state="disabled" status="loaded" />
    </View>
  ),
  'correct and revealed': () => (
    <View style={styles.ground}>
      <PictureAnswer state="correct" status="loaded" />
      <PictureAnswer state="revealed" status="loaded" />
    </View>
  ),
  incorrect: () => (
    <View style={styles.ground}>
      <PictureAnswer state="incorrect" status="loaded" />
      <View style={styles.cell} />
    </View>
  ),
};

const why = paragraph(
  span(
    'Dolphins breathe air, are warm-blooded and feed their young on milk. A shark is a fish, a penguin is a bird and a sea turtle is a reptile, so only one of the four is a mammal.',
  ),
);
const source = [{ title: 'Dolphin', url: 'https://en.wikipedia.org/wiki/Dolphin' }];

export const readMoreEntry: GalleryEntry = {
  'clamped, with Read more': () => (
    <ExplanationPanel
      result="incorrect"
      answer="Picture 2"
      picture={riverBlock}
      blocks={[why, { type: 'quote', children: [span('Mammals feed their young on milk.')] }]}
      renderings={withRiver}
      sources={source}
    />
  ),
  'short, no Read more': () => (
    <ExplanationPanel
      result="correct"
      answer="True"
      blocks={[paragraph(span('Sound moves faster in water.'))]}
      renderings={none}
      sources={source}
    />
  ),
};

const styles = StyleSheet.create((theme) => ({
  ground: {
    flexDirection: 'row',
    gap: theme.space.md,
    padding: theme.space.sm,
    backgroundColor: theme.category.science.tint,
  },
  cell: { flex: 1 },
}));
