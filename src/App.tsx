import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  Play,
  Plus,
  Save,
  Search,
  Send,
  Settings,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import {
  apiRequest,
  DEMO_ASSIGNMENTS,
  DEMO_SUBMISSIONS,
  DEMO_USER,
  formatDeadlineStatus,
  parseClassesInput,
  parseMarksInput,
  runDemoExecution,
} from './lib/api';
import type { Assignment, ExecutionResult, Submission, User } from './types';

type Tab = 'dashboard' | 'assignments' | 'playground' | 'settings';

const THEME_KEY = 'submittr:theme';
const API_URL_KEY = 'submittr:apiUrl';

function readStorage(key: string, fallback: string): string {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private browsing; settings still work in memory.
  }
}

function toLocalDateTimeInput(ms: number): string {
  const date = new Date(ms);
  const local = new Date(ms - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function formatTimestamp(raw: string): string {
  const ts = Date.parse(raw);
  return Number.isFinite(ts) ? new Date(ts).toLocaleString() : raw;
}

function SubmissionCard({
  submission,
  maxMarks,
  canGrade,
  onGrade,
}: {
  readonly submission: Submission;
  readonly maxMarks: number;
  readonly canGrade: boolean;
  readonly onGrade: (submission: Submission, gradeRaw: string, feedback: string) => Promise<void>;
}) {
  const [gradeInput, setGradeInput] = useState(
    submission.grade === null ? '' : String(submission.grade),
  );
  const [feedback, setFeedback] = useState(submission.feedback ?? '');
  const [saving, setSaving] = useState(false);

  async function saveGrade(): Promise<void> {
    setSaving(true);
    try {
      await onGrade(submission, gradeInput, feedback);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium">{submission.studentId}</p>
          <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">
            {formatTimestamp(submission.submittedAt)}
          </p>
        </div>
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={{
            color: submission.grade === null ? 'var(--fg-muted)' : 'var(--ok)',
            background: 'var(--elevated)',
          }}
        >
          {submission.grade === null ? 'Ungraded' : `${submission.grade}/${maxMarks}`}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {submission.files.map((file) => (
          <details key={file.name} className="rounded-md border border-[var(--border)] p-2">
            <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
              <FileText className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
              {file.name}
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-5 text-[var(--fg-muted)]">
              {file.content}
            </pre>
          </details>
        ))}
      </div>

      {submission.feedback && !canGrade && (
        <p className="mt-3 rounded-md bg-[var(--elevated)] px-2.5 py-1.5 text-xs">
          {submission.feedback}
        </p>
      )}

      {canGrade && (
        <div className="mt-3 grid gap-2 sm:grid-cols-[7rem_1fr_auto]">
          <input
            type="number"
            min={0}
            max={maxMarks}
            step={1}
            value={gradeInput}
            onChange={(e) => setGradeInput(e.target.value)}
            placeholder={`0-${maxMarks}`}
            aria-label={`Grade for ${submission.studentId}`}
            className="rounded-lg border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
          />
          <input
            type="text"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Feedback (optional)"
            aria-label={`Feedback for ${submission.studentId}`}
            className="rounded-lg border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="button"
            disabled={saving || gradeInput.trim() === ''}
            onClick={() => void saveGrade()}
            className="ui-tx flex items-center justify-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      )}
    </div>
  );
}

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    readStorage(THEME_KEY, 'dark') === 'light' ? 'light' : 'dark',
  );
  const [apiUrl, setApiUrl] = useState(() => readStorage(API_URL_KEY, 'http://localhost:6969'));
  const [demoMode, setDemoMode] = useState(true);
  const [user, setUser] = useState<User | null>(DEMO_USER);
  const [token, setToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [assignments, setAssignments] = useState<readonly Assignment[]>(DEMO_ASSIGNMENTS);
  const [submissions, setSubmissions] = useState<readonly Submission[]>(DEMO_SUBMISSIONS);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<number | null>(null);

  // Create assignment form
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newMarks, setNewMarks] = useState('100');
  const [newClasses, setNewClasses] = useState('CS101');
  const [newDeadline, setNewDeadline] = useState(() =>
    toLocalDateTimeInput(Date.now() + 7 * 86_400_000),
  );

  // Assignment detail / submissions
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [detailSubmissions, setDetailSubmissions] = useState<readonly Submission[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitFileName, setSubmitFileName] = useState('solution.py');
  const [submitContent, setSubmitContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Playground state
  const [lang, setLang] = useState('javascript');
  const [code, setCode] = useState('console.log("Hello from submittr!");\n');
  const [stdin, setStdin] = useState('');
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    writeStorage(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    writeStorage(API_URL_KEY, apiUrl);
  }, [apiUrl]);

  useEffect(
    () => () => {
      if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!selectedAssignment) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') setSelectedAssignment(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedAssignment]);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimer.current = null;
    }, 2600);
  }, []);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.classes.some((c) => c.toLowerCase().includes(q)),
    );
  }, [assignments, search]);

  const openCount = useMemo(
    () => assignments.filter((a) => !formatDeadlineStatus(a.deadline).overdue).length,
    [assignments],
  );

  const resetSession = useCallback(() => {
    setUser(null);
    setToken(null);
    setDemoMode(false);
    setAssignments([]);
    setSubmissions([]);
    setSelectedAssignment(null);
    setDetailSubmissions([]);
  }, []);

  function enterDemo(): void {
    setUser(DEMO_USER);
    setToken(null);
    setDemoMode(true);
    setAssignments(DEMO_ASSIGNMENTS);
    setSubmissions(DEMO_SUBMISSIONS);
    setSelectedAssignment(null);
    setDetailSubmissions([]);
    setActiveTab('dashboard');
  }

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setAuthError(null);
    try {
      const data = await apiRequest<{ user: User; token: string }>(apiUrl, '/auth/login', {
        method: 'POST',
        body: { username, password },
      });
      const list = await apiRequest<{ assignments: Assignment[] }>(apiUrl, '/dbsr/assignments', {
        token: data.token,
      });
      setUser(data.user);
      setToken(data.token);
      setDemoMode(false);
      setSelectedAssignment(null);
      setDetailSubmissions([]);
      setAssignments(list.assignments);
      setSubmissions([]);
      setPassword('');
      flash(`Signed in as ${data.user.username}`);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Login failed');
    }
  }

  async function handleLogout() {
    if (!demoMode) {
      try {
        await apiRequest(apiUrl, '/auth/logout', { method: 'POST' });
      } catch {
        // Local session is cleared regardless of whether the refresh cookie was still valid.
      }
    }
    resetSession();
  }

  async function handleDemoToggle(next: boolean): Promise<void> {
    if (next) {
      enterDemo();
      flash('Demo workspace loaded');
      return;
    }
    await handleLogout();
  }

  async function handleCreateAssignment(event: FormEvent) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    const maxMarks = parseMarksInput(newMarks);
    if (maxMarks === null) {
      flash('Marks must be a whole number between 1 and 1000000');
      return;
    }
    const classes = parseClassesInput(newClasses);
    if (classes.length === 0) {
      flash('Enter at least one class');
      return;
    }
    const deadlineMs = Date.parse(newDeadline);
    if (!Number.isFinite(deadlineMs)) {
      flash('Choose a valid deadline');
      return;
    }
    if (deadlineMs <= Date.now()) {
      flash('Deadline must be in the future');
      return;
    }
    const payload = {
      title: newTitle.trim(),
      description: newDesc.trim() || 'No description provided.',
      classes,
      maxMarks,
      deadline: new Date(deadlineMs).toISOString(),
    };

    if (demoMode) {
      setAssignments((prev) => [{ id: `asg-${Date.now()}`, ...payload }, ...prev]);
      setNewTitle('');
      setNewDesc('');
      flash('Created assignment (demo mode)');
      return;
    }

    try {
      const res = await apiRequest<{ assignment: Assignment }>(apiUrl, '/dbsr/assignments', {
        method: 'POST',
        token,
        body: payload,
      });
      setAssignments((prev) => [res.assignment, ...prev]);
      setNewTitle('');
      setNewDesc('');
      flash('Assignment created');
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Failed to create assignment');
    }
  }

  async function handleOpenAssignment(assignment: Assignment) {
    setSelectedAssignment(assignment);
    setDetailSubmissions([]);
    setSubmitFileName('solution.py');
    setSubmitContent('');
    if (demoMode) {
      setDetailSubmissions(submissions.filter((s) => s.assignmentId === assignment.id));
      return;
    }
    setDetailLoading(true);
    try {
      const res = await apiRequest<{ submissions: Submission[] }>(
        apiUrl,
        `/dbsr/assignments/${encodeURIComponent(assignment.id)}/submissions`,
        { token },
      );
      setDetailSubmissions(res.submissions);
      setSubmissions((prev) => [
        ...prev.filter((s) => s.assignmentId !== assignment.id),
        ...res.submissions,
      ]);
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Failed to load submissions');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSubmitAssignment(event: FormEvent) {
    event.preventDefault();
    if (!selectedAssignment || !user) return;
    const name = submitFileName.trim();
    if (!/^[A-Za-z0-9._-]+$/.test(name) || name.startsWith('.') || name.includes('..')) {
      flash('Filename must use letters, numbers, dots, dashes, or underscores');
      return;
    }
    if (!submitContent.trim()) {
      flash('Submission contents cannot be empty');
      return;
    }

    setSubmitting(true);
    try {
      if (demoMode) {
        const next: Submission = {
          id: `sub-${Date.now()}`,
          assignmentId: selectedAssignment.id,
          studentId: user.username,
          files: [{ name, content: submitContent }],
          grade: null,
          feedback: null,
          submittedAt: new Date().toISOString(),
        };
        setDetailSubmissions((prev) => [
          next,
          ...prev.filter((s) => s.studentId !== next.studentId),
        ]);
        setSubmissions((prev) => [
          ...prev.filter(
            (s) => !(s.assignmentId === next.assignmentId && s.studentId === next.studentId),
          ),
          next,
        ]);
        setSubmitContent('');
        flash('Submitted (demo mode)');
        return;
      }

      const res = await apiRequest<{ submission: Submission }>(
        apiUrl,
        `/dbsr/assignments/${encodeURIComponent(selectedAssignment.id)}/submit`,
        {
          method: 'POST',
          token,
          body: { files: [{ name, content: submitContent }] },
        },
      );
      setDetailSubmissions((prev) => [
        res.submission,
        ...prev.filter((s) => s.studentId !== res.submission.studentId),
      ]);
      setSubmissions((prev) => [
        ...prev.filter(
          (s) =>
            !(
              s.assignmentId === res.submission.assignmentId &&
              s.studentId === res.submission.studentId
            ),
        ),
        res.submission,
      ]);
      setSubmitContent('');
      flash('Submission saved');
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGrade(
    submission: Submission,
    gradeRaw: string,
    feedback: string,
  ): Promise<void> {
    if (!selectedAssignment) return;
    const parsed = Number(gradeRaw);
    if (
      !Number.isFinite(parsed) ||
      parsed < 0 ||
      parsed > selectedAssignment.maxMarks
    ) {
      flash(`Grade must be between 0 and ${selectedAssignment.maxMarks}`);
      return;
    }
    const grade = Math.round(parsed);
    const trimmedFeedback = feedback.trim() || null;
    const applyUpdate = (item: Submission): Submission =>
      item.id === submission.id
        ? { ...item, grade, feedback: trimmedFeedback }
        : item;

    if (demoMode) {
      setDetailSubmissions((prev) => prev.map(applyUpdate));
      setSubmissions((prev) => prev.map(applyUpdate));
      flash('Grade saved (demo mode)');
      return;
    }

    try {
      await apiRequest(
        apiUrl,
        `/dbsr/assignments/${encodeURIComponent(selectedAssignment.id)}/submissions/${encodeURIComponent(submission.studentId)}/grade`,
        {
          method: 'POST',
          token,
          body: { grade, feedback: trimmedFeedback },
        },
      );
      setDetailSubmissions((prev) => prev.map(applyUpdate));
      setSubmissions((prev) => prev.map(applyUpdate));
      flash('Grade saved');
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Failed to save grade');
    }
  }

  async function handleRunCode() {
    setRunning(true);
    try {
      if (demoMode) {
        setExecResult(runDemoExecution(lang, code));
        return;
      }
      const res = await apiRequest<{ result: ExecutionResult }>(apiUrl, '/exec/execute', {
        method: 'POST',
        token,
        body: { language: lang, code, stdin },
      });
      setExecResult(res.result);
    } catch (error) {
      setExecResult({
        language: lang,
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Execution failed',
        exitCode: 1,
        durationMs: 0,
        timedOut: false,
      });
    } finally {
      setRunning(false);
    }
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-7 shadow-xl">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">submittr</h1>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                Assignment & code execution workspace
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="ui-tx rounded-lg border border-[var(--border)] p-2 text-[var(--fg-muted)] hover:bg-[var(--elevated)] hover:text-[var(--fg)]"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <form onSubmit={(e) => void handleLogin(e)} className="space-y-3">
            <input
              type="text"
              placeholder="Username"
              aria-label="Username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
              required
            />
            <input
              type="password"
              placeholder="Password"
              aria-label="Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
              required
            />
            <input
              type="url"
              placeholder="API Base URL"
              aria-label="API Base URL"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-xs text-[var(--fg-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            {authError && <p className="text-xs text-[var(--danger)]">{authError}</p>}
            <button
              type="submit"
              className="ui-tx w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Sign in
            </button>
          </form>

          <button
            type="button"
            onClick={enterDemo}
            className="ui-tx mt-3 w-full rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-medium text-[var(--fg-muted)] hover:bg-[var(--elevated)] hover:text-[var(--fg)]"
          >
            Explore Demo Workspace
          </button>
        </div>
      </div>
    );
  }

  const navItems: readonly { id: Tab; label: string; icon: typeof BookOpen }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'assignments', label: 'Assignments', icon: BookOpen },
    { id: 'playground', label: 'Playground', icon: Terminal },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];
  const selectedStatus = selectedAssignment
    ? formatDeadlineStatus(selectedAssignment.deadline)
    : null;

  return (
    <div className="flex h-dvh w-screen overflow-hidden">
      <aside className="flex w-56 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--panel)] p-3">
        <div className="mb-5 flex items-center justify-between px-2">
          <span className="text-sm font-semibold tracking-tight">submittr</span>
          {demoMode && (
            <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
              DEMO
            </span>
          )}
        </div>

        <nav className="flex-1 space-y-1" aria-label="Primary">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={activeTab === id ? 'page' : undefined}
              className={`ui-tx flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium ${
                activeTab === id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--fg-muted)] hover:bg-[var(--elevated)] hover:text-[var(--fg)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-[var(--border)] pt-3">
          <div className="mb-2 px-2">
            <p className="truncate text-xs font-medium">{user.username}</p>
            <p className="text-[11px] capitalize text-[var(--fg-muted)]">{user.role}</p>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="ui-tx flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border)] py-1.5 text-xs text-[var(--fg-muted)] hover:bg-[var(--elevated)]"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="ui-tx flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border)] py-1.5 text-xs text-[var(--fg-muted)] hover:bg-[var(--elevated)]"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6">
        {notice && (
          <div
            role="status"
            className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--elevated)] px-3 py-2 text-xs text-[var(--fg)]"
          >
            {notice}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                Overview of assignments and submissions
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                  <span>Active Assignments</span>
                  <Clock className="h-4 w-4 text-[var(--accent)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{openCount}</p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                  <span>Total Assignments</span>
                  <BookOpen className="h-4 w-4 text-[var(--accent)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{assignments.length}</p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                  <span>Tracked Submissions</span>
                  <CheckCircle2 className="h-4 w-4 text-[var(--ok)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{submissions.length}</p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4">
              <h2 className="mb-3 text-sm font-semibold">Recent Assignments</h2>
              {assignments.length === 0 ? (
                <p className="text-xs text-[var(--fg-muted)]">No assignments yet.</p>
              ) : (
                <div className="space-y-2">
                  {assignments.slice(0, 4).map((a) => {
                    const status = formatDeadlineStatus(a.deadline);
                    return (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2.5"
                      >
                        <div>
                          <p className="text-sm font-medium">{a.title}</p>
                          <p className="text-xs text-[var(--fg-muted)]">
                            {a.classes.join(', ')} • {a.maxMarks} pts
                          </p>
                        </div>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                          style={{
                            color: status.overdue ? 'var(--danger)' : 'var(--ok)',
                            background: 'var(--elevated)',
                          }}
                        >
                          {status.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'assignments' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-xl font-semibold tracking-tight">Assignments</h1>
              <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  aria-label="Search assignments"
                  className="bg-transparent text-xs focus:outline-none"
                />
              </div>
            </div>

            {selectedAssignment && (
              <section className="rounded-xl border border-[var(--accent)] bg-[var(--panel)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedAssignment(null)}
                      className="ui-tx mb-2 flex items-center gap-1 text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      All assignments
                    </button>
                    <h2 className="text-base font-semibold">{selectedAssignment.title}</h2>
                    <p className="mt-1 text-xs text-[var(--fg-muted)]">
                      {selectedAssignment.description}
                    </p>
                    <p className="mt-2 text-[11px] text-[var(--fg-muted)]">
                      {selectedAssignment.classes.join(', ')} • {selectedAssignment.maxMarks} marks
                      • Due {formatTimestamp(selectedAssignment.deadline)}
                      {selectedStatus ? ` • ${selectedStatus.label}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedAssignment(null)}
                    aria-label="Close assignment details"
                    className="ui-tx rounded-lg border border-[var(--border)] p-1.5 text-[var(--fg-muted)] hover:bg-[var(--elevated)] hover:text-[var(--fg)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-4 border-t border-[var(--border)] pt-4">
                  {detailLoading ? (
                    <p className="text-xs text-[var(--fg-muted)]">Loading submissions...</p>
                  ) : user.role === 'student' ? (
                    <div className="space-y-4">
                      <div>
                        <h3 className="mb-2 text-xs font-semibold">Your submission</h3>
                        {detailSubmissions.length === 0 ? (
                          <p className="text-xs text-[var(--fg-muted)]">
                            No submission yet. Upload your work below.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {detailSubmissions.map((sub) => (
                              <SubmissionCard
                                key={sub.id}
                                submission={sub}
                                maxMarks={selectedAssignment.maxMarks}
                                canGrade={false}
                                onGrade={handleGrade}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                      <form onSubmit={(e) => void handleSubmitAssignment(e)} className="space-y-2">
                        <h3 className="text-xs font-semibold">
                          {detailSubmissions.length > 0 ? 'Submit a revision' : 'Submit work'}
                        </h3>
                        <input
                          type="text"
                          value={submitFileName}
                          onChange={(e) => setSubmitFileName(e.target.value)}
                          aria-label="Submission filename"
                          placeholder="solution.py"
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 font-mono text-xs focus:border-[var(--accent)] focus:outline-none sm:max-w-xs"
                          required
                        />
                        <textarea
                          value={submitContent}
                          onChange={(e) => setSubmitContent(e.target.value)}
                          aria-label="Submission code"
                          placeholder="Paste your solution..."
                          className="h-40 w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] p-3 font-mono text-xs focus:border-[var(--accent)] focus:outline-none"
                          required
                        />
                        <button
                          type="submit"
                          disabled={submitting || Boolean(selectedStatus?.overdue)}
                          className="ui-tx flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {selectedStatus?.overdue
                            ? 'Deadline passed'
                            : submitting
                              ? 'Submitting...'
                              : 'Submit'}
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold">
                        Submissions ({detailSubmissions.length})
                      </h3>
                      {detailSubmissions.length === 0 ? (
                        <p className="text-xs text-[var(--fg-muted)]">No submissions yet.</p>
                      ) : (
                        detailSubmissions.map((sub) => (
                          <SubmissionCard
                            key={sub.id}
                            submission={sub}
                            maxMarks={selectedAssignment.maxMarks}
                            canGrade
                            onGrade={handleGrade}
                          />
                        ))
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {user.role !== 'student' && (
              <form
                onSubmit={(e) => void handleCreateAssignment(e)}
                className="grid gap-2 rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4 sm:grid-cols-5"
              >
                <input
                  type="text"
                  placeholder="Assignment title"
                  aria-label="Assignment title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  maxLength={200}
                  className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none sm:col-span-2"
                  required
                />
                <input
                  type="number"
                  min={1}
                  max={1_000_000}
                  placeholder="Marks"
                  aria-label="Marks"
                  value={newMarks}
                  onChange={(e) => setNewMarks(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Classes (comma separated)"
                  aria-label="Classes"
                  value={newClasses}
                  onChange={(e) => setNewClasses(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="Short description..."
                  aria-label="Assignment description"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  maxLength={10_000}
                  className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none sm:col-span-2"
                />
                <input
                  type="datetime-local"
                  aria-label="Deadline"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none sm:col-span-2"
                />
                <button
                  type="submit"
                  className="ui-tx flex items-center justify-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create
                </button>
              </form>
            )}

            <div className="space-y-3">
              {filteredAssignments.length === 0 && (
                <p className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4 text-xs text-[var(--fg-muted)]">
                  {assignments.length === 0
                    ? 'No assignments available yet.'
                    : 'No assignments match your search.'}
                </p>
              )}
              {filteredAssignments.map((a) => {
                const status = formatDeadlineStatus(a.deadline);
                return (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold">{a.title}</h3>
                        <p className="mt-1 text-xs text-[var(--fg-muted)]">{a.description}</p>
                        <p className="mt-2 text-[11px] text-[var(--fg-muted)]">
                          {a.classes.join(', ')} • {a.maxMarks} marks • {status.label}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleOpenAssignment(a)}
                        className="ui-tx flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs hover:bg-[var(--elevated)]"
                      >
                        <Send className="h-3 w-3" />
                        Open
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'playground' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-semibold tracking-tight">Code Playground</h1>
              <div className="flex items-center gap-2">
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  aria-label="Language"
                  className="rounded-lg border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1.5 text-xs focus:outline-none"
                >
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                </select>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void handleRunCode()}
                  className="ui-tx flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  {running ? 'Running...' : 'Run'}
                </button>
              </div>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              aria-label="Code"
              className="h-64 w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4 font-mono text-xs leading-6 focus:border-[var(--accent)] focus:outline-none"
            />

            <textarea
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder="Optional stdin..."
              aria-label="Standard input"
              className="h-20 w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] p-3 font-mono text-xs focus:border-[var(--accent)] focus:outline-none"
            />

            {execResult && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4 font-mono text-xs">
                <div className="mb-2 flex items-center justify-between text-[var(--fg-muted)]">
                  <span>
                    exit={execResult.exitCode}
                    {execResult.timedOut ? ' (timed out)' : ''}
                  </span>
                  <span>{execResult.durationMs}ms</span>
                </div>
                {execResult.stdout && (
                  <pre className="whitespace-pre-wrap text-[var(--ok)]">{execResult.stdout}</pre>
                )}
                {execResult.stderr && (
                  <pre className="mt-2 whitespace-pre-wrap text-[var(--danger)]">
                    {execResult.stderr}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-lg space-y-4">
            <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4">
              <label className="block text-xs font-medium text-[var(--fg-muted)]">
                API Base URL
                <input
                  type="url"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="flex items-center justify-between text-xs">
                <span>
                  Demo Mode
                  <span className="block text-[11px] text-[var(--fg-muted)]">
                    Turning demo mode off signs you out and shows the live login.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={demoMode}
                  onChange={(e) => void handleDemoToggle(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
              </label>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
