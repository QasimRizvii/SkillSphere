import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { I18nProvider } from "@/i18n/I18nProvider";
import { AppRouter } from "@/routes/AppRouter";
import { refreshSession } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

const THEME_STORAGE_KEY = "skillsphere.theme";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
  const themePreference = useAuthStore((s) => s.user?.themePreference);

  useEffect(() => {
    const raw =
      themePreference ??
      (typeof window !== "undefined" ? window.localStorage.getItem(THEME_STORAGE_KEY) : null) ??
      "system";
    if (typeof window !== "undefined" && themePreference) {
      window.localStorage.setItem(THEME_STORAGE_KEY, themePreference);
    }

    const applyResolved = () => {
      if (typeof document === "undefined") return;
      if (raw === "dark") {
        document.documentElement.dataset.theme = "dark";
      } else if (raw === "light") {
        document.documentElement.dataset.theme = "light";
      } else {
        const prefersDark =
          typeof window !== "undefined" &&
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches;
        document.documentElement.dataset.theme = prefersDark ? "dark" : "light";
      }
    };

    applyResolved();
    if (
      raw === "system" &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
    ) {
      const mql = window.matchMedia("(prefers-color-scheme: dark)");
      mql.addEventListener?.("change", applyResolved);
      return () => mql.removeEventListener?.("change", applyResolved);
    }
    return undefined;
  }, [themePreference]);

  useEffect(() => {
    const store = useAuthStore.getState();
    if (store.isInitialized) {
      return;
    }

    if (import.meta.env.MODE === "test") {
      store.setInitialized(true);
      return;
    }

    refreshSession()
      .then((payload) => {
        useAuthStore.getState().setSession({
          accessToken: payload.accessToken,
          user: payload.user,
        });
      })
      .catch(() => {
        useAuthStore.getState().clearSession();
      });
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <AppRouter />
        </I18nProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
