# Toonverse task allocation

**The single source of truth for planned task owners.** Approved by the team on 2026-10-26. Task files, the task-runner skill and the generator all read owners from here.

- Every task has **exactly one primary owner**. The totals count each task once, including the three shared tasks.
- A planned owner is **not** permission to push. The GitHub account is still confirmed at the start of every task and again right before every push.
- An owner changes only with the team's agreement. A task in progress is never reassigned without checking its status and discussing it.
- **State** moves through: planned → in progress → review → completed. The live state is also kept in the tracker (`status/tNNN`). Two more states come from team decisions (Issue #19 D1, Issue #21): `deferred (FYP 2)` means postponed to FYP 2; `deferred (later in FYP 1)` means skipped in normal task selection and done only when a task that depends on it is next (Task 030, immediately before Task 076).
- **Contributors** records who actually did what. For shared or paired work, each person's part is listed.

## Primary areas

| Member | GitHub | Primary area |
|---|---|---|
| Khadija Gulzar | `khadijagulzar877-hub` | Database, data models, persistence and related backend work |
| Nabila Azam | `nabilaazam-cmd` | Server, authentication, security, payments and deployment (repository owner) |
| Shumail Mirzaa | `shumailmizaa-ops` | Frontend, canvas, UI components, and integration/testing |

Members may contribute outside their area. These areas guide the allocation; they don't restrict collaboration.

## Totals (284 unique tasks, each counted once)

| Member | Total | Planning 001–011 | MVP build 012–186 | After MVP 187–284 |
|---|---|---|---|---|
| Nabila Azam | 101 | 2 | 63 | 36 |
| Khadija Gulzar | 105 | 6 | 71 | 28 |
| Shumail Mirzaa | 78 | 3 | 41 | 34 |
| **All** | **284** | 11 | 175 | 98 |

## Shared tasks (one primary owner; every contribution recorded)

| Task | Primary owner (counted) | Actual contributions |
|---|---|---|
| 001 (0.1) Create the develop branch and the planning branch | Khadija Gulzar | **Khadija:** `.gitignore` fix, branch rename, all pushes. **Nabila:** created `develop` and set it as the default branch. |
| 256 (14.12) Run user acceptance testing | Shumail Mirzaa | Each member runs and records their own sessions (recorded when done) |
| 257 (14.13) Fix all P0 and P1 bugs | Nabila Azam | Each member fixes bugs in their own area, credited per commit (recorded when done) |

## Changes approved on 2026-10-26 (13 moves, Khadija ↔ Nabila)
- **Khadija → Nabila:**
  - 3.17–3.18 (065–066) profile API
  - 4.1 (078) ownership and ID-validation middleware
  - 5.6–5.9 (187–190) OpenAI configuration and service
- **Nabila → Khadija:**
  - 13.1–13.3 (234–236) validation, ownership and injection audits
  - 14.11 (255) performance checks
  - 15.4 (261) per-environment storage and keys
  - 16.1 (272) API docs

## GitHub Issues (created by Nabila Azam on 2026-10-05)
| Issue | Assigned to | Plan tasks | Owner here |
|---|---|---|---|
| #3 setup data base | Khadija Gulzar | 006, 019–020, 037–048 | Khadija Gulzar |
| #1 create login page UI | Nabila Azam | 071–072 | Nabila Azam |
| #2 create home page UI | Shumail Mirzaa | 180 | Shumail Mirzaa |

## All tasks

| # | Task | Title | Primary owner | Reason | State | Contributors |
|---|---|---|---|---|---|---|
| 001 | 0.1 | Create the develop branch and the planning branch | Khadija Gulzar | Shared: Khadija primary (gitignore fix, rename, pushes); Nabila did the owner step | completed | Khadija Gulzar; Nabila Azam (owner step) |
| 002 | 0.2 | Review and commit the decision log | Khadija Gulzar | Decision log (in progress, Khadija) and the data model | completed | Khadija Gulzar (work, commit, merge); Nabila Azam (PR review); Shumail Mirzaa (log review) |
| 003 | 0.3 | Confirm decisions D1–D5 in the log | Khadija Gulzar | Decision log (in progress, Khadija) and the data model | completed | Khadija Gulzar (review, D2 clarification, commit, merge); Shumail Mirzaa (PR review) |
| 004 | 0.4 | Confirm decisions D6–D11 in the log | Khadija Gulzar | Decision log (in progress, Khadija) and the data model | completed | Khadija Gulzar (verification only; no file change needed) |
| 005 | 0.5 | Confirm D12–D15 and the supporting libraries | Khadija Gulzar | Decision log (in progress, Khadija) and the data model | completed | Khadija Gulzar (library review, decision log, commit, merge); Nabila Azam (PR review); all three agreed to the library decisions |
| 006 | 0.6 | Write the data model document | Khadija Gulzar | Decision log (in progress, Khadija) and the data model | completed | Khadija Gulzar (data model, D7 update, commit, merge); Shumail Mirzaa (PR review) |
| 007 | 0.7 | Write the API contract: auth, users, series, episodes, notes | Nabila Azam | API contract for auth, users and series: her server and auth area | completed | Nabila Azam (decisions; commit, push and merge done from her account); Khadija Gulzar (PR review); Claude assisted with drafting |
| 008 | 0.8 | Write the API contract: panels, uploads, save, preview, publish, reader, favorites | Shumail Mirzaa | API contract for creator and reader routes she will consume | completed | Shumail Mirzaa (decisions on Issue #10; commit, push and merge done from his account); Nabila Azam (agreement to G1, R1, S9, points 2, 3 and 7; PR review); Claude assisted with drafting |
| 009 | 0.9 | Write the API contract: AI, premium, payments, admin | Nabila Azam | API contract for AI, premium, payments and admin: server and payments | completed | Nabila Azam (decisions on Issue #12; commits, push and merge done from her account); Shumail Mirzaa (approval of Q1–Q10 and open items 1–3, 6–10; PR review); Khadija Gulzar (approval of Q1–Q10 and open items 1–3, 6–10); Claude assisted with drafting |
| 010 | 0.10 | Write the AI assistant policy | Shumail Mirzaa | AI policy and wireframes for the screens she builds | completed | Shumail Mirzaa (decisions on Issue #15; commit, push and merge done from his account; PR #16, merge commit b1553d7); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted with drafting |
| 011 | 0.11 | Draw wireframes for the 11 frontend modules | Shumail Mirzaa | AI policy and wireframes for the screens she builds | completed | Shumail Mirzaa (decisions on Issue #17; commit, push and merge done from his account; PR #18, merge commit cc84f91); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted with drafting |
| 012 | 1.1 | Create the monorepo layout | Nabila Azam | Server scaffold, config, errors, health route | completed | Nabila Azam (commit, push and merge done from her account; PR #23, merge commit c5d68f3); Khadija Gulzar (PR review); Claude assisted |
| 013 | 1.2 | Create the server package | Nabila Azam | Server scaffold, config, errors, health route | deferred (FYP 2) |  |
| 014 | 1.3 | Create the server folder structure | Nabila Azam | Server scaffold, config, errors, health route | deferred (FYP 2) |  |
| 015 | 1.4 | Create the environment config module | Nabila Azam | Server scaffold, config, errors, health route | deferred (FYP 2) |  |
| 016 | 1.5 | Create the error utilities | Nabila Azam | Server scaffold, config, errors, health route | deferred (FYP 2) |  |
| 017 | 1.6 | Create the Express app and server entry | Nabila Azam | Server scaffold, config, errors, health route | deferred (FYP 2) |  |
| 018 | 1.7 | Add the health endpoint | Nabila Azam | Server scaffold, config, errors, health route | deferred (FYP 2) |  |
| 019 | 1.8 | Set up MongoDB databases for development and testing | Khadija Gulzar | MongoDB setup and connection (Issue #3) | deferred (FYP 2) |  |
| 020 | 1.9 | Create the database connection module | Khadija Gulzar | MongoDB setup and connection (Issue #3) | deferred (FYP 2) |  |
| 021 | 1.10 | Verify and debug the server foundation | Nabila Azam | Server foundation check | deferred (FYP 2) |  |
| 022 | 1.11 | Scaffold the React app | Shumail Mirzaa | React app, Tailwind, fonts, router, home placeholder | completed | Shumail Mirzaa (commit, push and merge done from the `shumailmizaa-ops` account; PR #25, merge commit caa5c78); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted |
| 023 | 1.12 | Configure Tailwind CSS | Shumail Mirzaa | React app, Tailwind, fonts, router, home placeholder | completed | Shumail Mirzaa (commit, push and merge done from the `shumailmizaa-ops` account; PR #25, merge commit caa5c78); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted |
| 024 | 1.13 | Add Google Fonts | Shumail Mirzaa | React app, Tailwind, fonts, router, home placeholder | completed | Shumail Mirzaa (commit, push and merge done from the `shumailmizaa-ops` account; PR #25, merge commit caa5c78); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted |
| 025 | 1.14 | Configure the development proxy | Shumail Mirzaa | React app, Tailwind, fonts, router, home placeholder | completed | Shumail Mirzaa (commit, push and merge done from the `shumailmizaa-ops` account; PR #25, merge commit caa5c78); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted |
| 026 | 1.15 | Create the API client | Shumail Mirzaa | React app, Tailwind, fonts, router, home placeholder | completed | Shumail Mirzaa (commit, push and merge done from the `shumailmizaa-ops` account; PR #25, merge commit caa5c78); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted |
| 027 | 1.16 | Add routing and a health check page | Shumail Mirzaa | React app, Tailwind, fonts, router, home placeholder | completed | Shumail Mirzaa (commit, push and merge done from the `shumailmizaa-ops` account; PR #25, merge commit caa5c78); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted; live API health check deferred to FYP 2 (Issue #21) |
| 028 | 1.17 | Add CORS and cookie parsing to the server | Nabila Azam | CORS and cookies: server security | deferred (FYP 2) |  |
| 029 | 1.18 | Configure ESLint and Prettier | Shumail Mirzaa | Linting setup | completed | Shumail Mirzaa (commit, push and merge done from the `shumailmizaa-ops` account; PR #26, merge commit 316f80d); Khadija Gulzar (PR review); Nabila Azam (PR review); Claude assisted |
| 030 | 1.19 | Set up the test runners | Khadija Gulzar | Test runners and test database | completed | Khadija Gulzar (owner; client half per Issue #21 D5: Vitest, React Testing Library, `@testing-library/dom` and jsdom as client dev dependencies (Task 005 approvals; required transitive `@types/aria-query`, `@types/chai` and `@types/deep-eql` accepted), `client/vitest.config.js` merging `vite.config.js` with jsdom, the `src/test/setup.js` cleanup, the `npm test -w client` script and a FormError smoke test, checks including a deliberate-failure run, commit, push, PR #61 and squash merge from `khadijagulzar877-hub`; implementation commit `fb8eb66`, squash commit `fe37098`); Shumail Mirzaa (PR #61 review and approval); Claude assisted; server half (Supertest, test database) deferred to FYP 2 |
| 031 | 1.20 | Create the third-party accounts | Nabila Azam | Third-party accounts and GitHub settings (repository owner) | deferred (FYP 2) |  |
| 032 | 1.21 | Configure GitHub | Nabila Azam | Third-party accounts and GitHub settings (repository owner) | completed | Nabila Azam (repository settings, ruleset, labels and milestones; PR #31 and merge); Shumail Mirzaa (PR #31 review); Claude assisted; direct push rejection established from ruleset configuration (no test push performed) |
| 033 | 1.22 | Write the README setup guide | Khadija Gulzar | README setup guide | completed | Khadija Gulzar (commit, push and merge done from the `khadijagulzar877-hub` account; PR #29, merge commit 43f0d62; supporting guided fresh-clone test on 2026-11-22); Shumail Mirzaa (PR #29 review; line-ending fix in PR #28, merge commit 3e8ec80); Nabila Azam (PR #28 review; fresh-clone acceptance test on 2026-11-23: passed in 5 minutes with Node.js v24.22.3); Claude assisted; done before Task 032 by team agreement |
| 034 | 6.1 | Build the React-Konva spike | Shumail Mirzaa | Canvas spike | completed | Khadija Gulzar (implementation and commit 2c3b17a); Shumail Mirzaa (owner; push and PR #34 from the `shumailmizaa-ops` account under the one-time Task 034 exception in Issue #33; merge commit bef6c6c); Nabila Azam (PR #34 independent review and approval); Claude assisted |
| 035 | 6.2 | Run the stroke stress test | Shumail Mirzaa | Canvas spike | completed | Shumail Mirzaa (owner; implementation, official manual measurements, commit, push and PR #37 from the `shumailmizaa-ops` account; squash commit 4898214); Khadija Gulzar (PR #37 review and approval; approved the measurement details refined during the task); Nabila Azam (Issue #36 decision confirmation); Claude assisted; scope approved by all three members in Issue #36; measurement evidence in `docs/testing/task-035-stroke-stress-test/` |
| 036 | 6.3 | Define the scene JSON format | Shumail Mirzaa | Canvas spike | completed | Shumail Mirzaa (owner; scene format in `docs/data-model.md`, 2,000-stroke JSON size measurement, commit, push and PR #40 from the `shumailmizaa-ops` account; squash commit 23c6a2c); Khadija Gulzar (PR #40 review and approval); Nabila Azam (PR #40 review and approval as final approver); Claude assisted; decisions D-1 to D-10 approved by all three members in Issue #39; measurement evidence in `docs/testing/task-036-scene-size/` |
| 037 | 2.1 | Create the model JSON plugin | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 038 | 2.2 | Create the User model | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 039 | 2.3 | Create the Series model | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 040 | 2.4 | Create the Episode model | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 041 | 2.5 | Create the Note model | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 042 | 2.6 | Create the Panel model | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 043 | 2.7 | Create the Favorite model | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 044 | 2.8 | Create the Payment model | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 045 | 2.9 | Create the index sync script | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 046 | 2.10 | Write model tests | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 047 | 2.11 | Fix model test failures | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 048 | 2.12 | Create the seed and reset scripts | Khadija Gulzar | Data models, indexes, seed (Issue #3; database owner) | deferred (FYP 2) |  |
| 049 | 3.1 | Create the password utility | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 050 | 3.2 | Create the token utility | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 051 | 3.3 | Create the auth cookie helper | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 052 | 3.4 | Create the registration service | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 053 | 3.5 | Create the registration controller | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 054 | 3.6 | Create the validation middleware and register rules | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 055 | 3.7 | Create the registration route | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 056 | 3.8 | Test the registration API | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 057 | 3.9 | Fix registration issues | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 058 | 3.10 | Create the login service | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 059 | 3.11 | Create the login controller, rules and route | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 060 | 3.12 | Test the login API | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 061 | 3.13 | Create the requireAuth middleware | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 062 | 3.14 | Create the me and logout endpoints | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 063 | 3.15 | Create the role and premium middleware | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 064 | 3.16 | Test sessions and middleware | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 065 | 3.17 | Create the profile service, controller and routes | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 066 | 3.18 | Test the profile API | Nabila Azam | Authentication API, sessions, roles, profile API | deferred (FYP 2) |  |
| 067 | 3.19 | Create the auth and user API modules | Shumail Mirzaa | Frontend auth modules, AuthContext, UI components, layout | completed | Shumail Mirzaa (owner; auth and user API modules with FYP 1 mock mode, manual API checks, commit, push and PR #42 from the `shumailmizaa-ops` account; squash commit 5ef131c); Khadija Gulzar (PR #42 review and approval); Claude assisted; mock data in `client/src/mocks/` per Issue #21 D8 |
| 068 | 3.20 | Create the AuthContext | Shumail Mirzaa | Frontend auth modules, AuthContext, UI components, layout | completed | Shumail Mirzaa (owner; AuthContext and `useAuth()` hook, manual checks, commit, push and PR #44 from the `shumailmizaa-ops` account; squash commit 64911b3); Khadija Gulzar (PR #44 review and approval); Claude assisted |
| 069 | 3.21 | Create the shared form components | Shumail Mirzaa | Frontend auth modules, AuthContext, UI components, layout | completed | Shumail Mirzaa (owner; four shared form components, verification, commit and PR #46 from `shumailmizaa-ops`; squash commit `79f291c`); Khadija Gulzar (PR #46 review and approval); Claude assisted |
| 070 | 3.22 | Create the app layout | Shumail Mirzaa | Frontend auth modules, AuthContext, UI components, layout | completed | Shumail Mirzaa (owner; app layout with auth-aware header and routes inside the layout, manual checks, commit, push and PR #49 from `shumailmizaa-ops`; squash commit `d363fda`); Khadija Gulzar (PR #49 review and approval); Claude assisted |
| 071 | 3.23 | Build the Register page | Nabila Azam | Register and Login pages, route guards (Issue #1) | completed | Nabila Azam (owner; Register page with client validation mirroring 3.6, 409 message and the `/register` route, manual checks, commit, push and PR #51 from `nabilaazam-cmd`; implementation commit `26dba51`, squash commit `4759feb`); Shumail Mirzaa (PR #51 review, approval and merge); Khadija Gulzar (PR #51 approval); Claude assisted |
| 072 | 3.24 | Build the Login page | Nabila Azam | Register and Login pages, route guards (Issue #1) | completed | Nabila Azam (owner; Login page with required-field checks, 401/403/429 messages, safe `?next=` redirect and the `/login` route, manual checks, commit, push, PR #53 and squash merge from `nabilaazam-cmd`; implementation commits `9d74088` and `93f0fca`, squash commit `f5aa152`); Shumail Mirzaa (PR #53 review and approval); Claude assisted |
| 073 | 3.25 | Create the route guards | Nabila Azam | Register and Login pages, route guards (Issue #1) | completed | Nabila Azam (owner; ProtectedRoute and AdminRoute guards with the `?next=` login redirect, the non-admin 403 page, `/dashboard`, `/profile` and `/admin` placeholder routes and the logout redirect fix, manual checks, commit, push and PR #55 from `nabilaazam-cmd`; implementation commit `5e4f3c4`, squash commit `3876b05`); Shumail Mirzaa (PR #55 review, approval and merge); Claude assisted |
| 074 | 3.26 | Build the Profile page | Khadija Gulzar | Profile page | completed | Khadija Gulzar (owner; Profile page with separate profile (name, bio) and password forms, wireframe validation and error messages, mock name and bio persistence in `localStorage` with passwords never stored, the `/profile` route, manual checks, commit, push and PR #57 from `khadijagulzar877-hub`; implementation commit `99c6609`, squash commit `b3e38ee`); Shumail Mirzaa (PR #57 review, approval and merge); Claude assisted |
| 075 | 3.27 | Add Guest Mode | Nabila Azam | Guest mode and auth component tests | completed | Nabila Azam (owner; "Continue as guest" on the Login page only (approved scope; wireframe 01 also shows it on Register), reusing `continueAsGuest()` and opening `/` with replace while ignoring `?next=`, shown only to visitors and guests, the GuestBanner below the header on every guest page with a Register link, guest mode browser-only with nothing stored, manual browser checks, commit, push, PR #59 and squash merge from `nabilaazam-cmd`; implementation commit `6158542`, squash commit `330e76f`); Shumail Mirzaa (PR #59 review and approval); Claude assisted |
| 076 | 3.28 | Write the auth component tests | Shumail Mirzaa | Guest mode and auth component tests | completed | Shumail Mirzaa (owner; Login and Register page component tests with the auth API module mocked and the real AuthProvider: validation messages and invalid fields, the submit button's loading state, and server errors including field-level `VALIDATION_ERROR` details, `npm test -w client` with 21 tests passing, commit, push, PR #63 and squash merge from `shumailmizaa-ops`; implementation commit `1d38325`, squash commit `244da21`); Nabila Azam (PR #63 review and approval); Claude assisted |
| 077 | 3.29 | Test the complete authentication flow by hand | Nabila Azam | Authentication flow test | completed | Nabila Azam (owner; manual browser test of the whole auth flow in mock mode (Issue #21 D8) on `develop` at `2a4e600`: the scripted flow A1–A13 and A7b (14 of 14 passed) and route-guard and edge checks B1–B7 (7 of 7 passed), no defects; mock limits recorded (in-memory accounts and password changes, no 429, no real server); screenshots for A11 and B3; regression checks with `npm test -w client` (21 tests passing), lint, format check and build; test report in `docs/testing/task-077-auth-flow/`; commit, push, PR #65 and squash merge from `nabilaazam-cmd`; report commit `331950d`, squash commit `7a32356`); Shumail Mirzaa (PR #65 review and approval); Claude assisted |
| 078 | 4.1 | Create the ownership and id helpers | Nabila Azam | Ownership and ID-validation middleware: access security | deferred (FYP 2) |  |
| 079 | 4.2 | Create the series service | Khadija Gulzar | Series and episode services and APIs | deferred (FYP 2) |  |
| 080 | 4.3 | Create the series controller, rules and routes | Khadija Gulzar | Series and episode services and APIs | deferred (FYP 2) |  |
| 081 | 4.4 | Test the series API | Khadija Gulzar | Series and episode services and APIs | deferred (FYP 2) |  |
| 082 | 4.5 | Create the episode service | Khadija Gulzar | Series and episode services and APIs | deferred (FYP 2) |  |
| 083 | 4.6 | Create the episode controller, rules and routes | Khadija Gulzar | Series and episode services and APIs | deferred (FYP 2) |  |
| 084 | 4.7 | Test the episode API | Khadija Gulzar | Series and episode services and APIs | deferred (FYP 2) |  |
| 085 | 4.8 | Fix episode numbering conflicts | Khadija Gulzar | Series and episode services and APIs | deferred (FYP 2) |  |
| 086 | 4.9 | Create the remaining shared UI components | Khadija Gulzar | UI kit, dashboard, create-series modal | completed | Khadija Gulzar (owner; accessible Modal (focus trap, Escape and backdrop close, focus return, inert background, scroll lock, stacked modals), Toast provider and `useToast()` (4 s and 6 s durations, pause on hover or focus, at most 3, live region), EmptyState, and ConfirmDialog built on Modal, including the loading-focus and backdrop-focus fixes found during browser testing; 42 new component tests (`npm test -w client` with 63 tests passing), lint and format check; real-browser checks in headless Chrome at desktop and phone widths (69 of 69 passed, plus 18 of 18 backdrop and focus checks); planned-owner correction in the Task 086 file; commit, push, PR #67 and squash merge from `khadijagulzar877-hub`; implementation commit `b5f00c5`, squash commit `02f646b`); Shumail Mirzaa (PR #67 review and approval); Claude assisted |
| 087 | 4.10 | Create the series and episode API modules | Khadija Gulzar | UI kit, dashboard, create-series modal | completed |  |
| 088 | 4.11 | Build the Dashboard page | Khadija Gulzar | UI kit, dashboard, create-series modal | completed | Khadija Gulzar (owner; Dashboard page at `/dashboard` built on `listMySeries()`, keeping the API order: loading, populated, empty and error states with "Try again"; series cards with title, episode count, relative last-updated time and a Continue, Open series or Add the first episode link; "+ New series" and "Create your first series" shown disabled until Task 089; temporary "Coming soon" routes for `/series/:id` (Task 090) and `/episodes/:id/notes` (Task 093); 10 new page tests (`npm test -w client` with 126 tests passing), lint, format check and production build; mock-mode browser check in headless Chrome (Ayesha sees her two series, a newly registered account sees the empty state); commit, push, PR #72 and squash merge from `khadijagulzar877-hub`; implementation commit `af8c1d6`, squash commit `722d6ec`); Shumail Mirzaa (PR #72 review and approval); Claude assisted |
| 089 | 4.12 | Build the Create Series modal | Khadija Gulzar | UI kit, dashboard, create-series modal | completed | Khadija Gulzar (owner; Create Series modal opened from the dashboard's "+ New series" and "Create your first series": title 1–100 and description 0–1000 checked after trimming, with field errors that clear on edit; "Creating..." loading button with the modal locked while saving; server field errors under their field and other API errors in the form, keeping what was typed; "Series created" toast, and the new series added at the top of the dashboard at once with `episodeCount: 0` and `lastEditedEpisode: null`, without a reload; focus kept inside the modal while saving and moved to "+ New series" after the first series; fields empty on every opening; frontend only, FYP 1 mock mode, no backend changes; 13 new tests in the dashboard tests (`npm test -w client` with 139 tests passing), lint, format check and production build; mock-mode browser check in headless Chrome at desktop and 390×844 phone widths (44 of 44 passed); commit, push, PR #74 and squash merge from `khadijagulzar877-hub`; implementation commit `e4080cb`, squash commit `1762047`; known limits: the existing bundle-size warning, and R1, a shared Toast/Modal phone issue where a toast can briefly cover the modal's buttons, left for a separate fix); Shumail Mirzaa (PR #74 review and approval); Claude assisted |
| 090 | 4.13 | Build the Series page | Khadija Gulzar | Series page, episode actions, workspace shell | completed | Khadija Gulzar (owner; Series page at `/series/:seriesId` built on `getSeries()`, `listEpisodes()` and `updateSeries()`: loading, error with "Try again", not-found (missing, someone else's or badly formatted id, all shown the same way), populated and empty states; title and description editing with the Task 089 rules (title 1–100, description 0–1000, after trimming), Save enabled only after a change, "Saving..." with the form locked, "Series saved" toast and server or network errors shown while keeping what was typed; read-only episode list with number, title, status tag and last-saved time; responsive layout with episode rows as cards on phones; "Delete series" and "+ New episode" shown disabled until Tasks 092 and 091; new reusable `NotFound` component; frontend only, FYP 1 mock mode, no backend changes; 20 new page tests (`npm test -w client` with 159 tests passing), lint, format check and production build; mock-mode browser check in headless Chrome at desktop and 390×844 phone widths (30 of 30 passed); commit, push, PR #76 and squash merge from `khadijagulzar877-hub`; implementation commit `9749dc4`, squash commit `d313f56`; known limits: mock edits are kept in memory only, backend and persistence checks deferred to FYP 2, and the existing bundle-size warning and `npm audit` findings remain); Shumail Mirzaa (PR #76 review and approval); Claude assisted |
| 091 | 4.14 | Add episode actions | Khadija Gulzar | Series page, episode actions, workspace shell | completed | Khadija Gulzar (owner; episode actions on the Series page using `createEpisode()`, `updateEpisode()`, `reorderEpisodes()` and `deleteEpisode()`: "+ New episode" adds an untitled draft numbered highest + 1, shown only after it is created, with an "Episode added" toast; inline rename (click the title, Save or Enter saves, Cancel or Escape cancels, 0–100 characters after trimming, an empty title shows "(untitled)", "Title must be at most 100 characters.", "Episode renamed" toast); Up and Down buttons (Up disabled on the first episode, Down on the last) that change the order only after the server answers, using its renumbered order, with focus kept on the moved episode; delete with the shared ConfirmDialog ("Delete episode 3?", "This deletes the episode, its notes and its panels. Other episodes keep their numbers.", "Delete" and "Deleting..."), "Episode deleted" toast, the other numbers keep their gaps; one action at a time; a missing series shows "Series not found", a missing or changed episode list is reloaded with a message, and other errors are shown while keeping the list; on phones the action buttons wrap on each episode card (instead of the wireframe's "More" menu); FYP 1 mock mode only: as agreed in PR #71, the mock keeps the new order in memory and it resets on reload, while keeping the order after a refresh is an FYP 2 check; no backend changes; shared UI change found in the browser check: `Modal.jsx` now places dialogs above toasts on phone widths (`z-60 sm:z-40`) so dialog buttons stay tappable while a toast shows, with desktop layering unchanged and toasts still announced to screen readers, plus a regression test in `Modal.test.jsx`, and a comment-only update in `Toast.jsx` (no code change); 40 new tests (`npm test -w client` with 199 tests passing), lint, format check and production build; mock-mode browser check in headless Chrome at desktop and 390×844 phone widths (52 of 52 passed, including moving an episode and opening its delete dialog while the toast is showing); commit, push, PR #78 and squash merge from `khadijagulzar877-hub`; implementation commit `63e28da`, squash commit `2bdb6f2`; known limits: mock changes are kept in memory only, on phones a toast that arrives while a dialog is open stays behind the dialog until it closes (it is still announced), backend and persistence checks deferred to FYP 2, and the existing bundle-size warning remains); Shumail Mirzaa (PR #78 review and approval); Claude assisted |
| 092 | 4.15 | Add the delete series flow | Khadija Gulzar | Series page, episode actions, workspace shell | completed | Khadija Gulzar (owner; delete series flow on the Series page using `deleteSeries()`: "Delete series" opens the shared ConfirmDialog (`Delete "<title>"?`, "Delete series" and "Deleting...") that states how many episodes are deleted, counted from the episode list on the page ("This also deletes its 3 episodes. This cannot be undone.", "its 1 episode", or "This series has no episodes. This cannot be undone."); on success the page goes to `/dashboard`, replacing the Series page in the browser history, with a "Series deleted" toast, and the dashboard loads its list again so the series is gone; a 404 is treated as already deleted (dashboard with the information toast "This series was already deleted."); other errors keep the dialog open with the message so the user can try again; saving the series, the episode actions and the delete run one at a time; a delete that ends after the user has left the page does not move them, and its result is shown as a toast; FYP 1 mock mode only, no backend changes; 20 new tests, including a mock-mode test with the real dashboard (`npm test -w client` with 219 tests passing), lint, format check and production build; mock-mode browser check in headless Chrome at desktop and 390×844 phone widths (63 of 63 passed, including keyboard-only use of the dialog); commit, push, PR #80 and squash merge from `khadijagulzar877-hub`; implementation commit `358a9fd`, squash commit `af6f4b4`; known limits: mock deletes are kept in memory only and reset on reload, server-side deletion is deferred to FYP 2, the 404 and other error cases are covered by unit tests but were not checked in the browser, and the existing bundle-size warning remains); Shumail Mirzaa (PR #80 review and approval); Claude assisted |
| 093 | 4.16 | Build the episode workspace shell | Khadija Gulzar | Series page, episode actions, workspace shell | completed | Khadija Gulzar (owner; episode workspace at `/episodes/:episodeId/:step` built on `getEpisode()` and `getSeries()`: the header "< Moonlit Bakery · Episode 3" from wireframe 05, with the series name linking back to the Series page and the episode title added when it has one; a stepper "1. Notes", "2. Draw", "3. Panels", "4. Preview" and "5. Publish" made of real links, every step open, the current step shown as the dark pill and marked `aria-current="step"`; all five steps share one frame and changing step does not load the episode again; each step is a placeholder ("Coming soon (Task 098)", 117, 123, 165 and 176) for the later tasks; loading, error with "Try again", and one "Episode not found" page for a missing episode, someone else's, a badly formatted id or a series that has gone, without saying which; an unknown step shows "Step not found" without asking for the episode; `/episodes/:episodeId` goes to the Notes step, replacing it in the browser history; the temporary "Coming soon (Task 093)" route is replaced, so the dashboard's "Continue" links open the Notes step without any dashboard change; on phones the stepper becomes a "Step 1 of 5: Notes" button that opens the five links, with Escape closing it and the focus returned to the button; FYP 1 mock mode only, no backend changes; 35 new tests, including mock-mode tests with the real dashboard and another user's episode (`npm test -w client` with 254 tests passing), lint, format check and production build; mock-mode browser check in headless Chrome at desktop and 390×844 phone widths (55 of 55 passed, including keyboard use of the stepper and the phone step menu); commit, push and PR #82 from `khadijagulzar877-hub`; implementation commit `88a9a10`, squash commit `828c370`; known limits: mock data is kept in memory only, the real server's not-found answer is an FYP 2 check, the Series page has no link that opens an episode in the workspace yet (deferred, to be reviewed before Task 094), and the existing bundle-size warning remains); Shumail Mirzaa (PR #82 review, approval and squash merge); Claude assisted |
| 094 | 4.17 | Test the dashboard flow | Khadija Gulzar | Series page, episode actions, workspace shell | completed | Khadija Gulzar (owner; dashboard flow testing: new `CreateSeriesModal.test.jsx` with 17 component tests for the modal's validation; an "Open" link added as the first action on each episode in the Series page's `EpisodeList`, opening `/episodes/:episodeId/notes` and disabled while another action runs, which settles the deferred Task 093 item; 5 new Open link tests in `EpisodeList.test.jsx` and a mock-mode test that opens the real workspace and comes back; the 7-step flow checked by hand (create series → add three episodes → reorder → rename → open workspace → delete an episode → delete the series); FYP 1 mock mode only, no backend changes; `npm test -w client` with 277 tests passing, lint, format check and production build; mock-mode browser check in headless Chrome at desktop 1280×800 and 390×844 phone widths (68 of 68 passed); commit, push and PR #84 from `khadijagulzar877-hub`; implementation commit `80c3644`, squash commit `0305055`; known limits: mock data is kept in memory only, validation errors found in the browser don't move focus to the field (only server errors do), toasts can briefly cover the right end of episode actions, and the existing bundle-size warning remains); Shumail Mirzaa (PR #84 review, approval and squash merge); Claude assisted |
| 095 | 5.1 | Create the note service | Khadija Gulzar | Notes API | deferred (FYP 2) |  |
| 096 | 5.2 | Create the notes controller, rules and routes | Khadija Gulzar | Notes API | deferred (FYP 2) |  |
| 097 | 5.3 | Test the notes API | Khadija Gulzar | Notes API | deferred (FYP 2) |  |
| 098 | 5.4 | Build the Notes step | Khadija Gulzar | Notes page | completed | Khadija Gulzar (owner; Notes step of the episode workspace at `/episodes/:episodeId/notes` built on the new `getNote()` and `saveNote()` in `api/notes.js` (`GET` and `PUT /api/episodes/:episodeId/notes` from `docs/api.md`): one large text box with the wireframe 05 guide as its placeholder, saved with the Save button; loading, error with "Try again", and an episode deleted before its notes load or before a save; the save states "Unsaved changes", "Saving..." and "Saved at 14:03" (or "Last saved 10 Nov, 09:25" for an earlier day); a failed save shows the toast "Couldn't save your notes. Try again." and keeps what was typed; a character counter for the 20,000-character limit, with an error and Save unavailable over the limit instead of a `maxLength` that would cut a paste silently; the text box stays editable while saving; new in-memory `mocks/notesMocks.js` that checks ownership through the series mock's `getEpisode()` and seeds one note on the first demo episode, with saving notes leaving the episode's `lastSavedAt` unchanged; the workspace's Notes step (`STEPS[0]` in `EpisodeWorkspace.jsx`) now uses `NotesStep` instead of the "Coming soon (Task 098)" placeholder, with the workspace and `EpisodeList` mock-mode tests updated; the planned owner in the task file corrected to Khadija Gulzar; FYP 1 mock mode only, no backend changes; 44 new tests, including a mock-mode test that saves a note in the real workspace (`npm test -w client` with 321 tests passing), lint, format check and production build; mock-mode browser check in headless Chrome at desktop 1280×800 and 390×844 phone widths (46 of 46 passed); commit, push and PR #86 from `khadijagulzar877-hub`; implementation commit `67d39bc`, squash commit `6b816ce`; known limits: no auto-save yet (Task 8.13), no warning before leaving with unsaved changes yet (Task 8.12), so changing step or leaving the page drops unsaved text, mock notes are kept in memory only and reset on reload, the notes API itself is deferred to FYP 2 (Tasks 095–097), and the existing bundle-size warning remains); Shumail Mirzaa (PR #86 review, approval and squash merge); Claude assisted |
| 099 | 5.5 | Test the notes flow by hand | Khadija Gulzar | Notes page | completed | Khadija Gulzar (owner; manual test of the notes flow from Task 098 in FYP 1 mock mode, using only the app's own links and forms: log in → dashboard → Series page → "Open episode 1" → Notes step; write and save ("Unsaved changes", then "Saved at"); refresh; edit, save, edit and save again, with the saved text loaded again after visiting another step and the Series page; then log out and log in as `admin@example.com` without a refresh, and open Ayesha's episode notes URLs, both inside the app and typed into the address bar, which show "Episode not found" and none of her notes; checked in headless Chrome at desktop 1280×800 and 390×844 phone widths (51 of 51 checks passed, no console errors); after a refresh the user stays logged in but the saved notes are reset, which is the expected FYP 1 mock-mode limit (mock data is kept in memory only; keeping notes after a refresh is FYP 2 work with the notes API, Tasks 095–097), not a failure; no bugs found and no code changes needed; existing checks on `develop` at `9a21008`: `npm test -w client` with 321 tests passing, lint, format check and production build; known limits: the existing bundle-size warning remains); Claude assisted |
| 100 | 6.4 | Create the canvas module structure | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | completed | Shumail Mirzaa (owner; canvas editor skeleton in `features/canvas/`: `CanvasEditor.jsx`, controlled through `scene` and `onChange` so it can later run per panel, and `CanvasStage.jsx`, an empty React-Konva stage the size of the scene; `utils/scene.js` with `createEmptyScene()` (format version 1, 800 wide, one empty layer, following Task 036); placeholder `state/` and `components/` modules for Tasks 101 onward; the Draw step is unchanged and the editor goes in it in Task 117, so the empty stage was tested on the editor itself; 479 tests, lint, production build (with the existing bundle-size warning) and `git diff --check` passing; `prettier --check client` still reports the 5 files that already failed on `develop`, none on new lines; commit, push, PR #98 and merge from the `shumailmizaa-ops` account, implementation commit `462ab73`, squash commit `651c22e`); Khadija Gulzar (implementation help; PR #98 review and approval); Claude assisted |
| 101 | 6.5 | Create the scene reducer | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 102 | 6.6 | Create the undo/redo history | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 103 | 6.7 | Create the useCanvasEditor hook | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 104 | 6.8 | Render the scene on the stage | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 105 | 6.9 | Implement the brush tool | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 106 | 6.10 | Build the toolbar with brush settings | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 107 | 6.11 | Implement the eraser tool | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 108 | 6.12 | Build the colour picker | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 109 | 6.13 | Build the layers panel | Khadija Gulzar | Canvas engine: tools, layers, undo/redo | planned |  |
| 110 | 6.14 | Add the layer limit | Khadija Gulzar | Canvas engine: tools, layers, undo/redo | planned |  |
| 111 | 6.15 | Add undo/redo buttons and shortcuts | Shumail Mirzaa | Canvas engine: tools, layers, undo/redo | planned |  |
| 112 | 6.16 | Implement zoom | Nabila Azam | Zoom, pan, serialization, performance, sandbox | planned |  |
| 113 | 6.17 | Implement pan | Nabila Azam | Zoom, pan, serialization, performance, sandbox | planned |  |
| 114 | 6.18 | Debug drawing under zoom and pan | Nabila Azam | Zoom, pan, serialization, performance, sandbox | planned |  |
| 115 | 6.19 | Create scene serialization | Nabila Azam | Zoom, pan, serialization, performance, sandbox | planned |  |
| 116 | 6.20 | Tune canvas performance | Nabila Azam | Zoom, pan, serialization, performance, sandbox | planned |  |
| 117 | 6.21 | Put the editor in the Draw step | Nabila Azam | Zoom, pan, serialization, performance, sandbox | planned |  |
| 118 | 6.22 | Add the guest canvas sandbox | Nabila Azam | Zoom, pan, serialization, performance, sandbox | planned |  |
| 119 | 6.23 | Run the canvas test checklist | Nabila Azam | Zoom, pan, serialization, performance, sandbox | planned |  |
| 120 | 7.1 | Create the panel service | Khadija Gulzar | Panels API | deferred (FYP 2) |  |
| 121 | 7.2 | Create the panel controller, rules and routes | Khadija Gulzar | Panels API | deferred (FYP 2) |  |
| 122 | 7.3 | Test the panels API | Khadija Gulzar | Panels API | deferred (FYP 2) |  |
| 123 | 7.4 | Build the panel strip | Shumail Mirzaa | Panel strip and speech bubble rendering | planned |  |
| 124 | 7.5 | Add panel management | Shumail Mirzaa | Panel strip and speech bubble rendering | planned |  |
| 125 | 7.6 | Keep editor state per panel | Shumail Mirzaa | Panel strip and speech bubble rendering | planned |  |
| 126 | 7.7 | Add bubble and text shapes to the scene format | Shumail Mirzaa | Panel strip and speech bubble rendering | planned |  |
| 127 | 7.8 | Render speech bubbles | Shumail Mirzaa | Panel strip and speech bubble rendering | planned |  |
| 128 | 7.9 | Add select, move and resize | Shumail Mirzaa | Panel strip and speech bubble rendering | planned |  |
| 129 | 7.10 | Add the bubble tool | Nabila Azam | Bubble tool, text editing, fonts | planned |  |
| 130 | 7.11 | Add text editing | Nabila Azam | Bubble tool, text editing, fonts | planned |  |
| 131 | 7.12 | Add font controls | Nabila Azam | Bubble tool, text editing, fonts | planned |  |
| 132 | 7.13 | Wait for fonts before drawing text | Nabila Azam | Bubble tool, text editing, fonts | planned |  |
| 133 | 7.14 | Test bubbles and text by hand | Nabila Azam | Bubble tool, text editing, fonts | planned |  |
| 134 | 7.15 | Configure Cloudinary | Khadija Gulzar | Cloudinary storage and safe cleanup (D15) | deferred (FYP 2) |  |
| 135 | 7.16 | Create the storage service | Khadija Gulzar | Cloudinary storage and safe cleanup (D15) | deferred (FYP 2) |  |
| 136 | 7.17 | Test Cloudinary on its own | Khadija Gulzar | Cloudinary storage and safe cleanup (D15) | deferred (FYP 2) |  |
| 137 | 7.18 | Create the upload middleware | Khadija Gulzar | Cloudinary storage and safe cleanup (D15) | deferred (FYP 2) |  |
| 138 | 7.19 | Create the reference upload endpoint | Khadija Gulzar | Cloudinary storage and safe cleanup (D15) | deferred (FYP 2) |  |
| 139 | 7.20 | Create the reference delete endpoint | Khadija Gulzar | Cloudinary storage and safe cleanup (D15) | deferred (FYP 2) |  |
| 140 | 7.21 | Add safe image cleanup to deletes | Khadija Gulzar | Cloudinary storage and safe cleanup (D15) | deferred (FYP 2) |  |
| 141 | 7.22 | Test the upload API | Khadija Gulzar | Cloudinary storage and safe cleanup (D15) | deferred (FYP 2) |  |
| 142 | 7.23 | Build the reference image UI | Shumail Mirzaa | Reference image UI and cross-origin loading | planned |  |
| 143 | 7.24 | Load images with cross-origin access | Shumail Mirzaa | Reference image UI and cross-origin loading | planned |  |
| 144 | 7.25 | Test the complete panels flow | Shumail Mirzaa | Reference image UI and cross-origin loading | planned |  |
| 145 | 8.1 | Create the scene save service | Khadija Gulzar | Versioned save API | deferred (FYP 2) |  |
| 146 | 8.2 | Create the scene validation rules | Khadija Gulzar | Versioned save API | deferred (FYP 2) |  |
| 147 | 8.3 | Create the scene save route | Khadija Gulzar | Versioned save API | deferred (FYP 2) |  |
| 148 | 8.4 | Test the save API | Khadija Gulzar | Versioned save API | deferred (FYP 2) |  |
| 149 | 8.5 | Load saved scenes into the workspace | Shumail Mirzaa | Save manager, manual save, auto-save, status | planned |  |
| 150 | 8.6 | Create the save manager | Shumail Mirzaa | Save manager, manual save, auto-save, status | planned |  |
| 151 | 8.7 | Add manual save | Shumail Mirzaa | Save manager, manual save, auto-save, status | planned |  |
| 152 | 8.8 | Add auto-save | Shumail Mirzaa | Save manager, manual save, auto-save, status | planned |  |
| 153 | 8.9 | Add the save status indicator | Shumail Mirzaa | Save manager, manual save, auto-save, status | planned |  |
| 154 | 8.10 | Add retry and offline handling | Nabila Azam | Retry, conflicts, leave warning | planned |  |
| 155 | 8.11 | Handle save conflicts | Nabila Azam | Retry, conflicts, leave warning | planned |  |
| 156 | 8.12 | Warn about unsaved work | Nabila Azam | Retry, conflicts, leave warning | planned |  |
| 157 | 8.16 | Create the local recovery draft store | Khadija Gulzar | IndexedDB recovery drafts (D10) | planned |  |
| 158 | 8.17 | Offer to restore or discard a recovery draft | Khadija Gulzar | IndexedDB recovery drafts (D10) | planned |  |
| 159 | 8.13 | Auto-save notes | Shumail Mirzaa | Notes auto-save | planned |  |
| 160 | 8.14 | Test saving and recovery | Nabila Azam | Save tests and fixes | planned |  |
| 161 | 8.15 | Fix save bugs | Nabila Azam | Save tests and fixes | planned |  |
| 162 | 9.1 | Create the preview endpoint | Khadija Gulzar | Preview API | deferred (FYP 2) |  |
| 163 | 9.2 | Test the preview endpoint | Khadija Gulzar | Preview API | deferred (FYP 2) |  |
| 164 | 9.3 | Create the read-only panel renderer | Khadija Gulzar | Panel renderer and preview step | planned |  |
| 165 | 9.4 | Build the Preview step | Khadija Gulzar | Panel renderer and preview step | planned |  |
| 166 | 9.5 | Create the offscreen render utility | Khadija Gulzar | Render, PNG and PDF device download (D2) | planned |  |
| 167 | 9.6 | Export as PNG | Khadija Gulzar | Render, PNG and PDF device download (D2) | planned |  |
| 168 | 9.7 | Export as PDF | Khadija Gulzar | Render, PNG and PDF device download (D2) | planned |  |
| 169 | 9.8 | Add export file names | Khadija Gulzar | Render, PNG and PDF device download (D2) | planned |  |
| 170 | 9.9 | Build the export menu | Khadija Gulzar | Export menu and browser tests | planned |  |
| 171 | 9.10 | Test exports in three browsers | Shumail Mirzaa | Export menu and browser tests | planned |  |
| 172 | 10.1 | Create the rendered image upload endpoint | Nabila Azam | Publishing (render upload, publish, unpublish) | deferred (FYP 2) |  |
| 173 | 10.2 | Create the publish service | Nabila Azam | Publishing (render upload, publish, unpublish) | deferred (FYP 2) |  |
| 174 | 10.3 | Create the unpublish service | Nabila Azam | Publishing (render upload, publish, unpublish) | deferred (FYP 2) |  |
| 175 | 10.4 | Create the publish routes and tests | Nabila Azam | Publishing (render upload, publish, unpublish) | deferred (FYP 2) |  |
| 176 | 10.5 | Build the Publish step | Nabila Azam | Publishing (render upload, publish, unpublish) | planned |  |
| 177 | 10.6 | Create the Discover endpoint | Khadija Gulzar | Discover and public read queries | deferred (FYP 2) |  |
| 178 | 10.7 | Create the public read endpoints | Khadija Gulzar | Discover and public read queries | deferred (FYP 2) |  |
| 179 | 10.8 | Test Discover and read APIs | Khadija Gulzar | Discover and public read queries | deferred (FYP 2) |  |
| 180 | 10.9 | Build the Discover page | Nabila Azam | Discover (home), series reader, Reader view (Issue #2) | completed | Nabila Azam (owner; public Discover page at `/` in `features/discover/DiscoverPage.jsx`, replacing the home placeholder in `routes/AppRouter.jsx`: a welcome hero with a disabled "Create a comic · Coming soon" button, and a grid of text cards showing the series title, description, creator, latest episode, published episode count and date; new `getDiscoverSeries()` in `api/read.js` (`GET /api/discover?page&limit`), served in mock mode by a new `getDiscoverSeries()` in `mocks/seriesMocks.js` (series with at least one published episode, newest first, plus 12 Discover-only demo series); 12 per page with "Load more"; loading, empty and error states with "Try again" and "Retry loading"; `HomePlaceholder.jsx` kept but no longer routed; the planned owner in the task file corrected to Nabila Azam; FYP 1 mock mode only, no backend changes; new tests in `api/read.test.js`, `features/discover/DiscoverPage.test.jsx` and `mocks/discoverMocks.test.js`; results reported in PR #89 and not re-run for this record: `npm test -w client` with 341 tests passing, lint, production build and `git diff --check` passing, and a manual check with mock data; commit, push, PR #89 and squash merge from `nabilaazam-cmd`; implementation commit `37d2499`, squash commit `40b2caf`; known limits and differences from the scope approved on 2026-12-11: the hero is also shown to logged-in users (the approved scope shows them the grid only), cards use solid colours instead of gradients, the shared Button and Input variants and the new colour tokens were not added (the page uses fixed colour values), the header restyle was not done, cards don't link to a series yet (Task 181), and the FYP 2 seed-data check is still pending (the read API, Tasks 177–179, is deferred to FYP 2)); Shumail Mirzaa (PR #89 review and approval) |
| 181 | 10.10 | Build the series reader page | Nabila Azam | Discover (home), series reader, Reader view (Issue #2) | completed | Nabila Azam (owner; public series reader page at `/read/series/:seriesId` (`features/reader/SeriesReaderPage.jsx`), open to guests: series title, creator, description and only the published episodes, in number order, as plain-text rows with dates such as "13 Nov"; loading, "Series not found" and error with "Try again"; new `getReadSeries()` in `api/read.js` with an FYP 1 mock in `mocks/seriesMocks.js` that never lists drafts or unpublished episodes and also serves the 12 Discover-only demo series; Discover card titles link to the reader; FYP 1 mock mode only, the read API (Task 178) is deferred to FYP 2; `npm test -w client` with 375 tests passing, lint, production build and `git diff --check` passing; `prettier --check client` still reports the 5 files that already failed on `develop` after PR #89, none on new lines; PR #91 from `nabilaazam-cmd`, implementation commit `c793864`, squash commit `c0b9ad5`; known limits: episode links come in Task 182, the Favorite button is Task 185, and no mock series has more than one published episode); Shumail Mirzaa (PR #91 review and approval); Claude assisted |
| 182 | 10.11 | Build the Reader view | Nabila Azam | Discover (home), series reader, Reader view (Issue #2) | completed | Nabila Azam (owner; public Reader view at `/read/episodes/:episodeId` (`features/reader/ReaderView.jsx`), open to guests: lazy-loaded vertical panels, "Back to series", Previous/Next to the nearest published episode, "Episode not available" and error with "Try again"; series reader rows link to it; new `getReadEpisode()` with an FYP 1 mock (published episodes only, generated SVG panels); FYP 1 mock mode only, the read API (Task 178) is deferred to FYP 2; 416 tests, lint, production build, `git diff --check` and a 390×844 headless Chrome check passing; `prettier --check client` still reports the 5 files that already failed on `develop`, none on new lines; PR #93 from `nabilaazam-cmd`, implementation commit `db05568`, squash commit `6c98a61`); Shumail Mirzaa (PR #93 review and approval); Claude assisted |
| 183 | 10.12 | Create the favorites service and routes | Khadija Gulzar | Favorites API | deferred (FYP 2) |  |
| 184 | 10.13 | Test the favorites API | Khadija Gulzar | Favorites API | deferred (FYP 2) |  |
| 185 | 10.14 | Build the favorite button and Favorites page | Nabila Azam | Favorites UI | completed | Nabila Azam (owner; Favorite button (`features/reader/FavoriteButton.jsx`) on the series reader page and Reader view, with a "Log in to save favorites" prompt for guests that returns to the same page after login; protected `/favorites` page (`features/favorites/FavoritesPage.jsx`), newest first, with a header link for logged-in users; new `api/favorites.js` with an FYP 1 in-memory mock per user (`mocks/favoritesMocks.js`) following `docs/api.md`; FYP 1 mock mode only: favorites reset on reload, so the refresh check and the favorites API (Tasks 183–184) are deferred to FYP 2; 474 tests, lint, production build (with the existing bundle-size warning), `git diff --check` and headless Chrome checks at 1280×800 and 390×844 passing; `prettier --check client` still reports the 5 files that already failed on `develop`, none on new lines; the existing `cross-spawn` `npm audit` finding is unchanged; PR #95 from `nabilaazam-cmd`, implementation commit `bd58992`, squash commit `8514443`); Shumail Mirzaa (PR #95 review and approval); Claude assisted |
| 186 | 10.15 | Test the creator-to-reader flow | Nabila Azam | Creator-to-reader flow test | planned |  |
| 187 | 5.6 | Configure OpenAI | Nabila Azam | OpenAI configuration, prompts, service: external API and secret key | deferred (FYP 2) |  |
| 188 | 5.7 | Create the prompt builder | Nabila Azam | OpenAI configuration, prompts, service: external API and secret key | deferred (FYP 2) |  |
| 189 | 5.8 | Create the AI service | Nabila Azam | OpenAI configuration, prompts, service: external API and secret key | deferred (FYP 2) |  |
| 190 | 5.9 | Test OpenAI on its own | Nabila Azam | OpenAI configuration, prompts, service: external API and secret key | deferred (FYP 2) |  |
| 191 | 5.10 | Create the daily AI quota | Khadija Gulzar | AI usage quota (aiUsage), AI routes, rate limit, tests | deferred (FYP 2) |  |
| 192 | 5.11 | Create the AI controller and routes | Khadija Gulzar | AI usage quota (aiUsage), AI routes, rate limit, tests | deferred (FYP 2) |  |
| 193 | 5.12 | Add a burst rate limit for AI | Khadija Gulzar | AI usage quota (aiUsage), AI routes, rate limit, tests | deferred (FYP 2) |  |
| 194 | 5.13 | Test the AI API | Khadija Gulzar | AI usage quota (aiUsage), AI routes, rate limit, tests | deferred (FYP 2) |  |
| 195 | 5.14 | Create the AI API module | Shumail Mirzaa | AI suggestion screens | planned |  |
| 196 | 5.15 | Build the suggestion panel | Shumail Mirzaa | AI suggestion screens | planned |  |
| 197 | 5.16 | Add AI to the Notes step | Shumail Mirzaa | AI suggestion screens | planned |  |
| 198 | 5.17 | Add dialogue suggestions to the Panels step | Shumail Mirzaa | AI suggestion screens | planned |  |
| 199 | 5.18 | Test the AI flows with the real key | Shumail Mirzaa | AI suggestion screens | planned |  |
| 200 | 11.1 | Create the premium plan config | Khadija Gulzar | Premium plans, limits and server-side enforcement | deferred (FYP 2) |  |
| 201 | 11.2 | Create the premium service | Khadija Gulzar | Premium plans, limits and server-side enforcement | deferred (FYP 2) |  |
| 202 | 11.3 | Create the premium endpoints | Khadija Gulzar | Premium plans, limits and server-side enforcement | deferred (FYP 2) |  |
| 203 | 11.4 | Use premium limits on the server | Khadija Gulzar | Premium plans, limits and server-side enforcement | deferred (FYP 2) |  |
| 204 | 11.5 | Test premium logic | Khadija Gulzar | Premium plans, limits and server-side enforcement | deferred (FYP 2) |  |
| 205 | 11.6 | Use premium state in the client | Shumail Mirzaa | Premium page, client limits, upgrade prompts | planned |  |
| 206 | 11.7 | Build the Premium page | Shumail Mirzaa | Premium page, client limits, upgrade prompts | planned |  |
| 207 | 11.8 | Add upgrade prompts at limits | Shumail Mirzaa | Premium page, client limits, upgrade prompts | planned |  |
| 208 | 11.9 | Test premium gating without payments | Shumail Mirzaa | Premium page, client limits, upgrade prompts | deferred (FYP 2) |  |
| 209 | 11.10 | Configure the JazzCash sandbox | Nabila Azam | JazzCash sandbox integration (security-sensitive) | deferred (FYP 2) |  |
| 210 | 11.11 | Create the secure hash utility | Nabila Azam | JazzCash sandbox integration (security-sensitive) | deferred (FYP 2) |  |
| 211 | 11.12 | Create the payment request builder | Nabila Azam | JazzCash sandbox integration (security-sensitive) | deferred (FYP 2) |  |
| 212 | 11.13 | Create the initiate endpoint | Nabila Azam | JazzCash sandbox integration (security-sensitive) | deferred (FYP 2) |  |
| 213 | 11.14 | Create the return handler | Nabila Azam | JazzCash sandbox integration (security-sensitive) | deferred (FYP 2) |  |
| 214 | 11.15 | Test the payment service on its own | Nabila Azam | JazzCash sandbox integration (security-sensitive) | deferred (FYP 2) |  |
| 215 | 11.16 | Create the payment status endpoint | Nabila Azam | JazzCash sandbox integration (security-sensitive) | deferred (FYP 2) |  |
| 216 | 11.17 | Connect the Upgrade button to JazzCash | Shumail Mirzaa | Checkout redirect and result page | planned |  |
| 217 | 11.18 | Build the payment result page | Shumail Mirzaa | Checkout redirect and result page | planned |  |
| 218 | 11.19 | Run real sandbox payments | Nabila Azam | Sandbox payment runs | planned |  |
| 219 | 11.20 | Add payment history | Khadija Gulzar | Payment history | planned |  |
| 220 | 11.21 | Test the complete premium purchase | Nabila Azam | Premium purchase end-to-end test | planned |  |
| 221 | 12.1 | Create the create-admin script | Shumail Mirzaa | Admin APIs | deferred (FYP 2) |  |
| 222 | 12.2 | Create the admin router | Shumail Mirzaa | Admin APIs | deferred (FYP 2) |  |
| 223 | 12.3 | Create the admin user endpoints | Shumail Mirzaa | Admin APIs | deferred (FYP 2) |  |
| 224 | 12.4 | Check that suspension ends sessions | Shumail Mirzaa | Admin APIs | deferred (FYP 2) |  |
| 225 | 12.5 | Create the admin episode endpoints | Shumail Mirzaa | Admin APIs | deferred (FYP 2) |  |
| 226 | 12.6 | Create the admin payments endpoint | Shumail Mirzaa | Admin APIs | deferred (FYP 2) |  |
| 227 | 12.7 | Create the admin stats endpoint | Shumail Mirzaa | Admin APIs | deferred (FYP 2) |  |
| 228 | 12.8 | Test the admin API | Shumail Mirzaa | Admin APIs | deferred (FYP 2) |  |
| 229 | 12.9 | Build the admin layout | Nabila Azam | Admin screens | planned |  |
| 230 | 12.10 | Build the admin Users page | Nabila Azam | Admin screens | planned |  |
| 231 | 12.11 | Build the admin Episodes page | Nabila Azam | Admin screens | planned |  |
| 232 | 12.12 | Build the admin Payments and Overview pages | Nabila Azam | Admin screens | planned |  |
| 233 | 12.13 | Test the admin flow by hand | Nabila Azam | Admin screens | planned |  |
| 234 | 13.1 | Audit request validation | Khadija Gulzar | Validation audit, ownership audit, database injection guard | planned |  |
| 235 | 13.2 | Audit ownership on every route | Khadija Gulzar | Validation audit, ownership audit, database injection guard | deferred (FYP 2) |  |
| 236 | 13.3 | Add the injection guard | Khadija Gulzar | Validation audit, ownership audit, database injection guard | deferred (FYP 2) |  |
| 237 | 13.4 | Add the remaining rate limits | Nabila Azam | Rate limits, security headers, CORS | deferred (FYP 2) |  |
| 238 | 13.5 | Add security headers and CSP | Nabila Azam | Rate limits, security headers, CORS | planned |  |
| 239 | 13.6 | Verify CORS | Nabila Azam | Rate limits, security headers, CORS | deferred (FYP 2) |  |
| 240 | 13.7 | Review XSS exposure | Shumail Mirzaa | XSS review | planned |  |
| 241 | 13.8 | Audit secrets | Khadija Gulzar | Secrets, error mode, CSRF, dependency audit | planned |  |
| 242 | 13.9 | Check production error mode | Khadija Gulzar | Secrets, error mode, CSRF, dependency audit | deferred (FYP 2) |  |
| 243 | 13.10 | Check CSRF protection | Khadija Gulzar | Secrets, error mode, CSRF, dependency audit | planned |  |
| 244 | 13.11 | Run the dependency audit | Khadija Gulzar | Secrets, error mode, CSRF, dependency audit | planned |  |
| 245 | 14.1 | Set up Playwright | Nabila Azam | Playwright setup and authentication E2E | planned |  |
| 246 | 14.2 | Write the authentication E2E test | Nabila Azam | Playwright setup and authentication E2E | planned |  |
| 247 | 14.3 | Write the creator flow E2E test | Shumail Mirzaa | Creator and reader E2E | planned |  |
| 248 | 14.4 | Write the reader flow E2E test | Shumail Mirzaa | Creator and reader E2E | planned |  |
| 249 | 14.5 | Write the admin E2E test | Khadija Gulzar | Admin E2E and full suite fixes | planned |  |
| 250 | 14.6 | Run the full test suite and fix failures | Khadija Gulzar | Admin E2E and full suite fixes | planned |  |
| 251 | 14.7 | Check browsers and phone width by hand | Shumail Mirzaa | Cross-browser, bundle split, reader images | planned |  |
| 252 | 14.8 | Split the editor out of the main bundle | Shumail Mirzaa | Cross-browser, bundle split, reader images | planned |  |
| 253 | 14.9 | Optimise reader images | Shumail Mirzaa | Cross-browser, bundle split, reader images | planned |  |
| 254 | 14.10 | Check database query plans | Khadija Gulzar | Query plans and performance checks | planned |  |
| 255 | 14.11 | Run Lighthouse | Khadija Gulzar | Query plans and performance checks | planned |  |
| 256 | 14.12 | Run user acceptance testing | Shumail Mirzaa | Shared UAT: Shumail primary; each member runs and records sessions | planned |  |
| 257 | 14.13 | Fix all P0 and P1 bugs | Nabila Azam | Shared bug fixing: Nabila primary; each member fixes bugs in their own area | planned |  |
| 258 | 15.1 | Choose the hosting (D12) | Nabila Azam | Hosting choice and production configuration | planned |  |
| 259 | 15.2 | Prepare production configuration | Nabila Azam | Hosting choice and production configuration | planned |  |
| 260 | 15.3 | Create the staging and production databases | Khadija Gulzar | Production databases and per-environment storage/keys | planned |  |
| 261 | 15.4 | Prepare third-party services per environment | Khadija Gulzar | Production databases and per-environment storage/keys | planned |  |
| 262 | 15.5 | Deploy the staging backend | Nabila Azam | Staging backend and frontend | planned |  |
| 263 | 15.6 | Deploy the staging frontend | Nabila Azam | Staging backend and frontend | planned |  |
| 264 | 15.7 | Test on staging | Shumail Mirzaa | Staging tests and release candidate | planned |  |
| 265 | 15.8 | Tag the release candidate | Shumail Mirzaa | Staging tests and release candidate | planned |  |
| 266 | 15.9 | Set up the domain and HTTPS | Nabila Azam | Domain, HTTPS, production deploy, JazzCash URL, smoke test | planned |  |
| 267 | 15.10 | Deploy the production backend | Nabila Azam | Domain, HTTPS, production deploy, JazzCash URL, smoke test | planned |  |
| 268 | 15.11 | Deploy the production frontend | Nabila Azam | Domain, HTTPS, production deploy, JazzCash URL, smoke test | planned |  |
| 269 | 15.12 | Point JazzCash to production | Nabila Azam | Domain, HTTPS, production deploy, JazzCash URL, smoke test | planned |  |
| 270 | 15.13 | Smoke test production | Nabila Azam | Domain, HTTPS, production deploy, JazzCash URL, smoke test | planned |  |
| 271 | 15.14 | Set up monitoring | Khadija Gulzar | Monitoring and backups | planned |  |
| 272 | 16.1 | Finalise the API documentation | Khadija Gulzar | API docs, data model and decision log | planned |  |
| 273 | 16.2 | Finalise the data model and decision log | Khadija Gulzar | API docs, data model and decision log | planned |  |
| 274 | 16.3 | Finalise the README | Shumail Mirzaa | README and creator user guide | planned |  |
| 275 | 16.4 | Write the creator user guide | Shumail Mirzaa | README and creator user guide | planned |  |
| 276 | 16.5 | Write the admin guide | Nabila Azam | Admin guide | planned |  |
| 277 | 16.6 | Write the release notes | Khadija Gulzar | Release notes | planned |  |
| 278 | 16.7 | Release v1.0.0 | Nabila Azam | v1.0.0 release | planned |  |
| 279 | 16.8 | Record the demo | Shumail Mirzaa | Demo recording | planned |  |
| 280 | 6.24 | Add touch and stylus input | Shumail Mirzaa | Touch and pen pressure (backlog) | planned |  |
| 281 | 6.25 | Add pen pressure | Shumail Mirzaa | Touch and pen pressure (backlog) | planned |  |
| 282 | 7.26 | Insert AI dialogue into a bubble | Shumail Mirzaa | AI dialogue into bubbles (backlog) | planned |  |
| 283 | 12.14 | Add an admin audit trail | Khadija Gulzar | Admin audit trail (backlog) | planned |  |
| 284 | 1.23 | Add continuous integration | Nabila Azam | CI (backlog) | planned |  |
