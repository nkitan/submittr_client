---
title: submittr_client Architecture
description: Frontend architecture, API integration, and theming for submittr_client.
status: accepted
owner: nkitan
updated: 2026-12-22
tags: [architecture, react, vite, tailwind]
source_of_truth_for: frontend-architecture
---

# Architecture

- `src/lib/api.ts`: Typed HTTP client for `submittr` (`/auth`, `/dbsr`, `/exec`) plus offline demo fixtures.
- `src/types.ts`: Shared frontend domain types.
- `src/App.tsx`: Sidebar navigation, dashboard, assignments, code playground, auth, and settings views.
- `src/index.css`: Tailwind CSS v4 with OKLCH dark/light tokens and `prefers-reduced-motion`.
