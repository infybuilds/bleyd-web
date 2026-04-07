# Web Agent Rules

These instructions apply to work under `web/`.

Inherit the repository root `AGENTS.md` first. This file adds frontend-specific guidance for the React app and should stay focused on rules that are only true inside `web/`.

## Stack Snapshot

- React 19 + TypeScript
- React Router framework mode with route config in `src/routes.ts`
- Tailwind CSS 4 + shadcn/ui with shared styling in `src/styles/global.css`
- Redux Toolkit for cross-app state in `src/store`
- TanStack Query for server data and request lifecycle state
- Playwright E2E coverage in `tests/e2e`

## Working Directory

- Run frontend commands from `web/`.
- Treat `web/package.json` as the source of truth for routine frontend scripts.
- Do not add dependencies or new top-level `src/` folders without approval.

## Verification

- Default verification after `ts`, `tsx`, or `js` changes: `npm run lint` and `npm run typecheck`.
- Run `npm run build` when route config, build-time behavior, or environment wiring changes.
- For user-facing flow changes, run the narrowest relevant Playwright spec under `tests/e2e/` instead of defaulting to the full `npm run test:e2e` suite.
- If Playwright work needs browser binaries or API prep, use the existing scripts in `package.json` instead of inventing ad-hoc setup.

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

## Notes For Agents

- Root governance, planning gates, and learning gates still apply. This file is a local override, not a replacement for the repository root `AGENTS.md`.
- Keep this file specific to `web/`. If a deeper subdirectory needs tighter instructions later, add a nested override closer to that work instead of bloating this file.
