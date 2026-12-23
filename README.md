# submittr_client

Modern web frontend for [submittr](https://github.com/nkitan/submittr), built with **React 19**, **Vite 6**, **Tailwind CSS v4**, **Lucide React**, and **TypeScript**.

## Features

- **Dashboard**: Active assignments, totals, tracked submission counts, upcoming deadlines, and empty states
- **Assignments**: Search, filter, create new assignments (teachers/admins) with classes, marks, and deadline picker, plus an assignment detail panel for student submissions and teacher grading
- **Code Playground**: JavaScript, TypeScript, and Python runner with stdin, stdout/stderr, exit code, timing, and timeout indicator
- **Auth & Settings**: Live API login or offline Demo Mode, configurable API base URL, persisted dark/light theme, and server-side refresh-cookie logout

## Quick Start

```bash
bun install
bun run dev
```

## Commands

```bash
bun run build      # Production Vite build into dist/
bun run typecheck  # Strict TypeScript check
bun test           # Unit tests
bun run verify     # Validate layout, docs frontmatter, and scripts
```

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)

## License

MIT — see [LICENSE](LICENSE).
