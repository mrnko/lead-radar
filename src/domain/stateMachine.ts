import type { JobStatus } from './schemas';

const transitions: Record<JobStatus, readonly JobStatus[]> = {
  draft: ['starting', 'stopped'],
  starting: ['running', 'paused', 'stopped', 'failed'],
  running: ['paused', 'completed', 'stopped', 'failed'],
  paused: ['running', 'stopped', 'failed'],
  completed: [],
  stopped: [],
  failed: [],
};

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return transitions[from].includes(to);
}

export function assertTransition(from: JobStatus, to: JobStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Неприпустимий перехід завдання: ${from} -> ${to}`);
  }
}

export function recoveryStatus(status: JobStatus): JobStatus {
  return status === 'starting' || status === 'running' ? 'paused' : status;
}

export function isTerminalStatus(status: JobStatus): boolean {
  return transitions[status].length === 0;
}
