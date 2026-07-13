import { describe, expect, it } from 'vitest';

import { assertTransition, canTransition, recoveryStatus } from './stateMachine';

describe('job state machine', () => {
  it('accepts defined transitions', () => {
    expect(canTransition('draft', 'starting')).toBe(true);
    expect(canTransition('running', 'paused')).toBe(true);
    expect(canTransition('paused', 'running')).toBe(true);
  });

  it('rejects transitions from terminal states', () => {
    expect(() => assertTransition('completed', 'running')).toThrow('completed -> running');
  });

  it('recovers active jobs as paused', () => {
    expect(recoveryStatus('running')).toBe('paused');
    expect(recoveryStatus('starting')).toBe('paused');
    expect(recoveryStatus('completed')).toBe('completed');
  });
});
