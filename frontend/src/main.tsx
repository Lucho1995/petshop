import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";
import toast, { Toaster } from "react-hot-toast";
import { isAxiosError } from "axios";
import { MotionConfig } from "motion/react";

import App from "./App";
import { store } from "./store";
import { applyTheme, getInitialTheme } from "./utils/theme";
import "@fontsource/nunito-sans/400.css";
import "@fontsource/nunito-sans/600.css";
import "@fontsource/nunito-sans/700.css";
import "@fontsource/rubik/500.css";
import "@fontsource/rubik/600.css";
import "@fontsource/rubik/700.css";
import "./index.css";

applyTheme(getInitialTheme(), false);

const queryClient = new QueryClient({
  // Fallback error toast for any mutation that doesn't handle its own errors.
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      if (mutation.options.onError) return;
      const message = isAxiosError(error) ? error.response?.data?.error : undefined;
      toast.error(message || "Ocurrió un error. Intentá de nuevo.");
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Server data is per-user (addresses, cart, orders, coupons…). When the session
// changes, drop the whole cache so nothing from the previous user is served stale.
let currentUserId = store.getState().auth.user?.id ?? null;
store.subscribe(() => {
  const userId = store.getState().auth.user?.id ?? null;
  if (userId !== currentUserId) {
    currentUserId = userId;
    queryClient.resetQueries();
  }
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          {/* Honour the OS "reduce motion" setting for every JS animation */}
          <MotionConfig reducedMotion="user">
            <App />
          </MotionConfig>
          <Toaster position="top-right" />
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  </React.StrictMode>
);
