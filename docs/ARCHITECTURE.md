---
title: submittr_client Architecture
description: Frontend architecture, API integration, and theming for submittr_client.
status: accepted
owner: nkitan
updated: 2026-12-23
tags: [architecture, react, vite, tailwind]
source_of_truth_for: frontend-architecture
---

# Architecture

- `src/lib/api.ts`: Typed HTTP client for `submittr` (`/auth`, `/dbsr`, `/exec`) with `ApiError`, input parsing helpers, deadline formatting, and offline demo fixtures.
- `src/types.ts`: Shared frontend domain types.
- `src/App.tsx`: Sidebar navigation, dashboard, assignments list and detail panel (student file submission, teacher grading), code playground, auth, and settings. Theme and API URL persist in `localStorage`; ephemeral notices are timer-cleaned; logout revokes the server refresh cookie.
- `src/index.css`: Tailwind CSS v4 with OKLCH dark/light tokens, focus-visible outlines, and `prefers-reduced-motion` handling.

## Notes

- Live login uses bearer access tokens in memory only; refresh tokens remain in `HttpOnly` cookies owned by the backend. Reloading a live session requires signing in again unless cookie refresh support is added.
- Demo mode runs entirely offline with fixture assignments/submissions and simulated execution output.
