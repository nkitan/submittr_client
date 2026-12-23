import { describe, expect, test } from 'bun:test';
import {
  apiRequest,
  ApiError,
  formatDeadlineStatus,
  normalizeBaseUrl,
  parseClassesInput,
  parseMarksInput,
  runDemoExecution,
} from '../src/lib/api';

describe('submittr_client helpers', () => {
  test('normalizes trailing slashes on base URL', () => {
    expect(normalizeBaseUrl('http://localhost:6969///')).toBe('http://localhost:6969');
    expect(normalizeBaseUrl('  http://localhost:6969/  ')).toBe('http://localhost:6969');
    expect(normalizeBaseUrl('')).toBe('');
  });

  test('formats open and closed deadlines', () => {
    const now = 1_800_000_000_000;
    expect(formatDeadlineStatus(new Date(now - 1000).toISOString(), now)).toEqual({
      label: 'Closed',
      overdue: true,
    });
    expect(formatDeadlineStatus('not-a-date', now)).toEqual({
      label: 'Invalid date',
      overdue: false,
    });
    expect(formatDeadlineStatus(new Date(now + 30_000).toISOString(), now).label).toBe('<1m left');
    expect(formatDeadlineStatus(new Date(now + 10 * 60_000).toISOString(), now).label).toBe(
      '10m left',
    );
    expect(formatDeadlineStatus(new Date(now + 5 * 3_600_000).toISOString(), now).label).toBe(
      '5h left',
    );
    const days = formatDeadlineStatus(new Date(now + 2 * 86_400_000).toISOString(), now);
    expect(days.overdue).toBe(false);
    expect(days.label).toBe('2d left');
  });

  test('parses classes and marks inputs safely', () => {
    expect(parseClassesInput(' CS101, CS204, CS101 ,,  ')).toEqual(['CS101', 'CS204']);
    expect(parseClassesInput('   ')).toEqual([]);
    expect(parseClassesInput('a'.repeat(100))).toEqual(['a'.repeat(64)]);
    expect(parseMarksInput('100')).toBe(100);
    expect(parseMarksInput('99.6')).toBe(100);
    expect(parseMarksInput('0')).toBeNull();
    expect(parseMarksInput('-5')).toBeNull();
    expect(parseMarksInput('Infinity')).toBeNull();
    expect(parseMarksInput('2000000')).toBeNull();
    expect(parseMarksInput('abc')).toBeNull();
  });

  test('returns structured demo execution output', () => {
    const res = runDemoExecution('python', 'print(1)\nprint(2)');
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain('2 line(s)');
  });

  test('apiRequest handles JSON, empty 204, and error payloads', async () => {
    const originalFetch = globalThis.fetch;
    const calls: { url: string; init?: RequestInit }[] = [];
    try {
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        const parsed = new URL(String(input));
        if (parsed.pathname === '/empty') return new Response(null, { status: 204 });
        if (parsed.pathname === '/error-json') {
          return new Response(JSON.stringify({ error: 'bad token' }), { status: 401 });
        }
        if (parsed.pathname === '/error-text') {
          return new Response('upstream exploded', { status: 502 });
        }
        return new Response(JSON.stringify({ ok: true, path: parsed.pathname }), { status: 200 });
      }) as typeof fetch;

      const ok = await apiRequest<{ ok: boolean; path: string }>('http://api.test/', '/health');
      expect(ok).toEqual({ ok: true, path: '/health' });
      expect(calls[0]?.init?.credentials).toBe('include');

      const empty = await apiRequest<Record<string, unknown>>('http://api.test', '/empty');
      expect(empty).toEqual({});

      await expect(apiRequest('http://api.test', '/error-json')).rejects.toMatchObject({
        message: 'bad token',
        status: 401,
      });
      try {
        await apiRequest('http://api.test', '/error-text');
        throw new Error('expected rejection');
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).status).toBe(502);
        expect((error as ApiError).message).toContain('upstream exploded');
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
