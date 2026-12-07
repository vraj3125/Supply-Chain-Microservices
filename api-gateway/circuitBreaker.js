export class CircuitBreaker {
  constructor({ failureThreshold = 3, resetTimeoutMs = 15_000, now = () => Date.now() } = {}) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.now = now;
    this.failures = 0;
    this.openUntil = 0;
  }

  recordFailure() {
    this.failures += 1;
    if (this.failures >= this.failureThreshold) {
      this.openUntil = this.now() + this.resetTimeoutMs;
    }
    return this.getState();
  }

  recordSuccess() {
    this.failures = 0;
    this.openUntil = 0;
    return this.getState();
  }

  canRoute() {
    return this.openUntil === 0 || this.now() >= this.openUntil;
  }

  isOpen() {
    return this.openUntil > this.now();
  }

  getState() {
    return {
      state: this.isOpen() ? "open" : this.failures >= this.failureThreshold ? "half-open" : "closed",
      failures: this.failures,
      openUntil: this.openUntil
    };
  }
}
