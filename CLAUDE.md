# Bleyd Web — Claude Guidelines

Claude twin of `AGENTS.md`. These instructions apply to work in this repository (the React frontend). Keep this file and `AGENTS.md` in sync — one is for Claude Code, the other for Codex, but they describe the same rules.

Inherit the repository root `CLAUDE.md` first. This file adds frontend-specific guidance for the React app and should stay focused on rules that are only true inside this project.

## Stack Snapshot

- React 19 + TypeScript
- React Router framework mode with route config in `src/routes.ts`
- Tailwind CSS 4 + shadcn/ui with shared styling in `src/styles/global.css`
- Redux Toolkit for cross-app state in `src/store`
- TanStack Query for server data and request lifecycle state
- Playwright E2E coverage in `tests/e2e`

## Skills Activation

This project has domain-specific skills available. You MUST activate the relevant skill whenever you work in that domain—don't wait until you're stuck.

- `react-best-practices` — Apply whenever writing, reviewing, or refactoring frontend code: routes, pages, features, components, hooks, services, Redux slices, and TanStack Query usage. Covers architecture/layering, capability-driven authorization, UI and styling with Tailwind + shadcn/ui, state management boundaries, routing, and file placement.
- `playwright-testing` — Use for Playwright E2E work under `tests/e2e/`. Trigger whenever a spec is written, edited, fixed, or run, and for adding page-object/support helpers, role-based selectors, or narrowing which spec to run.

## Working Directory

- Run frontend commands from this project root.
- Treat `package.json` as the source of truth for routine frontend scripts.
- Do not add dependencies or new top-level `src/` folders without approval.

## Verification

- Default verification after `ts`, `tsx`, or `js` changes: `npm run lint` and `npm run typecheck`.
- Run `npm run build` when route config, build-time behavior, or environment wiring changes.
- For user-facing flow changes, run the narrowest relevant Playwright spec under `tests/e2e/` instead of defaulting to the full `npm run test:e2e` suite.
- If Playwright work needs browser binaries or API prep, use the existing scripts in `package.json` (`test:e2e:install-browser`, `test:e2e:prepare-api`) instead of inventing ad-hoc setup.

## Architecture

- Keep dependency direction `routes -> pages -> features -> components/layouts/ui/lib/utils`.
- `src/routes/*.route.tsx` owns route registration, guards, and route-boundary concerns. Keep route files thin.
- `src/pages/*Page.tsx` owns page composition and high-level orchestration, not bulky API transformation or unrelated modal internals.
- Domain logic belongs in `src/features/<domain>/` with colocated `components/`, `hooks/`, `services/`, `types/`, and `utils/`.
- `src/components/ui/` is for reusable shadcn/ui-style primitives only. Do not place domain logic there.
- `src/components/layouts/` is for shared layout shells and navigation structure.
- `src/services/http/` is for HTTP client plumbing only. Keep feature-specific calls in `src/features/<domain>/services/`.
- Keep Redux for cross-app state like auth, app, and duel state. Prefer local state or feature hooks for page-local UI state.
- Prefer React Query for server data and request lifecycle state instead of duplicating server responses in Redux.

## Routing And Data Flow

- This app uses React Router framework mode. Keep route configuration in `src/routes.ts` and avoid mixing in declarative-only router patterns.
- When behavior depends on URL state, auth boundaries, or navigation lifecycle, keep ownership near the route or page boundary.
- Preserve generated route types and existing route-module structure when changing routing behavior.

## Authorization

- Follow the repository root capability-driven authorization rule.
- For feature access, read capabilities from auth state and centralize checks in helpers under `src/features/auth/policies/` or another clearly owned policy module.
- Do not hardcode role string checks inside pages, routes, or UI components for access control.
- Role-based helpers are acceptable for presentation-only branching when capabilities are not the contract, but access gating must stay capability-driven.

## UI And Styling

- Reuse existing primitives from `src/components/ui/` before adding new UI building blocks.
- Keep `shadcn-ui` in scope for visible UI work unless an exception is explicitly documented in the planner packet.
- Preserve the current Bleyd visual language unless the task explicitly asks for redesign.
- Prefer deliberate edits in `src/styles/global.css` or shared tokens over one-off style drift inside feature components.
- Every visible UI change should cover responsive behavior, loading states, empty states, error states, keyboard access, and contrast.

## File Placement Guardrails

- Do not create vague shared folders like `common`, `misc`, or `helpers` unless the code is truly cross-feature and stable.
- Two real consumers is the default threshold before moving feature code into a shared area.
- If a touched page, hook, or service is already oversized, extract by responsibility instead of adding more unrelated logic.

## Documentation Files

- Only create documentation files if explicitly requested by the user.

## Replies

- Be concise. Focus on what's important rather than explaining obvious details.

## Notes For Agents

- Root governance, planning gates, and learning gates still apply. This file is a local override, not a replacement for the repository root `CLAUDE.md`.
- Keep this file specific to this project. If a deeper subdirectory needs tighter instructions later, add a nested override closer to that work instead of bloating this file.
