import { describe, expect, it, jest } from '@jest/globals';
import * as Sentry from '@sentry/react-native';

import { initReporter, scrubBreadcrumb, scrubEvent } from './reporter';

jest.mock('@sentry/react-native', () => ({ init: jest.fn(), captureException: jest.fn() }));

describe('the reporter (PRIV-08)', () => {
  it('removes the user, the IP, the request and the device name from an event', () => {
    const event = scrubEvent({
      type: undefined,
      message: 'boom',
      user: { id: 'u1', ip_address: '203.0.113.9' },
      request: { url: 'https://api.example.com/me?token=abc' },
      server_name: "Dilip's iPhone",
      contexts: { device: { name: "Dilip's iPhone", model: 'iPhone17,1' } },
    });
    expect(event).toEqual({
      type: undefined,
      message: 'boom',
      contexts: { device: { model: 'iPhone17,1' } },
    });
  });

  it('drops console breadcrumbs and strips query strings', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'secret' })).toBeNull();
    expect(
      scrubBreadcrumb({ category: 'fetch', data: { url: 'https://api.example.com/config?x=1' } }),
    ).toEqual({ category: 'fetch', data: { url: 'https://api.example.com/config' } });
  });

  it('never starts Sentry without a DSN', () => {
    initReporter(undefined, 'development');
    expect(Sentry.init).not.toHaveBeenCalled();
    initReporter('https://key@o1.ingest.sentry.io/1', 'staging');
    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({ beforeSend: scrubEvent, beforeBreadcrumb: scrubBreadcrumb }),
    );
  });
});
