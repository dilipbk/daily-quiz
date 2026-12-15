// The progress module's public surface (ADR 0091): the XP and streak-day ledgers, and what a
// player's progress is worked out to be from them (ADR 0121).
export { progressHandlers, type ProgressHandlers } from './handlers.ts';
export { appendCredit, progressOf, type Credit, type PlayerClock } from './service.ts';
