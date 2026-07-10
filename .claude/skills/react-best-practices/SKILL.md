---
name: react-best-practices
description: "Apply this skill whenever writing, reviewing, or refactoring frontend code in the Bleyd web app (React 19 + TypeScript). This includes creating or modifying routes, pages, features, components, hooks, services, Redux slices, and TanStack Query usage. Triggers for architecture and layering decisions, capability-driven authorization, UI and styling with Tailwind CSS 4 + shadcn/ui, state management boundaries (Redux vs React Query vs local state), React Router framework-mode routing, and file placement. Also use for frontend code reviews and refactoring existing React/TypeScript code to follow project conventions. Do not use for Playwright E2E tests — use the playwright-testing skill for those."
metadata:
  author: bleyd
---

# React Best Practices (Bleyd Web)

Conventions for the Bleyd frontend, prioritized by impact. Each rule teaches what to do and why.

## Consistency First

Before applying any rule, check what this codebase already does. When creating or editing a file, check sibling files for the correct structure, approach, and naming. If an established pattern exists, follow it — don't introduce a second way. These rules are defaults for when no pattern exists yet, not overrides.

## Stack

- React 19 + TypeScript
- React Router **framework mode** — route config in `src/routes.ts`
- Tailwind CSS 4 + shadcn/ui — shared styling in `src/styles/global.css`
- Redux Toolkit for cross-app state — `src/store`
- TanStack Query for server data and request lifecycle state

## Architecture & Layering

Keep the dependency direction one-way:

```
routes -> pages -> features -> components / layouts / ui / lib / utils
```

- `src/routes/*.route.tsx` — route registration, guards, and route-boundary concerns. Keep route files **thin**.
- `src/pages/*Page.tsx` — page composition and high-level orchestration. Not bulky API transformation or unrelated modal internals.
- `src/features/<domain>/` — domain logic, with colocated `components/`, `hooks/`, `services/`, `types/`, and `utils/`.
- `src/components/ui/` — reusable shadcn/ui-style primitives **only**. No domain logic here.
- `src/components/layouts/` — shared layout shells and navigation structure.
- `src/services/http/` — HTTP client plumbing only. Feature-specific calls belong in `src/features/<domain>/services/`.

## State Management

- **Redux** (`src/store`) is for cross-app state only — auth, app, and duel state. Do not push page-local UI state into Redux.
- **React Query** (TanStack Query) is for server data and request lifecycle state. Do not duplicate server responses into Redux.
- Prefer **local component state or feature hooks** for page-local UI state.

Decision order for any new piece of state: local state → feature hook → React Query (if it's server data) → Redux (only if genuinely cross-app).

## Routing & Data Flow

- Keep route configuration in `src/routes.ts`. This app uses React Router framework mode — avoid mixing in declarative-only router patterns.
- When behavior depends on URL state, auth boundaries, or navigation lifecycle, keep ownership near the route or page boundary.
- Preserve generated route types and the existing route-module structure when changing routing behavior. Run `npm run typecheck` (which runs `react-router typegen`) after route changes.

## Authorization (capability-driven)

- Access gating must be **capability-driven**, per the repository root authorization rule.
- Read capabilities from auth state and centralize checks in helpers under `src/features/auth/policies/` (or another clearly owned policy module).
- Do **not** hardcode role string checks (e.g. `role === 'admin'`) inside pages, routes, or UI components for access control.
- Role-based helpers are acceptable for presentation-only branching when capabilities are not the contract — but anything that gates access stays capability-driven.

## UI & Styling

- Reuse existing primitives from `src/components/ui/` before adding new UI building blocks.
- Keep `shadcn-ui` in scope for visible UI work unless an exception is explicitly documented.
- Preserve the current Bleyd visual language unless the task explicitly asks for a redesign.
- Prefer deliberate edits in `src/styles/global.css` or shared tokens over one-off style drift inside feature components.
- Every visible UI change should cover: responsive behavior, loading states, empty states, error states, keyboard access, and contrast.

## File Placement Guardrails

- Do not create vague shared folders like `common`, `misc`, or `helpers` unless the code is truly cross-feature and stable.
- **Two real consumers** is the default threshold before moving feature code into a shared area.
- If a touched page, hook, or service is already oversized, extract by responsibility instead of piling on more unrelated logic.
- Do not add new top-level `src/` folders or new dependencies without approval.

## Verification

- After `ts`/`tsx`/`js` changes: run `npm run lint` and `npm run typecheck`.
- Run `npm run build` when route config, build-time behavior, or environment wiring changes.
- For user-facing flow changes, exercise the narrowest relevant Playwright spec (see the `playwright-testing` skill).
