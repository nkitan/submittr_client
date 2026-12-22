# AGENTS.md

Operational and engineering standards for submittr_client.

- **Toolchain**: Use `bun` exclusively (`bun install`, `bun run dev`, `bun run build`, `bun run typecheck`, `bun test`, `bun run verify`).
- **UI**: React 19, Tailwind CSS v4 (OKLCH tokens, `100dvh`, `prefers-reduced-motion`), Lucide icons.
- **TypeScript**: Strict mode, zero `any`, `import type` for type-only imports.
- **Docs**: Keep all guides in `docs/` with YAML frontmatter.
- **Git**: Conventional Commits (`<= 50` chars, imperative, no AI `Co-authored-by`).
