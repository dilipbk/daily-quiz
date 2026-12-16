import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { OfflineBanner } from '../../design-system/components';
import { announce } from '../../lib/a11y/announce';
import { useOnline } from '../../lib/api/online';

/**
 * The offline strip, mounted at the top of a screen's content (DS-03 13.5). `detail` is the
 * screen's own sentence about what still works. It announces nothing: the root does, once.
 */
export function OfflineNotice({ detail }: { detail?: string }) {
  const { t } = useTranslation();
  const online = useOnline();
  return <OfflineBanner visible={!online} detail={detail ?? t('offlineBanner.detail')} />;
}

/** For the root layout only: says it once, however many screens show the strip (OFF-06). */
export function useOfflineAnnouncement() {
  const { t } = useTranslation();
  const online = useOnline();
  useEffect(() => {
    if (!online) announce(t('offlineBanner.label', { detail: t('offlineBanner.detail') }));
  }, [online, t]);
}
