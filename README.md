# submittr_client

Modern web frontend for [submittr](https://github.com/nkitan/submittr), built with **React 19**, **Vite 6**, **Tailwind CSS v4**, **Lucide React**, and **TypeScript**.

## Features

- **Dashboard**: Active assignments, totals, submission counts, and upcoming deadlines
- **Assignments**: Search, filter, create new assignments (teachers/admins), and deadline status badges
- **Code Playground**: JavaScript, TypeScript, and Python runner with stdin, stdout/stderr, exit code, and timing
- **Auth & Settings**: Live API login or offline Demo Mode, configurable API base URL, Dark/Light themes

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
