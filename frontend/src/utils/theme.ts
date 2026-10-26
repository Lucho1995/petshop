export type Theme = "dark" | "light";

const STORAGE_KEY = "petshop-theme";

function readStored(): Theme | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    return null;
  }
}

/** The user's explicit choice; the storefront is designed light-first. */
export function getInitialTheme(): Theme {
  return readStored() ?? "light";
}

/** Apply a theme; only remember it when the user picked it explicitly. */
export function applyTheme(theme: Theme, persist = true): void {
  document.documentElement.dataset.theme = theme;
  if (!persist) return;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // storage unavailable; the theme still applies for this visit
  }
}
