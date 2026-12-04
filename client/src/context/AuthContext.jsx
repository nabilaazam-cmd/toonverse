import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  login as apiLogin,
  logout as apiLogout,
  me as apiMe,
  register as apiRegister,
} from '../api/auth.js';

// Holds the current user for the whole app (Task 3.20).
// status is one of:
//   'loading'        the start-up check with me() has not answered yet
//   'authenticated'  someone is logged in; user holds their User object (docs/api.md)
//   'anonymous'      nobody is logged in
//   'guest'          the visitor chose "Continue as guest" (D1). Client only: a refresh
//                    returns to 'anonymous', and nothing is stored for guests.
// In mock mode (src/mocks/mockMode.js) a refresh stays logged in, because me() reads the
// demo user's id from the mock session. Mock name and bio changes are kept after a refresh
// (Task 3.26); mock password changes are not (they live in memory only), which matters
// for Task 3.29.

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  // A start-up problem other than "not logged in" (401), for example a network error.
  // { code, message } or null. The app still continues as 'anonymous'.
  const [authError, setAuthError] = useState(null);

  // React's development mode (StrictMode) runs effects twice; this makes me() run only once.
  const startedRef = useRef(false);
  // False after the provider unmounts, so late answers no longer change state.
  const mountedRef = useRef(false);
  // Goes up every time login, register, logout, guest or updateUser change the state.
  // A slow start-up answer is ignored if one of them happened while it was on its way.
  const changeCountRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    if (!startedRef.current) {
      startedRef.current = true;
      const changeCountAtStart = changeCountRef.current;
      const isStillWanted = () =>
        mountedRef.current && changeCountRef.current === changeCountAtStart;

      apiMe()
        .then((currentUser) => {
          if (!isStillWanted()) return;
          setUser(currentUser);
          setStatus('authenticated');
        })
        .catch((error) => {
          if (!isStillWanted()) return;
          setUser(null);
          setStatus('anonymous');
          // 401 just means nobody is logged in. Anything else is kept so a page can show it.
          if (error?.status !== 401) {
            setAuthError({
              code: error?.code ?? 'UNEXPECTED_RESPONSE',
              message: error?.message ?? 'Something went wrong. Please try again.',
            });
          }
        });
    }
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Records a newly signed-in user (after login or register).
  const applySignedIn = useCallback((signedInUser) => {
    changeCountRef.current += 1;
    if (!mountedRef.current) return;
    setUser(signedInUser);
    setStatus('authenticated');
    setAuthError(null);
  }, []);

  // Logs in. Errors (for example 401 INVALID_CREDENTIALS) are thrown unchanged for the page
  // to show, and the current state stays as it was.
  const login = useCallback(
    async ({ email, password }) => {
      const loggedInUser = await apiLogin({ email, password });
      applySignedIn(loggedInUser);
      return loggedInUser;
    },
    [applySignedIn],
  );

  // Creates an account and logs in. Errors (for example 409 EMAIL_TAKEN) are thrown unchanged.
  const register = useCallback(
    async ({ name, email, password }) => {
      const newUser = await apiRegister({ name, email, password });
      applySignedIn(newUser);
      return newUser;
    },
    [applySignedIn],
  );

  // Logs out. The user is always cleared, even if the request fails; the error is then
  // thrown so the page can say that the server could not be reached.
  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      changeCountRef.current += 1;
      if (mountedRef.current) {
        setUser(null);
        setStatus('anonymous');
        setAuthError(null);
      }
    }
  }, []);

  // "Continue as guest": client only, no server record (D1). Called from the Login page;
  // while the status is 'guest', AppLayout shows the GuestBanner on every page (Task 3.27).
  const continueAsGuest = useCallback(() => {
    changeCountRef.current += 1;
    setUser(null);
    setStatus('guest');
    setAuthError(null);
  }, []);

  // Replaces the stored user, for example with the answer from updateProfile() (Task 3.26).
  const updateUser = useCallback((updatedUser) => {
    changeCountRef.current += 1;
    setUser(updatedUser);
  }, []);

  // useMemo keeps the same object between renders, so components only re-render on real changes.
  const value = useMemo(
    () => ({
      user,
      status,
      authError,
      login,
      register,
      logout,
      continueAsGuest,
      updateUser,
    }),
    [user, status, authError, login, register, logout, continueAsGuest, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Gives any component inside AuthProvider the auth state and functions.
export function useAuth() {
  const auth = useContext(AuthContext);
  if (auth === null) {
    throw new Error('useAuth() must be used inside <AuthProvider>.');
  }
  return auth;
}
