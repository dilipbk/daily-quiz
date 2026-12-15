import * as Sentry from '@sentry/react-native';

type SentryEvent = Parameters<NonNullable<Sentry.ReactNativeOptions['beforeSend']>>[0];
type Breadcrumb = Parameters<NonNullable<Sentry.ReactNativeOptions['beforeBreadcrumb']>>[0];

const withoutQuery = (url: unknown) => (typeof url === 'string' ? url.split(/[?#]/)[0] : url);

/** Removes what could identify a person or a device before an event leaves (PRIV-08). */
export function scrubEvent<E extends SentryEvent>(event: E): E {
  delete event.user;
  delete event.request;
  delete event.server_name;
  if (event.contexts?.device) {
    delete event.contexts.device.name;
    delete event.contexts.device.id; // per-install id the native SDK adds
  }
  // Breadcrumbs the native SDKs recorded never passed through `beforeBreadcrumb`.
  event.breadcrumbs = event.breadcrumbs?.flatMap((breadcrumb) => scrubBreadcrumb(breadcrumb) ?? []);
  return event;
}

/** Console output can hold anything, and a query string can hold a token. */
export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category === 'console') return null;
  // `url` on network breadcrumbs; `from` and `to` on the browser's navigation ones.
  for (const key of ['url', 'from', 'to']) {
    if (breadcrumb.data?.[key]) breadcrumb.data[key] = withoutQuery(breadcrumb.data[key]);
  }
  delete breadcrumb.data?.['http.query'];
  delete breadcrumb.data?.['http.fragment'];
  return breadcrumb;
}

/**
 * Sentry starts only with a DSN. `sendDefaultPii` is left at its default, false; the scrubbers
 * are the second lock. Tracing stays off: EAS Observe owns timing (ADR 0048). A native crash
 * skips `beforeSend`, so iOS records no network breadcrumbs of its own; Android has none to turn off.
 */
export function initReporter(dsn: string | undefined, environment: string) {
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
    enableNetworkBreadcrumbs: false,
  });
}

/** The app's one way to report an error. Without `init` it sends nothing. */
export function reportError(error: unknown) {
  Sentry.captureException(error);
}
