import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "@/types";

// The session itself lives in httpOnly cookies the JS can't read. We only
// cache the (non-secret) user profile so the UI renders immediately; it is
// re-validated against the API on startup.
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
}

const USER_KEY = "user";

function readCachedUser(): User | null {
  try {
    // Tokens used to be stored here; make sure no copy survives the upgrade
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user: User | null) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    // storage unavailable (private mode); the session still works via cookies
  }
}

const cachedUser = readCachedUser();

const initialState: AuthState = {
  user: cachedUser,
  isAuthenticated: cachedUser !== null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<{ user: User }>) {
      state.user = action.payload.user;
      state.isAuthenticated = true;
      writeCachedUser(action.payload.user);
    },
    logout(state) {
      state.user = null;
      state.isAuthenticated = false;
      writeCachedUser(null);
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;
