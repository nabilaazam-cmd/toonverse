import { ApiRequestError } from '../api/client.js';

// Fake versions of the auth and user routes in docs/api.md, used only in mock mode
// (see mockMode.js). They return the same shapes and throw the same ApiRequestError
// codes as the real API, so the pages cannot tell the difference.
//
// Demo accounts (fake, for local development only, never real passwords):
//   ayesha@example.com    / demo-password-1   (user)
//   admin@example.com     / demo-password-2   (admin)
//   suspended@example.com / demo-password-3   (suspended, to try the 403 message)

// Where the logged-in demo user's id is kept, so a page refresh stays logged in.
// Only the id is stored here, never a password.
const SESSION_KEY = 'toonverse-mock-session';

// Where saved profile changes (name and bio only) are kept, so they survive a refresh like
// they would on the real server (Task 3.26). Shape: { "<user id>": { "name": "...", "bio": "..." } }.
// Passwords are never stored here: a password change stays in memory until the page reloads.
const PROFILES_KEY = 'toonverse-mock-profiles';

// Users live in memory. Accounts made with register() and password changes are lost on reload.
// Name and bio changes to the demo accounts below are kept in PROFILES_KEY and put back on load.
const users = [
  {
    id: '6730f1a2b3c4d5e6f7a8b9c0',
    name: 'Ayesha Khan',
    email: 'ayesha@example.com',
    password: 'demo-password-1',
    role: 'user',
    isPremium: false,
    premiumUntil: null,
    bio: '',
    status: 'active',
    createdAt: '2026-11-10T09:00:00.000Z',
  },
  {
    id: '6730f1a2b3c4d5e6f7a8b9c1',
    name: 'Toonverse Admin',
    email: 'admin@example.com',
    password: 'demo-password-2',
    role: 'admin',
    isPremium: false,
    premiumUntil: null,
    bio: '',
    status: 'active',
    createdAt: '2026-11-10T09:00:00.000Z',
  },
  {
    id: '6730f1a2b3c4d5e6f7a8b9c2',
    name: 'Suspended User',
    email: 'suspended@example.com',
    password: 'demo-password-3',
    role: 'user',
    isPremium: false,
    premiumUntil: null,
    bio: '',
    status: 'suspended',
    createdAt: '2026-11-10T09:00:00.000Z',
  },
];

// The User object the API sends: every stored field except the password.
function toPublicUser(record) {
  const user = { ...record };
  delete user.password;
  return user;
}

// Builds the same error request() throws for an API error in the shared error format.
function apiError(status, code, message, details = null) {
  return new ApiRequestError({ status, code, message, details, data: { code, message, details } });
}

function validationError(details) {
  return apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', details);
}

// localStorage can be unavailable (for example in some private windows), so failures are ignored.
function readSession() {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function writeSession(userId) {
  try {
    localStorage.setItem(SESSION_KEY, userId);
  } catch {
    // Without storage the mock login simply does not survive a refresh.
  }
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing to clear.
  }
}

// Reads the saved profiles. Missing, broken or hand-edited data counts as "nothing saved",
// so a bad value in storage can never stop the app from starting.
function readSavedProfiles() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILES_KEY));
    // Only a plain object is accepted (not null, an array, a number or a string).
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

// Saves one user's name and bio. Only these two fields are written, never the password.
function saveProfile(record) {
  const saved = readSavedProfiles();
  saved[record.id] = { name: record.name, bio: record.bio };
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(saved));
  } catch {
    // Without storage the change still works until the page reloads.
  }
}

// Field rules from docs/api.md. Each returns an error message, or null when the value is fine.
function checkName(name) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    return 'Name must be 2 to 60 characters.';
  }
  return null;
}

function checkEmail(email) {
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Enter a valid email address.';
  }
  return null;
}

// bcrypt reads only the first 72 bytes, so the limit counts UTF-8 bytes, not characters (I8).
function checkNewPassword(password) {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    new TextEncoder().encode(password).length > 72
  ) {
    return 'Password must be at least 8 characters and at most 72 bytes.';
  }
  return null;
}

function checkBio(bio) {
  if (typeof bio !== 'string' || bio.length > 300) {
    return 'Bio must be at most 300 characters.';
  }
  return null;
}

// Collects { field, message } items for the fields that broke a rule.
function collectProblems(checks) {
  return checks.map(([field, message]) => (message ? { field, message } : null)).filter(Boolean);
}

// Puts saved name and bio changes back onto the demo users when the page loads.
// Each saved value is checked with the same rules as updateProfile(), and one that breaks
// a rule is skipped, so the users always hold valid data.
for (const [userId, profile] of Object.entries(readSavedProfiles())) {
  const record = users.find((user) => user.id === userId);
  if (!record || !profile || typeof profile !== 'object') continue;
  if (checkName(profile.name) === null) record.name = profile.name.trim();
  if (checkBio(profile.bio) === null) record.bio = profile.bio;
}

// The user behind the mock session, or the 401 / 403 errors the real API gives.
function currentUserRecord() {
  const userId = readSession();
  const record = users.find((user) => user.id === userId);
  if (!record) {
    clearSession(); // the stored id is missing or no longer matches a user
    throw apiError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
  }
  if (record.status === 'suspended') {
    throw apiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended.');
  }
  return record;
}

// POST /api/auth/register
export async function register({ name, email, password }) {
  const problems = collectProblems([
    ['name', checkName(name)],
    ['email', checkEmail(email)],
    ['password', checkNewPassword(password)],
  ]);
  if (problems.length > 0) throw validationError(problems);

  const normalisedEmail = email.trim().toLowerCase();
  if (users.some((user) => user.email === normalisedEmail)) {
    throw apiError(409, 'EMAIL_TAKEN', 'This email is already registered.');
  }

  const record = {
    // 24 hex characters, the same shape as a MongoDB ObjectId.
    id: Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join(''),
    name: name.trim(),
    email: normalisedEmail,
    password,
    role: 'user', // a new account is always a normal user (D5)
    isPremium: false,
    premiumUntil: null,
    bio: '',
    status: 'active',
    createdAt: new Date().toISOString(),
  };
  users.push(record);
  writeSession(record.id); // registering also logs the new user in
  return toPublicUser(record);
}

// POST /api/auth/login
export async function login({ email, password }) {
  const problems = collectProblems([
    ['email', typeof email === 'string' && email.trim() ? null : 'Email is required.'],
    ['password', typeof password === 'string' && password ? null : 'Password is required.'],
  ]);
  if (problems.length > 0) throw validationError(problems);

  const record = users.find((user) => user.email === email.trim().toLowerCase());
  // Wrong email and wrong password give the same answer, as in Task 3.10.
  if (!record || record.password !== password) {
    throw apiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  if (record.status === 'suspended') {
    throw apiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended.');
  }
  writeSession(record.id);
  return toPublicUser(record);
}

// POST /api/auth/logout: works with or without a session, and always clears it.
export async function logout() {
  clearSession();
}

// GET /api/auth/me and GET /api/users/me return the same user.
export async function me() {
  return toPublicUser(currentUserRecord());
}

// PATCH /api/users/me: only name and bio change; any other field is ignored.
export async function updateProfile({ name, bio }) {
  const record = currentUserRecord();
  const problems = collectProblems([
    ['name', name === undefined ? null : checkName(name)],
    ['bio', bio === undefined ? null : checkBio(bio)],
  ]);
  if (problems.length > 0) throw validationError(problems);

  if (name !== undefined) record.name = name.trim();
  if (bio !== undefined) record.bio = bio;
  saveProfile(record); // kept after a refresh, like the real database
  return toPublicUser(record);
}

// PATCH /api/users/me/password
export async function changePassword({ currentPassword, newPassword }) {
  const record = currentUserRecord();
  const problems = collectProblems([
    [
      'currentPassword',
      typeof currentPassword === 'string' && currentPassword
        ? null
        : 'Current password is required.',
    ],
    ['newPassword', checkNewPassword(newPassword)],
  ]);
  if (problems.length > 0) throw validationError(problems);

  if (record.password !== currentPassword) {
    throw apiError(400, 'WRONG_PASSWORD', 'The current password is wrong.');
  }
  record.password = newPassword;
}
