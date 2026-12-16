import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { ErrorState } from '../../design-system/components';
import { reportError } from '../reporter';
import { messageKeyFor } from './message-key';

/** Every route file exports this (§18.6). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <ErrorState
      title={t(messageKeyFor(error))}
      action={{ label: t('errors.retry'), onPress: () => void retry() }}
    />
  );
}
