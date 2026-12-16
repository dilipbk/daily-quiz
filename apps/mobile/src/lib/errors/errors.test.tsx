import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorBoundary } from './error-boundary';
import { messageKeyFor } from './message-key';

jest.mock('../reporter', () => ({ reportError: jest.fn() }));

describe('error boundaries (§18.6)', () => {
  it('maps a known error code to its message and anything else to the generic one', () => {
    expect(messageKeyFor({ code: 'rate_limited' })).toBe('errors.rate_limited');
    expect(messageKeyFor({ code: 'retry' })).toBe('errors.retry');
    expect(messageKeyFor({ code: 'no_such_code' })).toBe('errors.generic');
    expect(messageKeyFor(new Error('raw text'))).toBe('errors.generic');
    expect(messageKeyFor(null)).toBe('errors.generic');
  });

  it('shows the localized message, never the raw one, and retries', async () => {
    const retry = jest.fn(() => Promise.resolve());
    await render(<ErrorBoundary error={new Error('ECONNRESET at 0x1')} retry={retry} />);

    expect(screen.getByRole('header')).toHaveTextContent('Something went wrong. Try again.');
    expect(screen.queryByText(/ECONNRESET/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
