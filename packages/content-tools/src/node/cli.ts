// `pnpm content:validate [root=content] [--ready] [--today YYYY-MM-DD]`, run by Node directly.
import { runValidate } from './index.ts';

process.exitCode = await runValidate(process.argv.slice(2), {
  out: (line) => {
    console.log(line);
  },
  err: (line) => {
    console.error(line);
  },
  now: () => Date.now(),
});
