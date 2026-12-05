# Task 077 (3.29) – Manual authentication flow test

| Field | Value |
|---|---|
| Task | 077 (3.29) – Test the complete authentication flow by hand |
| Tester | Nabila Azam (`nabilaazam-cmd`) |
| Proposed reviewer | Shumail Mirzaa (`shumailmizaa-ops`) |
| Code tested | `develop` at `2a4e600a9212dd8befd9e6e7e88318deedc3ed72` |
| Date of testing | 2026-12-05 |
| Browser | Google Chrome (version not recorded) |
| Node / npm | v24.22.3 / 11.19.1 |
| Overall result | Part A: 14 of 14 passed. Part B: 7 of 7 passed. Part C: 4 of 4 passed. No defects found. |

## Scope and setup

- The FYP 1 backend does not exist yet, so the client ran in **mock mode** (Issue #21 D8):
  `$env:VITE_USE_MOCKS='true'; npm run dev -w client` at `http://localhost:5173`.
  Mock mode was set in the PowerShell session only. No `.env` file was created.
- Mock mode uses the fake accounts in `client/src/mocks/authMocks.js`. They return the same
  responses and error codes as the API described in `docs/api.md`.
- All accounts and passwords below are fake demo data for local testing. None is a real account.

| Account | Password | Role / purpose |
|---|---|---|
| `ayesha@example.com` | `demo-password-1` | Seeded normal user |
| `admin@example.com` | `demo-password-2` | Seeded admin |
| `suspended@example.com` | `demo-password-3` | Seeded suspended user |
| `t077.tester@example.com` | `t077-pass-123` | Created during A3 (kept in memory only) |

## Part A – Scripted flow

| # | Step | Expected | Observed | Result |
|---|---|---|---|---|
| A1 | Open `/`, click Register, submit the empty form | Name, email and password errors; stay on `/register` | "Name must be 2-60 characters.", "Enter a valid email address.", "Password must be at least 8 characters."; stayed on the Register page | PASS |
| A2 | Register with `ayesha@example.com` | Duplicate-email message | Duplicate email validation message was displayed | PASS |
| A3 | Register `t077.tester@example.com` / `t077-pass-123` | `/dashboard` and the logged-in header | Dashboard opened | PASS |
| A4 | Log out | `/` and the visitor header | Returned to `/`; Log in and Register appeared | PASS |
| A5 | Log in with the new email and a wrong password | "Invalid email or password" | "Invalid email or password" | PASS |
| A6 | Log in with the correct password | `/dashboard` | Dashboard opened | PASS |
| A7 | Refresh (Ctrl+R) while logged in as the new account | Logged out (mock limit L1) | Returned to the Login page | PASS (expected mock limitation) |
| A7b | Log in as Ayesha, open Profile, refresh | Still logged in; Profile stays open | Stayed logged in; Profile remained open | PASS |
| A8 | Save an empty name, then a valid name and bio, then refresh | Name error; "Profile saved."; values kept after refresh | "Name must be 2-60 characters."; name `Ayesha Updated` and bio `Task 077 profile test` saved with "Profile saved"; values remained after refresh | PASS |
| A9 | Change password: wrong current password, a short new password, then a valid change | Each error shown, then success | "Current password is incorrect"; "Password must be at least 8 characters"; valid change succeeded | PASS |
| A10 | Log out, log in with the new password, then the old one (no reload) | New works; old fails | `ayesha-new-123` opened Dashboard; old password gave "Invalid email or password" | PASS |
| A11 | Log out, then Login → Continue as guest | `/`, guest banner, visitor header | Returned to `/`; banner "You are browsing as a guest. Your work is not saved."; header showed Log in and Register | PASS |
| A12 | As a guest, open `/dashboard` | Redirect to `/login?next=%2Fdashboard` | `/dashboard` typed in the address bar; redirected to `/login?next=%2Fdashboard`; guest banner no longer shown (see note) | PASS, with note |
| A13 | Refresh while a guest | Back to visitor; banner gone | Banner disappeared after refresh | PASS |

**Note on A12.** Guests have no link to private pages, so `/dashboard` was opened by typing it
in the address bar. That reloads the whole app. Guest mode is kept in memory only, by design (D1),
so the reload ended it. The route guard then treated the user as a visitor and redirected to
`/login?next=%2Fdashboard`, where no guest banner is shown. This is expected behaviour, not a defect.
The redirect itself never clears guest mode (`ProtectedRoute.jsx` only redirects; `AuthContext.jsx`
changes the state only on start-up, login or register, logout and "Continue as guest").

## Part B – Route guards and edge cases

| # | Check | Expected | Observed | Result |
|---|---|---|---|---|
| B1 | A visitor opens `/profile`, then logs in | Redirect to `/login?next=%2Fprofile`, then `/profile` after login | Redirected to `/login?next=%2Fprofile`; after logging in as Ayesha with `demo-password-1`, Profile opened at `/profile`, not Dashboard | PASS (see note) |
| B2 | Log in from `/login?next=https://evil.example` | Goes to `/dashboard`, not the external site | Dashboard opened; the unsafe redirect was blocked | PASS |
| B3 | Ayesha (normal user) opens `/admin` | 403 page | "Access denied (403). This area is for admins only." | PASS |
| B4 | `admin@example.com` opens `/admin` | Admin page | Admin "Coming soon" page opened | PASS |
| B5 | Log in as `suspended@example.com` | Suspended message | "This account is suspended. You cannot log in." | PASS |
| B6 | Log out while on `/profile` | `/`, not the Login page | Returned to `/`; Log in and Register appeared | PASS |
| B7 | A logged-in user opens `/login` | Login form shown without "Continue as guest" | Login form visible; header still showed Dashboard, Profile and Log out; no "Continue as guest" option | PASS |

**Note on B1.** A first login attempt used the password changed in A9 (`ayesha-new-123`) and got
"Invalid email or password". Opening `/profile` by typing it had reloaded the app. Mock password
changes are kept in memory only, so the reload reset Ayesha's password to `demo-password-1`
(mock limit L1). The retry with `demo-password-1` passed. This is expected, not a defect.

## Part C – Automated regression checks

Dependencies were installed with `npm ci` (exit code 0) because Vitest, React Testing Library and
jsdom were missing from the local `node_modules`. `package.json`, `client/package.json` and
`package-lock.json` were unchanged afterwards.

| # | Command | Exit code | Result |
|---|---|---|---|
| 1 | `npm test -w client` | 0 | 3 test files, 21 of 21 tests passed |
| 2 | `npm run lint` | 0 | No lint problems |
| 3 | `npm run format:check` | 0 | All matched files use Prettier code style |
| 4 | `npm run build -w client` | 0 | 186 modules built (mock mode off) |

An earlier `npm test -w client` run, before `npm ci`, stopped with "'vitest' is not recognized"
before any test ran. The cause was an out-of-date local install, not the code.

## Mock-mode limitations (FYP 1)

| ID | Limitation | Effect on this test |
|---|---|---|
| L1 | Newly registered accounts and password changes are kept in memory only and are lost on a page reload. Seeded accounts return to their original passwords. | A7 logs the new account out; B1 needed the seeded password |
| L2 | Name and bio changes are saved in browser storage (`toonverse-mock-profiles`); passwords never are | A8 values survive a refresh |
| L3 | The rate-limit response (429, "Too many attempts…") cannot be produced in mock mode | Not tested |
| L4 | No real server: login cookies, password hashing, server-side role checks (D5) and real database storage are not covered | Not tested |
| L5 | Typing an address in the browser reloads the app, which ends guest mode (D1, by design) and triggers L1 | Explains A12 and B1 |

**Recheck in FYP 2:** repeat this flow against the real backend, and add the 429 check and
server-side checks for the admin role and suspended accounts.

## Observations (not defects)

- **O1 – Bundle size.** The production build warns that the main JavaScript file (677 kB) is above
  Vite's 500 kB guideline. This is non-blocking and not a test failure. Review it later, for
  example with code splitting.

## Defects found

None.

## Screenshots

Screenshots captured by the tester (Nabila Azam) in Google Chrome on 2026-12-05. Only the files
listed here are in this folder. Other tests are recorded by the written observations above.

| File | Supports | What it shows |
|---|---|---|
| `A11-guest-mode.png` | A11 | Discover page (`/`) in guest mode: the guest banner "You are browsing as a guest. Your work is not saved." with its Register link, and the visitor header (Discover, Log in, Register) |
| `B3-non-admin-access-denied.png` | B3 | The Access denied page with the message "Access denied (403). This area is for admins only." and the Back to Discover button, under the logged-in header (Dashboard, Profile, Log out) |
| `B3-admin-page-header-supplemental.png` | B3 (supplemental) | The logged-in header (Dashboard, Profile, Log out) on `/admin`. On its own it does not show the page content or prove the B3 result |

`B3-non-admin-access-denied.png` is a cropped copy of the original screenshot. Only the browser
tabs, address bar, profile badge and Windows taskbar were cut away; the app content and text
were not changed. The other two files are unchanged copies of the original screenshots.
