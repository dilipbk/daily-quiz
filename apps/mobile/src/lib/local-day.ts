import { localDateOf } from '@repo/game-rules';

/** The device's time zone, as the player has set it. */
export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The date on the device's calendar now. */
export const deviceToday = () => localDateOf(Date.now(), deviceZone());
