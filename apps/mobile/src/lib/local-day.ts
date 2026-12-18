import { localDateOf } from '@repo/game-rules';

/** The device's time zone, as the player has set it. */
export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const deviceToday = () => localDateOf(Date.now(), deviceZone());
