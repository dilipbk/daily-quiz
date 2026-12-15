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

  it('removes the per-install device id', () => {
    const event = scrubEvent({
      type: undefined,
      contexts: { device: { id: 'install-1', model: 'Pixel 9' } },
    });
    expect(event.contexts).toEqual({ device: { model: 'Pixel 9' } });
  });

  it('drops console breadcrumbs and strips query strings', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'secret' })).toBeNull();
    expect(
      scrubBreadcrumb({ category: 'fetch', data: { url: 'https://api.example.com/config?x=1' } }),
    ).toEqual({ category: 'fetch', data: { url: 'https://api.example.com/config' } });
  });

  it('strips query strings from web navigation breadcrumbs', () => {
    expect(
      scrubBreadcrumb({
        category: 'navigation',
        data: { from: '/share/abc?ref=x', to: '/today#top' },
      }),
    ).toEqual({ category: 'navigation', data: { from: '/share/abc', to: '/today' } });
  });

  it('scrubs the breadcrumbs an event carries, native ones included', () => {
    const event = scrubEvent({
      type: undefined,
      breadcrumbs: [
        { category: 'console', message: 'secret' },
        { category: 'fetch', data: { url: 'https://api.example.com/me?token=abc#frag' } },
        // The shape the native SDKs record for a network request.
        {
          category: 'http',
          type: 'http',
          data: {
            url: 'https://api.example.com/config',
            'http.query': 'token=abc',
            'http.fragment': 'frag',
            status_code: 200,
          },
        },
      ],
    });
    expect(event.breadcrumbs).toEqual([
      { category: 'fetch', data: { url: 'https://api.example.com/me' } },
      {
        category: 'http',
        type: 'http',
        data: { url: 'https://api.example.com/config', status_code: 200 },
      },
    ]);
  });

  it('never starts Sentry without a DSN', () => {
    initReporter(undefined, 'development');
    expect(Sentry.init).not.toHaveBeenCalled();
    initReporter('https://key@o1.ingest.sentry.io/1', 'staging');
    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        beforeSend: scrubEvent,
        beforeBreadcrumb: scrubBreadcrumb,
        enableNetworkBreadcrumbs: false,
      }),
    );
  });
});
