import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { AppRouter } from "@/routes/AppRouter";
import { refreshSession } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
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
        <AppRouter />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
