import type { Assignment, ExecutionResult, Submission, User } from '../types';

export function formatDeadlineStatus(deadlineIso: string, nowMs: number = Date.now()): {
  label: string;
  overdue: boolean;
} {
  const ts = Date.parse(deadlineIso);
  if (!Number.isFinite(ts)) return { label: 'Invalid date', overdue: false };
  const diffMs = ts - nowMs;
  if (diffMs <= 0) return { label: 'Closed', overdue: true };
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 24) return { label: `${Math.max(1, hours)}h left`, overdue: false };
  const days = Math.ceil(hours / 24);
  return { label: `${days}d left`, overdue: false };
}

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export async function apiRequest<T>(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string | null; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.token) headers.authorization = `Bearer ${options.token}`;

  const res = await fetch(`${normalizeBaseUrl(baseUrl)}${path}`, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export const DEMO_USER: User = {
  id: 'demo-teacher',
  username: 'demo.instructor',
  role: 'teacher',
  classes: ['CS101', 'CS204'],
};

export const DEMO_ASSIGNMENTS: readonly Assignment[] = [
  {
    id: 'asg-1',
    title: 'Binary Search & Complexity Lab',
    description: 'Implement iterative binary search with edge-case tests for empty and duplicate arrays.',
    classes: ['CS101'],
    maxMarks: 100,
    deadline: new Date(Date.now() + 3 * 86_400_000).toISOString(),
  },
  {
    id: 'asg-2',
    title: 'HTTP Router from Scratch',
    description: 'Build a minimal path-parameter router with JSON validation and error handling.',
    classes: ['CS204'],
    maxMarks: 50,
    deadline: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  },
  {
    id: 'asg-3',
    title: 'SQLite Indexing Benchmark',
    description: 'Compare query plans before and after adding composite indexes on a 100k row dataset.',
    classes: ['CS204'],
    maxMarks: 75,
    deadline: new Date(Date.now() - 86_400_000).toISOString(),
  },
];

export const DEMO_SUBMISSIONS: readonly Submission[] = [
  {
    id: 'sub-1',
    assignmentId: 'asg-1',
    studentId: 'alex.chen',
    files: [{ name: 'search.ts', content: 'export const binarySearch = (arr: number[], target: number) => arr.indexOf(target);' }],
    grade: 92,
    feedback: 'Clean logic and good edge-case coverage.',
    submittedAt: new Date(Date.now() - 4 * 3_600_000).toISOString(),
  },
];

export function runDemoExecution(language: string, code: string): ExecutionResult {
  const lineCount = code.split('\n').length;
  return {
    language,
    stdout: `[demo mode] Parsed ${lineCount} line(s) of ${language}.\nConnect a live submittr server with SUBMITTR_ENABLE_EXEC=true to execute code.`,
    stderr: '',
    exitCode: 0,
    durationMs: 12,
    timedOut: false,
  };
}
