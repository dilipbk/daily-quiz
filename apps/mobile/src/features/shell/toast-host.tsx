import { useSyncExternalStore } from 'react';

import { Toast, type ToastProps } from '../../design-system/components';

type Shown = Pick<ToastProps, 'message' | 'icon' | 'kind'>;

let shown: Shown | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Shows a toast on the next screen that hosts one, such as the screen a save goes back to. */
export function showToast(toast: Shown | undefined) {
  shown = toast;
  for (const listener of listeners) listener();
}

/** The toast `showToast` last gave, over the bottom of the screen that mounts this. */
export function ToastHost() {
  const toast = useSyncExternalStore(subscribe, () => shown);
  if (!toast) return null;
  return (
    <Toast
      key={toast.message}
      {...toast}
      onDismiss={() => {
        showToast(undefined);
      }}
    />
  );
}
