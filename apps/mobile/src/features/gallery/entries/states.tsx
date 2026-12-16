import { EmptyState, ErrorState } from '../../../design-system/components';
import { Frame, noop, type GalleryEntry } from '../entry';

export const emptyStateEntry: GalleryEntry = {
  'no challenges yet': () => (
    <Frame tall>
      <EmptyState
        title="No challenges yet"
        body="Challenge a friend to today’s quiz."
        action={{ label: 'Challenge a friend', onPress: noop }}
      />
    </Frame>
  ),
  'nothing in search': () => (
    <Frame tall>
      <EmptyState
        title="No quizzes match “volcanoes”"
        body="Check the spelling or try another word."
        action={{ label: 'Clear search', onPress: noop }}
      />
    </Frame>
  ),
  'long text': () => (
    <Frame tall>
      <EmptyState
        title="Noch keine Herausforderungen vorhanden"
        body="Fordere eine Freundin oder einen Freund zum heutigen Quiz heraus und vergleicht eure Ergebnisse."
        action={{ label: 'Freundin oder Freund herausfordern', onPress: noop }}
      />
    </Frame>
  ),
};

const error = {
  title: 'We couldn’t load today’s quiz',
  body: 'Check your connection and try again.',
};

export const errorStateEntry: GalleryEntry = {
  screen: () => (
    <Frame tall>
      <ErrorState {...error} action={{ label: 'Try again', onPress: noop }} />
    </Frame>
  ),
  retrying: () => (
    <Frame tall>
      <ErrorState {...error} action={{ label: 'Try again', onPress: noop, loading: true }} />
    </Frame>
  ),
  'in the session, with Close': () => (
    <Frame tall>
      <ErrorState {...error} action={{ label: 'Try again', onPress: noop }} onClose={noop} />
    </Frame>
  ),
};
