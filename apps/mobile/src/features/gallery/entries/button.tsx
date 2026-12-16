import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, type ButtonProps, type ButtonVariant } from '../../../design-system/components';
import { noop, type GalleryEntry } from '../entry';

const long = 'Freundin oder Freund zum heutigen Quiz herausfordern';
const variants: ButtonVariant[] = ['primary', 'secondary', 'tertiary', 'destructive'];
const states = {
  default: {},
  pressed: { preview: 'pressed' },
  focused: { preview: 'focused' },
  loading: { loading: true },
  disabled: { disabled: true },
} satisfies Record<string, Partial<ButtonProps>>;

const button = (props: Partial<ButtonProps>) => (
  <Button label="Play quiz" onPress={noop} {...props} />
);

function Paper({ category }: { category: 'science' | 'sports' }) {
  return (
    <View style={styles.paper(category)}>
      {button({ paper: category, label: "Play today's quiz", icon: 'play' })}
    </View>
  );
}

export const buttonEntry: GalleryEntry = {
  ...Object.fromEntries(
    variants.flatMap((variant) =>
      Object.entries(states).map(([state, props]) => [
        `${variant}, ${state}`,
        () => button({ variant, ...props }),
      ]),
    ),
  ),
  L: () => button({ size: 'L' }),
  'M, leading icon': () => button({ size: 'M', icon: 'play' }),
  S: () => button({ size: 'S', variant: 'secondary', label: 'Follow' }),
  'icon only': () => button({ iconOnly: true, icon: 'share', label: 'Share result' }),
  'icon only, pressed': () =>
    button({ iconOnly: true, icon: 'share', label: 'Share result', preview: 'pressed' }),
  'icon only, focused': () =>
    button({ iconOnly: true, icon: 'share', label: 'Share result', preview: 'focused' }),
  'tertiary in a card': () => (
    <View style={styles.card}>
      {button({ variant: 'tertiary', align: 'start', icon: 'alert', label: 'Report a problem' })}
    </View>
  ),
  'disabled, reason (one)': () => button({ disabled: true, reason: 'Pick 1 more to start.' }),
  'disabled, reason (other)': () => button({ disabled: true, reason: 'Pick 2 more to start.' }),
  'long label': () => button({ label: long, icon: 'share' }),
  'long label, loading': () => button({ label: long, loading: true }),
  'primary beside secondary': () => (
    <View style={styles.pair}>
      {button({})}
      {button({ variant: 'secondary', label: 'Review answers' })}
    </View>
  ),
  'on a deep paper': () => <Paper category="science" />,
  'on a bright paper': () => <Paper category="sports" />,
};

const styles = StyleSheet.create((theme) => ({
  card: {
    padding: theme.space.lg,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
  },
  pair: { gap: theme.size.targetGap },
  paper: (category: 'science' | 'sports') => ({
    padding: theme.space.xl,
    backgroundColor: theme.category[category].fill,
    ...theme.cutPaper.card,
  }),
}));
