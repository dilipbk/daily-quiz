import { OfflineBanner, Toast, type ToastProps } from '../../../design-system/components';
import { Frame, noop, type GalleryEntry } from '../entry';

const toast = (props: Partial<ToastProps>) => (
  <Frame>
    <Toast message="Link copied" icon="link" onDismiss={noop} {...props} />
  </Frame>
);
const undo = { label: 'Undo', onPress: noop };
const reminder = 'Reminder set for 8:00 AM.';

export const toastEntry: GalleryEntry = {
  'plain, above the tab bar': () => toast({}),
  'with an action': () => toast({ message: reminder, icon: 'check', action: undo }),
  'action pressed': () =>
    toast({ message: reminder, icon: 'check', action: undo, preview: 'pressed' }),
  'action focused': () =>
    toast({ message: reminder, icon: 'check', action: undo, preview: 'focused' }),
  // `kind` only sets how long it stays, so an error draws what a screen reader's toast draws.
  'screen reader on, with Dismiss': () =>
    toast({ kind: 'error', message: reminder, icon: 'check', action: undo }),
  'error, staying, with Dismiss': () =>
    toast({
      kind: 'error',
      icon: 'alert',
      message: 'We couldn’t set your reminder. You can set it in Settings.',
      action: { label: 'Try again', onPress: noop },
    }),
  'at the top, over a pinned action': () =>
    toast({ message: 'Answer reported', icon: 'check', placement: 'top' }),
  'long text': () =>
    toast({ message: 'Erinnerung für 8:00 Uhr eingerichtet.', icon: 'check', action: undo }),
};

const detail = 'Your answers are saved on this device.';

export const offlineBannerEntry: GalleryEntry = {
  offline: () => <OfflineBanner visible detail={detail} />,
  focused: () => <OfflineBanner visible detail={detail} preview="focused" />,
  'gone, with the "Back online" toast': () => (
    <Frame>
      <OfflineBanner visible={false} detail={detail} />
      <Toast message="Back online. Your results are synced." icon="check" onDismiss={noop} />
    </Frame>
  ),
};
