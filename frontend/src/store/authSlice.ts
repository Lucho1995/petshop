import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
}

function isTokenExpired(token: string): boolean {
  try {
    const part = token.split(".")[1];
    if (!part) return true;
    const payload = JSON.parse(atob(part));
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

const storedToken = localStorage.getItem("accessToken");
const storedRefresh = localStorage.getItem("refreshToken");
const storedUser = localStorage.getItem("user");

const tokenValid = storedToken ? !isTokenExpired(storedToken) : false;

if (!tokenValid) {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");
}

const initialState: AuthState = {
  user: tokenValid && storedUser ? JSON.parse(storedUser) : null,
  accessToken: tokenValid ? storedToken : null,
  refreshToken: tokenValid ? storedRefresh : null,
  isAuthenticated: tokenValid,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials(
      state,
      action: PayloadAction<{ user: User; access_token: string; refresh_token: string }>
    ) {
      state.user = action.payload.user;
      state.accessToken = action.payload.access_token;
      state.refreshToken = action.payload.refresh_token;
      state.isAuthenticated = true;

      localStorage.setItem("accessToken", action.payload.access_token);
      localStorage.setItem("refreshToken", action.payload.refresh_token);
      localStorage.setItem("user", JSON.stringify(action.payload.user));
    },
    setAccessToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
      localStorage.setItem("accessToken", action.payload);
    },
    logout(state) {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("user");
    },
  },
});

export const { setCredentials, setAccessToken, logout } = authSlice.actions;
export default authSlice.reducer;
