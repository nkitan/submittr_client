import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  LogOut,
  Moon,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  Sun,
  Terminal,
  LayoutDashboard,
} from 'lucide-react';
import {
  apiRequest,
  DEMO_ASSIGNMENTS,
  DEMO_SUBMISSIONS,
  DEMO_USER,
  formatDeadlineStatus,
  runDemoExecution,
} from './lib/api';
import type { Assignment, ExecutionResult, Submission, User } from './types';

type Tab = 'dashboard' | 'assignments' | 'playground' | 'settings';

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [apiUrl, setApiUrl] = useState('http://localhost:6969');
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

  // Create assignment form
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newMarks, setNewMarks] = useState('100');

  // Playground state
  const [lang, setLang] = useState('javascript');
  const [code, setCode] = useState('console.log("Hello from submittr!");\n');
  const [stdin, setStdin] = useState('');
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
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

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setAuthError(null);
    try {
      const data = await apiRequest<{ user: User; token: string }>(apiUrl, '/auth/login', {
        method: 'POST',
        body: { username, password },
      });
      setUser(data.user);
      setToken(data.token);
      setDemoMode(false);
      const list = await apiRequest<{ assignments: Assignment[] }>(apiUrl, '/dbsr/assignments', {
        token: data.token,
      });
      setAssignments(list.assignments);
      flash(`Signed in as ${data.user.username}`);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Login failed');
    }
  }

  async function handleCreateAssignment(event: FormEvent) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    const payload = {
      title: newTitle.trim(),
      description: newDesc.trim() || 'No description provided.',
      classes: ['CS101'],
      maxMarks: Math.max(1, Number(newMarks) || 100),
      deadline: new Date(Date.now() + 7 * 86_400_000).toISOString(),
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

  function handleLogout() {
    setUser(null);
    setToken(null);
    setDemoMode(false);
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-7 shadow-xl">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">submittr</h1>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">Assignment & code execution workspace</p>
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
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
              required
            />
            <input
              type="url"
              placeholder="API Base URL"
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
            onClick={() => {
              setDemoMode(true);
              setUser(DEMO_USER);
              setAssignments(DEMO_ASSIGNMENTS);
              setSubmissions(DEMO_SUBMISSIONS);
            }}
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

        <nav className="flex-1 space-y-1">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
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
            <p className="text-[11px] text-[var(--fg-muted)] capitalize">{user.role}</p>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="ui-tx flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border)] py-1.5 text-xs text-[var(--fg-muted)] hover:bg-[var(--elevated)]"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="ui-tx flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border)] py-1.5 text-xs text-[var(--fg-muted)] hover:bg-[var(--elevated)]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6">
        {notice && (
          <div className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--elevated)] px-3 py-2 text-xs text-[var(--fg)]">
            {notice}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">Overview of assignments and submissions</p>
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
                  <span>Submissions</span>
                  <CheckCircle2 className="h-4 w-4 text-[var(--ok)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{submissions.length}</p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4">
              <h2 className="mb-3 text-sm font-semibold">Recent Assignments</h2>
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
                        <p className="text-xs text-[var(--fg-muted)]">{a.classes.join(', ')} • {a.maxMarks} pts</p>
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
            </div>
          </div>
        )}

        {activeTab === 'assignments' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h1 className="text-xl font-semibold tracking-tight">Assignments</h1>
              <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="bg-transparent text-xs focus:outline-none"
                />
              </div>
            </div>

            {user.role !== 'student' && (
              <form
                onSubmit={(e) => void handleCreateAssignment(e)}
                className="grid gap-2 rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4 sm:grid-cols-4"
              >
                <input
                  type="text"
                  placeholder="Assignment title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none sm:col-span-2"
                  required
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Marks"
                  value={newMarks}
                  onChange={(e) => setNewMarks(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="ui-tx flex items-center justify-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create
                </button>
                <input
                  type="text"
                  placeholder="Short description..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none sm:col-span-4"
                />
              </form>
            )}

            <div className="space-y-3">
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
                        onClick={() => flash(`Selected "${a.title}"`)}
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
              className="h-64 w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4 font-mono text-xs leading-6 focus:border-[var(--accent)] focus:outline-none"
            />

            <textarea
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder="Optional stdin..."
              className="h-20 w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] p-3 font-mono text-xs focus:border-[var(--accent)] focus:outline-none"
            />

            {execResult && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4 font-mono text-xs">
                <div className="mb-2 flex items-center justify-between text-[var(--fg-muted)]">
                  <span>exit={execResult.exitCode}</span>
                  <span>{execResult.durationMs}ms</span>
                </div>
                {execResult.stdout && <pre className="whitespace-pre-wrap text-[var(--ok)]">{execResult.stdout}</pre>}
                {execResult.stderr && <pre className="mt-2 whitespace-pre-wrap text-[var(--danger)]">{execResult.stderr}</pre>}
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
                <span>Demo Mode</span>
                <input
                  type="checkbox"
                  checked={demoMode}
                  onChange={(e) => setDemoMode(e.target.checked)}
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
