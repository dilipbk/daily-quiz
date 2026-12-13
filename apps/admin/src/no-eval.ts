import * as z from 'zod';

// The page's policy allows no eval. Imported first, this stops zod from probing for it, which the
// browser would report as a violation.
z.config({ jitless: true });
