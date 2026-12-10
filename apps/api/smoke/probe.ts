// BE-01's done-when against a running API (D1), from the repository root:
//   pnpm --filter @repo/api probe <base URL> [--max-requests n]
// such as http://127.0.0.1:3000, or staging's URL once FND-07b makes one. It prints one line per
// check and exits 0 when all three pass, 1 when one fails. The last check spends the limit of the
// address it runs from, up to 700 requests by default.
import { parseArgs } from 'node:util';
import { probeConfig, probeLineText } from './api-checks.ts';

const usage = 'usage: pnpm --filter @repo/api probe <base URL> [--max-requests n]';

function argumentsOf(args: string[]): { baseUrl: string; maxRequests?: number } | undefined {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { 'max-requests': { type: 'string' } },
    });
    const [baseUrl, ...rest] = positionals;
    const url = baseUrl === undefined ? null : URL.parse(baseUrl);
    if (baseUrl === undefined || rest.length > 0) return undefined;
    if (url === null || !['http:', 'https:'].includes(url.protocol)) return undefined;
    const max = values['max-requests'];
    if (max === undefined) return { baseUrl };
    return /^[1-9]\d{0,4}$/.test(max) ? { baseUrl, maxRequests: Number(max) } : undefined;
  } catch {
    return undefined;
  }
}

const parsed = argumentsOf(process.argv.slice(2));
if (parsed === undefined) {
  console.error(usage);
  process.exitCode = 64;
} else {
  const lines = await probeConfig(parsed.baseUrl, { maxRequests: parsed.maxRequests });
  for (const probeLine of lines) console.log(probeLineText(probeLine));
  process.exitCode = lines.every((probeLine) => probeLine.ok) ? 0 : 1;
}
