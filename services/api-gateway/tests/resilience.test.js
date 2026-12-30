import assert from 'node:assert/strict';
import test from 'node:test';
import { CircuitBreaker } from '../src/resilience.js';

test('CircuitBreaker opens after threshold and recovers on success', () => {
  const cb = new CircuitBreaker('test-svc', { failureThreshold: 2, resetTimeoutMs: 20 });
  assert.equal(cb.canAttempt(), true);
  cb.recordFailure();
  assert.equal(cb.state, 'closed');
  cb.recordFailure();
  assert.equal(cb.state, 'open');
  assert.equal(cb.canAttempt(), false);
  cb.recordSuccess();
  assert.equal(cb.state, 'closed');
  assert.equal(cb.failures, 0);
});
