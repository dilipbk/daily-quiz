// Loaded with `--import` into `main.ts api` by crash.test.ts. On SIGUSR2 the process crashes the
// way CRASH_KIND says, with CRASH_MESSAGE as the error's message. The message comes from the
// environment, so it is in no frame's file name or source line.
process.on('SIGUSR2', () => {
  const message = process.env.CRASH_MESSAGE ?? '';
  if (process.env.CRASH_KIND === 'rejection') {
    void Promise.reject(new RangeError(message));
    return;
  }
  throw new TypeError(message);
});
