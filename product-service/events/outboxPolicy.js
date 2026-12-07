export const retryDelayMs = (attempts) =>
  Math.min(1_000 * (2 ** Math.min(Math.max(1, attempts), 8)), 5 * 60_000);
