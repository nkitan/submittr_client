import type { Assignment, ExecutionResult, Submission, User } from '../types';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function formatDeadlineStatus(deadlineIso: string, nowMs: number = Date.now()): {
  label: string;
  overdue: boolean;
} {
  const ts = Date.parse(deadlineIso);
  if (!Number.isFinite(ts)) return { label: 'Invalid date', overdue: false };
  const diffMs = ts - nowMs;
  if (diffMs <= 0) return { label: 'Closed', overdue: true };
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return { label: '<1m left', overdue: false };
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 1) return { label: `${minutes}m left`, overdue: false };
  if (hours < 24) return { label: `${hours}h left`, overdue: false };
  const days = Math.ceil(diffMs / 86_400_000);
  return { label: `${days}d left`, overdue: false };
}

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function parseClassesInput(raw: string): string[] {
  const seen = new Set<string>();
  const classes: string[] = [];
  for (const part of raw.split(',')) {
    const value = part.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    classes.push(value.slice(0, 64));
    if (classes.length >= 50) break;
  }
  return classes;
}

export function parseMarksInput(raw: string): number | null {
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > 1_000_000) return null;
  return rounded;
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

  const text = await res.text();
  let data: unknown = {};
  if (text.trim()) {
    try {
      data = JSON.parse(text);
    } catch {
      if (!res.ok) {
        throw new ApiError(
          text.trim().slice(0, 200) || `Request failed (${res.status})`,
          res.status,
        );
      }
    }
  }
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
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
