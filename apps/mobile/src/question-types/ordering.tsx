import type { SessionQuestion } from '@repo/contracts';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type HostInstance, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  LinearTransition,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { scheduleOnRN } from 'react-native-worklets';

import {
  Button,
  Icon,
  OrderingRow,
  Text,
  wordsOf,
  type OrderingRowState,
} from '../design-system/components';
import { useChromeSize, useLargeText } from '../design-system/use-large-text';
import { announce } from '../lib/a11y/announce';
import { focusOn } from '../lib/a11y/focus-on';
import { useScreenReader } from '../lib/a11y/use-screen-reader';
import { haptics } from '../lib/haptics';
import { useKey } from '../lib/keys';
import type { AnswerZoneProps, QuestionRenderer } from '.';
import { moved, placesOf } from './ordering-moves';

function orderingOf({ question }: SessionQuestion) {
  if (question.type !== 'ordering') throw new Error(`Not an ordering: ${question.type}`);
  return question;
}

/** The first half of an incorrect reveal: each row marked where the player put it (DS-04 39). */
const MARKED_MS = 300;

interface Drag {
  id: string;
  from: number;
  to: number;
  /** How far the rows it passes give way: its height and the gap. */
  size: number;
}
type Boxes = Record<string, { y: number; height: number }>;

interface DragRowProps {
  id: string;
  at: number;
  order: readonly string[];
  enabled: boolean;
  drag: SharedValue<Drag | null>;
  dy: SharedValue<number>;
  boxes: SharedValue<Boxes>;
  gap: number;
  onPick: (id: string | undefined) => void;
  onDrop: (id: string, place: number) => void;
  children: React.ReactNode;
}

/**
 * A row lifts as soon as a finger moves on it, and the rows it passes give way (DS-04 decision
 * 43). At the accessibility sizes the page scrolls, so a row waits for a long press there.
 */
function DragRow({
  id,
  at,
  order,
  enabled,
  drag,
  dy,
  boxes,
  gap,
  onPick,
  onDrop,
  children,
}: DragRowProps) {
  const reduceMotion = useReducedMotion();
  const large = useLargeText();
  const { theme } = useUnistyles();
  const fast = theme.motion.fast.ms;
  const pan = usePanGesture({
    enabled,
    minDistance: 4,
    activateAfterLongPress: large ? 300 : undefined,
    onActivate: () => {
      const box = boxes.get()[id];
      drag.set({ id, from: at, to: at, size: (box?.height ?? 0) + gap });
      scheduleOnRN(onPick, id);
    },
    onUpdate: ({ translationY }) => {
      const now = drag.get();
      const all = boxes.get();
      const box = all[id];
      if (!now || !box) return;
      dy.set(translationY);
      const centre = box.y + box.height / 2 + translationY;
      const to = order.filter((other) => {
        const them = all[other];
        return other !== id && !!them && them.y + them.height / 2 < centre;
      }).length;
      if (to !== now.to) {
        drag.set({ ...now, to });
        scheduleOnRN(haptics.selection);
      }
    },
    onDeactivate: () => {
      const now = drag.get();
      if (now) scheduleOnRN(onDrop, id, now.to);
    },
    onFinalize: () => {
      scheduleOnRN(onPick, undefined);
    },
  });
  const moving = useAnimatedStyle(() => {
    const now = drag.get();
    if (now?.id === id) {
      const lift = reduceMotion ? [] : [{ scale: 1.02 }, { rotate: '-1deg' }];
      return { zIndex: 1, transform: [{ translateY: dy.get() }, ...lift] };
    }
    let shift = 0;
    if (now && at > now.from && at <= now.to) shift = -now.size;
    if (now && at < now.from && at >= now.to) shift = now.size;
    return {
      zIndex: 0,
      transform: [{ translateY: reduceMotion ? shift : withTiming(shift, { duration: fast }) }],
    };
  });
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        layout={reduceMotion ? undefined : LinearTransition.duration(theme.motion.base.ms)}
        onLayout={({ nativeEvent: { layout } }: LayoutChangeEvent) => {
          boxes.modify((all) => {
            'worklet';
            all[id] = { y: layout.y, height: layout.height };
            return all;
          });
        }}
        style={moving}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

/** The word above the rows at the reveal, as rows carry marks and not words (DS-04 40). */
function Verdict({ correct }: { correct: boolean }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const ink = correct ? theme.colors.success : theme.colors.error;
  return (
    <View style={styles.verdict}>
      <Icon name={correct ? 'check' : 'x'} color={ink} size={useChromeSize(20)} strokeWidth={3} />
      <Text variant="headline" weight={700} color={ink}>
        {t(correct ? 'answer.correct' : 'answer.incorrect')}
      </Text>
    </View>
  );
}

/** Marked in the player's order first; then the rows slide into the right one. */
function useRighted(revealed: boolean) {
  const [righted, setRighted] = useState(false);
  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => {
      setRighted(true);
    }, MARKED_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [revealed]);
  return revealed && righted;
}

function Answers({ item, given, revealed, onSubmit }: AnswerZoneProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const screenReader = useScreenReader();
  const { payload, key } = orderingOf(item);
  const [draft, setDraft] = useState<readonly string[]>(() => payload.items.map(({ id }) => id));
  const [selected, setSelected] = useState<string>();
  const [picked, setPicked] = useState<string>();
  const drag = useSharedValue<Drag | null>(null);
  const dy = useSharedValue(0);
  const boxes = useSharedValue<Boxes>({});
  const righted = useRighted(revealed);
  const sent = given?.type === 'ordering' ? given.response.order : undefined;
  const order = sent ?? draft;
  const marks = placesOf(order, key.order);
  const shown = righted ? key.order : order;
  const count = shown.length;
  const blocksOf = (id: string) => payload.items.find((row) => row.id === id)?.content ?? [];
  const words = (id: string) => wordsOf(blocksOf(id), item.renderings);

  // A moved row's view is taken out and put back, which drops both focuses: Android's would
  // go to Leave quiz. The row takes them back (ADR 0127).
  const [landing, setLanding] = useState<{ id: string; byKeyboard: boolean }>();
  const keyboardOn = useRef<string>(undefined);
  const rows = useRef(new Map<string, HostInstance>());
  useEffect(() => {
    if (!landing) return;
    focusOn(rows.current.get(landing.id) ?? null);
  }, [landing]);
  const move = (id: string, place: number, line: string, byKeyboard = false) => {
    setDraft(moved(draft, id, place));
    setLanding({ id, byKeyboard });
    announce(line);
  };
  const step = (id: string, by: -1 | 1) => {
    const place = draft.indexOf(id) + by;
    if (place < 0 || place >= count) return;
    const line = by < 0 ? 'session.ordering.movedUp' : 'session.ordering.movedDown';
    move(id, place, t(line, { item: words(id), place: place + 1, count }));
  };
  // A selected row moves with the arrow keys; Space and Enter press the focused row (DS-04 4.2).
  useKey((key) => {
    if (sent !== undefined || !selected) return;
    if (key === 'ArrowUp') step(selected, -1);
    if (key === 'ArrowDown') step(selected, 1);
  });
  const tap = (id: string) => {
    if (!selected) {
      setSelected(id);
      // So the place that follows turns `takeFocus` on again.
      setLanding(undefined);
      announce(t('session.ordering.selectedToMove', { item: words(id) }));
      return;
    }
    setSelected(undefined);
    if (selected === id) return;
    const place = draft.indexOf(id);
    move(
      selected,
      place,
      t('session.ordering.placed', { item: words(selected), place: place + 1, count }),
      keyboardOn.current === id,
    );
  };
  const stateOf = (id: string, at: number): OrderingRowState => {
    if (sent === undefined) return id === selected ? 'selected' : id === picked ? 'picked' : 'idle';
    if (!revealed) return 'locked';
    const mark = marks.find((row) => row.id === id);
    if (righted) return mark?.right ? 'correct' : 'revealed';
    return marks[at]?.right ? 'correct' : 'incorrect';
  };
  const hint = screenReader
    ? 'session.ordering.hintScreenReader'
    : selected
      ? 'session.ordering.hintSelected'
      : 'session.ordering.hint';

  return (
    <View style={styles.zone}>
      {sent === undefined ? (
        <Text variant="callout" color={theme.colors.textSecondary}>
          {t(hint, { item: selected && words(selected) })}
        </Text>
      ) : (
        revealed && <Verdict correct={marks.every(({ right }) => right)} />
      )}
      <View role="list" accessibilityLabel={t('session.ordering.list')} style={styles.list}>
        {shown.map((id, at) => (
          <DragRow
            key={id}
            id={id}
            at={at}
            order={shown}
            enabled={sent === undefined && !screenReader}
            drag={drag}
            dy={dy}
            boxes={boxes}
            gap={theme.space.sm}
            onPick={setPicked}
            onDrop={(dropped, place) => {
              setSelected(undefined);
              setDraft(moved(draft, dropped, place));
              drag.set(null);
              dy.set(0);
            }}
          >
            <OrderingRow
              blocks={blocksOf(id)}
              renderings={item.renderings}
              place={at + 1}
              count={count}
              state={stateOf(id, at)}
              belongs={marks[at]?.belongs}
              hint={
                selected && selected !== id
                  ? t('session.ordering.placeHint', { item: words(selected) })
                  : undefined
              }
              onPress={() => {
                tap(id);
              }}
              onMove={(by) => {
                step(id, by);
              }}
              ref={(row) => {
                if (row) rows.current.set(id, row);
                else rows.current.delete(id);
              }}
              takeFocus={landing?.byKeyboard === true && landing.id === id}
              onFocusChange={(focused) => {
                if (focused) keyboardOn.current = id;
                else if (keyboardOn.current === id) keyboardOn.current = undefined;
              }}
            />
          </DragRow>
        ))}
      </View>
      <Button
        label={t('session.check')}
        disabled={sent !== undefined}
        onPress={() => {
          setSelected(undefined);
          onSubmit({ type: 'ordering', response: { order: [...draft] } });
        }}
      />
    </View>
  );
}

// shortcut: English commas, as Hermes has no Intl.ListFormat (ADR 0126); a message when V1 adds a language.
const answerText = (item: SessionQuestion) => {
  const { payload, key } = orderingOf(item);
  return key.order
    .map((id) =>
      wordsOf(payload.items.find((row) => row.id === id)?.content ?? [], item.renderings),
    )
    .join(', ');
};

export const ordering: QuestionRenderer = { Answers, answerText };

const styles = StyleSheet.create((theme) => ({
  zone: { gap: theme.space.md },
  list: { gap: theme.space.sm },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
}));
