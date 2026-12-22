import { describe, expect, test } from 'bun:test';
import { formatDeadlineStatus, normalizeBaseUrl, runDemoExecution } from '../src/lib/api';

describe('submittr_client helpers', () => {
  test('normalizes trailing slashes on base URL', () => {
    expect(normalizeBaseUrl('http://localhost:6969///')).toBe('http://localhost:6969');
  });

  test('formats open and closed deadlines', () => {
    const now = Date.now();
    expect(formatDeadlineStatus(new Date(now - 1000).toISOString(), now)).toEqual({
      label: 'Closed',
      overdue: true,
    });
    expect(formatDeadlineStatus(new Date(now + 2 * 86_400_000).toISOString(), now).overdue).toBe(false);
  });

  test('returns structured demo execution output', () => {
    const res = runDemoExecution('python', 'print(1)\nprint(2)');
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain('2 line(s)');
  });
});
