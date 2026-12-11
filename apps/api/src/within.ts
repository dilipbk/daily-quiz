/** What `within` answers when `ms` passed first. */
export const LATE: unique symbol = Symbol('late');

/**
 * `work`'s value, or `LATE` when `ms` passes before it settles; a rejection that comes in time is
 * thrown. The timer is cleared either way, so it never keeps Node up. Work that is late goes on:
 * the caller decides what to do when it settles.
 */
export async function within<T>(work: Promise<T>, ms: number): Promise<T | typeof LATE> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<typeof LATE>((resolve) => {
    timer = setTimeout(() => {
      resolve(LATE);
    }, ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}
