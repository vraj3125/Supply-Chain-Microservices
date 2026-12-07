export const retryDelayMs = (attempts) =>
  Math.min(1_000 * (2 ** Math.min(Math.max(1, attempts), 8)), 5 * 60_000);

export const isOutboxClaimable = (event, now = new Date()) => {
  const nextAttemptAt = new Date(event.nextAttemptAt);
  const unlocked = !event.lockedUntil || new Date(event.lockedUntil) <= now;
  return ["pending", "processing"].includes(event.status) &&
    nextAttemptAt <= now && unlocked;
};
