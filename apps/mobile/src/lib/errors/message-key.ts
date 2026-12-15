import { i18n } from '../i18n';

/**
 * The i18n key of the message a user sees for an error (§18.6): an error code the app has a
 * message for maps to it; everything else gets the generic one, so no raw text reaches a screen.
 */
export function messageKeyFor(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[a-z_]+$/.test(code) && i18n.exists(`errors.${code}`)
    ? `errors.${code}`
    : 'errors.generic';
}
