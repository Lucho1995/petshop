import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";
import toast, { Toaster } from "react-hot-toast";
import { isAxiosError } from "axios";

import App from "./App";
import { store } from "./store";
import { applyTheme, getInitialTheme } from "./utils/theme";
import "./index.css";

applyTheme(getInitialTheme());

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

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
          <Toaster position="top-right" />
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  </React.StrictMode>
);
